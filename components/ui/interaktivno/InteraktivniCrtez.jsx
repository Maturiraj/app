'use client'

import { createElement, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { procitajSvg } from './sigurni-svg'
import { POCETNI, ogranici, povecaj } from './geometrija'
import stil from './InteraktivniCrtez.module.css'

const PRAG = 6
// Unutrašnjost zatvorenog oblika bira dio samo ako je oblik malen prema crtežu.
const MALI_DIO = 0.15
const zatvoren = (c) => ['rect', 'circle', 'ellipse', 'polygon'].includes(c.ime) || (c.ime === 'path' && /z\s*$/i.test(c.atributi.d ?? ''))
const geometrija = (c) => Object.fromEntries(Object.entries(c.atributi).filter(([a]) => GEOMETRIJA.has(a)))
const povrsina = (el) => { const r = el.getBoundingClientRect(); return r.width * r.height }
const OBLICI = new Set(['path', 'line', 'polyline', 'polygon', 'rect', 'circle', 'ellipse'])
const GEOMETRIJA = new Set('d x y x1 y1 x2 y2 cx cy r rx ry width height points transform'.split(' '))
const uReact = (ime) => (ime.startsWith('data-') ? ime : ime.replace(/-(\w)/g, (_, c) => c.toUpperCase()))

const imaOpis = (c) => typeof c !== 'string' && (c.ime === 'title' || c.ime === 'desc' || c.djeca.some(imaOpis))

function iscrtaj(cvor, postavke, kljuc) {
  if (typeof cvor === 'string') return cvor
  const { prefiks, odabran, opis } = postavke
  const props = { key: kljuc }
  for (const [ime, v] of Object.entries(cvor.atributi)) {
    if (ime.startsWith('data-')) continue
    if (ime === 'id') props.id = prefiks + v
    else props[uReact(ime)] = v.replace(/^url\(#(.+)\)$/, `url(#${prefiks}$1)`)
  }
  const { id, 'data-naziv': naziv, 'data-vrsta': vrsta } = cvor.atributi
  // Unutar dijela svaki oblik, i u ugniježđenoj grupi, dobiva nevidljiv širi obris:
  // za pogodak prstom i kao oznaku fokusa koja prati sam dio.
  const uDijelu = Boolean(naziv) || (postavke.uDijelu && cvor.ime === 'g')
  const sUnutrasnjosti = naziv ? vrsta !== 'mreža' && vrsta !== 'os' : postavke.sUnutrasnjosti
  const djeca = cvor.djeca.map((d, i) => iscrtaj(d, { ...postavke, uDijelu, sUnutrasnjosti, korijen: false }, i))
  if (uDijelu) {
    djeca.unshift(...cvor.djeca.filter((d) => OBLICI.has(d.ime)).map((d, i) => createElement(d.ime, {
      ...geometrija(d), key: `pogodak-${i}`, className: stil.pogodak, 'data-pogodak': true, 'aria-hidden': true,
    })))
    if (sUnutrasnjosti) {
      djeca.unshift(...cvor.djeca.filter(zatvoren).map((d, i) => createElement(d.ime, {
        ...geometrija(d), key: `unutra-${i}`, className: stil.unutra, 'data-unutra': true, 'aria-hidden': true,
      })))
    }
  }
  if (naziv) {
    Object.assign(props, {
      'data-dio': id, 'data-vrsta': vrsta, 'data-odabran': odabran === id || undefined,
      role: 'button', tabIndex: 0, 'aria-label': naziv, 'aria-pressed': odabran === id,
    })
  }
  // Ugniježđeni svg ostaje kakav jest.
  if (postavke.korijen) {
    const sirina = Number(cvor.atributi.width) || Number(cvor.atributi.viewBox?.trim().split(/[\s,]+/)[2]) || undefined
    delete props.width
    delete props.height
    Object.assign(props, { className: stil.svg, style: { maxWidth: sirina }, role: 'group', 'aria-label': opis })
  }
  return createElement(cvor.ime, props, ...djeca)
}

function imenaDijelova(cvor, mapa = new Map()) {
  if (!cvor || typeof cvor === 'string') return mapa
  if (cvor.atributi['data-naziv']) mapa.set(cvor.atributi.id, cvor.atributi['data-naziv'])
  cvor.djeca.forEach((d) => imenaDijelova(d, mapa))
  return mapa
}

/**
 * Crtež koji učenik može istaknuti, povećati, pomicati i okretati.
 *
 * svg         SVG kao tekst (iz podataka); dijelovi su <g id data-vrsta data-naziv>
 * children    ili već gotov React crtež (npr. qImages iz matematike)
 * opis        kratak opis za čitač zaslona, bez odgovora
 *             uz gotov crtež zadaj key po zadatku, da novi počne od početka
 * nacin       'ispit' (zadano) pokazuje samo naziv dijela; 'skripta' i objašnjenje
 * objasnjenja { id: tekst }, samo za skriptu. U ispitu komponenta odbija crtež
 *             s objašnjenjima, title ili desc; očisti ga na poslužitelju (za-ispit.js).
 * kljuc       prikaz se vraća na početak kad se promijeni (zadano: sam svg)
 * onVrati     poziva se uz „Vrati na početak”
 */
export default function InteraktivniCrtez({ svg, children, opis = 'Crtež uz zadatak', nacin = 'ispit', objasnjenja, kljuc, onVrati }) {
  const prefiks = `c${useId().replace(/\W/g, '')}-`
  const [pogled, setPogled] = useState(POCETNI)
  const [odabran, setOdabran] = useState(null)
  const okvir = useRef(null)
  const platno = useRef(null)
  const prsti = useRef(new Map())
  const dodir = useRef({ put: 0 })
  const izvorneOznake = useRef(new WeakMap())

  const { stablo, greska } = useMemo(() => {
    if (svg == null) return {}
    try { return { stablo: procitajSvg(svg) } } catch (e) { return { greska: e.message } }
  }, [svg])
  const otkriva = nacin !== 'skripta' &&
    (Object.keys(objasnjenja ?? {}).length > 0 || Boolean(stablo && imaOpis(stablo)))
  const nazivi = useMemo(() => imenaDijelova(stablo), [stablo])

  // Novi crtež počinje od početnog prikaza.
  const oznakaCrteza = kljuc ?? svg
  const [prikazan, setPrikazan] = useState(oznakaCrteza)
  if (prikazan !== oznakaCrteza) {
    setPrikazan(oznakaCrteza)
    setPogled(POCETNI)
    setOdabran(null)
  }

  const mjere = () => ({ w: okvir.current.clientWidth, h: okvir.current.clientHeight })
  const zum = (faktor, px = 0, py = 0) => {
    const { w, h } = mjere()
    setPogled((p) => povecaj(p, faktor, w, h, px, py))
  }
  const pomakni = (dx, dy) => {
    const { w, h } = mjere()
    setPogled((p) => ogranici({ ...p, x: p.x + dx, y: p.y + dy }, w, h))
  }
  const okreni = () => setPogled((p) => ({ ...p, r: (p.r + 90) % 360 }))
  const vrati = () => { setPogled(POCETNI); setOdabran(null); onVrati?.() }
  const odaberi = (id) => setOdabran((stari) => (stari === id ? null : id))
  const odSredine = (e) => {
    const b = okvir.current.getBoundingClientRect()
    return [e.clientX - b.left - b.width / 2, e.clientY - b.top - b.height / 2]
  }

  // Kotačić s Ctrl i dva prsta povećavaju crtež, a ne stranicu. Jedan prst lista stranicu.
  useEffect(() => {
    const el = okvir.current
    if (!el) return undefined
    const kotacic = (e) => {
      if (!e.ctrlKey && !e.metaKey) return
      e.preventDefault()
      zum(e.deltaY < 0 ? 1.15 : 1 / 1.15, ...odSredine(e))
    }
    const dvaPrsta = (e) => { if (e.touches.length > 1 && e.cancelable) e.preventDefault() }
    el.addEventListener('wheel', kotacic, { passive: false })
    el.addEventListener('touchmove', dvaPrsta, { passive: false })
    // Pokazivač pušten izvan okvira: za njim nema klika, pa povlačenje zaboravljamo.
    const vani = (e) => {
      if (el.contains(e.target) || !prsti.current.delete(e.pointerId)) return
      dodir.current.put = 0
    }
    window.addEventListener('pointerup', vani)
    return () => {
      window.removeEventListener('pointerup', vani)
      el.removeEventListener('wheel', kotacic)
      el.removeEventListener('touchmove', dvaPrsta)
    }
  })

  // Okrenut crtež smanji se da stane u okvir, a oznake ostaju uspravne.
  useLayoutEffect(() => {
    const p = platno.current
    if (!p) return
    const slika = p.firstElementChild
    const lezi = pogled.r % 180 !== 0 && slika?.getBoundingClientRect
    const sirina = lezi ? slika.clientWidth || slika.offsetWidth : 0
    const visina = lezi ? slika.clientHeight || slika.offsetHeight : 0
    const stane = sirina && visina ? Math.min(1, okvir.current.clientWidth / visina, okvir.current.clientHeight / sirina) : 1
    p.style.transform = pogled === POCETNI ? '' :
      `translate(${pogled.x}px, ${pogled.y}px) scale(${pogled.s * stane}) rotate(${pogled.r}deg)`
    for (const oznaka of p.querySelectorAll('svg text')) {
      // React isti <text> koristi i za novi crtež. Ako atribut nije onaj koji smo
      // zadnji upisali, promijenio ga je React i to je novi izvorni.
      const trenutno = oznaka.getAttribute('transform')
      const zapamceno = izvorneOznake.current.get(oznaka)
      const izvorno = zapamceno && zapamceno.zadnje === trenutno ? zapamceno.izvorno : trenutno
      const kutija = pogled.r && oznaka.getBBox?.()
      const uspravno = kutija ? ` rotate(${-pogled.r} ${kutija.x + kutija.width / 2} ${kutija.y + kutija.height / 2})` : ''
      const novo = `${izvorno ?? ''}${uspravno}`.trim()
      if (novo) oznaka.setAttribute('transform', novo)
      else oznaka.removeAttribute('transform')
      izvorneOznake.current.set(oznaka, { izvorno, zadnje: novo || null })
    }
  })

  const spusti = (e) => {
    if (e.button > 0) return
    if (!prsti.current.size) dodir.current = { put: 0 }
    else dodir.current.put = Infinity
    prsti.current.set(e.pointerId, [e.clientX, e.clientY])
  }
  const povuci = (e) => {
    const staro = prsti.current.get(e.pointerId)
    if (!staro) return
    // Miš pušten izvan okvira prije nego što je povlačenje počelo.
    if (e.pointerType === 'mouse' && e.buttons === 0) { prsti.current.delete(e.pointerId); return }
    const novo = [e.clientX, e.clientY]
    const dx = novo[0] - staro[0]
    const dy = novo[1] - staro[1]
    if (prsti.current.size === 1) {
      dodir.current.put += Math.hypot(dx, dy)
      if (dodir.current.put <= PRAG) { prsti.current.set(e.pointerId, novo); return }
      if (pogled.s > 1) {
        e.currentTarget.setPointerCapture?.(e.pointerId)
        pomakni(dx, dy)
      }
    } else {
      const drugi = [...prsti.current].find(([id]) => id !== e.pointerId)[1]
      const prije = Math.hypot(staro[0] - drugi[0], staro[1] - drugi[1])
      const sad = Math.hypot(novo[0] - drugi[0], novo[1] - drugi[1])
      const [px, py] = odSredine({ clientX: (novo[0] + drugi[0]) / 2, clientY: (novo[1] + drugi[1]) / 2 })
      if (prije > 0) zum(sad / prije, px, py)
      pomakni(dx / 2, dy / 2)
    }
    prsti.current.set(e.pointerId, novo)
  }
  const digni = (e) => { prsti.current.delete(e.pointerId) }
  // Iza otkazanog pokazivača nema klika, pa se prijeđeni put zaboravlja.
  const otkazi = (e) => { prsti.current.delete(e.pointerId); dodir.current.put = 0 }
  // Dio pod prstom. Prazna sredina malog zatvorenog oblika pripada njegovu dijelu,
  // ali samo ako tu nema crte ni drugog dijela: ništa se ne crta preko crteža.
  const dioNaTocki = (e) => {
    const pogoden = e.target.closest('[data-dio]')
    // Ispuna pogođenog oblika, i naslijeđena s <g> ili izostavljena (crna). <line> je nema,
    // a pogođen natpis uvijek pobjeđuje.
    const obojen = pogoden && !e.target.hasAttribute('data-pogodak') && !['line', 'text', 'tspan'].includes(e.target.tagName) &&
      getComputedStyle(e.target).fill !== 'none'
    if (pogoden && !obojen) return pogoden
    const el = okvir.current
    el.setAttribute('data-trazi', '')
    const ispod = document.elementsFromPoint?.(e.clientX, e.clientY) ?? []
    el.removeAttribute('data-trazi')
    const [najmanji] = ispod
      .filter((o) => el.contains(o) && o.hasAttribute('data-unutra') && povrsina(o) <= MALI_DIO * povrsina(o.ownerSVGElement ?? o))
      // Unutar obojenog oblika prednost ima samo dio manji od njega.
      .filter((o) => !obojen || povrsina(o) < povrsina(e.target))
      .sort((a, b) => povrsina(a) - povrsina(b))
    return najmanji?.closest('[data-dio]') ?? pogoden
  }
  // Odabir ide samo preko klika (dodir, miš, čitač zaslona), pa nema dvostrukog
  // okidanja ni ovisnosti o tome kada klik stigne. Klik iza povlačenja ili s dva
  // prsta se preskače; detail 0 je klik bez pokazivača i uvijek vrijedi.
  const klik = (e) => {
    const povuceno = dodir.current.put > PRAG && e.detail !== 0
    dodir.current.put = 0
    const dio = !povuceno && (e.detail ? dioNaTocki(e) : e.target.closest('[data-dio]'))
    if (dio) odaberi(dio.getAttribute('data-dio'))
  }

  const tipka = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    const dio = e.target.closest('[data-dio]')
    if (dio && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault()
      odaberi(dio.getAttribute('data-dio'))
      return
    }
    const korak = { ArrowLeft: [40, 0], ArrowRight: [-40, 0], ArrowUp: [0, 40], ArrowDown: [0, -40] }[e.key]
    if (korak) {
      // Nepovećan crtež ne preuzima strelice: one listaju stranicu.
      if (pogled.s === 1) return
      pomakni(...korak)
    } else if (e.key === '+' || e.key === '=') zum(1.3)
    else if (e.key === '-') zum(1 / 1.3)
    else if (e.key === 'r' || e.key === 'R') okreni()
    else if (e.key === '0' || e.key === 'Home') vrati()
    else if (e.key === 'Escape') setOdabran(null)
    else return
    e.preventDefault()
  }

  if (greska || otkriva) return <p className={stil.greska} role="alert">Crtež se ne može prikazati.</p>

  const naziv = odabran && nazivi.get(odabran)
  const objasnjenje = nacin === 'skripta' && odabran && objasnjenja && Object.hasOwn(objasnjenja, odabran) ? objasnjenja[odabran] : null
  const posto = Math.round(pogled.s * 100)

  return (
    <div className={stil.crtez}>
      <div
        ref={okvir} className={stil.okvir} tabIndex={0} role="group"
        aria-label={`${opis}. Tipke: plus i minus povećavaju, strelice pomiču, R okreće, 0 vraća na početak.`}
        data-povecan={pogled.s > 1 || undefined}
        onPointerDown={spusti} onPointerMove={povuci} onPointerUp={digni} onPointerCancel={otkazi} onClick={klik} onKeyDown={tipka}
      >
        <div ref={platno} className={stil.platno}>
          {stablo ? iscrtaj(stablo, { prefiks, odabran, opis, korijen: true }) : children}
        </div>
      </div>
      <div className={stil.alati}>
        <button type="button" onClick={() => zum(1.3)} aria-label="Povećaj">+</button>
        <button type="button" onClick={() => zum(1 / 1.3)} aria-label="Smanji">−</button>
        <button type="button" onClick={okreni}>Okreni</button>
        <button type="button" onClick={vrati}>Vrati na početak</button>
      </div>
      <p className={stil.stanje} aria-live="polite">
        {[naziv && `Odabrano: ${naziv}.`, posto > 100 && `Povećanje ${posto} %.`, pogled.r > 0 && `Okrenuto za ${pogled.r}°.`].filter(Boolean).join(' ')}
      </p>
      {objasnjenje && <div className={stil.objasnjenje} aria-live="polite">{objasnjenje}</div>}
    </div>
  )
}
