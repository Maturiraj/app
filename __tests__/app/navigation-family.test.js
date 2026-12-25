import { describe, expect, it } from 'vitest'
import { getNavigation, getPrimaryDestination, NAV_PATHS, resolveNavRole } from '@/components/layout/navigation'

const flags = { parent: true, parentLinking: true }
const user = { id: 'u1', user_metadata: {} }
const nav = context => getNavigation({
  user, role: 'student', accountRole: null, flags, loading: false, planResolved: true, pathname: '/', tier: 'free', ...context,
}).flatMap(group => group.destinations.map(({ path }) => path))

describe('navigacija obiteljskog računa', () => {
  it('uloga računa ima prednost pred metadata, a admin samo iz profila', () => {
    const parentMeta = { id: 'u1', user_metadata: { role: 'parent' } }
    expect(resolveNavRole({ user: parentMeta, accountRole: 'student' })).toBe('student')
    expect(resolveNavRole({ user: parentMeta })).toBe('parent')
    expect(resolveNavRole({ user, accountRole: 'parent' })).toBe('parent')
    expect(resolveNavRole({ user: { id: 'u1', user_metadata: { role: 'admin' } } })).toBe('student')
    expect(resolveNavRole({ user, profileRole: 'admin', accountRole: 'parent' })).toBe('admin')
    expect(resolveNavRole({ user: null, profileRole: 'admin' })).toBe('student')
  })

  it('Moj račun i Obitelj vidi samo prijavljeni korisnik, Obitelj uz uključeno povezivanje', () => {
    expect(nav()).toEqual(expect.arrayContaining(['/racun', '/obitelj']))
    expect(nav({ flags: { parent: true } })).not.toContain('/obitelj')
    const guest = nav({ user: null })
    expect(guest).not.toContain('/racun')
    expect(guest).not.toContain('/obitelj')
  })

  it('portal otvara tek zapisana uloga roditelja', () => {
    expect(nav({ role: 'parent', accountRole: 'parent' })).toContain(NAV_PATHS.parentChildren)
    expect(nav({ role: 'parent' })).not.toContain(NAV_PATHS.parentChildren)
    expect(getPrimaryDestination({ user, role: 'parent', accountRole: 'parent', flags }).href).toBe(NAV_PATHS.parentChildren)
    expect(getPrimaryDestination({ user, role: 'parent', accountRole: null, flags }).href).toBe(NAV_PATHS.parent)
  })
})
