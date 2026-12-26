// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'

const mocks = vi.hoisted(() => ({ rows: {}, user: null }))
vi.mock('@/lib/hooks/useAuth', () => ({ useAuth: () => ({ user: mocks.user, loading: false }) }))
vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    from: table => {
      const q = { select: () => q, eq: () => q, maybeSingle: async () => mocks.rows[table] ?? { data: null, error: null } }
      return q
    },
  }),
}))

import NavUserChip from '@/components/layout/NavUserChip'

beforeEach(() => {
  vi.stubEnv('PARENT_PORTAL_ENABLED', 'true')
  vi.stubEnv('PARENT_LINKING_V2_ENABLED', 'true')
})
afterEach(() => { cleanup(); vi.unstubAllEnvs() })

const href = () => screen.getByRole('link').getAttribute('href')
const role = r => ({ data: { role: r }, error: null })

describe('NavUserChip', () => {
  it('uloga iz account_roles ima prednost pred metapodacima', async () => {
    mocks.user = { id: 'u1', email: 'a@example.com', user_metadata: { role: 'student' } }
    mocks.rows = { account_roles: role('parent') }
    render(<NavUserChip />)
    await waitFor(() => expect(href()).toBe('/roditelji'))
  })

  it('administrator ne ide na roditeljski portal', async () => {
    mocks.user = { id: 'u2', email: 'b@example.com', user_metadata: { role: 'parent' } }
    mocks.rows = { profiles: role('admin'), account_roles: role('parent') }
    render(<NavUserChip />)
    await waitFor(() => expect(href()).toBe('/dashboard'))
  })

  it('s isključenim portalom vodi na nadzornu ploču', () => {
    vi.stubEnv('PARENT_PORTAL_ENABLED', 'false')
    mocks.user = { id: 'u3', email: 'c@example.com', user_metadata: { role: 'parent' } }
    mocks.rows = {}
    render(<NavUserChip />)
    expect(href()).toBe('/dashboard')
  })
})
