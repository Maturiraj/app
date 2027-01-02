# Prvi prijenosi u Blood

Svaki red predstavlja dio funkcionalnosti koji se zasebno provjerava. Produkcijske rute i dalje koriste postojeću izvedbu. U izvornim repozitorijima pojedinačna provjera pokreće se iz korijena prema uputama uz prijenos.

Za zajedničku provjeru uz Blood 0.0.30, Clang, Python 3.12 i Node 24 pokrenuti iz korijena app

```sh
node scripts/integration/sastavi.mjs
python3 integration/blood/inventory.py
python3 integration/blood/verify.py
python3 integration/blood-demo/demo.py
```

Skripta verify.py provjerava 23 sastavljena modula. Zastavice okvira app imaju zaseban test u istom CI-ju. Alat agent-ops provjerava se u vlastitom repozitoriju i ne distribuira s aplikacijom. Lokalni ogledni ispit koristi ljestvicu iz ispiti, a demonstracija se pokreće prema uputama u [blood-demo](../blood-demo/README.md).

| Repozitorij i PR | Obuhvat | Lokalnih usporedbi |
|---|---|---:|
| [app #77](https://github.com/Maturiraj/app/pull/77) | odluke o aktivaciji funkcija | 170 |
| [ispiti #31](https://github.com/Maturiraj/ispiti/pull/31) | ocjene i oznake rezultata | 5163 |
| [plan-ucenja #12](https://github.com/Maturiraj/plan-ucenja/pull/12) | broj tjedna i oblik riječi tjedan | 302 |
| [kalkulator #10](https://github.com/Maturiraj/kalkulator/pull/10) | normalizacija i bodovi predmeta | 804 |
| [dashboard #8](https://github.com/Maturiraj/dashboard/pull/8) | oblik broja dana | 301 |
| [game #11](https://github.com/Maturiraj/game/pull/11) | ponovljivi slučajni odabir za ASCII sjeme | 55 |
| [prijemni #15](https://github.com/Maturiraj/prijemni/pull/15) | spuštanje na desetinku | 2401 |
| [administracija #13](https://github.com/Maturiraj/administracija/pull/13) | odabir izmjena pragova | 20 |
| [roditelji #14](https://github.com/Maturiraj/roditelji/pull/14) | prosjek napretka djeteta | 10202 |
| [medicinar #14](https://github.com/Maturiraj/medicinar/pull/14) | udio dovršenog gradiva | 441 |
| [ai-agenti #6](https://github.com/Maturiraj/ai-agenti/pull/6) | usporedba početnog registra agenata | 34 |
| [ai-profesor #16](https://github.com/Maturiraj/ai-profesor/pull/16) | pretvorba iznosa u mikro-USD | 166 |
| [racuni #12](https://github.com/Maturiraj/racuni/pull/12) | odabir načina prijave | 8 |
| [atlas #5](https://github.com/Maturiraj/atlas/pull/5) | filtriranje i brojanje sadržaja | 20 |
| [formule #6](https://github.com/Maturiraj/formule/pull/6) | odabir formula | 30634 |
| [checklist #7](https://github.com/Maturiraj/checklist/pull/7) | bodovi iskustva i razine | 1317 |
| [naslovnica #15](https://github.com/Maturiraj/naslovnica/pull/15) | prikaz odbrojavanja | 122 |
| [termini #4](https://github.com/Maturiraj/termini/pull/4) | boje rokova | 22 |
| [preloader #11](https://github.com/Maturiraj/preloader/pull/11) | boje odbrojavanja | 141 |
| [sadrzaj #15](https://github.com/Maturiraj/sadrzaj/pull/15) | oznake ponuđenih odgovora | 13 |
| [skripte #97](https://github.com/Maturiraj/skripte/pull/97) | odabir prikaza predmeta | 27 |
| [maturiraj-eng-audio #3](https://github.com/Maturiraj/maturiraj-eng-audio/pull/3) | obrada putanja snimki | 10 |
| [agent-ops #75](https://github.com/Maturiraj/agent-ops/pull/75) | priprema teksta za tablicu | 6 |
| [server #31](https://github.com/Maturiraj/server/pull/31) | preslikavanje naziva analitičkih događaja | 36 |
| [pretplate #24](https://github.com/Maturiraj/pretplate/pull/24) | normalizacija naziva pretplate | 165 |

Ukupno 52580 usporedbi na lokalnim testnim ulazima. Broj usporedbi ne mjeri pokrivenost cijelog proizvoda. Usporedbe pretrage formula broje odluke za pojedinu formulu. Preostali opseg prati [plan](README.md).
