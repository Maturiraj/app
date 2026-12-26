# Zajedničko izdanje

Codex periodično provjerava main grane iz integration/modules.lock.json.
U privremenom čistom klonu Maturiraj/app naredba
`python3 -B scripts/integration/izdanje.py` predlaže jedan PR prema main.
Moduli se preuzimaju po punom SHA. agent-ops sadrži samo interne dokumente.
Radne grane, otvoreni PR-ovi modula i promjene samog okvira app ostaju u zasebnom pregledu.
Nove verzije pristigle tijekom pregleda čekaju sljedeće izdanje.

1. Pregledaj razlike u PR-u. Pričekaj uspjeh Sastav modula / verify.
2. S računa danielrisavi77-create napiši novi komentar `ODOBRAVAM <puni SHA>` iz opisa PR-a.
   Raniji komentar ili uređivanje starog komentara ne vrijedi.
   Prije spajanja možeš opozvati odobrenje novim komentarom `STOP` ili zatvoriti PR.
3. Automatizacija provjerava `python3 -B scripts/integration/izdanje.py --pr BROJ --sha SHA`.
   Samo uz dodatni argument `--spoji` pomiče main bez prisilnog upisa na točno provjereni commit.
   Ako se main promijenio, zatvori zastarjeli PR i pričekaj novi.
4. Codex zasebno prati produkcijsku objavu na projektu maturiraj i uspoređuje SHA.
   Grešku prijavljuje vlasniku. Migracije baze podataka ne izvršava.

Pokreći provjeru samo iz pouzdane kopije skripte. Nemoj koristiti kod iz neprovjerenog PR-a s ovlastima pisanja.
Odobrenje vrijedi za ovaj postupak. Za ograničavanje izravnih upisa drugih korisnika
potrebna su zasebna pravila grane na GitHubu.
