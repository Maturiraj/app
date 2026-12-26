'use client'
import { useEffect } from 'react'
import Link from 'next/link'
import { reportClientError } from '@/lib/analytics/errorReport'

export default function Error({ error, reset }) {
  useEffect(() => {
    // Kvar s oznakom digest nastao je na poslužitelju, koji ga je već zapisao.
    if (!error?.digest) reportClientError(error)
  }, [error])

  return (
    <main style={{ minHeight: '70vh', display: 'grid', placeContent: 'center', textAlign: 'center', padding: '104px 20px 64px', gap: 14 }}>
      <h1 style={{ fontSize: 28 }}>Nešto je pošlo po zlu</h1>
      <p style={{ color: 'var(--muted)' }}>Pokušaj ponovno. Ako se greška ponovi, vrati se na naslovnicu.</p>
      <p style={{ display: 'flex', gap: 16, justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap' }}>
        <button type="button" className="btn bp btn-md" onClick={() => reset()}>Pokušaj ponovno</button>
        <Link href="/" style={{ color: 'var(--blue)', textDecoration: 'underline' }}>Na naslovnicu</Link>
      </p>
    </main>
  )
}
