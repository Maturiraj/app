import LegalPage, { Prazno } from '@/components/layout/LegalPage'

export const metadata = { title: 'Impressum', robots: { index: false, follow: false } }

export default function Impressum() {
  return (
    <LegalPage title="Impressum" sections={[
      ['Izdavač', <ul key="i">
        <li>Naziv: <Prazno>naziv obrta ili društva</Prazno></li>
        <li>Adresa: <Prazno>ulica, broj, mjesto</Prazno></li>
        <li>OIB: <Prazno>OIB</Prazno></li>
        <li>Registar: <Prazno>sud ili ured i broj upisa</Prazno></li>
        <li>Odgovorna osoba: <Prazno>ime i funkcija</Prazno></li>
      </ul>],
      ['Kontakt', <p key="k">E-pošta: <Prazno>službena adresa</Prazno></p>],
    ]} />
  )
}
