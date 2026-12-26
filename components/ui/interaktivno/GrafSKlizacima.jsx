'use client'

import { useMemo, useRef, useState } from 'react'
import InteraktivniCrtez from './InteraktivniCrtez'
import { FUNKCIJE, NAJVISE_ASIMPTOTA, NAJVISE_PERIODA, imaVrstu, rijeci, tocan, vrijednostZapis } from './funkcije'
import { grafSvg } from './graf-svg'
import stil from './GrafSKlizacima.module.css'

const IMENA = ['f', 'g', 'h', 'i']
const jeBroj = Number.isFinite
const jeRaspon = (r) => Array.isArray(r) && r.length === 2 && r.every(jeBroj) && r[0] < r[1] && r[1] - r[0] < 1e6

const NEMOGUC = { greska: 'Graf se ne može prikazati.' }

// Parametar je broj ili { vrijednost, min, max, korak }. Sve drugo se odbija.
function pripremi(funkcije, x) {
  if (!Array.isArray(funkcije) || !funkcije.length || funkcije.length > IMENA.length) return NEMOGUC
  const izlaz = []
  for (const [i, opis] of funkcije.entries()) {
    if (!imaVrstu(opis?.vrsta)) return NEMOGUC
    const def = FUNKCIJE[opis.vrsta]
    const parametri = {}
    const klizaci = []
    for (const [kljuc, zadano] of Object.entries(def.parametri)) {
      const p = opis.parametri?.[kljuc] ?? zadano
      if (jeBroj(p)) { parametri[kljuc] = p; continue }
      if (![p?.vrijednost, p?.min, p?.max, p?.korak].every(jeBroj) || !(p.min < p.max) || !(p.korak > 0) || p.vrijednost < p.min || p.vrijednost > p.max) return NEMOGUC
      // Klizač zaokružuje na min + n·korak; drugu početnu vrijednost bi prikazao krivo.
      const koraci = (p.vrijednost - p.min) / p.korak
      if (Math.abs(koraci - Math.round(koraci)) > 1e-6) return { greska: 'Graf se ne može prikazati: početna vrijednost nije na koraku klizača.' }
      parametri[kljuc] = p.vrijednost
      klizaci.push({ kljuc, min: p.min, max: p.max, korak: p.korak })
    }
    if (Object.keys(opis.parametri ?? {}).some((k) => !Object.hasOwn(def.parametri, k))) return NEMOGUC
    // Broj asimptota i perioda, uz najveći |b| koji klizač dopušta.
    const k = klizaci.find((c) => c.kljuc === 'b')
    const b = k ? Math.max(Math.abs(k.min), Math.abs(k.max)) : Math.abs(parametri.b)
    if (opis.vrsta === 'tangens' && (b * (x[1] - x[0])) / Math.PI > NAJVISE_ASIMPTOTA) {
      return { greska: 'Graf se ne može prikazati: previše asimptota u prozoru. Suzi raspon x ili smanji b.' }
    }
    const imaA = parametri.a || klizaci.some((c) => c.kljuc === 'a')
    if (['sinus', 'kosinus'].includes(opis.vrsta) && imaA && (b * (x[1] - x[0])) / (2 * Math.PI) > NAJVISE_PERIODA) {
      return { greska: 'Graf se ne može prikazati: previše perioda u prozoru. Suzi raspon x ili smanji b.' }
    }
    const ime = IMENA[i]
    izlaz.push({ vrsta: opis.vrsta, ime, naziv: String(opis.naziv ?? `Graf funkcije ${ime}`), parametri, klizaci })
  }
  return { popis: izlaz }
}

function Formula({ ime, dijelovi, znak }) {
  return (
    <p className={stil.formula}>
      <span className={stil.skriveno}>{`${ime}(x) ${znak === '≈' ? 'približno' : '='} ${rijeci(dijelovi)}`}</span>
      <span aria-hidden="true" data-formula>
        {`${ime}(x) ${znak} `}
        {dijelovi.map((d, i) => {
          if (typeof d === 'string') return d
          if (d.eks) return <sup key={i}>{d.eks}</sup>
          if (d.ind) return <sub key={i}>{d.ind}</sub>
          return <span key={i} className={stil.razlomak}><span>{d.br}</span><span>{d.naz}</span></span>
        })}
      </span>
    </p>
  )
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
  // Vrijednost na početku dodira, da je vratimo ako se pokret pokaže listanjem.
  const dodir = useRef(null)
  const pripremljene = useMemo(() => (jeRaspon(x) ? pripremi(funkcije, x) : NEMOGUC), [funkcije, x])
  const otisak = JSON.stringify([funkcije, x, y])

  // Novi zadatak počinje od svojih vrijednosti (isti podaci u novom objektu ne brišu pomake).
  if (prije !== funkcije) {
    setPrije(funkcije)
    if (JSON.stringify(prije) !== JSON.stringify(funkcije)) setPomaci({})
  }

  const greska = pripremljene.greska ?? (jeRaspon(y) ? null : NEMOGUC.greska)
  if (greska) return <p className={stil.napomena} role="alert">{greska}</p>

  const skripta = nacin === 'skripta'
  const klizaci = skripta || klizaciUIspitu === true
  const trenutne = pripremljene.popis.map((f, i) => ({
    ...f,
    parametri: Object.fromEntries(Object.entries(f.parametri).map(([k, v]) => [k, klizaci ? pomaci[`${i}.${k}`] ?? v : v])),
  }))
  const svg = grafSvg({ funkcije: trenutne, x, y, piOs, asimptote: asimptote ?? skripta })

  return (
    <div className={stil.graf}>
      <InteraktivniCrtez svg={svg} kljuc={otisak} opis={opis} onVrati={() => setPomaci({})} />
      {skripta && trenutne.map((f) => (
        FUNKCIJE[f.vrsta].valjano?.(f.parametri) === false
          ? <p key={f.ime} className={stil.formula}>{`${f.ime} za ove vrijednosti nije definirana.`}</p>
          : <Formula key={f.ime} ime={f.ime} dijelovi={FUNKCIJE[f.vrsta].zapis(f.parametri)} znak={Object.values(f.parametri).every(tocan) ? '=' : '≈'} />
      ))}
      {!skripta && trenutne.some((f) => FUNKCIJE[f.vrsta].valjano?.(f.parametri) === false) && (
        <p className={stil.napomena} role="status">Graf se za ove vrijednosti ne može nacrtati.</p>
      )}
      {klizaci && trenutne.flatMap((f, i) => f.klizaci.map((k) => {
        const id = `${i}.${k.kljuc}`
        const vrijednost = f.parametri[k.kljuc]
        const naziv = `${k.kljuc}${trenutne.length > 1 ? ` (${f.ime})` : ''}`
        return (
          <label key={id} className={stil.klizac}>
            <span>{naziv} {tocan(vrijednost) ? '=' : '≈'} {vrijednostZapis(vrijednost)}</span>
            <input
              type="range" min={k.min} max={k.max} step={k.korak} value={vrijednost} aria-valuetext={vrijednostZapis(vrijednost)} aria-label={naziv}
              onChange={(e) => setPomaci((p) => ({ ...p, [id]: Number(e.target.value) }))}
              onPointerDown={(e) => { dodir.current = e.pointerType === 'mouse' ? null : { id, vrijednost } }}
              onPointerUp={() => { dodir.current = null }}
              onPointerCancel={() => {
                const pocetak = dodir.current
                dodir.current = null
                if (pocetak?.id === id) setPomaci((p) => ({ ...p, [id]: pocetak.vrijednost }))
              }}
            />
          </label>
        )
      }))}
    </div>
  )
}
