import Link from 'next/link'
import LegalPage, { Prazno } from '@/components/layout/LegalPage'

export const metadata = { title: 'Privatnost', alternates: { canonical: '/privatnost' } }

export default function Privatnost() {
  return (
    <LegalPage title="Privatnost" sections={[
      ['Voditelj obrade', <p key="1"><Prazno>naziv, adresa, OIB i kontakt za zaštitu podataka</Prazno></p>],
      ['Koje podatke obrađujemo', <ul key="2">
        <li>Račun: e-adresa, podaci za prijavu (lozinka ili vanjski pružatelj), uloga i plan pretplate.</li>
        <li>Učenje: rezultati i pokušaji ispita, napredak po poglavljima, planovi učenja, popisi za provjeru, odabrani studiji i upisani bodovi.</li>
        <li>Obitelj: poveznica roditelja i djeteta te pristanak, ako se ta funkcija koristi.</li>
        <li>Razgovori i tekstovi koje pošalješ AI funkcijama.</li>
        <li>Podsjetnici: pretplata preglednika na obavijesti i postavke e-poruka.</li>
        <li>Rad usluge: događaji o korištenju funkcija, ograničenja pretplate, vrijeme učitavanja i pojava pogrešaka.</li>
        <li>Plaćanje: kad naplata bude uključena, podatke o kartici obrađuje Stripe, a mi status pretplate.</li>
      </ul>],
      ['Zašto i po kojoj osnovi', <p key="3">Radi pružanja usluge koju tražiš, sigurnosti i poboljšanja rada. Pravna osnova za svaku svrhu: <Prazno>potvrditi s pravnikom</Prazno>.</p>],
      ['Tko još obrađuje podatke', <ul key="4">
        <li>Supabase: prijava i baza podataka.</li>
        <li>Anthropic: obrada pitanja poslanih AI funkcijama.</li>
        <li>Resend: slanje e-poruka.</li>
        <li>Stripe: plaćanje, kad bude uključeno.</li>
        <li>Google: fontovi koji se učitavaju s Googleovih poslužitelja i prijava Google računom, ako je odabereš.</li>
        <li>Pružatelj smještaja stranice: <Prazno>naziv</Prazno>.</li>
      </ul>],
      ['Prijenos izvan EGP-a i rok čuvanja', <p key="5"><Prazno>mjesta obrade, zaštitne mjere i rokovi čuvanja po vrsti podataka</Prazno></p>],
      ['Maloljetnici', <p key="6"><Prazno>pravilo o dobi i pristanku roditelja</Prazno></p>],
      ['Tvoja prava', <p key="7">Možeš tražiti pristup, ispravak, brisanje, ograničenje i prijenos podataka te uložiti prigovor. Zahtjev pošalji na <Prazno>e-adresa</Prazno>. Imaš pravo na pritužbu Agenciji za zaštitu osobnih podataka (AZOP).</p>],
      ['Kolačići', <p key="8">Pogledaj stranicu <Link href="/kolacici">Kolačići</Link>.</p>],
    ]} />
  )
}
