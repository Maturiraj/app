// Matrica: tko smije na koju stranicu i rutu. Proxy bira sučelje, a ovlasti
// provjeravaju admin layout i rute.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ proxyClient: vi.fn(), serverClient: vi.fn(), adminClient: vi.fn() }))
vi.mock('@supabase/ssr', () => ({ createServerClient: mocks.proxyClient }))
vi.mock('@/lib/supabase/server', () => ({ createClient: mocks.serverClient }))
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: mocks.adminClient }))
vi.mock('next/navigation', () => ({ redirect: path => { throw new Error(`REDIRECT ${path}`) } }))

import { NextRequest } from 'next/server'
import { proxy } from '@/proxy'
import AdminLayout from '@/app/admin/layout'
import { GET as childDashboard } from '@/app/api/parent/child-dashboard/[childId]/route'

const CHILD = '22222222-2222-4222-8222-222222222222'
const OTHER_CHILD = '33333333-3333-4333-8333-333333333333'
const linkRow = { parent_id: 'roditelj', child_id: CHILD, status: 'linked', consent_version: 'v2', consent_decided_at: '2026-12-01T00:00:00Z' }

// id, account_roles.role, profiles.role
const ACTORS = {
  gost: null,
  student: { id: 'student', account: 'student', profile: 'user' },
  'roditelj povezan': { id: 'roditelj', account: 'parent', profile: 'user' },
  'roditelj nepovezan': { id: 'roditelj-bez-djeteta', account: 'parent', profile: 'user' },
  admin: { id: 'admin', account: 'parent', profile: 'admin' },
  'bez uloge': { id: 'novi', account: null, profile: 'user' },
}

function client(actor, { fail = [] } = {}) {
  return {
    auth: { getUser: async () => ({ data: { user: actor && { id: actor.id } } }) },
    rpc: async () => ({ data: null, error: null }),
    from: table => {
      const filters = {}
      const q = {}
      for (const m of ['select', 'order', 'limit', 'in', 'not', 'gte']) q[m] = () => q
      q.eq = (column, value) => { filters[column] = value; return q }
      const result = async () => {
        if (fail.includes(table)) return { data: null, error: { message: 'baza' } }
        if (table === 'account_roles') return { data: actor?.account ? { role: actor.account } : null, error: null }
        if (table === 'profiles') return { data: { role: actor?.profile, plan_type: 'pro', pro_expires_at: null }, error: null }
        if (table === 'parent_children') {
          const match = Object.entries(filters).every(([k, v]) => linkRow[k] === v)
          return { data: match ? linkRow : null, error: null }
        }
        return { data: null, error: null }
      }
      q.single = q.maybeSingle = result
      return q
    },
  }
}

async function visit(path, actor, options) {
  mocks.proxyClient.mockReturnValue(client(ACTORS[actor], options))
  const res = await proxy(new NextRequest(`https://maturiraj.hr${path}`))
  const to = res.headers.get('location')
  return to ? new URL(to).pathname : 'otvara'
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.stubEnv('PARENT_PORTAL_ENABLED', 'true')
  vi.stubEnv('PARENT_LINKING_V2_ENABLED', 'true')
  vi.stubEnv('DEV_BYPASS_EMAIL', '')
})
afterEach(() => vi.unstubAllEnvs())

const STUDENT_PAGES = ['/dashboard', '/plan-ucenja', '/plan-ucenja/dashboard', '/plan-ucenja/pro', '/discere', '/discere/mat', '/game', '/simulacije', '/ai-profesor']
const PARENTS = ['roditelj povezan', 'roditelj nepovezan']

describe('učeničke stranice', () => {
  it.each(STUDENT_PAGES)('%s: roditelj ide na portal, ostali prolaze', async page => {
    for (const actor of PARENTS) expect(await visit(page, actor)).toBe('/roditelji/pregled')
    for (const actor of ['student', 'admin', 'bez uloge']) expect(await visit(page, actor)).toBe('otvara')
    expect(await visit(page, 'gost')).not.toBe('/roditelji/pregled')
  })

  it('preusmjeravanje zadržava osvježene kolačiće sesije', async () => {
    mocks.proxyClient.mockImplementation((_url, _key, { cookies }) => {
      const supabase = client(ACTORS['roditelj povezan'])
      const { getUser } = supabase.auth
      supabase.auth.getUser = async () => {
        cookies.setAll([{ name: 'sb-token', value: 'novi', options: { path: '/' } }])
        return getUser()
      }
      return supabase
    })
    const res = await proxy(new NextRequest('https://maturiraj.hr/dashboard'))
    expect(res.status).toBe(307)
    expect(res.cookies.get('sb-token')?.value).toBe('novi')
  })

  it.each(['account_roles', 'profiles'])('greška tablice %s nikoga ne zaključava', async table => {
    expect(await visit('/dashboard', 'roditelj povezan', { fail: [table] })).toBe('otvara')
  })

  it('s isključenim portalom roditelj ostaje gdje je', async () => {
    vi.stubEnv('PARENT_LINKING_V2_ENABLED', 'false')
    expect(await visit('/dashboard', 'roditelj povezan')).toBe('otvara')
  })

  it.each(['/%64ashboard', '/Dashboard', '//dashboard'])('%s vrijedi kao učenička stranica', async path => {
    expect(await visit(path, 'roditelj povezan')).toBe('/roditelji/pregled')
  })

  it('slična putanja nije učenička stranica', async () => {
    expect(await visit('/dashboardi', 'roditelj povezan')).toBe('otvara')
  })

  it.each(['/', '/racun', '/obitelj', '/pretplata', '/pro'])('%s ostaje roditelju', async page => {
    for (const actor of PARENTS) expect(await visit(page, actor)).toBe('otvara')
  })
})

describe('roditeljske stranice', () => {
  it.each([
    ['gost', '/prijava'], ['student', '/dashboard'], ['bez uloge', '/dashboard'],
    ['roditelj povezan', 'otvara'], ['roditelj nepovezan', 'otvara'],
  ])('%s → %s', async (actor, expected) => {
    expect(await visit('/roditelji/pregled', actor)).toBe(expected)
  })
})

describe('administratorske stranice', () => {
  it.each(Object.keys(ACTORS))('/admin: %s', async actor => {
    mocks.serverClient.mockResolvedValue(client(ACTORS[actor]))
    const open = AdminLayout({ children: 'sadržaj' })
    if (actor === 'admin') await expect(open).resolves.toBe('sadržaj')
    else await expect(open).rejects.toThrow(actor === 'gost' ? 'REDIRECT /prijava?redirect=/admin' : 'REDIRECT /')
  })

  it('/admin-pragovi traži prijavu već u proxyju', async () => {
    expect(await visit('/admin-pragovi', 'gost')).toBe('/prijava')
  })
})

describe('podaci djeteta', () => {
  async function status(actor, childId) {
    mocks.serverClient.mockResolvedValue(client(ACTORS[actor]))
    mocks.adminClient.mockReturnValue(client(null))
    const res = await childDashboard(new Request('https://maturiraj.hr'), { params: Promise.resolve({ childId }) })
    return res.status
  }

  it.each([['gost', 401], ['student', 403], ['roditelj nepovezan', 403], ['admin', 403], ['bez uloge', 403]])(
    '%s ne dobiva podatke djeteta (%i)', async (actor, expected) => {
      expect(await status(actor, CHILD)).toBe(expected)
      expect(mocks.adminClient).not.toHaveBeenCalled()
    })

  it('povezani roditelj ne dobiva tuđe dijete', async () => {
    expect(await status('roditelj povezan', OTHER_CHILD)).toBe(403)
    expect(mocks.adminClient).not.toHaveBeenCalled()
  })

  it('povezani roditelj prolazi provjeru za svoje dijete', async () => {
    await status('roditelj povezan', CHILD).catch(() => {})
    expect(mocks.adminClient).toHaveBeenCalled()
  })
})
