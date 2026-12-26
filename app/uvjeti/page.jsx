import LegalPage, { Prazno } from '@/components/layout/LegalPage'

export const metadata = { title: 'Uvjeti korištenja', alternates: { canonical: '/uvjeti' } }

export default function Uvjeti() {
  return (
    <LegalPage title="Uvjeti korištenja" sections={[
      ['Tko pruža uslugu', <p key="1">Maturiraj.hr pruža <Prazno>naziv, adresa i OIB izdavača</Prazno>.</p>],
      ['Što je Maturiraj', <p key="2">Alat za pripremu državne mature i prijemnih ispita: skripte, ispiti s timerom, plan učenja, kalkulator bodova i, uz pretplatu, dodatne funkcije. Nije službena stranica NCVVO-a ni ministarstva. Rokove i pravila ispita provjeri na službenim izvorima.</p>],
      ['Korisnički račun', <p key="3">Dio funkcija traži prijavu. Čuvaj lozinku i ne dijeli račun. Najniža dob za samostalnu registraciju: <Prazno>dob i pravilo o pristanku roditelja</Prazno>.</p>],
      ['AI odgovori', <p key="4">AI funkcije mogu pogriješiti. Važne tvrdnje provjeri u udžbeniku ili kod nastavnika. Ne upisuj osjetljive osobne podatke.</p>],
      ['Rezultati', <p key="5">Ne jamčimo ocjenu, broj bodova ni upis na studij. Izračuni kalkulatora su informativni.</p>],
      ['Pretplata i plaćanje', <p key="6">Online naplata trenutačno nije uključena, a prikazane cijene su informativne. Uvjeti plaćanja, raskida i povrata bit će navedeni prije uključivanja naplate: <Prazno>pravo na jednostrani raskid i povrat</Prazno>.</p>],
      ['Sadržaj', <p key="7">Sadržaj koristi za vlastito učenje. Nemoj ga masovno preuzimati ni dalje objavljivati. Prava na izvorne ispitne zadatke pripadaju njihovim nositeljima.</p>],
      ['Prigovori', <p key="8">Pisani prigovor pošalji na <Prazno>adresa za prigovore i rok odgovora</Prazno>.</p>],
      ['Izmjene i pravo', <p key="9">Datum primjene: <Prazno>datum</Prazno>. Mjerodavno pravo i nadležnost: <Prazno>potvrditi s pravnikom</Prazno>.</p>],
    ]} />
  )
}
