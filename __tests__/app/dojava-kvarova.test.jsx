// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ client: vi.fn(), server: vi.fn() }))
vi.mock('@/lib/analytics/errorReport', () => ({ reportClientError: mocks.client }))
vi.mock('@/lib/analytics/recordError', () => ({ recordServerError: mocks.server }))
vi.mock('@/lib/supabase/client', () => ({ createClient: () => ({ auth: { getSession: async () => ({ data: {} }) } }) }))

import ErrorPage from '@/app/error'
import AnalyticsInitializer from '@/app/components/AnalyticsInitializer'
import { onRequestError } from '@/instrumentation'

beforeEach(() => vi.clearAllMocks())
afterEach(cleanup)

it('stranica greške javlja kvar preglednika, a kvar poslužitelja ne javlja drugi put', () => {
  const kvar = new Error('x')
  render(<ErrorPage error={kvar} reset={() => {}} />)
  expect(screen.getByRole('button', { name: 'Pokušaj ponovno' })).toBeTruthy()
  expect(mocks.client.mock.calls).toEqual([[kvar]])
  cleanup()
  render(<ErrorPage error={Object.assign(new Error('x'), { digest: '1' })} reset={() => {}} />)
  expect(mocks.client).toHaveBeenCalledTimes(1)
})

it('neuhvaćena greška i odbijeno obećanje', () => {
  render(<AnalyticsInitializer />)
  const kvar = new TypeError('x')
  // happy-dom kao izvor ne daje isti objekt window koji vidi kod
  const greska = new window.ErrorEvent('error', { error: kvar, message: 'x' })
  Object.defineProperty(greska, 'target', { value: window })
  window.dispatchEvent(greska)
  window.dispatchEvent(Object.assign(new window.Event('unhandledrejection'), { reason: 'y' }))
  expect(mocks.client.mock.calls).toEqual([[kvar], ['y']])
})

it('poslužitelj šalje predložak rute, bez stvarne adrese', async () => {
  const kvar = new Error('x')
  await onRequestError(kvar, { path: '/dijete/1?ime=Ana' }, { routePath: '/dijete/[id]' })
  expect(mocks.server.mock.calls).toEqual([[kvar, '/dijete/[id]']])
})
