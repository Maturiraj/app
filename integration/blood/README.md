# Prijenos Maturiraja na Blood

Cilj je prenijeti logiku i prikaz svih 25 područja, uz zadržavanje podataka i korisničkih ugovora. Ovaj PR donosi plan i zasebnu provjeru zastavica u okviru aplikacije. Produkcijski zahtjevi i dalje koriste postojeći kod. Prvi prijenosi u drugim repozitorijima imaju zasebne PR-ove.

## Redoslijed i kriteriji

| Val | Repozitorij | Što usporediti prije zamjene |
|---|---|---|
| 1 | app | Aktivaciju funkcija, okvir, izbornike, rute i prikaz na tri širine |
| 1 | server | HTTP odgovore, autorizaciju i povrat transakcije pri grešci |
| 1 | racuni | Prijavu, odjavu, istek sesije i zabranu pristupa tuđem računu |
| 1 | preloader | Prvo učitavanje, prekid i ponovno otvaranje stranice |
| 2 | ispiti | Bodove, ocjenu, prazan odgovor, duplikate i zaštitu rješenja |
| 2 | kalkulator | Ponderiranje, razine predmeta, uvjete i konačni zbroj |
| 2 | plan-ucenja | Datume, redoslijed, preklapanje i spremanje napretka |
| 2 | checklist | Dovršavanje, poništavanje i obnovu stanja nakon prijave |
| 2 | termini | Vremenske zone, promjenu dana i rok prijave |
| 2 | dashboard | Prikaz događaja, napredak i prazno stanje |
| 3 | naslovnica | Poveznice, metapodatke i navigaciju bez prijave |
| 3 | formule | Odabir predmeta, matematički zapis i čitljivost na mobitelu |
| 3 | atlas | Pretragu, filtre, odabir i povratak |
| 3 | sadrzaj | Identifikatore, cjelovitost i prava čitanja sadržaja |
| 3 | skripte | Poglavlja, vježbe i nastavak s posljednjeg mjesta |
| 3 | maturiraj-eng-audio | Veze snimki s ispitima, raspon bajtova i nastavak reprodukcije |
| 4 | prijemni | Filtre, poredak i usporedbu studija |
| 4 | medicinar | Odabrani studij, zadatke i napredak |
| 4 | game | Bodovanje, trajanje partije i ponovljenu predaju |
| 4 | roditelji | Pozivnicu, pristanak, opoziv i granice pristupa |
| 4 | administracija | Ovlasti, uvoz, pregled i poništavanje promjene |
| 5 | pretplate | Testne uplate, ponovljene događaje i pravo pristupa |
| 5 | ai-profesor | Ograničenja korištenja, prekid odgovora i oporavak |
| 5 | ai-agenti | Ugovore alata, dozvole i troškove po pozivu |
| 5 | agent-ops | Pokretanje zadataka, ponavljanje i izvještaje |

Za svaki red odvojeno evidentirati izvorni commit, prenesene funkcije, razlike i CI. Red završava tek kad se podudaraju ulazi i izlazi, prođu testovi ovlasti i prikaza gdje su primjenjivi, te se provjeri vraćanje na staru izvedbu. Mjeriti medijan, p95 i memoriju pod jednakim opterećenjem. Zatim povezati verziju modula u app i provjeriti zajednički build. Nova integracija mora biti isključena dok se ne potvrdi zamjena. Ne prenositi ključeve ispita u preglednik.

## Pokretanje

Iz korijena app pokrenuti `python3 integration/blood/inventory.py` za popis vlasnika i zaključanih revizija. Skripta prijavljuje neslaganje plana i popisa modula. Broj putanja nije postotak migracije.

Za Blood 0.0.30, Clang 19 i Node 22 ili 24 pokrenuti

```sh
cd integration/blood
blood test
blood build --release -o /tmp/maturiraj-flags
node check.mjs /tmp/maturiraj-flags
```

Usporedba koristi svih 128 kombinacija sedam zastavica i 42 rubna slučaja. Blood testira poznate ključeve i odluke za naplatu, roditelje, AI i igre. Izvor je lib/config/featureFlags.js. Redoslijed sedam polja odgovara FEATURE_FLAGS. Pomoćni program radi sa sintetičkim ulazima bez produkcijskih varijabli.
