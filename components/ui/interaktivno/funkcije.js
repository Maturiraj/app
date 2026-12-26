// Zatvoren popis funkcija za graf. Podaci biraju vrstu i brojeve; nikad kod.

export const MINUS = '−'

// Decimalni zarez i pravi znak minus.
export function broj(v) {
  const zaokruzen = Math.round(v * 1000) / 1000
  return String(zaokruzen === 0 ? 0 : zaokruzen).replace('.', ',').replace('-', MINUS)
}

const tocnoDecimalno = (v) => Math.abs(v - Math.round(v * 1000) / 1000) < 1e-9
// π/3, 2π, −3π/4; null ako broj nije takav višekratnik.
function piZapis(v) {
  for (const n of [1, 2, 3, 4, 6, 12]) {
    const m = Math.round((v * n) / Math.PI)
    if (m && Math.abs(m) <= 48 && Math.abs(v - (m * Math.PI) / n) < 1e-9) {
      return `${m < 0 ? MINUS : ''}${Math.abs(m) === 1 ? '' : Math.abs(m)}π${n > 1 ? `/${n}` : ''}`
    }
  }
  return null
}
// Uz „=” smije stajati samo točan zapis; inače piše „≈”.
export const tocan = (v) => tocnoDecimalno(v) || piZapis(v) !== null
export const vrijednostZapis = (v) => (tocnoDecimalno(v) ? broj(v) : piZapis(v) ?? broj(v))

// Zapis je niz dijelova: tekst, { eks }, { ind } ili { br, naz } (razlomak).
export const rijeci = (dijelovi) => dijelovi.map((d) => {
  if (typeof d === 'string') return d
  if (d.eks) return ` na ${d.eks}`
  if (d.ind) return ` po bazi ${d.ind} od`
  return `${d.br} kroz (${d.naz})`
}).join('')

// Zbroj članova [koeficijent, ...simbol]: preskače nule i jedinice uz simbol.
function zbroj(clanovi) {
  const izlaz = []
  for (const [k, ...simbol] of clanovi) {
    if (Math.abs(k) < 1e-9) continue
    const prvi = simbol.find((d) => d !== '') ?? ''
    let iznos = prvi && Math.abs(Math.abs(k) - 1) < 1e-9 ? '' : vrijednostZapis(Math.abs(k))
    // (π/3)x, da se ne čita kao π kroz 3x.
    if (prvi && iznos.includes('/')) iznos = `(${iznos})`
    const znak = k < 0 ? (izlaz.length ? ` ${MINUS} ` : MINUS) : izlaz.length ? ' + ' : ''
    // Točka pred brojem, zagradom i imenom funkcije: 2·3^x, −0,5·sin(x), ali 2x.
    const tocka = iznos && typeof prvi === 'string' && /^([0-9(]|sin|cos|tg|log)/.test(prvi) ? '·' : ''
    izlaz.push(znak + iznos + tocka, ...simbol)
  }
  const spojeno = []
  for (const d of izlaz) {
    if (d === '') continue
    if (typeof d === 'string' && typeof spojeno.at(-1) === 'string') spojeno[spojeno.length - 1] += d
    else spojeno.push(d)
  }
  return spojeno.length ? spojeno : ['0']
}
// Cijeli zbroj kao jedan tekst, za izraze bez eksponenata i razlomaka.
const tekst = (clanovi) => zbroj(clanovi).join('')
const unutar = (p) => (Math.abs(p) < 1e-9 ? 'x' : `(x ${p > 0 ? MINUS : '+'} ${vrijednostZapis(Math.abs(p))})`)
const bezZagrada = (p) => unutar(p).replace(/^\(|\)$/g, '')
const kut = (b, c) => tekst([[b, 'x'], [c, '']])

export const NAJVISE_ASIMPTOTA = 200
export const NAJVISE_PERIODA = 50
// Toliko uzoraka po periodu da i najrjeđi dio krivulje ostane gladak.
const PO_PERIODU = 48
const perioda = ({ a, b }, od, doo) => (a ? (Math.abs(b) * (doo - od)) / (2 * Math.PI) : 0)

const trig = (fn, ime) => ({
  parametri: { a: 1, b: 1, c: 0, d: 0 },
  f: (x, { a, b, c, d }) => a * fn(b * x + c) + d,
  zapis: ({ a, b, c, d }) => zbroj([[a, `${ime}(${kut(b, c)})`], [d, '']]),
})

// prekidi: okomite asimptote unutar [od, do]; pocetak: od koje je vrijednosti x definirana.
export const FUNKCIJE = {
  linearna: {
    parametri: { a: 1, b: 0 },
    f: (x, { a, b }) => a * x + b,
    zapis: ({ a, b }) => zbroj([[a, 'x'], [b, '']]),
  },
  kvadratna: {
    parametri: { a: 1, b: 0, c: 0 },
    f: (x, { a, b, c }) => a * x * x + b * x + c,
    zapis: ({ a, b, c }) => zbroj([[a, 'x²'], [b, 'x'], [c, '']]),
  },
  // c · a^(kx) + d
  eksponencijalna: {
    parametri: { a: 2, k: 1, c: 1, d: 0 },
    valjano: ({ a }) => a > 0,
    f: (x, { a, k, c, d }) => c * a ** (k * x) + d,
    zapis: ({ a, k, c, d }) => zbroj([[c, vrijednostZapis(a), { eks: tekst([[k, 'x']]) }], [d, '']]),
    // Konstantna funkcija (a = 1, k = 0 ili c = 0) nema asimptotu.
    vodoravne: ({ a, k, c, d }) => (Math.abs(a - 1) > 1e-9 && k && c ? [d] : []),
  },
  // c · log_a(x − p) + q
  logaritamska: {
    parametri: { a: 2, c: 1, p: 0, q: 0 },
    valjano: ({ a }) => a > 0 && Math.abs(a - 1) > 1e-9,
    f: (x, { a, c, p, q }) => (x > p ? (c * Math.log(x - p)) / Math.log(a) + q : NaN),
    zapis: ({ a, c, p, q }) => zbroj([[c, 'log', { ind: vrijednostZapis(a) }, ` ${unutar(p)}`], [q, '']]),
    pocetak: ({ p }) => p,
    prekidi: ({ c, p }) => (c ? [p] : []),
  },
  sinus: { ...trig(Math.sin, 'sin'), perioda },
  kosinus: { ...trig(Math.cos, 'cos'), perioda },
  tangens: {
    ...trig(Math.tan, 'tg'),
    prekidi: ({ a, b, c }, od, doo) => {
      if (!a || Math.abs(b) < 1e-9) return []
      const [u, v] = [b * od + c, b * doo + c].sort((m, n) => m - n)
      const izlaz = []
      if (v - u > (NAJVISE_ASIMPTOTA + 1) * Math.PI) throw new RangeError('previše asimptota u prozoru')
      for (let n = Math.ceil((u - Math.PI / 2) / Math.PI); Math.PI / 2 + n * Math.PI <= v; n++) {
        izlaz.push((Math.PI / 2 + n * Math.PI - c) / b)
      }
      return izlaz.sort((m, n) => m - n)
    },
  },
  // a · |x − p| + q
  apsolutna: {
    parametri: { a: 1, p: 0, q: 0 },
    f: (x, { a, p, q }) => a * Math.abs(x - p) + q,
    zapis: ({ a, p, q }) => zbroj([[a, `|${bezZagrada(p)}|`], [q, '']]),
    lomovi: ({ p }) => [p],
  },
  // a / (x − p) + q
  reciprocna: {
    parametri: { a: 1, p: 0, q: 0 },
    f: (x, { a, p, q }) => (x === p ? NaN : a / (x - p) + q),
    zapis: ({ a, p, q }) => zbroj([[Math.sign(a), { br: vrijednostZapis(Math.abs(a)), naz: bezZagrada(p) }], [q, '']]),
    prekidi: ({ a, p }) => (a ? [p] : []),
    vodoravne: ({ a, q }) => (a ? [q] : []),
  },
  // a · √(x − p) + q
  korijen: {
    parametri: { a: 1, p: 0, q: 0 },
    f: (x, { a, p, q }) => (x >= p ? a * Math.sqrt(x - p) + q : NaN),
    zapis: ({ a, p, q }) => zbroj([[a, `√${unutar(p)}`], [q, '']]),
    pocetak: ({ p }) => p,
  },
}

export const imaVrstu = (vrsta) => Object.hasOwn(FUNKCIJE, vrsta)

// Dio dužine unutar pojasa [dno, vrh], ili null.
function odrezi([x1, y1], [x2, y2], dno, vrh) {
  let t0 = 0
  let t1 = 1
  if (y1 === y2) return y1 >= dno && y1 <= vrh ? [[x1, y1], [x2, y2]] : null
  const a = (dno - y1) / (y2 - y1)
  const b = (vrh - y1) / (y2 - y1)
  t0 = Math.max(t0, Math.min(a, b))
  t1 = Math.min(t1, Math.max(a, b))
  if (t0 > t1) return null
  const na = (t) => [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t]
  return [t0 === 0 ? [x1, y1] : na(t0), t1 === 1 ? [x2, y2] : na(t1)]
}

/**
 * Grane krivulje unutar prozora, u matematičkim koordinatama. Preko prekida se
 * nikad ne spaja: svaki se interval uzorkuje zasebno, gušće uz rubove.
 */
export function grane(vrsta, p, [od, doo], [dno, vrh], koraka = 400) {
  const def = FUNKCIJE[vrsta]
  if (def.valjano && !def.valjano(p)) return []
  const eps = (doo - od) * 1e-12
  const start = Math.max(od, def.pocetak?.(p) ?? od)
  if (start >= doo) return []
  const brojPerioda = def.perioda?.(p, od, doo) ?? 0
  if (brojPerioda > NAJVISE_PERIODA) throw new RangeError('previše perioda u prozoru')
  const gustoca = Math.max(koraka, Math.ceil(brojPerioda * PO_PERIODU))
  const prekidi = (def.prekidi?.(p, od, doo) ?? []).filter((x) => x >= start && x <= doo)
  const granice = [start, ...prekidi, ...(def.lomovi?.(p) ?? []).filter((x) => x > start && x < doo), doo].sort((a, b) => a - b)
  const izlaz = []
  let grana = []
  const zavrsi = () => { if (grana.length > 1) izlaz.push(grana); grana = [] }
  for (let i = 0; i + 1 < granice.length; i++) {
    const lijevo = granice[i] + (prekidi.includes(granice[i]) ? eps : 0)
    const desno = granice[i + 1] - (prekidi.includes(granice[i + 1]) ? eps : 0)
    if (prekidi.includes(granice[i])) zavrsi()
    if (!(desno > lijevo)) continue
    const n = Math.max(8, Math.ceil((gustoca * (desno - lijevo)) / (doo - od)))
    let prethodna = null
    for (let j = 0; j <= n; j++) {
      const t = (1 - Math.cos((Math.PI * j) / n)) / 2
      const x = j === n ? desno : lijevo + (desno - lijevo) * t
      const y = def.f(x, p)
      const tocka = Number.isFinite(y) ? [x, y] : null
      const dio = prethodna && tocka && odrezi(prethodna, tocka, dno, vrh)
      if (dio) {
        const kraj = grana.at(-1)
        if (!kraj || kraj[0] !== dio[0][0] || kraj[1] !== dio[0][1]) { zavrsi(); grana.push(dio[0]) }
        grana.push(dio[1])
      } else if (prethodna) zavrsi()
      prethodna = tocka
    }
  }
  zavrsi()
  return izlaz
}
