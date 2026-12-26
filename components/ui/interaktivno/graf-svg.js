// Iz opisa funkcija slaže SVG s dijelovima koji se mogu dodirnuti.
import { FUNKCIJE, broj, grane } from './funkcije'

export const SIRINA = 400
export const VISINA = 320
const RUB = 18
const BOJE = ['blue', 'green', 'red', 'gold']

const siguran = (t) => String(t).replace(/[&<>"']/g, (z) => `&#${z.charCodeAt(0)};`)

export function korakOsi(raspon) {
  const grubo = raspon / 10
  const red = 10 ** Math.floor(Math.log10(grubo))
  return [1, 2, 5, 10].find((m) => m * red >= grubo) * red
}

function podjele(od, doo, korak) {
  const izlaz = []
  for (let n = Math.ceil(od / korak - 1e-9); n * korak <= doo + korak * 1e-9 && izlaz.length < 100; n++) izlaz.push({ n, v: n * korak })
  return izlaz
}

function oznakaPi(n) {
  const znak = n < 0 ? '−' : ''
  const m = Math.abs(n)
  if (m % 2 === 0) return `${znak}${m === 2 ? '' : m / 2}π`
  return `${znak}${m === 1 ? '' : m}π/2`
}

export function grafSvg({ funkcije, x, y, piOs = false, asimptote = false }) {
  const ys = podjele(y[0], y[1], korakOsi(y[1] - y[0]))
  // Kad os y stoji blizu lijevog ruba, rub se širi prema najduljoj oznaci.
  const sirinaOznake = Math.max(0, ...ys.filter(({ n }) => n).map(({ v }) => broj(v).length)) * 7.5 + 9
  const udio = (Math.min(x[1], Math.max(x[0], 0)) - x[0]) / (x[1] - x[0])
  const L = udio < 1 ? Math.min(120, Math.max(RUB, Math.ceil((sirinaOznake - udio * (SIRINA - RUB)) / (1 - udio)))) : RUB
  const X = (v) => L + ((v - x[0]) / (x[1] - x[0])) * (SIRINA - L - RUB)
  const Y = (v) => VISINA - RUB - ((v - y[0]) / (y[1] - y[0])) * (VISINA - 2 * RUB)
  const f2 = (v) => Math.round(v * 100) / 100
  const put = (d, boja, debljina, crtkano = '') =>
    `<path d="${d}" fill="none" stroke="var(--${boja})" stroke-width="${debljina}" stroke-linecap="round" stroke-linejoin="round"${crtkano && ` stroke-dasharray="${crtkano}"`}/>`
  const slovo = (t, px, py, boja = 'text', vel = 13, sidro = 'middle') =>
    `<text x="${f2(px)}" y="${f2(py)}" font-size="${vel}" text-anchor="${sidro}" fill="var(--${boja})">${siguran(t)}</text>`
  const podjela = (t, px, py, sidro) => slovo(t, px, py, 'muted', 12, sidro)
    .replace('<text ', '<text stroke="var(--bg)" stroke-width="4" stroke-linejoin="round" paint-order="stroke" pointer-events="none" ')
  const dio = (id, vrsta, naziv, sadrzaj) => `<g id="${id}" data-vrsta="${vrsta}" data-naziv="${siguran(naziv)}">${sadrzaj}</g>`

  const xs = podjele(x[0], x[1], piOs ? (Math.PI / 2) * Math.max(1, Math.ceil((x[1] - x[0]) / (6 * Math.PI))) : korakOsi(x[1] - x[0]))
  // Os stoji na nuli, a ako nula nije u prozoru, uz rub.
  const x0 = X(Math.min(x[1], Math.max(x[0], 0)))
  const y0 = Y(Math.min(y[1], Math.max(y[0], 0)))

  const mreza = xs.map(({ v }) => `M${f2(X(v))} ${RUB}V${VISINA - RUB}`).join('') + ys.map(({ v }) => `M${L} ${f2(Y(v))}H${SIRINA - RUB}`).join('')
  let svg = `<svg viewBox="0 0 ${SIRINA} ${VISINA}">`
  svg += dio('mreza', 'mreža', 'Mreža', put(mreza, 'bdr-hi', 1))
  svg += dio('os-x', 'os', 'Os x', put(`M${L - 6} ${f2(y0)}H${SIRINA - 6}M${SIRINA - 13} ${f2(y0 - 4)}L${SIRINA - 6} ${f2(y0)}L${SIRINA - 13} ${f2(y0 + 4)}`, 'text', 1.6))
  svg += dio('os-y', 'os', 'Os y', put(`M${f2(x0)} ${VISINA - RUB + 6}V6M${f2(x0 - 4)} 13L${f2(x0)} 6L${f2(x0 + 4)} 13`, 'text', 1.6))
  svg += slovo('x', SIRINA - 8, y0 - 8) + slovo('y', x0 + 10, 14)

  funkcije.forEach(({ vrsta, naziv, ime, parametri }, i) => {
    const boja = BOJE[i % BOJE.length]
    const def = FUNKCIJE[vrsta]
    if (asimptote && (!def.valjano || def.valjano(parametri))) {
      const d = (def.prekidi?.(parametri, x[0], x[1]) ?? []).filter((v) => v >= x[0] && v <= x[1]).map((v) => `M${f2(X(v))} ${RUB}V${VISINA - RUB}`).join('') +
        (def.vodoravne?.(parametri) ?? []).filter((v) => v >= y[0] && v <= y[1]).map((v) => `M${L} ${f2(Y(v))}H${SIRINA - RUB}`).join('')
      if (d) svg += dio(`asimptote-${i}`, 'linija', `Asimptote grafa ${ime}`, put(d, 'muted', 1.4, '6 5'))
    }
    const dijelovi = grane(vrsta, parametri, x, y)
    const d = dijelovi.map((g) => 'M' + g.map(([u, v]) => `${f2(X(u))} ${f2(Y(v))}`).join('L')).join('')
    if (!d) return
    const [u, v] = dijelovi.at(-1).at(-1)
    svg += dio(`f-${i}`, 'krivulja', naziv, put(d, boja, 2.6, i % 2 ? '9 5' : '') + slovo(ime, Math.min(X(u), SIRINA - 14) - 6, Math.max(Y(v), 24) - 7, boja, 15))
  })
  // Brojevi idu zadnji, s podlogom boje pozadine, da ih krivulja i osi ne prekriju.
  for (const { n, v } of xs) if (n) svg += podjela(piOs ? oznakaPi(Math.round(v / (Math.PI / 2))) : broj(v), X(v), y0 + 15, 'middle')
  for (const { n, v } of ys) if (n) svg += podjela(broj(v), x0 - 6, Y(v) + 4, 'end')
  return `${svg}</svg>`
}
