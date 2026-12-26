import Link from "next/link";
import { PRAVNE_STRANICE } from "@/components/layout/LegalPage";
import { PLANS } from "@/lib/billing/plans";

const PLATFORMA = [
  { href: "/skripte", label: "📖 Skripte" },
  { href: "/discere", label: "⭐ Discere" },
  { href: "/ai-profesor", label: "🤖 AI Profesor" },
  { href: "/prijemni", label: "🏛 Prijemni ispiti" },
  { href: "/kalkulator", label: "🎯 Kalkulator" },
  { href: "/termini", label: "📅 Ispitni termini" },
  { href: "/#cijene", label: "💎 Cijene" },
];

const PLANOVI = [
  { label: "Besplatno", sub: "bez računa: prvo poglavlje i probni ispit iz HR, MAT, ENG i SOC; uz račun: sve skripte i službeni ispiti" },
  { label: `${PLANS.starter.name} — ${PLANS.starter.priceLabel}`, sub: "svi predmeti, objašnjenja, plan" },
  { label: `${PLANS.pro.name} — ${PLANS.pro.priceLabel}`, sub: "i statistika i AI" },
];

const naslov = { fontSize: 11, fontWeight: 700, letterSpacing: ".08em", textTransform: "uppercase", color: "var(--muted)", marginBottom: 14 };
const stavka = { display: "block", fontSize: 13, color: "var(--muted)", textDecoration: "none", padding: "4px 0" };
const KONTAKT = "kontakt@maturiraj.hr";

export default function Footer() {
  // Gumb „na vrh" dolazi iz globalnog ScrollToTopButton (app/layout) — bez duplikata ovdje.
  return (
    <footer style={{ borderTop: "1px solid var(--bdr)", background: "var(--bg)", paddingTop: 64 }}>
      <div className="wrap">
        <div className="footer-grid" style={{ display: "grid", gridTemplateColumns: "1.6fr 1fr 1fr 1fr", gap: 32, marginBottom: 32, alignItems: "start" }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/brand/logo-tamna-podloga.svg" alt="maturiraj.hr" width="160" height="38" style={{ height: "auto" }} />
            </div>
            <p style={{ color: "var(--muted)", fontSize: 13, lineHeight: 1.8, maxWidth: 240 }}>
              Priprema za državnu maturu i prijemne ispite: skripte, ispiti s timerom i kalkulator bodova.
            </p>
          </div>

          <nav aria-label="Platforma">
            <div style={naslov}>Platforma</div>
            {PLATFORMA.map(({ href, label }) => <Link key={href} href={href} style={stavka}>{label}</Link>)}
          </nav>

          <div>
            <div style={{ ...naslov, marginBottom: 6 }}>Planovi</div>
            <div style={{ fontSize: 11, color: "var(--orange)", marginBottom: 8 }}>Naplata online uskoro · cijene informativne</div>
            {PLANOVI.map(({ label, sub }) => (
              <Link key={label} href="/#cijene" style={stavka}>
                <span style={{ fontWeight: 600 }}>{label}</span>
                <span style={{ display: "block", fontSize: 11 }}>{sub}</span>
              </Link>
            ))}
          </div>

          <nav aria-label="Informacije">
            <div style={naslov}>Informacije</div>
            {PRAVNE_STRANICE.map(({ href, label }) => <Link key={href} href={href} style={stavka}>{label}</Link>)}
            <a href={`mailto:${KONTAKT}`} style={stavka}>{KONTAKT}</a>
          </nav>
        </div>

        <div style={{ borderTop: "1px solid var(--bdr)", padding: "18px 0 28px", fontSize: 12, color: "var(--muted)" }}>
          © 2026 Maturiraj.hr
        </div>
      </div>
    </footer>
  );
}
