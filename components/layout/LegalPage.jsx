import Link from 'next/link'

export const PRAVNE_STRANICE = [
  { href: '/uvjeti', label: 'Uvjeti korištenja' },
  { href: '/privatnost', label: 'Privatnost' },
  { href: '/kolacici', label: 'Kolačići' },
  { href: '/impressum', label: 'Impressum' },
]

/** Prazno mjesto koje izdavač mora popuniti prije objave. */
export function Prazno({ children }) {
  return <mark style={{ background: 'rgba(233,180,70,.18)', color: 'inherit', padding: '0 6px', borderRadius: 4 }}>[popuniti: {children}]</mark>
}

export default function LegalPage({ title, sections }) {
  return (
    <main className="legal-page" style={{ maxWidth: 720, margin: '0 auto', padding: '104px 20px 64px', lineHeight: 1.7, overflowWrap: 'anywhere' }}>
      <style>{`.legal-page a{color:var(--blue);text-decoration:underline}.legal-page ul{padding-left:20px}`}</style>
      <h1 style={{ fontSize: 28, lineHeight: 1.2, marginBottom: 16 }}>{title}</h1>
      <p role="note" style={{ border: '1px solid rgba(233,180,70,.45)', borderRadius: 12, padding: '12px 14px', fontSize: 14, marginBottom: 28 }}>
        <strong>Nacrt.</strong> Ovaj tekst čeka pregled pravnika i još nije konačan.
      </p>
      {sections.map(([naslov, sadrzaj]) => (
        <section key={naslov} style={{ marginBottom: 24 }}>
          <h2 style={{ fontSize: 18, marginBottom: 8 }}>{naslov}</h2>
          <div style={{ fontSize: 15, color: 'var(--muted)' }}>{sadrzaj}</div>
        </section>
      ))}
      <nav aria-label="Pravne stranice" style={{ display: 'flex', flexWrap: 'wrap', gap: 16, marginTop: 40, fontSize: 14 }}>
        <Link href="/">Naslovnica</Link>
        {PRAVNE_STRANICE.map(({ href, label }) => <Link key={href} href={href}>{label}</Link>)}
      </nav>
    </main>
  )
}
