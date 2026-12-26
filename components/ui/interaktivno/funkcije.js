// Zatvoren popis funkcija za graf. Podaci biraju vrstu i brojeve; nikad kod.

export const MINUS = '−'

// Decimalni zarez i pravi znak minus.
export function broj(v) {
  const zaokruzen = Math.round(v * 1000) / 1000
  return String(zaokruzen === 0 ? 0 : zaokruzen).replace('.', ',').replace('-', MINUS)
}

// Zbroj članova [koeficijent, simbol]: preskače nule i jedinice uz simbol.
function zbroj(clanovi) {
  let izlaz = ''
  for (const [k, simbol] of clanovi) {
    if (Math.abs(k) < 1e-9) continue
    const iznos = simbol && Math.abs(Math.abs(k) - 1) < 1e-9 ? '' : broj(Math.abs(k))
    const znak = k < 0 ? (izlaz ? ` ${MINUS} ` : MINUS) : izlaz ? ' + ' : ''
    izlaz += znak + iznos + (iznos && /^[0-9(]/.test(simbol) ? '·' : '') + simbol
  }
  return izlaz || '0'
}
// Cijela baza ide u indeks (log₂); ostale se ispisuju riječima.
const logBaze = (a) => (Number.isInteger(a) ? `log${String(a).replace(/\d/g, (z) => '₀₁₂₃₄₅₆₇₈₉'[z])}` : `log po bazi ${broj(a)} od`)
const unutar = (p) => (Math.abs(p) < 1e-9 ? 'x' : `(x ${p > 0 ? MINUS : '+'} ${broj(Math.abs(p))})`)
const kut = (b, c) => zbroj([[b, 'x'], [c, '']])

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
    zapis: ({ a, k, c, d }) => zbroj([[c, (k === 1 ? `${broj(a)}^x` : `${broj(a)}^(${zbroj([[k, 'x']])})`)], [d, '']]),
    vodoravne: ({ d }) => [d],
  },
  // c · log_a(x − p) + q
  logaritamska: {
    parametri: { a: 2, c: 1, p: 0, q: 0 },
    valjano: ({ a }) => a > 0 && Math.abs(a - 1) > 1e-9,
    f: (x, { a, c, p, q }) => (x > p ? (c * Math.log(x - p)) / Math.log(a) + q : NaN),
    zapis: ({ a, c, p, q }) => zbroj([[c, `${logBaze(a)} ${unutar(p)}`], [q, '']]),
    pocetak: ({ p }) => p,
    prekidi: ({ p }) => [p],
  },
  sinus: trig(Math.sin, 'sin'),
  kosinus: trig(Math.cos, 'cos'),
  tangens: {
    ...trig(Math.tan, 'tg'),
    prekidi: ({ b, c }, od, doo) => {
      if (Math.abs(b) < 1e-9) return []
      const [u, v] = [b * od + c, b * doo + c].sort((m, n) => m - n)
      const izlaz = []
      for (let n = Math.ceil((u - Math.PI / 2) / Math.PI); Math.PI / 2 + n * Math.PI <= v && izlaz.length < 200; n++) {
        izlaz.push((Math.PI / 2 + n * Math.PI - c) / b)
      }
      return izlaz.sort((m, n) => m - n)
    },
  },
  // a · |x − p| + q
  apsolutna: {
    parametri: { a: 1, p: 0, q: 0 },
    f: (x, { a, p, q }) => a * Math.abs(x - p) + q,
    zapis: ({ a, p, q }) => zbroj([[a, `|${unutar(p).replace(/^\(|\)$/g, '')}|`], [q, '']]),
    lomovi: ({ p }) => [p],
  },
  // a / (x − p) + q
  reciprocna: {
    parametri: { a: 1, p: 0, q: 0 },
    f: (x, { a, p, q }) => (x === p ? NaN : a / (x - p) + q),
    zapis: ({ a, p, q }) => zbroj([[Math.sign(a), `${broj(Math.abs(a))}/${unutar(p)}`], [q, '']]),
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
    const n = Math.max(8, Math.ceil((koraka * (desno - lijevo)) / (doo - od)))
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
