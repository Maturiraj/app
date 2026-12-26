'use client'
import { useEffect } from 'react'
import { reportClientError } from '@/lib/analytics/errorReport'

// Zamjenjuje cijeli root layout, pa ne smije ovisiti o globalnim stilovima.
export default function GlobalError({ error, reset }) {
  useEffect(() => {
    // Kvar s oznakom digest nastao je na poslužitelju, koji ga je već zapisao.
    if (!error?.digest) reportClientError(error)
  }, [error])

  return (
    <html lang="hr">
      <body style={{ margin: 0, minHeight: '100vh', display: 'grid', placeContent: 'center', textAlign: 'center', padding: 20, background: '#0F0605', color: '#fff', fontFamily: 'system-ui, sans-serif' }}>
        <title>Greška · Maturiraj.hr</title>
        <h1 style={{ fontSize: 26 }}>Nešto je pošlo po zlu</h1>
        <p>Stranica se nije mogla učitati.</p>
        <button type="button" onClick={() => reset()} style={{ justifySelf: 'center', padding: '10px 18px', borderRadius: 10, border: '1px solid #fff', background: 'transparent', color: '#fff', cursor: 'pointer' }}>
          Pokušaj ponovno
        </button>
      </body>
    </html>
  )
}
