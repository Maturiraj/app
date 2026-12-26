// Za poslužitelj: priprema crtež prije slanja u preglednik. U ispitu uklanja
// objašnjenja, title, desc i komentare, a sve id-eve zamjenjuje neutralnima.
// Naziv dijela (data-naziv) i vidljivi tekst ostaju, pa ne smiju otkrivati odgovor.
import { procitajSvg } from './sigurni-svg'

const bijeg = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const skriven = (d) => typeof d !== 'string' && (d.ime === 'title' || d.ime === 'desc')

export function ocistiZaIspit(svg) {
  const stablo = procitajSvg(svg)
  const idjevi = new Map()
  const popisi = (c) => {
    if (typeof c === 'string' || skriven(c)) return
    if (c.atributi.id !== undefined) idjevi.set(c.atributi.id, `d${idjevi.size + 1}`)
    c.djeca.forEach(popisi)
  }
  popisi(stablo)
  const zapisi = (c) => {
    if (typeof c === 'string') return bijeg(c)
    const atributi = Object.entries(c.atributi).map(([ime, v]) => {
      let novo = v
      if (ime === 'id') novo = idjevi.get(v)
      else if (ime !== 'data-naziv') novo = v.replace(/^url\(#(.+)\)$/, (_, id) => `url(#${idjevi.get(id) ?? 'nema'})`)
      return ` ${ime}="${bijeg(novo)}"`
    }).join('')
    return `<${c.ime}${atributi}>${c.djeca.filter((d) => !skriven(d)).map(zapisi).join('')}</${c.ime}>`
  }
  return zapisi(stablo)
}

// Props za InteraktivniCrtez. Sve što nije izričito 'skripta' smatra se ispitom.
export function pripremiCrtez({ svg, objasnjenja, nacin }) {
  if (nacin === 'skripta') return { svg, nacin, objasnjenja }
  return { svg: ocistiZaIspit(svg), nacin: 'ispit' }
}
