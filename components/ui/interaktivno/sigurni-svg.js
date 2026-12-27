// Pretvara SVG iz podataka u stablo koje React sam iscrtava. Nema innerHTML-a.
// Dopušteno je samo ono s popisa; sve drugo odbija cijeli crtež, jer bi tiho
// izbacivanje dijela promijenilo izvorni prikaz.

export const VRSTE = ['os', 'mreža', 'krivulja', 'linija', 'točka', 'oznaka', 'ploha']

const ELEMENTI = new Set(['svg', 'g', 'path', 'line', 'polyline', 'polygon', 'rect', 'circle', 'ellipse',
  'text', 'tspan', 'title', 'desc', 'defs', 'marker', 'clipPath', 'pattern'])

const ATRIBUTI = new Set(('id viewBox width height preserveAspectRatio d x y x1 y1 x2 y2 cx cy r rx ry dx dy points transform ' +
  'fill fill-opacity fill-rule stroke stroke-width stroke-opacity stroke-dasharray stroke-dashoffset stroke-linecap ' +
  'stroke-linejoin stroke-miterlimit opacity vector-effect paint-order font-family font-size font-style font-weight ' +
  'letter-spacing text-anchor dominant-baseline text-decoration baseline-shift marker-start marker-mid marker-end ' +
  'markerWidth markerHeight markerUnits refX refY orient clip-path clip-rule clipPathUnits patternUnits ' +
  'patternContentUnits patternTransform pointer-events data-vrsta data-naziv').split(' '))

const FUNKCIJE = new Set(['var', 'url', 'rgb', 'rgba', 'hsl', 'hsla', 'light-dark', 'translate', 'rotate', 'scale', 'matrix', 'skewX', 'skewY'])
const NAJVISE_ZNAKOVA = 500_000
const NAJVISE_CVOROVA = 5000
const NAJVECA_DUBINA = 40
const ID = /^[A-Za-z_][\w.-]*$/

export class NesiguranSvg extends Error {}
const odbij = (razlog) => { throw new NesiguranSvg(razlog) }

const ZNAKOVI = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }
function dekodiraj(tekst) {
  return tekst.replace(/&([^;&]{0,10};)?/g, (_, ime) => {
    if (!ime) odbij('neispravan znak &')
    const e = ime.slice(0, -1)
    if (Object.hasOwn(ZNAKOVI, e)) return ZNAKOVI[e]
    const broj = /^#x[0-9a-f]+$/i.test(e) ? parseInt(e.slice(2), 16) : /^#\d+$/.test(e) ? Number(e.slice(1)) : NaN
    if (!(broj <= 0x10ffff)) odbij('nepoznat entitet')
    return String.fromCodePoint(broj)
  })
}

function provjeriVrijednost(ime, vrijednost) {
  if (ime === 'data-naziv') return
  if (/[\\<]|javascript:|\/\*/i.test(vrijednost)) odbij(`nedopuštena vrijednost u ${ime}`)
  // Ime funkcije čita se unatrag od zagrade: regex bi ovdje bio kvadratan.
  for (let i = vrijednost.indexOf('('); i >= 0; i = vrijednost.indexOf('(', i + 1)) {
    let kraj = i
    while (kraj > 0 && /\s/.test(vrijednost[kraj - 1])) kraj--
    let pocetak = kraj
    while (pocetak > 0 && /[\w-]/.test(vrijednost[pocetak - 1])) pocetak--
    if (!FUNKCIJE.has(vrijednost.slice(pocetak, kraj))) odbij(`nedopuštena funkcija u ${ime}`)
  }
  // url() smije pokazivati samo na dio istog crteža.
  if (/url/i.test(vrijednost) && !/^url\(#[A-Za-z_][\w.-]*\)$/.test(vrijednost)) odbij(`vanjska poveznica u ${ime}`)
}

export function procitajSvg(izvor) {
  if (typeof izvor !== 'string' || !izvor.trim()) odbij('prazan crtež')
  if (izvor.length > NAJVISE_ZNAKOVA) odbij('crtež je prevelik')
  // Komentar, oznaka (vrijednosti atributa smiju sadržavati ">"), tekst.
  const komad = /<!--[\s\S]*?-->|<(\/?)([A-Za-z][\w:-]*)((?:\s+[\w:-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|([^<]+)/y
  const stog = []
  const idjevi = new Set()
  let korijen = null
  let cvorova = 0
  let kraj = 0
  const tekstIzvora = izvor.trim()
  while (kraj < tekstIzvora.length) {
    komad.lastIndex = kraj
    const m = komad.exec(tekstIzvora)
    if (!m) odbij('neispravan zapis')
    kraj = komad.lastIndex
    const [sve, zatvara, ime, atributi, samozatvara, tekst] = m
    if (sve.startsWith('<!--')) continue
    const roditelj = stog.at(-1)
    if (tekst !== undefined) {
      if (roditelj && ['text', 'tspan', 'title', 'desc'].includes(roditelj.ime)) roditelj.djeca.push(dekodiraj(tekst))
      else if (tekst.trim()) odbij('tekst izvan oznake')
      continue
    }
    if (zatvara) {
      if (atributi || samozatvara || roditelj?.ime !== ime) odbij('krivo zatvorena oznaka')
      stog.pop()
      continue
    }
    if (!ELEMENTI.has(ime)) odbij(`nedopušten element ${ime}`)
    if (!roditelj && (korijen || ime !== 'svg')) odbij('crtež mora biti jedan element svg')
    if (++cvorova > NAJVISE_CVOROVA || stog.length >= NAJVECA_DUBINA) odbij('crtež je presložen')
    const cvor = { ime, atributi: {}, djeca: [] }
    for (const [, naziv, a, b] of atributi.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
      const vrijednost = dekodiraj(a ?? b)
      if (naziv === 'xmlns' && vrijednost === 'http://www.w3.org/2000/svg') continue
      if (!ATRIBUTI.has(naziv)) odbij(`nedopušten atribut ${naziv}`)
      if (Object.hasOwn(cvor.atributi, naziv)) odbij(`dvaput zadan atribut ${naziv}`)
      provjeriVrijednost(naziv, vrijednost)
      cvor.atributi[naziv] = vrijednost
    }
    const { id, 'data-vrsta': vrsta, 'data-naziv': nazivDijela } = cvor.atributi
    if (id !== undefined) {
      if (!ID.test(id) || idjevi.has(id)) odbij('neispravan ili ponovljen id')
      idjevi.add(id)
    }
    if (vrsta !== undefined || nazivDijela !== undefined) {
      if (ime !== 'g' || !id || !VRSTE.includes(vrsta) || !nazivDijela?.trim()) odbij('dio crteža mora biti g s id-em, vrstom i nazivom')
    }
    if (roditelj) roditelj.djeca.push(cvor)
    else korijen = cvor
    if (!samozatvara) stog.push(cvor)
  }
  if (stog.length || !korijen) odbij('nezatvorena oznaka')
  // Bez viewBoxa crtež se ne može smanjiti na širinu zaslona, pa ga izvodimo.
  if (!korijen.atributi.viewBox) {
    const [w, h] = ['width', 'height'].map((a) => Number(/^\s*(\d+(?:\.\d+)?)(px)?\s*$/.exec(korijen.atributi[a] ?? '')?.[1]))
    if (!(w > 0 && h > 0)) odbij('crtežu treba viewBox ili brojčani width i height')
    korijen.atributi.viewBox = `0 0 ${w} ${h}`
  }
  return korijen
}
