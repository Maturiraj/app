export const NAJVECE = 5
export const POCETNI = Object.freeze({ s: 1, x: 0, y: 0, r: 0 })

const stegni = (v, a, b) => Math.min(b, Math.max(a, v))

// Povećani crtež smije se pomaknuti samo toliko da rub ne prijeđe sredinu praznine.
export function ogranici({ s, x, y, r }, sirina, visina) {
  const povecanje = stegni(s, 1, NAJVECE)
  const gx = (sirina * (povecanje - 1)) / 2
  const gy = (visina * (povecanje - 1)) / 2
  return { s: povecanje, x: stegni(x, -gx, gx) || 0, y: stegni(y, -gy, gy) || 0, r }
}

// Točka (px, py), mjerena od sredine okvira, ostaje pod prstom ili mišem.
export function povecaj(stanje, faktor, sirina, visina, px = 0, py = 0) {
  const s = stegni(stanje.s * faktor, 1, NAJVECE)
  const omjer = s / stanje.s
  return ogranici({ s, x: px - (px - stanje.x) * omjer, y: py - (py - stanje.y) * omjer, r: stanje.r }, sirina, visina)
}
