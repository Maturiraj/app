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

it('keeps guest destinations together and returns focus on Escape', () => {
  const view = render(<Nav sitewide noCountdown flags={{ parent: true }} />)
  const trigger = view.getByRole('button', { name: 'Otvori izbornik' })
  const primary = view.getByRole('link', { name: 'Odaberi predmet' })
  expect(primary.getAttribute('href')).toBe('/prijava?redirect=%2Fdiscere')
  fireEvent.click(trigger)
  const panel = document.getElementById(trigger.getAttribute('aria-controls'))
  for (const label of ['Učenje', 'Upisi', 'Alati', 'Roditelji', 'Račun']) {
    expect(within(panel).getByText(label)).toBeTruthy()
  }
  expect(panel.contains(primary)).toBe(false)
  expect(within(panel).getByText('Skripte')).toBeTruthy()
  fireEvent.keyDown(document, { key: 'Escape' })
  expect(trigger.getAttribute('aria-expanded')).toBe('false')
  expect(document.activeElement).toBe(trigger)
})
