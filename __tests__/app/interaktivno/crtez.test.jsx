/**
 * @vitest-environment happy-dom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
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

  it('tipkovnica ističe dio', () => {
    render(<InteraktivniCrtez svg={SVG} />)
    fireEvent.keyDown(screen.getByRole('button', { name: 'Os x' }), { key: 'Enter' })
    expect(screen.getByText('Odabrano: Os x.')).toBeTruthy()
  })

  it.each([
    ['objašnjenja', SVG, OBJ],
    ['title', '<svg viewBox="0 0 9 9"><title>Rješenje B</title></svg>'],
    ['desc u grupi', '<svg viewBox="0 0 9 9"><g><desc>Rješenje B</desc></g></svg>'],
  ])('ispit odbija: %s', (_, svg, objasnjenja) => {
    const { container } = render(<InteraktivniCrtez svg={svg} objasnjenja={objasnjenja} />)
    expect(screen.getByRole('alert')).toBeTruthy()
    expect(container.innerHTML).not.toMatch(/Rješenje|apscisa/)
  })

  it('oznake novog crteža ne nasljeđuju stari transform', () => {
    const s = (t) => `<svg viewBox="0 0 9 9"><text ${t}>a</text></svg>`
    const { rerender } = render(<InteraktivniCrtez svg={s('transform="translate(1 1)"')} />)
    for (const t of ['transform="translate(2 2)"', '', 'transform="translate(3 3)"']) {
      fireEvent.click(screen.getByRole('button', { name: 'Okreni' }))
      rerender(<InteraktivniCrtez svg={s(t)} />)
      expect(platno().querySelector('text').getAttribute('transform')).toBe(t ? t.slice(11, -1) : null)
    }
  })

  it('izvodi viewBox iz width i height, a ugniježđeni svg ne dira', () => {
    render(<InteraktivniCrtez svg={'<svg width="200px" height="100"><svg width="20" height="10"/></svg>'} />)
    const [vanjski, unutarnji] = platno().querySelectorAll('svg')
    expect(vanjski.getAttribute('viewBox')).toBe('0 0 200 100')
    expect(vanjski.hasAttribute('width')).toBe(false)
    expect(unutarnji.getAttribute('width')).toBe('20')
    expect(unutarnji.getAttribute('height')).toBe('10')
    expect(unutarnji.hasAttribute('role')).toBe(false)
  })

  it('klik čitača zaslona odabire dio', () => {
    render(<InteraktivniCrtez svg={SVG} />)
    const dio = screen.getByRole('button', { name: 'Os x' })
    fireEvent.click(dio)
    expect(dio.getAttribute('aria-pressed')).toBe('true')
  })

  it.each([50, 350])('dodir odabire jednom i kad klik stigne %i ms nakon pointerup', async (ms) => {
    render(<InteraktivniCrtez svg={SVG} />)
    const dio = screen.getByRole('button', { name: 'Os x' })
    fireEvent.pointerDown(dio, { pointerId: 1, button: 0 })
    fireEvent.pointerUp(dio, { pointerId: 1, button: 0 })
    await new Promise((r) => setTimeout(r, ms))
    fireEvent.click(dio, { detail: 1 })
    expect(dio.getAttribute('aria-pressed')).toBe('true')
  })

  it('klik iza povlačenja ne odabire dio', () => {
    render(<InteraktivniCrtez svg={SVG} />)
    const dio = screen.getByRole('button', { name: 'Os x' })
    fireEvent.pointerDown(dio, { pointerId: 1, button: 0, clientX: 0, clientY: 0 })
    fireEvent.pointerMove(dio, { pointerId: 1, buttons: 1, clientX: 40, clientY: 0 })
    fireEvent.pointerUp(dio, { pointerId: 1, button: 0 })
    fireEvent.click(dio, { detail: 1 })
    expect(dio.getAttribute('aria-pressed')).toBe('false')
  })

  it.each([0, 1])('nakon puštanja izvan okvira sljedeći klik (detail %i) vrijedi', (detail) => {
    render(<InteraktivniCrtez svg={SVG} />)
    const dio = screen.getByRole('button', { name: 'Os x' })
    fireEvent.pointerDown(dio, { pointerId: 1, button: 0, clientX: 0, clientY: 0 })
    fireEvent.pointerMove(dio, { pointerId: 1, buttons: 1, clientX: 40, clientY: 0 })
    fireEvent.pointerUp(document.body, { pointerId: 1, button: 0 })
    fireEvent.click(dio, { detail })
    expect(dio.getAttribute('aria-pressed')).toBe('true')
  })

  it.each([1, 2])('tipka miša %i ne odabire dio', (button) => {
    render(<InteraktivniCrtez svg={SVG} />)
    const dio = screen.getByRole('button', { name: 'Os x' })
    fireEvent.pointerDown(dio, { pointerId: 1, button })
    fireEvent.pointerUp(dio, { pointerId: 1, button })
    expect(dio.getAttribute('aria-pressed')).toBe('false')
  })

  it('svg={null} uz children crta children', () => {
    render(<InteraktivniCrtez svg={null}><svg viewBox="0 0 1 1" data-testid="gotov" /></InteraktivniCrtez>)
    expect(screen.getByTestId('gotov')).toBeTruthy()
  })

  it('skripta pokazuje objašnjenje nakon dodira', () => {
    render(<InteraktivniCrtez svg={SVG} nacin="skripta" objasnjenja={OBJ} />)
    const dio = screen.getByRole('button', { name: 'Os x' })
    fireEvent.pointerDown(dio, { pointerId: 1, clientX: 5, clientY: 5 })
    fireEvent.pointerUp(dio, { pointerId: 1, clientX: 5, clientY: 5 })
    fireEvent.click(dio, { detail: 1 })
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

describe('dodir u sredinu zatvorenog dijela', () => {
  const g = (id, naziv, d, vrsta = 'linija') => `<g id="${id}" data-vrsta="${vrsta}" data-naziv="${naziv}">${d}</g>`
  const svg = '<svg viewBox="0 0 100 100">' +
    g('r', 'Otpornik', '<path d="M0 0H20V10H0Z"/>') +
    g('t', 'Točka', '<circle cx="10" cy="5" r="2"/>', 'točka') +
    g('v', 'Veliki', '<polygon points="0,0 90,0 90,90" fill="red"/>', 'ploha') +
    g('m', 'Mreža', '<path d="M0 0H5V5Z"/>', 'mreža') +
    '</svg>'
  // happy-dom nema mjere ni elementsFromPoint: zadajemo ih po obliku.
  const mjere = (el, a) => { el.getBoundingClientRect = () => ({ width: a, height: a, left: 0, top: 0 }) }
  function priprema() {
    const { container } = render(<InteraktivniCrtez svg={svg} />)
    const unutra = (ime) => screen.getByRole('button', { name: ime }).querySelector('[data-unutra]')
    mjere(container.querySelector('svg'), 100)
    return { container, unutra }
  }
  const tapni = (cilj, ispod) => {
    document.elementsFromPoint = () => ispod
    fireEvent.click(cilj, { detail: 1 })
    delete document.elementsFromPoint
  }
  const odabran = () => screen.queryByText(/^Odabrano:/)?.textContent
  // happy-dom ne nasljeđuje ispunu; preglednik je daje kroz getComputedStyle.
  beforeEach(() => {
    const pravi = window.getComputedStyle.bind(window)
    vi.spyOn(window, 'getComputedStyle').mockImplementation((el, p) => Object.defineProperty(pravi(el, p), 'fill', {
      configurable: true, value: el.closest('[fill]')?.getAttribute('fill') ?? 'rgb(0, 0, 0)',
    }))
  })
  afterEach(() => vi.restoreAllMocks())

  it.each(['text', 'tspan'])('pogođen natpis pobjeđuje manji zatvoreni dio ispod: %s', (ime) => {
    const natpis = ime === 'text' ? '<text x="10" y="20">MMMMMM</text>' : '<text x="10" y="20"><tspan>MMMMMM</tspan></text>'
    render(<InteraktivniCrtez svg={'<svg viewBox="0 0 400 300">' + g('k', 'Kvadrat', '<rect width="50" height="50" fill="none"/>', 'oznaka') + g('n', 'Natpis', natpis, 'oznaka') + '</svg>'} />)
    const dio = (naziv) => screen.getByRole('button', { name: naziv })
    const cilj = dio('Natpis').querySelector(ime)
    mjere(document.querySelector('svg[role="group"]'), 200)
    mjere(cilj, 60)
    mjere(dio('Kvadrat').querySelector('[data-unutra]'), 50)
    tapni(cilj, [dio('Kvadrat').querySelector('[data-unutra]')])
    expect(odabran()).toBe('Odabrano: Natpis.')
  })

  it.each([
    ['fill na elementu', '<rect width="110" height="70" fill="red"/>'],
    ['fill naslijeđen s g', '<g fill="red"><rect width="110" height="70"/></g>'],
    ['fill izostavljen', '<rect width="110" height="70"/>'],
  ])('mali dio unutar obojene plohe manje od 15 %%: %s', (_, oblik) => {
    render(<InteraktivniCrtez svg={'<svg viewBox="0 0 400 300">' + g('p', 'Ploha', oblik, 'ploha') + g('k', 'Krug', '<circle cx="50" cy="30" r="16"/>', 'oznaka') + '</svg>'} />)
    const dio = (ime) => screen.getByRole('button', { name: ime })
    const ploha = dio('Ploha').querySelector('rect:not([data-unutra], [data-pogodak])')
    mjere(document.querySelector('svg[role="group"]'), 100)
    mjere(ploha, 30)
    mjere(dio('Ploha').querySelector('[data-unutra]'), 30)
    mjere(dio('Krug').querySelector('[data-unutra]'), 12)
    tapni(ploha, [dio('Ploha').querySelector('[data-unutra]'), dio('Krug').querySelector('[data-unutra]')])
    expect(odabran()).toBe('Odabrano: Krug.')
    // Izvan kruga ploha ostaje ploha.
    tapni(ploha, [dio('Ploha').querySelector('[data-unutra]')])
    expect(odabran()).toBe('Odabrano: Ploha.')
  })

  it('prazna sredina bira dio, a manji dio unutar njega ima prednost', () => {
    const { container, unutra } = priprema()
    mjere(unutra('Otpornik'), 20)
    mjere(unutra('Točka'), 4)
    tapni(container.querySelector('svg'), [unutra('Otpornik')])
    expect(odabran()).toBe('Odabrano: Otpornik.')
    tapni(container.querySelector('svg'), [unutra('Otpornik'), unutra('Točka')])
    expect(odabran()).toBe('Odabrano: Točka.')
  })

  it('crta drugog dijela ne gubi dodir, a velika obojena ploha ispod daje prednost malom', () => {
    const { unutra } = priprema()
    mjere(unutra('Otpornik'), 20)
    const tocka = screen.getByRole('button', { name: 'Točka' }).querySelector('[data-pogodak]')
    tapni(tocka, [unutra('Otpornik')])
    expect(odabran()).toBe('Odabrano: Točka.')
    const ploha = screen.getByRole('button', { name: 'Veliki' }).querySelector('polygon:not([data-unutra], [data-pogodak])')
    mjere(ploha, 90)
    tapni(ploha, [unutra('Otpornik')])
    expect(odabran()).toBe('Odabrano: Otpornik.')
  })

  it('veliki zatvoreni dio i mreža nisu ljepljivi', () => {
    const { container, unutra } = priprema()
    mjere(unutra('Veliki'), 90)
    tapni(container.querySelector('svg'), [unutra('Veliki')])
    expect(odabran()).toBeUndefined()
    expect(screen.getByRole('button', { name: 'Mreža' }).querySelector('[data-unutra]')).toBeNull()
  })

  it('nakon otkazanog dodira sljedeći klik vrijedi', () => {
    render(<InteraktivniCrtez svg={SVG} />)
    const dio = screen.getByRole('button', { name: 'Os x' })
    fireEvent.pointerDown(dio, { pointerId: 1, button: 0, clientX: 0, clientY: 0 })
    fireEvent.pointerMove(dio, { pointerId: 1, buttons: 1, clientX: 40, clientY: 0 })
    fireEvent.pointerCancel(dio, { pointerId: 1 })
    fireEvent.click(dio, { detail: 1 })
    expect(dio.getAttribute('aria-pressed')).toBe('true')
  })
})
