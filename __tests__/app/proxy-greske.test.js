import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const db = vi.hoisted(() => ({ user: null, rows: {}, fail: [] }))

vi.mock('@supabase/ssr', () => ({
  createServerClient: (_url, _key, { cookies }) => ({
    auth: {
      getUser: async () => {
        cookies.setAll([{ name: 'sb-token', value: 'novi', options: { path: '/' } }])
        return { data: { user: db.user } }
      },
    },
    rpc: async (name) => db.fail.includes(name)
      ? { data: null, error: { message: 'baza' } }
      : { data: db.rows[name] ?? null, error: null },
    from: (table) => {
      const query = {}
      query.select = query.eq = () => query
      query.single = query.maybeSingle = async () => db.fail.includes(table)
        ? { data: null, error: { message: 'baza' } }
        : { data: db.rows[table] ?? null, error: null }
      return query
    },
  }),
}))

import { proxy } from '@/proxy'

const visit = (path) => proxy(new NextRequest(`https://maturiraj.hr${path}`))
const target = (response) => {
  const location = response.headers.get('location')
  return location ? new URL(location) : null
}

beforeEach(() => {
  db.user = { id: 'u1', email: 'ucenik@example.com' }
  db.rows = {}
  db.fail = []
  vi.stubEnv('PARENT_PORTAL_ENABLED', 'true')
  vi.stubEnv('PARENT_LINKING_V2_ENABLED', 'true')
  vi.stubEnv('DEV_BYPASS_EMAIL', '')
})
afterEach(() => vi.unstubAllEnvs())

describe('prijava za stranicu pragova', () => {
  it('gosta šalje na /prijava i pamti odredište s upitom', async () => {
    db.user = null
    const to = target(await visit('/admin-pragovi?godina=2026'))
    expect(to.pathname).toBe('/prijava')
    expect(to.searchParams.get('redirect')).toBe('/admin-pragovi?godina=2026')
  })
})

describe('greška pri čitanju plana ili uloge', () => {
  it.each([
    ['/ai-profesor', 'profiles'],
    ['/simulacije', 'profiles'],
    ['/plan-ucenja/pro', 'get_my_family_plan'],
    ['/roditelji/pregled', 'account_roles'],
  ])('%s uz grešku %s: privremena greška bez preusmjeravanja', async (path, source) => {
    db.fail = [source]
    const response = await visit(path)
    expect(response.status).toBe(503)
    expect(target(response)).toBeNull()
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(response.cookies.get('sb-token')?.value).toBe('novi')
    expect(await response.text()).toContain('Privremena greška')
  })

  it('račun bez profila i dalje je besplatan i ide na /pro', async () => {
    expect(target(await visit('/ai-profesor')).pathname).toBe('/pro')
  })

  it('Pro plan otvara stranicu i kad obiteljski plan nije dostupan', async () => {
    db.rows.profiles = { plan_type: 'pro', pro_expires_at: null }
    db.fail = ['get_my_family_plan']
    const response = await visit('/ai-profesor')
    expect(response.status).toBe(200)
  })
})

describe('preusmjeravanja zadržavaju osvježene kolačiće', () => {
  it.each([
    ['/ai-profesor', '/pro', true],
    ['/prijava', '/auth/nastavi', true],
    ['/roditelji/pregled', '/dashboard', true],
    ['/dashboard', '/prijava', false],
    ['/admin-pragovi', '/prijava', false],
  ])('%s → %s', async (path, pathname, signedIn) => {
    if (!signedIn) db.user = null
    const response = await visit(path)
    expect(target(response).pathname).toBe(pathname)
    expect(response.cookies.get('sb-token')?.value).toBe('novi')
  })
})
