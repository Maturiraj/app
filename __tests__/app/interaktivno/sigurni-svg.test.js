import { describe, expect, it } from 'vitest'
import { NesiguranSvg, procitajSvg } from '@/components/ui/interaktivno/sigurni-svg'
import { pripremiCrtez } from '@/components/ui/interaktivno/za-ispit'
import { NAJVECE, POCETNI, ogranici, povecaj } from '@/components/ui/interaktivno/geometrija'

describe('granice i ispit', () => {
  it('dug unos bez zagrada ne blokira', () => {
    const od = performance.now()
    for (const v of ['a'.repeat(160_000), ' '.repeat(160_000)]) procitajSvg(`<svg viewBox="0 0 1 1"><path d="${v}"/></svg>`)
    expect(performance.now() - od).toBeLessThan(2000)
  })

  it('odbija svg bez viewBoxa i mjera', () => {
    expect(() => procitajSvg('<svg width="100%" height="50"/>')).toThrow(NesiguranSvg)
  })

  it('čišćenje za ispit uklanja opise, komentare, objašnjenja i smislene id-eve', () => {
    const svg = '<svg viewBox="0 0 9 9"><!-- rješenje B --><title>rješenje B</title><defs><marker id="rjesenje-B"><desc>rješenje B</desc></marker></defs>' +
      '<g id="tocno" data-vrsta="linija" data-naziv="Pravac &quot;p&quot;"><line marker-end="url(#rjesenje-B)"/></g><text>a &lt; b</text></svg>'
    const props = pripremiCrtez({ svg, objasnjenja: { tocno: 'rješenje B' } })
    expect(Object.keys(props)).toEqual(['svg', 'nacin'])
    expect(props.svg).not.toMatch(/rje|tocno|title|desc/)
    expect(props.svg).toContain('marker-end="url(#d1)"')
    expect(procitajSvg(props.svg).djeca[1].atributi['data-naziv']).toBe('Pravac "p"')
    expect(pripremiCrtez({ svg, nacin: 'skripta' }).svg).toBe(svg)
  })
})

const omot = (sadrzaj) => `<svg viewBox="0 0 10 10">${sadrzaj}</svg>`

describe('sigurni SVG', () => {
  it('čita dijelove, tekst i lokalne poveznice', () => {
    const stablo = procitajSvg(omot(
      '<!-- komentar --><defs><marker id="s" refX="1"><path d="M0 0L1 1"/></marker></defs>' +
      '<g id="os-x" data-vrsta="os" data-naziv="Os x &amp; &#178;"><line x1="0" y1="0" x2="9" y2="0" stroke="var(--text)" marker-end="url(#s)"/></g>' +
      '<text x="1" y="2">a &lt; b</text>'))
    expect(stablo.djeca[1].atributi['data-naziv']).toBe('Os x & ²')
    expect(stablo.djeca[2].djeca).toEqual(['a < b'])
  })

  it.each([
    ['skripta', omot('<script>alert(1)</script>')],
    ['događaj', omot('<rect onclick="x()"/>')],
    ['događaj na korijenu', '<svg onload="x()"></svg>'],
    ['poveznica', omot('<a href="https://example.com"><text>x</text></a>')],
    ['slika', omot('<image href="https://example.com/x.png"/>')],
    ['use', omot('<use href="#a"/>')],
    ['foreignObject', omot('<foreignObject><div/></foreignObject>')],
    ['style element', omot('<style>*{}</style>')],
    ['style atribut', omot('<rect style="fill:red"/>')],
    ['vanjski url', omot('<rect fill="url(https://example.com/x)"/>')],
    ['url s prefiksom', omot('<rect fill="url(#a) url(//example.com)"/>')],
    ['kodiran url', omot('<rect fill="u&#114;l(//example.com)"/>')],
    ['CSS bijeg', omot('<rect fill="u\\72l(//example.com)"/>')],
    ['image-set', omot('<rect fill="image-set(\'x\' 1x)"/>')],
    ['DOCTYPE', '<!DOCTYPE svg [<!ENTITY a "b">]><svg></svg>'],
    ['CDATA', omot('<![CDATA[<script/>]]>')],
    ['nepoznat entitet', omot('<text>&nbsp;</text>')],
    ['krivo zatvoreno', omot('<g></path>')],
    ['nezatvoreno', '<svg><g>'],
    ['dva korijena', '<svg/><svg/>'],
    ['nije svg', '<div></div>'],
    ['ponovljen id', omot('<g id="a"/><g id="a"/>')],
    ['dio bez vrste', omot('<g id="a" data-naziv="A"/>')],
    ['nepoznata vrsta', omot('<g id="a" data-vrsta="rješenje" data-naziv="A"/>')],
    ['prazno', ''],
    ['preveliko', omot('<g/>'.repeat(6000))],
    ['preduboko', omot('<g>'.repeat(60) + '</g>'.repeat(60))],
  ])('odbija: %s', (_, ulaz) => {
    expect(() => procitajSvg(ulaz)).toThrow(NesiguranSvg)
  })

  it('ne zapne na dugom neispravnom ulazu', () => {
    const pocetak = Date.now()
    expect(() => procitajSvg(`<svg ${'a="" '.repeat(5000)}!`)).toThrow(NesiguranSvg)
    expect(Date.now() - pocetak).toBeLessThan(1000)
  })
})

describe('povećanje i pomak', () => {
  it('nepovećan crtež se ne pomiče', () => {
    expect(ogranici({ ...POCETNI, x: 50, y: -50 }, 300, 200)).toEqual(POCETNI)
  })
  it('stane na granicama i drži točku pod prstom', () => {
    expect(povecaj(POCETNI, 100, 300, 200).s).toBe(NAJVECE)
    expect(povecaj(POCETNI, 2, 300, 200, 50, 20)).toEqual({ s: 2, x: -50, y: -20, r: 0 })
    expect(povecaj({ s: 2, x: 150, y: 100, r: 90 }, 0.1, 300, 200)).toEqual({ s: 1, x: 0, y: 0, r: 90 })
  })
})
