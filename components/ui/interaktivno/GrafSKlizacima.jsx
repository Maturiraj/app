'use client'

import { useMemo, useState } from 'react'
import InteraktivniCrtez from './InteraktivniCrtez'
import { FUNKCIJE, broj, imaVrstu } from './funkcije'
import { grafSvg } from './graf-svg'
import stil from './GrafSKlizacima.module.css'

const IMENA = ['f', 'g', 'h', 'i']
const jeBroj = Number.isFinite
const jeRaspon = (r) => Array.isArray(r) && r.length === 2 && r.every(jeBroj) && r[0] < r[1] && r[1] - r[0] < 1e6

// Parametar je broj ili { vrijednost, min, max, korak }. Sve drugo se odbija.
function pripremi(funkcije) {
  if (!Array.isArray(funkcije) || !funkcije.length || funkcije.length > IMENA.length) return null
  const izlaz = []
  for (const [i, opis] of funkcije.entries()) {
    if (!imaVrstu(opis?.vrsta)) return null
    const def = FUNKCIJE[opis.vrsta]
    const parametri = {}
    const klizaci = []
    for (const [kljuc, zadano] of Object.entries(def.parametri)) {
      const p = opis.parametri?.[kljuc] ?? zadano
      if (jeBroj(p)) { parametri[kljuc] = p; continue }
      if (![p?.vrijednost, p?.min, p?.max, p?.korak].every(jeBroj) || !(p.min < p.max) || !(p.korak > 0) || p.vrijednost < p.min || p.vrijednost > p.max) return null
      parametri[kljuc] = p.vrijednost
      klizaci.push({ kljuc, min: p.min, max: p.max, korak: p.korak })
    }
    if (Object.keys(opis.parametri ?? {}).some((k) => !Object.hasOwn(def.parametri, k))) return null
    const ime = IMENA[i]
    izlaz.push({ vrsta: opis.vrsta, ime, naziv: String(opis.naziv ?? `Graf funkcije ${ime}`), parametri, klizaci })
  }
  return izlaz
}

/**
 * Graf funkcija iz zatvorenog popisa, s klizačima.
 *
 * funkcije  [{ vrsta, naziv?, parametri: { a: 2, b: { vrijednost, min, max, korak } } }]
 * x, y      prozor [od, do]
 * piOs      os x u višekratnicima π/2
 * nacin     'ispit' (zadano): bez klizača, formule i asimptota; 'skripta': sve
 * klizaciUIspitu, asimptote   samo ako zadatak to izričito dopušta
 *
 * Parametri su vidljivi u pregledniku. Ako se u ispitu pita zapis funkcije ili
 * koeficijent, ne upotrebljavaj ovu komponentu, nego gotov SVG u InteraktivniCrtez.
 */
export default function GrafSKlizacima({ funkcije, x = [-6, 6], y = [-5, 5], piOs = false, nacin = 'ispit', klizaciUIspitu = false, asimptote, opis = 'Graf funkcije' }) {
  const [pomaci, setPomaci] = useState({})
  const [prije, setPrije] = useState(funkcije)
  const pripremljene = useMemo(() => pripremi(funkcije), [funkcije])
  const otisak = JSON.stringify([funkcije, x, y])

  // Novi zadatak počinje od svojih vrijednosti (isti podaci u novom objektu ne brišu pomake).
  if (prije !== funkcije) {
    setPrije(funkcije)
    if (JSON.stringify(prije) !== JSON.stringify(funkcije)) setPomaci({})
  }

  if (!pripremljene || !jeRaspon(x) || !jeRaspon(y)) return <p className={stil.napomena} role="alert">Graf se ne može prikazati.</p>

  const skripta = nacin === 'skripta'
  const klizaci = skripta || klizaciUIspitu === true
  const trenutne = pripremljene.map((f, i) => ({
    ...f,
    parametri: Object.fromEntries(Object.entries(f.parametri).map(([k, v]) => [k, klizaci ? pomaci[`${i}.${k}`] ?? v : v])),
  }))
  const svg = grafSvg({ funkcije: trenutne, x, y, piOs, asimptote: asimptote ?? skripta })

  return (
    <div className={stil.graf}>
      <InteraktivniCrtez svg={svg} kljuc={otisak} opis={opis} onVrati={() => setPomaci({})} />
      {skripta && trenutne.map((f) => (
        <p key={f.ime} className={stil.formula}>
          {FUNKCIJE[f.vrsta].valjano?.(f.parametri) === false
            ? `${f.ime} za ove vrijednosti nije definirana.`
            : `${f.ime}(x) = ${FUNKCIJE[f.vrsta].zapis(f.parametri)}`}
        </p>
      ))}
      {klizaci && trenutne.flatMap((f, i) => f.klizaci.map((k) => {
        const id = `${i}.${k.kljuc}`
        const vrijednost = f.parametri[k.kljuc]
        const naziv = `${k.kljuc}${trenutne.length > 1 ? ` (${f.ime})` : ''}`
        return (
          <label key={id} className={stil.klizac}>
            <span>{naziv} = {broj(vrijednost)}</span>
            <input
              type="range" min={k.min} max={k.max} step={k.korak} value={vrijednost} aria-valuetext={broj(vrijednost)} aria-label={naziv}
              onChange={(e) => setPomaci((p) => ({ ...p, [id]: Number(e.target.value) }))}
            />
          </label>
        )
      }))}
    </div>
  )
}
