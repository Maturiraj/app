/**
 * @vitest-environment happy-dom
 */
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import GrafSKlizacima from '@/components/ui/interaktivno/GrafSKlizacima'

afterEach(cleanup)

const F = [{ vrsta: 'linearna', parametri: { a: { vrijednost: 1, min: -3, max: 3, korak: 0.5 }, b: 0 } }]
const d = () => document.querySelector('[data-dio="f-0"] path:not([aria-hidden])').getAttribute('d')

describe('GrafSKlizacima', () => {
  it('ispit nema klizača ni formulu', () => {
    render(<GrafSKlizacima funkcije={F} />)
    expect(screen.queryByRole('slider')).toBeNull()
    expect(screen.queryByText(/f\(x\) =/)).toBeNull()
  })

  it('izričito dopuštenje daje klizač, ali ne i formulu', () => {
    render(<GrafSKlizacima funkcije={F} klizaciUIspitu />)
    expect(screen.getByRole('slider')).toBeTruthy()
    expect(screen.queryByText(/f\(x\) =/)).toBeNull()
  })

  it('klizač mijenja krivulju, a povratak je vraća', () => {
    render(<GrafSKlizacima funkcije={F} nacin="skripta" />)
    const prije = d()
    fireEvent.change(screen.getByRole('slider'), { target: { value: '2.5' } })
    expect(document.querySelector('[data-formula]').textContent).toBe('f(x) = 2,5x')
    expect(d()).not.toBe(prije)
    fireEvent.click(screen.getByRole('button', { name: 'Vrati na početak' }))
    expect(d()).toBe(prije)
  })

  it('dodir koji je postao listanje vraća vrijednost klizača', () => {
    render(<GrafSKlizacima funkcije={F} nacin="skripta" />)
    const klizac = screen.getByRole('slider')
    fireEvent.pointerDown(klizac, { pointerType: 'touch' })
    fireEvent.change(klizac, { target: { value: '-2' } })
    fireEvent.pointerCancel(klizac, { pointerType: 'touch' })
    expect(klizac.value).toBe('1')
  })

  it('klizač ne poništava povećanje', () => {
    render(<GrafSKlizacima funkcije={F} nacin="skripta" />)
    fireEvent.click(screen.getByRole('button', { name: 'Povećaj' }))
    fireEvent.change(screen.getByRole('slider'), { target: { value: '2' } })
    expect(screen.getByText('Povećanje 130 %.')).toBeTruthy()
  })

  it.each([
    [[{ vrsta: 'constructor' }]],
    [[{ vrsta: 'linearna', parametri: { a: 'alert(1)' } }]],
    [[{ vrsta: 'linearna', parametri: { z: 1 } }]],
    [[{ vrsta: 'linearna', parametri: { a: { vrijednost: 1, min: 3, max: -3, korak: 1 } } }]],
    [[]],
  ])('odbija neispravne podatke %#', (funkcije) => {
    render(<GrafSKlizacima funkcije={funkcije} />)
    expect(screen.getByRole('alert')).toBeTruthy()
  })
})

describe('nalazi pregleda', () => {
  const b = (o) => [{ vrsta: 'linearna', parametri: { b: o } }]

  it('odbija početnu vrijednost koja nije na koraku klizača', () => {
    render(<GrafSKlizacima funkcije={b({ vrijednost: 1, min: 0.3, max: 3, korak: 0.5 })} nacin="skripta" />)
    expect(screen.getByRole('alert').textContent).toContain('koraku')
  })

  it.each([
    [{ b: 200 }],
    [{ b: { vrijednost: 1, min: 1, max: 200, korak: 1 } }],
  ])('odbija raspon s previše asimptota: %o', (parametri) => {
    render(<GrafSKlizacima funkcije={[{ vrsta: 'tangens', parametri }]} nacin="skripta" />)
    expect(screen.getByRole('alert').textContent).toContain('asimptota')
  })

  it('piše π/3 ili ≈, ne zaokruženo uz „=”', () => {
    const c = { vrijednost: Math.PI / 3, min: 0, max: Math.PI, korak: Math.PI / 6 }
    const { unmount } = render(<GrafSKlizacima funkcije={[{ vrsta: 'sinus', parametri: { c } }]} nacin="skripta" />)
    expect(document.querySelector('[data-formula]').textContent).toBe('f(x) = sin(x + π/3)')
    expect(screen.getByText('c = π/3')).toBeTruthy()
    unmount()
    render(<GrafSKlizacima funkcije={[{ vrsta: 'eksponencijalna', parametri: { a: Math.E } }]} nacin="skripta" />)
    expect(document.querySelector('[data-formula]').textContent).toContain('f(x) ≈')
  })

  it('nedefinirana baza u ispitu daje neutralnu poruku', () => {
    render(<GrafSKlizacima funkcije={[{ vrsta: 'logaritamska', parametri: { a: 1 } }]} />)
    expect(screen.getByRole('status').textContent).toBe('Graf se za ove vrijednosti ne može nacrtati.')
  })

  it('iscrtava se na poslužitelju', () => {
    const html = renderToString(<GrafSKlizacima funkcije={b({ vrijednost: 1, min: 0, max: 3, korak: 1 })} nacin="skripta" />)
    expect(html).toContain('<svg')
    expect(renderToString(<GrafSKlizacima funkcije={b(1)} />)).not.toContain('type="range"')
  })
})

describe('previše perioda', () => {
  it.each([
    [{ b: 1000 }],
    [{ b: { vrijednost: 1, min: 1, max: 100, korak: 1 } }],
  ])('daje jasnu grešku: %o', (parametri) => {
    render(<GrafSKlizacima funkcije={[{ vrsta: 'sinus', parametri }]} nacin="skripta" />)
    expect(screen.getByRole('alert').textContent).toContain('perioda')
  })
})
