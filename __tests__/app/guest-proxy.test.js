import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const session = vi.hoisted(() => ({ user: null }))

vi.mock('@supabase/ssr', () => ({
  createServerClient: () => ({
    auth: { getUser: async () => ({ data: { user: session.user } }) },
  }),
}))

import { proxy } from '@/proxy'

const visit = (path) => proxy(new NextRequest(`https://maturiraj.hr${path}`))
const redirectOf = (response) => {
  const location = response.headers.get('location')
  return location && new URL(location)
}

describe('probni ispit bez računa', () => {
  beforeEach(() => { session.user = null })

  it.each(['/discere/gost', '/discere/gost?predmet=mat'])('pušta gosta na %s', async (path) => {
    expect(redirectOf(await visit(path))).toBeNull()
  })

  it('pušta i prijavljenog (stranica ga sama preusmjerava)', async () => {
    session.user = { id: 'u1', email: 'ucenik@example.com' }
    expect(redirectOf(await visit('/discere/gost'))).toBeNull()
  })

  it.each([
    '/discere', '/discere/gostXYZ', '/discere/gost/drugo', '/discere/gost-2',
    '/discere/matematika', '/discere/Gost', '/discere/gost%2F..%2Fmatematika',
  ])('gosta na %s i dalje šalje na prijavu', async (path) => {
    expect(redirectOf(await visit(path))?.pathname).toBe('/prijava')
  })
})
