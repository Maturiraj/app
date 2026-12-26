import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const session = vi.hoisted(() => ({ user: null }))

vi.mock('@supabase/ssr', () => ({
  createServerClient: () => ({
    auth: { getUser: async () => ({ data: { user: session.user } }) },
    rpc: async () => ({ data: null, error: null }),
    from: () => {
      const query = {}
      query.select = query.eq = () => query
      query.single = query.maybeSingle = async () => ({ data: null, error: null })
      return query
    },
  }),
}))

import { proxy } from '@/proxy'

// URL sam razrješava neke zapise, pa se putanja ovdje zadaje izravno.
function visit(pathname) {
  const request = new NextRequest('https://maturiraj.hr/')
  Object.defineProperty(request, 'nextUrl', {
    value: Object.assign(new URL('https://maturiraj.hr/'), {
      clone: () => new URL('https://maturiraj.hr/'),
    }),
  })
  Object.defineProperty(request.nextUrl, 'pathname', { value: pathname })
  return proxy(request)
}

const PROTECTED = [
  '/dashboard', '/racun', '/obitelj', '/odabir-uloge', '/game', '/plan-ucenja/dashboard',
  '/discere', '/plan-ucenja/pro', '/simulacije', '/ai-profesor', '/admin-pragovi',
  '/sim/sociologija.html',
]
const encodeFirst = (path) => `/%${path.charCodeAt(1).toString(16)}${path.slice(2)}`
const FORMS = {
  'kodirano slovo': encodeFirst,
  'dvostruko kodirano': (path) => encodeFirst(path).replace('%', '%25'),
  'velika slova': (path) => path.toUpperCase(),
  'dvostruke kose crte': (path) => path.replaceAll('/', '//'),
  'točka-segmenti': (path) => `/x/..${path.replace('/', '/./')}`,
  'kodirani točka-segmenti': (path) => `/x/%2e%2e${path}`,
  'kodirana kosa crta': (path) => `/x%2F..%2F${path.slice(1)}`,
  'obrnuta kosa crta': (path) => `/x%5C..%5C${path.slice(1)}`,
}

describe('ujednačena provjera putanje', () => {
  beforeEach(() => { session.user = null })

  describe.each(Object.entries(FORMS))('%s', (_name, form) => {
    it.each(PROTECTED)('%s ostaje zaštićena', async (path) => {
      const response = await visit(form(path))
      expect(response.status).toBe(307)
      expect(response.headers.get('location')).toMatch(/\/(prijava|login)/)
    })
  })

  it.each(['/%', '/%zz', '/dashboard%00', '/%2525252525252541'])('neispravnu putanju %s odbija', async (path) => {
    expect((await visit(path)).status).toBe(400)
  })

  it.each(['/', '/skripte', '/kalkulator', '/skripte/%C4%8D', '/obrazac%2520'])('javnu putanju %s ne dira', async (path) => {
    expect((await visit(path)).status).toBe(200)
  })
})
