import { describe, expect, it } from 'vitest'
import { FUNKCIJE, broj, grane, rijeci, tocan, vrijednostZapis } from '@/components/ui/interaktivno/funkcije'
import { grafSvg, korakOsi } from '@/components/ui/interaktivno/graf-svg'
import { procitajSvg } from '@/components/ui/interaktivno/sigurni-svg'

const X = [-6, 6]
const Y = [-5, 5]
const p = (vrsta, zadani = {}) => ({ ...FUNKCIJE[vrsta].parametri, ...zadani })

describe('funkcije', () => {
  it.each([
    ['linearna', { a: 2, b: -1 }, 3, 5],
    ['kvadratna', { a: 1, b: -4, c: 3 }, 2, -1],
    ['eksponencijalna', { a: 2, d: 1 }, 3, 9],
    ['logaritamska', { a: 10 }, 100, 2],
    ['sinus', { a: 2 }, Math.PI / 2, 2],
    ['kosinus', {}, Math.PI, -1],
    ['tangens', {}, Math.PI / 4, 1],
    ['apsolutna', { p: 2, q: 1 }, -1, 4],
    ['reciprocna', { a: 4, p: 1 }, 3, 2],
    ['korijen', { p: 1 }, 10, 3],
  ])('%s daje poznatu vrijednost', (vrsta, zadani, x, y) => {
    expect(FUNKCIJE[vrsta].f(x, p(vrsta, zadani))).toBeCloseTo(y, 10)
  })

  it.each(Object.keys(FUNKCIJE))('%s: točke leže na krivulji i u prozoru', (vrsta) => {
    const par = p(vrsta)
    const g = grane(vrsta, par, X, Y)
    expect(g.length).toBeGreaterThan(0)
    for (const [x, y] of g.flat()) {
      expect(y).toBeGreaterThanOrEqual(Y[0] - 1e-9)
      expect(y).toBeLessThanOrEqual(Y[1] + 1e-9)
      // Rubne točke su presjeci s prozorom (linearno između dva bliska uzorka).
      if (y > Y[0] + 1e-6 && y < Y[1] - 1e-6) expect(Math.abs(FUNKCIJE[vrsta].f(x, par) - y)).toBeLessThan(1e-6)
    }
  })

  it.each([
    ['reciprocna', {}, 2],
    ['tangens', {}, 5],
  ])('%s: grane se ne spajaju preko asimptote', (vrsta, zadani, broj_) => {
    const par = p(vrsta, zadani)
    const g = grane(vrsta, par, X, Y)
    expect(g).toHaveLength(broj_)
    const prekidi = FUNKCIJE[vrsta].prekidi(par, ...X)
    for (const grana of g) for (const a of prekidi) expect(grana[0][0] < a && grana.at(-1)[0] > a).toBe(false)
  })

  it('logaritam i korijen počinju na rubu domene', () => {
    const log = grane('logaritamska', p('logaritamska', { p: 1 }), X, Y)
    expect(log).toHaveLength(1)
    expect(log[0][0][0]).toBeGreaterThan(1)
    expect(log[0][0][1]).toBeCloseTo(Y[0], 6)
    expect(grane('korijen', p('korijen', { p: 1 }), X, Y)[0][0]).toEqual([1, 0])
  })

  it('neispravna baza i prazan prozor ne daju krivulju', () => {
    expect(grane('logaritamska', p('logaritamska', { a: 1 }), X, Y)).toEqual([])
    expect(grane('eksponencijalna', p('eksponencijalna', { a: -2 }), X, Y)).toEqual([])
    expect(grane('korijen', p('korijen', { p: 20 }), X, Y)).toEqual([])
  })

  it('zapis ima decimalni zarez i ispravne predznake', () => {
    expect(broj(-0.5)).toBe('−0,5')
    expect(broj(0.1 + 0.2)).toBe('0,3')
    const zapis = (vrsta, par) => rijeci(FUNKCIJE[vrsta].zapis(p(vrsta, par)))
    expect(zapis('kvadratna', { a: -1, b: 2.5, c: -3 })).toBe('−x² + 2,5x − 3')
    expect(zapis('linearna', { a: 0, b: 0 })).toBe('0')
    expect(zapis('apsolutna', { p: -2 })).toBe('|x + 2|')
    expect(zapis('sinus', { a: -0.5, b: 0.5 })).toBe('−0,5·sin(0,5x)')
    expect(zapis('eksponencijalna', { c: 3, d: -1 })).toBe('3·2 na x − 1')
    expect(FUNKCIJE.eksponencijalna.zapis(p('eksponencijalna'))).toEqual(['2', { eks: 'x' }])
    expect(zapis('logaritamska', { a: 1.2 })).toBe('log po bazi 1,2 od x')
    expect(FUNKCIJE.logaritamska.zapis(p('logaritamska', { p: 1 }))).toEqual(['log', { ind: '2' }, ' (x − 1)'])
    expect(zapis('reciprocna', { a: -4, p: 1, q: 2 })).toBe('−4 kroz (x − 1) + 2')
    expect(FUNKCIJE.reciprocna.zapis(p('reciprocna', { a: 2, p: 1 }))).toEqual([{ br: '2', naz: 'x − 1' }])
    expect(korakOsi(12)).toBe(2)
  })

  it('SVG grafa prolazi provjeru i ne propušta naziv kao oznaku', () => {
    const svg = grafSvg({ funkcije: [{ vrsta: 'tangens', ime: 'f', naziv: '"/><script>', parametri: p('tangens') }], x: X, y: Y, piOs: true, asimptote: true })
    expect(() => procitajSvg(svg)).not.toThrow()
    expect(svg).not.toContain('<script')
    expect(svg).toContain('π/2')
  })

  it('brojevi na osima crtaju se iznad krivulje, s podlogom', () => {
    const svg = grafSvg({ funkcije: [{ vrsta: 'linearna', ime: 'f', naziv: 'f', parametri: p('linearna') }], x: X, y: Y })
    expect(svg.indexOf('stroke="var(--bg)"')).toBeGreaterThan(svg.indexOf('id="f-0"'))
    expect(() => procitajSvg(svg)).not.toThrow()
  })
})

describe('nalazi pregleda grafa', () => {
  const asimptote = (vrsta, par) => [
    ...(FUNKCIJE[vrsta].prekidi?.(p(vrsta, par), -6, 6) ?? []),
    ...(FUNKCIJE[vrsta].vodoravne?.(p(vrsta, par)) ?? []),
  ]

  it.each([
    ['eksponencijalna', { a: 1 }], ['eksponencijalna', { k: 0 }], ['eksponencijalna', { c: 0 }],
    ['tangens', { a: 0 }], ['logaritamska', { c: 0 }],
  ])('konstantna funkcija nema asimptote: %s %o', (vrsta, par) => {
    expect(asimptote(vrsta, par)).toEqual([])
  })

  it('konstantni logaritam i dalje poštuje domenu', () => {
    const g = grane('logaritamska', p('logaritamska', { c: 0, p: 1, q: 2 }), X, Y)
    expect(g).toHaveLength(1)
    expect(g[0][0][0]).toBeGreaterThanOrEqual(1)
    expect(g[0].every(([, y]) => y === 2)).toBe(true)
  })

  it('zaokruženu vrijednost ne piše kao točnu', () => {
    expect(vrijednostZapis(Math.PI / 3)).toBe('π/3')
    expect(vrijednostZapis(-3 * Math.PI / 4)).toBe('−3π/4')
    expect(tocan(Math.PI / 3)).toBe(true)
    expect(tocan(1.047)).toBe(true)
    expect(tocan(Math.E)).toBe(false)
    expect(rijeci(FUNKCIJE.sinus.zapis(p('sinus', { b: Math.PI / 3, c: Math.PI / 3 })))).toBe('sin((π/3)x + π/3)')
  })

  it('previše asimptota odbija umjesto da spoji grane', () => {
    expect(() => grane('tangens', p('tangens', { b: 200 }), X, Y)).toThrow(RangeError)
  })

  it.each([[[0, 10], [0, 1000]], [[0, 10], [-25000, 0]], [[-1, 9], [0, 1000]]])('oznake osi y stanu u crtež (x %o, y %o)', (x, y) => {
    const svg = grafSvg({ funkcije: [{ vrsta: 'linearna', ime: 'f', naziv: 'f', parametri: p('linearna') }], x, y })
    const oznake = [...svg.matchAll(/<text [^>]*x="([\d.-]+)"[^>]*text-anchor="end"[^>]*>([^<]+)</g)]
    expect(oznake.length).toBeGreaterThan(0)
    for (const [, desno, t] of oznake) expect(Number(desno) - t.replace(/&#\d+;/g, '-').length * 7).toBeGreaterThanOrEqual(0)
  })
})

describe('gusti sinus i kosinus', () => {
  it.each(['sinus', 'kosinus'])('%s: uzorci prate broj perioda', (vrsta) => {
    const b = 25
    const [g] = grane(vrsta, p(vrsta, { b }), [-6, 6], [-2, 2])
    const korak = Math.max(...g.slice(1).map(([x], i) => x - g[i][0]))
    expect((2 * Math.PI) / b / korak).toBeGreaterThan(20)
  })

  it('iznad granice odbija', () => {
    expect(() => grane('sinus', p('sinus', { b: 1000 }), X, Y)).toThrow(RangeError)
    expect(() => grane('sinus', p('sinus', { a: 0, b: 1000 }), X, Y)).not.toThrow()
  })
})
