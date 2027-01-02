// @vitest-environment happy-dom
import { cleanup, fireEvent, render, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import Nav from '@/components/layout/Nav'

vi.mock('next/navigation', () => ({ usePathname: () => '/', useRouter: () => ({}) }))
vi.mock('next/link', () => ({ default: props => <a {...props} /> }))
vi.mock('@/lib/hooks/useAuth', () => ({ useAuth: () => ({ user: null, planResolved: true }) }))
vi.mock('@/lib/supabase/client', () => ({ createClient: vi.fn() }))
vi.mock('@/components/landing/HeroCountdown', () => ({ default: () => null }))
afterEach(cleanup)

it('shows the original icon links directly on desktop and in the mobile drawer', () => {
  const view = render(<Nav sitewide noCountdown flags={{ parent: true }} />)
  const trigger = view.getByRole('button', { name: 'Otvori izbornik' })
  fireEvent.click(trigger)
  const panel = document.getElementById(trigger.getAttribute('aria-controls'))
  for (const nav of [view.getByRole('navigation', { name: 'Glavna navigacija' }), panel]) {
    const links = within(nav).getAllByRole('link')
    expect(links.filter(a => a.classList.contains('nl')).slice(0, 9).map(a => a.textContent)).toEqual([
      '📖 Skripte', '⭐ Discere', '📅 Plan učenja', '🏛 Prijemni', '🎯 Kalkulator', '📅 Termini', '📐 Formule', '✅ Checklist', '📊 Za roditelje'
    ])
    expect(within(nav).getByRole('link', {name: /Discere/}).getAttribute('href')).toBe('/prijava?redirect=%2Fdiscere')
  }
  fireEvent.keyDown(document, { key: 'Escape' })
  expect(trigger.getAttribute('aria-expanded')).toBe('false')
  expect(document.activeElement).toBe(trigger)
})
