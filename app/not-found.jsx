import Link from 'next/link'

export const metadata = { title: 'Stranica nije pronađena' }

export default function NotFound() {
  return (
    <main style={{ minHeight: '70vh', display: 'grid', placeContent: 'center', textAlign: 'center', padding: '104px 20px 64px', gap: 14 }}>
      <h1 style={{ fontSize: 28 }}>Ove stranice nema</h1>
      <p style={{ color: 'var(--muted)' }}>Poveznica je možda stara ili je adresa krivo upisana.</p>
      <p style={{ display: 'flex', gap: 16, justifyContent: 'center', flexWrap: 'wrap' }}>
        <Link href="/" style={{ color: 'var(--blue)', textDecoration: 'underline' }}>Na naslovnicu</Link>
        <Link href="/skripte" style={{ color: 'var(--blue)', textDecoration: 'underline' }}>Otvori skripte</Link>
      </p>
    </main>
  )
}
