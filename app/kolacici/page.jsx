import LegalPage, { Prazno } from '@/components/layout/LegalPage'

export const metadata = { title: 'Kolačići', robots: { index: false, follow: false } }

export default function Kolacici() {
  return (
    <LegalPage title="Kolačići i lokalna pohrana" sections={[
      ['Nužni kolačići', <p key="1">Kad se prijaviš, Supabase postavlja kolačiće koji te drže prijavljenim. Bez njih prijava ne radi.</p>],
      ['Lokalna pohrana preglednika', <p key="2">Na tvom uređaju spremamo postavke i napredak, na primjer temu, zvuk, oznake pitanja, napredak kroz skripte i to da si već vidio uvodni ekran. Možeš ih obrisati u postavkama preglednika.</p>],
      ['Obavijesti', <p key="3">Ako uključiš podsjetnike, preglednik pohranjuje pretplatu na obavijesti. Isključuješ ih u postavkama preglednika.</p>],
      ['Analitika i oglasi', <p key="4">Trenutačno ne učitavamo vanjske skripte za analitiku ni oglase. Ako ih uvedemo, prethodno ćemo tražiti pristanak. Fontovi se učitavaju s Googleovih poslužitelja.</p>],
      ['Trajanje i popis', <p key="5"><Prazno>popis kolačića s trajanjem</Prazno></p>],
    ]} />
  )
}
