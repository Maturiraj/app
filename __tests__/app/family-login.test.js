import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ createClient: vi.fn(), createAdminClient: vi.fn(), proxyClient: vi.fn() }))
vi.mock('@/lib/supabase/server', () => ({ createClient: mocks.createClient }))
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: mocks.createAdminClient }))
vi.mock('@supabase/ssr', () => ({ createServerClient: mocks.proxyClient }))
vi.mock('@/lib/stripe', () => ({ getStripe: vi.fn() }))

import { NextRequest } from 'next/server'
import { enabledProviders } from '@/lib/auth/providers'
import { resolvePostLoginPath } from '@/lib/auth/postLogin'
import { continueUrl, safeRedirect } from '@/lib/auth/redirects'
import { getUserTier } from '@/lib/billing/subscriptions'
import { mergeFamilyTier } from '@/lib/family/familyTier'
import { POST as respond } from '@/app/api/family/invites/respond/route'
import { DELETE as removeMember } from '@/app/api/family/route'
import { proxy } from '@/proxy'
import { GET as oauthCallback } from '@/app/auth/callback/route'
import { POST as createInvite } from '@/app/api/family/invites/route'
import { safeInviterName } from '@/lib/email/familyInvite'
import { capabilityGate } from '@/lib/agent-core/capabilityGate'
import { GET as weeklyBriefings } from '@/app/api/cron/medicinar/weekly-briefings/route'

const TOKEN = 'a'.repeat(64)
const enable = () => {
  vi.stubEnv('PARENT_PORTAL_ENABLED', 'true')
  vi.stubEnv('PARENT_LINKING_V2_ENABLED', 'true')
}
function client({ user = { id: 'u1' }, rows = {}, rpc = { data: null, error: null } } = {}) {
  return {
    auth: { getUser: vi.fn().mockResolvedValue({ data: { user } }) },
    from: vi.fn(table => {
      const q = {}
      for (const m of ['select', 'eq', 'in', 'order', 'limit']) q[m] = vi.fn(() => q)
      const result = rows[table] ?? { data: null, error: null }
      q.single = q.maybeSingle = vi.fn().mockResolvedValue(result)
      return q
    }),
    rpc: vi.fn().mockResolvedValue(rpc),
  }
}
const role = r => ({ account_roles: { data: r && { role: r }, error: null } })

beforeEach(() => {
  vi.clearAllMocks()
  // Ne ovisi o varijablama ljuske ili CI-ja.
  for (const k of ['PARENT_PORTAL_ENABLED', 'PARENT_LINKING_V2_ENABLED', 'NEXT_PUBLIC_AUTH_PROVIDERS', 'NEXT_PUBLIC_URL', 'RESEND_API_KEY', 'DEV_BYPASS_EMAIL']) vi.stubEnv(k, '')
})
afterEach(() => vi.unstubAllEnvs())

describe('safeRedirect', () => {
  it.each([null, '', 'https://evil.hr', '//evil.hr', '/\\evil.hr', '/\t/evil.hr', '@evil.hr'])('odbija %j', raw => {
    expect(safeRedirect(raw)).toBe('/dashboard')
  })
  it('čuva internu putanju', () => {
    expect(safeRedirect('/obitelj/poziv/abc?x=1')).toBe('/obitelj/poziv/abc?x=1')
    expect(continueUrl('/a?b=c&d=e')).toBe('/auth/nastavi?redirect=%2Fa%3Fb%3Dc%26d%3De')
  })
})

describe('provideri', () => {
  it('bez konfiguracije nudi samo Google, inače samo navedene i poznate', () => {
    expect(enabledProviders(undefined).map(p => p.id)).toEqual(['google'])
    expect(enabledProviders('google, facebook,discord,github').map(p => p.id)).toEqual(['google', 'facebook', 'discord'])
  })
})

describe('odredište nakon prijave', () => {
  const go = (c, extra = {}) => resolvePostLoginPath({ supabase: c, user: { id: 'u1' }, redirect: '/dashboard', ...extra })

  it('s isključenim flagom ne dira bazu', async () => {
    const c = client()
    expect(await go(c)).toBe('/dashboard')
    expect(c.from).not.toHaveBeenCalled()
  })
  it('šalje svaku ulogu na njezinu početnu, a izričit redirect poštuje', async () => {
    enable()
    expect(await go(client({ rows: role('parent') }))).toBe('/roditelji/pregled')
    expect(await go(client({ rows: role('student') }))).toBe('/dashboard')
    expect(await go(client({ rows: role('parent') }), { redirect: '/termini' })).toBe('/termini')
  })
  it('prvi OAuth ulaz pita za ulogu', async () => {
    enable()
    expect(await go(client())).toBe('/odabir-uloge?redirect=%2Fdashboard')
  })
  it('koristi ulogu odabranu na registraciji, ali nikad admin', async () => {
    enable()
    const c = client()
    expect(await go(c, { requestedRole: 'parent' })).toBe('/roditelji/pregled')
    expect(c.rpc).toHaveBeenCalledWith('set_account_role', { p_role: 'parent' })
    const evil = client()
    expect(await go(evil, { user: { id: 'u1', user_metadata: { role: 'admin' } } })).toContain('/odabir-uloge')
    expect(evil.rpc).not.toHaveBeenCalled()
  })
  it('ne mijenja postojeću ulogu parametrom', async () => {
    enable()
    const c = client({ rows: role('student') })
    expect(await go(c, { requestedRole: 'parent' })).toBe('/dashboard')
    expect(c.rpc).not.toHaveBeenCalled()
  })
  it('poziv ide ravno na pristanak, a greška sheme ne blokira prijavu', async () => {
    enable()
    expect(await go(client(), { redirect: '/obitelj/poziv/' + TOKEN })).toBe('/obitelj/poziv/' + TOKEN)
    vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(await go(client({ rows: { account_roles: { data: null, error: { message: 'x' } } } }))).toBe('/dashboard')
  })
})

describe('obiteljski API', () => {
  const post = body => respond(new Request('http://x/api', { method: 'POST', body: JSON.stringify(body) }))

  it('zatvoren je bez flaga, bez prijave i za neispravan token', async () => {
    expect((await post({ token: TOKEN, decision: 'accept' })).status).toBe(503)
    enable()
    mocks.createClient.mockResolvedValue(client({ user: null }))
    expect((await post({ token: TOKEN, decision: 'accept' })).status).toBe(401)
    expect((await post({ token: 'kratko', decision: 'accept' })).status).toBe(404)
    expect((await post({ token: TOKEN, decision: 'link' })).status).toBe(400)
    expect((await removeMember(new Request('http://x/api?user_id=1'))).status).toBe(400)
  })
  it('prevodi poznate SQL greške, a nepoznate ne otkriva', async () => {
    enable()
    mocks.createClient.mockResolvedValue(client({ rpc: { data: null, error: { message: 'FAMILY_FULL' } } }))
    expect(await (await post({ token: TOKEN, decision: 'accept' })).json()).toMatchObject({ code: 'FAMILY_FULL' })
    vi.spyOn(console, 'error').mockImplementation(() => {})
    mocks.createClient.mockResolvedValue(client({ rpc: { data: null, error: { message: 'tajna tablica' } } }))
    const res = await post({ token: TOKEN, decision: 'accept' })
    expect(res.status).toBe(500)
    expect(await res.text()).not.toContain('tajna')
  })
})

describe('slanje poziva emailom', () => {
  const invite = { id: 'i', role: 'student', token: TOKEN, inviter_name: 'Mama <a href=x>evil.hr</a>', expires_at: 'x' }
  const post = body => createInvite(new Request('http://napadac.hr/api', { method: 'POST', body: JSON.stringify(body) }))
  afterEach(() => vi.unstubAllGlobals())

  it('šalje link s konfigurirane domene i ne propušta HTML ni domenu iz imena', async () => {
    enable()
    vi.stubEnv('RESEND_API_KEY', 'k')
    vi.stubEnv('NEXT_PUBLIC_URL', 'https://maturiraj.hr')
    mocks.createClient.mockResolvedValue(client({ rpc: { data: invite, error: null } }))
    const send = vi.fn().mockResolvedValue({ ok: true })
    vi.stubGlobal('fetch', send)
    expect((await (await post({ email: ' dijete@x.hr ' })).json()).data.emailed).toBe(true)
    const mail = JSON.parse(send.mock.calls[0][1].body)
    expect(mail.to).toBe('dijete@x.hr')
    expect(mail.html).toContain('https://maturiraj.hr/obitelj/poziv/' + TOKEN)
    expect(mail.html).not.toMatch(/evil\.hr|napadac/)
    expect(safeInviterName('<b>Ana-Marija O\'Žić</b>')).toBe("b Ana-Marija O'Žić b")
    expect(safeInviterName('123.456')).toBe('Član obitelji')
  })
  it('bez ključa ili uz grešku vraća link, a neispravnu adresu odbija prije izrade', async () => {
    enable()
    vi.stubEnv('RESEND_API_KEY', '')
    const c = client({ rpc: { data: invite, error: null } })
    mocks.createClient.mockResolvedValue(c)
    expect((await (await post({ email: 'a@x.hr' })).json()).data).toMatchObject({ emailed: false, token: TOKEN })
    c.rpc.mockClear()
    expect((await post({ email: 'a@x.hr, b@x.hr' })).status).toBe(400)
    expect(c.rpc).not.toHaveBeenCalled()
  })
})

describe('povezivanje dodatne prijave', () => {
  it('neuspjeh vraća na /racun, na kanonskoj domeni', async () => {
    vi.stubEnv('NEXT_PUBLIC_URL', 'https://maturiraj.hr')
    const res = await oauthCallback(new Request('http://localhost/auth/callback?redirect=%2Fracun&error_code=identity_already_exists'))
    expect(res.headers.get('location')).toBe('https://maturiraj.hr/racun?error=identity_already_exists')
  })
})

describe('zajednički plan', () => {
  it('uzima bolji važeći plan', () => {
    expect(mergeFamilyTier('free', [{ plan_type: 'pro', pro_expires_at: null }])).toBe('pro')
    expect(mergeFamilyTier('pro', [{ plan_type: 'starter' }])).toBe('pro')
    expect(mergeFamilyTier('starter', [{ plan_type: 'pro', pro_expires_at: '2020-01-01' }])).toBe('starter')
    expect(mergeFamilyTier('free', null)).toBe('free')
  })
  it('getUserTier priznaje obiteljski plan samo uz flag i ne pada na grešku', async () => {
    const pro = client({ rpc: { data: [{ plan_type: 'pro', pro_expires_at: null }], error: null } })
    mocks.createAdminClient.mockReturnValue(pro)
    expect(await getUserTier('u1')).toBe('free')
    enable()
    expect(await getUserTier('u1')).toBe('pro')
    vi.spyOn(console, 'error').mockImplementation(() => {})
    mocks.createAdminClient.mockReturnValue(client({ rpc: { data: null, error: { message: 'x' } } }))
    expect(await getUserTier('u1')).toBe('free')
  })
})

describe('plan na agentima i cronu', () => {
  const famPro = { data: [{ plan_type: 'pro', pro_expires_at: null }], error: null }
  const free = { profiles: { data: { plan_type: 'free' }, error: null } }

  it('agenti priznaju obiteljski Pro, ali operacije ostaju samo adminu', async () => {
    mocks.createAdminClient.mockReturnValue(client({ rpc: famPro }))
    expect(await capabilityGate.checkCapability('a', 'planner', client({ rows: free }))).toBe(false)
    enable()
    expect(await capabilityGate.checkCapability('b', 'planner', client({ rows: free }))).toBe(true)
    expect(await capabilityGate.checkCapability('b', 'operations', client({ rows: free }))).toBe(false)
  })

  it('cron generira pregled i za obiteljski Pro, jednom po korisniku', async () => {
    enable()
    vi.stubEnv('CRON_SECRET', 's')
    const user = id => ({ id, user_target_studiji: [{ studij_id: 'x', active: true }] })
    const inIds = vi.fn().mockResolvedValue({ data: [user('dijete')] })
    mocks.createAdminClient.mockReturnValue({
      from: () => ({ select: () => ({ eq: () => Promise.resolve({ data: [user('platitelj')] }), in: inIds }) }),
      rpc: vi.fn().mockResolvedValue({ data: ['platitelj', 'dijete'], error: null }),
    })
    const fetchMock = vi.fn().mockResolvedValue({ ok: true })
    vi.stubGlobal('fetch', fetchMock)
    const res = await weeklyBriefings(new Request('http://x', { headers: { authorization: 'Bearer s' } }))
    vi.unstubAllGlobals()
    expect(await res.json()).toMatchObject({ processed: 2 })
    expect(inIds).toHaveBeenCalledWith('id', ['dijete'])
    expect(fetchMock.mock.calls.map(c => c[1].headers['X-User-Id'])).toEqual(['platitelj', 'dijete'])
  })
})

describe('proxy', () => {
  const visit = async (path, c) => {
    mocks.proxyClient.mockReturnValue(c)
    const res = await proxy(new NextRequest('http://localhost' + path))
    const to = res.headers.get('location')
    return to && to.replace('http://localhost', '')
  }
  it('roditeljski portal otvara prema ulozi, ne prema emailu', async () => {
    vi.stubEnv('DEV_BYPASS_EMAIL', 'dev@x.hr')
    const dev = { id: 'u1', email: 'dev@x.hr' }
    expect(await visit('/roditelji/pregled', client({ user: dev }))).toBe('/')
    enable()
    expect(await visit('/roditelji/pregled', client({ user: dev, rows: role('student') }))).toBe('/dashboard')
    expect(await visit('/roditelji/pregled', client({ rows: role('parent') }))).toBeNull()
    expect(await visit('/roditelji/pregled', client({ user: null }))).toBe('/prijava?redirect=%2Froditelji%2Fpregled')
  })
  it('poziv neprijavljenog vodi na prijavu i natrag', async () => {
    enable()
    expect(await visit('/obitelj/poziv/' + TOKEN, client({ user: null }))).toBe('/prijava?redirect=%2Fobitelj%2Fpoziv%2F' + TOKEN)
    expect(await visit('/prijava?redirect=/obitelj/poziv/' + TOKEN, client())).toBe('/auth/nastavi?redirect=%2Fobitelj%2Fpoziv%2F' + TOKEN)
  })
  it('obiteljski Pro otvara Pro rutu', async () => {
    enable()
    expect(await visit('/ai-profesor', client())).toBe('/pro')
    expect(await visit('/ai-profesor', client({ rpc: { data: [{ plan_type: 'pro', pro_expires_at: null }], error: null } }))).toBeNull()
  })
})
