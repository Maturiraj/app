# Maturiraj/app: okvir i sastav aplikacije

Ovaj repozitorij sadrži samo okvir aplikacije i popis verzija modula. Kod pojedine cjeline živi u repozitoriju svog vlasnika. Next.js 16, React 19, Tailwind 4, Supabase i Stripe.

## Gdje se što mijenja

- Vlasnika datoteke pokazuje `integration/ownership.json`: prvo točna putanja, zatim najduži prefiks.
- Datoteku modula mijenjaj u repozitoriju modula. Izmjenu napravljenu ovdje `sastavi.mjs` odbija.
- Ovdje se mijenja samo okvir: `app/layout.jsx`, `app/globals.css`, `proxy.js`, `components/layout/`, `lib/config/`, `package.json`, konfiguracija i `integration/`.
- Zaključane verzije modula su u `integration/modules.lock.json`.

## Naredbe

- `npm ci`, zatim `npm run sastavi`: preuzmi module.
- `npm run sastavi -- --modul ispiti=../ispiti --prati`: koristi lokalnu kopiju modula i prati izmjene.
- `npm run provjera -- discere security`: testovi područja, kratak ispis. Bez argumenata idu svi.
- `node scripts/integration/sastavi.mjs --provjeri`: vlasništvo i podudarnost.
- `npm run security:secrets`: ispitni ključevi.
- `npm run build` sam sastavlja module. Traži `NEXT_PUBLIC_SUPABASE_URL` i `NEXT_PUBLIC_SUPABASE_ANON_KEY`.

## Preuzimanje nove verzije modula

Nakon spajanja PR-a u modulu: `npm run sastavi -- --zakljucaj ispiti`, zatim `npm run provjera` i PR s izmjenom u `integration/`. Moduli se mogu zaključavati u odvojenim PR-ovima. Dok modul u ovom repozitoriju još ima kopije, umjesto toga vrijedi `compose.py --request` (vidi `scripts/integration/README.md`).

## Paralelni rad

- Jedan zadatak ima jednog autora, jedan modul i jednu granu. Zadatak za više modula podijeli po modulima.
- Promjena koju koriste drugi moduli prvo dodaje novi oblik, zatim prelaze potrošači, a stari se oblik uklanja na kraju. Svaki korak je zaseban PR.
- Autor ne pregledava vlastiti rad.
- Radi na grani `feat/`, `fix/` ili `chore/`. Ne spajaj i ne objavljuj bez izričitog zahtjeva.
- Predaja sadrži promijenjene datoteke, rezultat provjera i otvorena pitanja.

## Manje tokena

- Prvo skripta, zatim model. PR-ove i CI pokazuje `npm run stanje -- --novo`, testove `npm run provjera`, vlasnika `integration/ownership.json`. Ne čitaj cijeli zapisnik CI-ja.
- Pretraživanje preko `.rgignore` preskače sadržaj skripti, ispite i arhivu. Kad mijenjaš sadržaj ili dijeljenu komponentu koju on koristi, dodaj `--no-ignore` i usku putanju.
- Najprije popis datoteka (`rg -l`), zatim potreban raspon redaka. Datoteke sadržaja veće su od 500 KB, ne otvaraj ih cijele.
- Manji model za traženje i omeđene izmjene. Veći za arhitekturu i osjetljiva područja, ili kad manji jednom padne.
- Posao koji se treći put ponavlja istim uputama postaje skripta.
- Novi zadatak počni u novom razgovoru, iz predaje od najviše 20 redaka.
- `npm run potrosnja` jednom tjedno pokazuje što najviše puni kontekst.

## Pravila koja vrijede svugdje

- Rješenja ispita ne idu u klijentski kod ni u `content/`. Kad nisi siguran, polje je tajno. Detalji su u `docs/ADR-001-ispitni-podaci.md` modula `ispiti`.
- Pravo pristupa provjerava poslužitelj.
- Postojeću migraciju ne mijenjaj. Dodaj novu, s jedinstvenom verzijom.
- Traži simbol pa čitaj samo potreban raspon redaka. Mapa `agents/` je arhiva i ne čita se na početku rada.
