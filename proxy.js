// proxy.js  <- ide u ROOT projekta (uz next.config.js)
// (Next.js nova konvencija — zamjenjuje middleware.js. Logika preuzeta iz middleware.js.)

import { isDevBypass as matchesDevBypass } from '@/lib/auth/devBypass'
import { createServerClient } from '@supabase/ssr'
import { NextResponse } from 'next/server'
import { getEffectiveTier, isPaidTier, isProTier } from '@/lib/billing/getEffectiveTier'
import { isParentLinkingV2Enabled } from '@/lib/config/featureFlags'
import { PARENT_HOME, safeRedirect } from '@/lib/auth/redirects'
import { mergeFamilyTier } from '@/lib/family/familyTier'

// Roditelj samo ako to piše u account_roles i račun nije administratorski.
async function isParentAccount(supabase, userId) {
  const { data: account, error } = await supabase
    .from('account_roles').select('role').eq('user_id', userId).maybeSingle()
  if (error || account?.role !== 'parent') return false

  const { data: profile, error: profileError } = await supabase
    .from('profiles').select('role').eq('id', userId).maybeSingle()
  return !profileError && profile?.role !== 'admin'
}

// Kad se uloga ili plan ne mogu pročitati, stranica se ne otvara i ne preusmjerava
// (preusmjeravanje na temelju nepoznatog stanja može se vrtjeti u krug).
function temporaryError() {
  return new NextResponse(
    '<!doctype html><html lang="hr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
      + '<title>Privremena greška</title></head><body><h1>Privremena greška</h1>'
      + '<p>Trenutačno ne možemo provjeriti tvoj račun. Osvježi stranicu za nekoliko trenutaka.</p>'
      + '<p><a href="/">Na naslovnicu</a></p></body></html>',
    { status: 503, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'retry-after': '30' } }
  )
}

// Pravila se primjenjuju na sve oblike iste putanje (izvorni, dekodirani i
// normalizirani), pa se nijedna zaštita ne oslanja na način zapisa adrese.
// Vraća null za putanju koju nije moguće pouzdano pročitati.
function pathVariants(pathname) {
  let decoded = pathname
  for (let pass = 0; pass < 5; pass += 1) {
    let next
    try {
      next = decodeURIComponent(decoded)
    } catch {
      if (pass === 0) return null
      break
    }
    if (next === decoded) break
    if (pass === 4) return null
    decoded = next
  }
  if (/[\u0000-\u001f]/.test(decoded)) return null

  const segments = []
  for (const segment of decoded.replace(/\\/g, '/').split('/')) {
    if (segment === '..') segments.pop()
    else if (segment && segment !== '.') segments.push(segment)
  }
  const trailing = decoded.endsWith('/') && segments.length ? '/' : ''
  return [pathname, decoded, `/${segments.join('/')}${trailing}`].map((path) => path.toLowerCase())
}

export async function proxy(request) {
  const variants = pathVariants(request.nextUrl.pathname)
  if (!variants) return new NextResponse('Neispravna adresa.', { status: 400 })
  const under = (prefix) => variants.some((path) => path.startsWith(prefix))

  // Javne slike preskaču ostatak proxyja. Dinamičke rute koje mogu dobiti segment
  // nalik slici nisu slike, pa za njih vrijede ista pravila kao i inače.
  const isImage = variants.every((path) => /\.(?:svg|png|jpg|jpeg|gif|webp)$/.test(path))
  if (isImage && !['/game/', '/roditelji/', '/obitelj/'].some(under)) return NextResponse.next()

  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          )
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  // VAZNO: ne pisati kod između createServerClient i getUser()
  const { data: { user } } = await supabase.auth.getUser()

  // getUser() je mogao osvježiti sesiju, pa novi kolačići idu i na vlastite odgovore.
  function withSession(response) {
    supabaseResponse.cookies.getAll().forEach(cookie => response.cookies.set(cookie))
    return response
  }

  // ── Rute koje zahtijevaju samo prijavu (besplatni i placeni) ───
  // /sim/sociologija.html je staticki asset koji se ucitava u iframe iza PlanGatea, ali je
  // izravno dohvatljiv URL-om, a u izvoru nosi sva pitanja, kljuceve i obrazlozenja. Kao i
  // /discere, trazi barem prijavu; tier se provodi u aplikaciji (DISCERE_CONFIG).
  const authRequired = ['/plan-ucenja/dashboard', '/game', '/dashboard', '/sim/sociologija.html', '/obitelj', '/odabir-uloge', '/racun']
  const isAuthRequired = authRequired.some(under)

  if (isAuthRequired && !user) {
    const url = request.nextUrl.clone()
    url.pathname = '/prijava'
    url.searchParams.set('redirect', request.nextUrl.pathname)
    return withSession(NextResponse.redirect(url))
  }

  // ── Učeničke stranice — roditeljski račun ide na svoj portal ───────
  // Odabir sučelja, ne ovlast. Gost, student, admin i račun bez uloge prolaze,
  // a greška upita nikoga ne zaključava.
  const studentRoutes = ['/dashboard', '/plan-ucenja', '/discere', '/game', '/simulacije', '/ai-profesor']
  const isStudentRoute = studentRoutes.some(route =>
    request.nextUrl.pathname === route || request.nextUrl.pathname.startsWith(`${route}/`)
  )

  if (user && isStudentRoute && isParentLinkingV2Enabled() && await isParentAccount(supabase, user.id)) {
    const url = request.nextUrl.clone()
    url.pathname = PARENT_HOME
    url.search = ''
    return withSession(NextResponse.redirect(url))
  }

  // ── Discere — samo prijava; tier se provodi u aplikaciji ──────────
  const paidRequired = ['/discere']
  // Jedina stranica Discerea otvorena gostima: probni ispit bez računa (modul ispiti).
  // Namjerno točna putanja, bez prefiksa.
  const isGuestExam = request.nextUrl.pathname === '/discere/gost'
  const isPaidRequired = paidRequired.some(under)

  // Cijeli Discere radi po free-exam modelu: pravi ispiti s timerom su besplatni za
  // prijavljene, a razrada rezultata (pregled odgovora, obrazlozenja, analiza) je
  // zakljucana u samoj aplikaciji (canSeeDiscereAnalysis, LockedResultsBlock), kao i
  // vjezbanje (FREE_LIMIT / demo skup). Proxy zato smije traziti samo prijavu — kad bi
  // ovdje provodio tier, free korisnik ne bi dosao ni do stranice. Uvjet ispod ostaje
  // jer suzavanje ove liste odmah vraca paid gate na te putanje.
  const freePreviewRoutes = ['/discere']
  const isFreePreview = freePreviewRoutes.some(under)

  // Dev bypass — owner email zaobilazi SAMO paid gate, nikad Pro rute.
  // Pro rute moraju ostati usklađene sa serverskim guardom (requirePro → getUserTier),
  // koji bypass ne poznaje; inače se stranica otvori, a njezini AI pozivi vraćaju 403.
  const isDevBypass = matchesDevBypass(user?.email, process.env.DEV_BYPASS_EMAIL)

  // Tier se čita najviše jednom po zahtjevu (isti helper kao useAuth i requirePro).
  // null znači da se plan nije mogao pročitati, što nije isto što i besplatan plan.
  let effectiveTier = null
  async function readTier() {
    if (effectiveTier !== null) return effectiveTier
    const { data: profile, error } = await supabase
      .from('profiles')
      .select('plan_type, pro_expires_at')
      .eq('id', user.id)
      .maybeSingle()
    if (error) return null

    let tier = getEffectiveTier(profile)
    if (tier !== 'pro' && isParentLinkingV2Enabled()) {
      const { data: familyPlan, error: familyError } = await supabase.rpc('get_my_family_plan')
      if (familyError) return null
      tier = mergeFamilyTier(tier, familyPlan)
    }
    effectiveTier = tier
    return effectiveTier
  }

  if (isPaidRequired && !isGuestExam) {
    if (!user) {
      const url = request.nextUrl.clone()
      url.pathname = '/prijava'
      url.searchParams.set('redirect', request.nextUrl.pathname)
      return withSession(NextResponse.redirect(url))
    }

    if (!isFreePreview && !isDevBypass) {
      if (!isPaidTier(await readTier())) {
        if (effectiveTier === null) return withSession(temporaryError())
        const url = request.nextUrl.clone()
        url.pathname = '/pro'
        url.searchParams.set('from', 'discere')
        return withSession(NextResponse.redirect(url))
      }
    }
  }

  // ── Rute samo za PRO korisnike ─────────────────────────────────
  const proRoutes = ['/plan-ucenja/pro', '/simulacije', '/ai-profesor']
  const isProRoute = proRoutes.some(under)

  if (isProRoute) {
    if (!user) {
      const url = request.nextUrl.clone()
      url.pathname = '/prijava'
      url.searchParams.set('redirect', request.nextUrl.pathname)
      return withSession(NextResponse.redirect(url))
    }

    if (!isProTier(await readTier())) {
      if (effectiveTier === null) return withSession(temporaryError())
      const url = request.nextUrl.clone()
      url.pathname = '/pro'
      return withSession(NextResponse.redirect(url))
    }
  }

  // ── Roditeljski portal — uloga računa 'parent' ──────────────────
  // Ovo bira samo sučelje: podatke djeteta štite RLS i consent v2.
  if (under('/roditelji/')) {
    let target = null
    if (!isParentLinkingV2Enabled()) target = '/'
    else if (!user) target = '/prijava'
    else {
      const { data: account, error } = await supabase
        .from('account_roles').select('role').eq('user_id', user.id).maybeSingle()
      if (error) return withSession(temporaryError())
      if (account?.role !== 'parent') target = '/dashboard'
    }
    if (target) {
      const url = request.nextUrl.clone()
      url.search = ''
      if (target === '/prijava') url.searchParams.set('redirect', request.nextUrl.pathname)
      url.pathname = target
      return withSession(NextResponse.redirect(url))
    }
  }

  // ── Admin pragovi — zahtijeva prijavu ──────────────────────────
  if (under('/admin-pragovi') && !user) {
    const url = request.nextUrl.clone()
    url.pathname = '/prijava'
    url.search = ''
    url.searchParams.set('redirect', request.nextUrl.pathname + request.nextUrl.search)
    return withSession(NextResponse.redirect(url))
  }

  // ── Auth rute — prijavljeni korisnici → /dashboard (poštuj ?redirect=) ─
  const authRoutes = ['/prijava', '/registracija']
  if (authRoutes.some((route) => variants.includes(route)) && user) {
    const url = request.nextUrl.clone()
    const redirect = safeRedirect(request.nextUrl.searchParams.get('redirect'))
    url.pathname = '/auth/nastavi'
    url.search = ''
    url.searchParams.set('redirect', redirect)
    return withSession(NextResponse.redirect(url))
  }

  return supabaseResponse
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|auth/callback|api/).*)',
  ],
}
