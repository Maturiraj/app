/**
 * @vitest-environment happy-dom
 */
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import InteraktivniCrtez from '@/components/ui/interaktivno/InteraktivniCrtez'

afterEach(cleanup)

const SVG = '<svg viewBox="0 0 100 80"><g id="os" data-vrsta="os" data-naziv="Os x"><path d="M0 40H100"/></g><text x="5" y="5">x</text></svg>'
const OBJ = { os: 'Ovo je os apscisa.' }
const okvir = () => screen.getByRole('group', { name: /Tipke:/ })
const platno = () => okvir().firstElementChild

describe('InteraktivniCrtez', () => {
  it('počinje bez ikakve preobrazbe i s izvornim oznakama', () => {
    render(<InteraktivniCrtez svg={SVG} />)
    expect(platno().style.transform).toBe('')
    expect(platno().querySelector('text').hasAttribute('transform')).toBe(false)
  })

  it('tipkovnica ističe dio, a ispit ne pokazuje objašnjenje', () => {
    render(<InteraktivniCrtez svg={SVG} objasnjenja={OBJ} />)
    fireEvent.keyDown(screen.getByRole('button', { name: 'Os x' }), { key: 'Enter' })
    expect(screen.getByText('Odabrano: Os x.')).toBeTruthy()
    expect(screen.queryByText(OBJ.os)).toBeNull()
  })

  it('skripta pokazuje objašnjenje nakon dodira', () => {
    render(<InteraktivniCrtez svg={SVG} nacin="skripta" objasnjenja={OBJ} />)
    const dio = screen.getByRole('button', { name: 'Os x' })
    fireEvent.pointerDown(dio, { pointerId: 1, clientX: 5, clientY: 5 })
    fireEvent.pointerUp(dio, { pointerId: 1, clientX: 5, clientY: 5 })
    expect(screen.getByText(OBJ.os)).toBeTruthy()
  })

  it('gumbi povećavaju, okreću i vraćaju na početak', () => {
    render(<InteraktivniCrtez svg={SVG} />)
    fireEvent.click(screen.getByRole('button', { name: 'Povećaj' }))
    fireEvent.click(screen.getByRole('button', { name: 'Okreni' }))
    expect(platno().style.transform).toContain('scale(1.3) rotate(90deg)')
    fireEvent.click(screen.getByRole('button', { name: 'Vrati na početak' }))
    expect(platno().style.transform).toBe('')
  })

  it('strelice ne otimaju listanje dok crtež nije povećan', () => {
    render(<InteraktivniCrtez svg={SVG} />)
    expect(fireEvent.keyDown(okvir(), { key: 'ArrowDown' })).toBe(true)
    fireEvent.keyDown(okvir(), { key: '+' })
    expect(fireEvent.keyDown(okvir(), { key: 'ArrowDown' })).toBe(false)
  })

  it('pokvaren ulaz ne ulazi u stranicu', () => {
    const { container } = render(<InteraktivniCrtez svg={'<svg><script>alert(1)</script></svg>'} />)
    expect(container.querySelector('script, svg')).toBeNull()
    expect(screen.getByRole('alert')).toBeTruthy()
  })

  it('prima gotov React crtež', () => {
    render(<InteraktivniCrtez><svg viewBox="0 0 10 10"><text transform="rotate(-90 1 1)">y</text></svg></InteraktivniCrtez>)
    fireEvent.click(screen.getByRole('button', { name: 'Povećaj' }))
    expect(platno().querySelector('text').getAttribute('transform')).toBe('rotate(-90 1 1)')
  })

  it('fokus prati oblik dijela, i u ugniježđenoj grupi, bez pravokutnika', () => {
    render(<InteraktivniCrtez svg={'<svg viewBox="0 0 9 9"><g id="k" data-vrsta="oznaka" data-naziv="Kut"><g transform="translate(1 1)"><path d="M0 0L5 5"/></g></g></svg>'} />)
    const obris = screen.getByRole('button', { name: 'Kut' }).querySelector('g > [data-pogodak]')
    expect(obris.getAttribute('d')).toBe('M0 0L5 5')
    const css = readFileSync('components/ui/interaktivno/InteraktivniCrtez.module.css', 'utf8')
    expect(css).toMatch(/\[data-dio\]:focus-visible\)\s*\.pogodak\s*\{[^}]*stroke: var\(--crtez-odabir\)/)
    expect(css).not.toMatch(/\[data-dio\]:focus-visible\)\s*\{[^}]*outline: 3px/)
  })
})
