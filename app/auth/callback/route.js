// app/auth/callback/route.js
// Ovaj endpoint obrađuje OAuth redirect i magic link potvrde

import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import { resolvePostLoginPath } from '@/lib/auth/postLogin'
import { safeRedirect } from '@/lib/auth/redirects'

export async function GET(request) {
  const { searchParams, origin } = new URL(request.url)
  const code     = searchParams.get('code')
  // Sigurnost: samo relativne, same-origin putanje (spriječi open redirect)
  const redirect = safeRedirect(searchParams.get('redirect'))
  // Uloga odabrana na registraciji prije OAutha; vrijedi samo ako račun ulogu još nema.
  const requestedRole = searchParams.get('uloga')

  if (code) {
    const cookieStore = await cookies()
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
      {
        cookies: {
          getAll() { return cookieStore.getAll() },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            )
          },
        },
      }
    )

    const { data, error } = await supabase.auth.exchangeCodeForSession(code)
    if (!error && data?.user) {
      const path = await resolvePostLoginPath({ supabase, user: data.user, redirect, requestedRole })
      // Sigurnost: ne gradi odredište iz spoofabilnog `x-forwarded-host` headera.
      // U produkciji koristi konfiguriranu kanonsku domenu; lokalno request origin.
      const isLocalEnv = process.env.NODE_ENV === 'development'
      const base = isLocalEnv ? origin : (process.env.NEXT_PUBLIC_URL || origin)
      return NextResponse.redirect(`${base}${path}`)
    }
  }

  // Greška — na login s porukom
  return NextResponse.redirect(`${origin}/prijava?error=auth_callback_failed&redirect=${encodeURIComponent(redirect)}`)
}
