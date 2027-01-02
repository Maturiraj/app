
## Spremanje pokušaja

Gumb **Spremi nacrt** čuva odabrane odgovore za isti preglednik. Predaja briše nacrt, bilježi pokušaj i otvara rezultat. Ponovni posjet nudi posljednji rezultat. Promjena iz stare kartice vraća HTTP 409. Prije nastavka ponovno otvori ispit.

Lokalni Python poslužitelj povezuje Blood sa SQLiteom. Zadana baza je `~/.maturiraj-demo/exam.sqlite3`. Za privremenu bazu navedi `--db /putanja/do/ogled.sqlite3`. Baza sadrži identifikatore sesija, odabrane odgovore i vrijeme predaje. Rezultat se ponovno računa na temelju zadnjih odgovora i trenutačne ljestvice. Kolačić traje sedam dana. Brisanje kolačića prekida pristup prethodnim pokušajima, a lokalna baza ostaje do ručnog brisanja. Koristi samo sintetičke podatke. Osobe koje dijele profil preglednika dijele i pokušaje.

Pokreni `python3 integration/blood-demo/test_sessions.py` za provjeru izolacije sesija, nastavka nakon ponovnog pokretanja, istodobnih predaja i neispravnog unosa. Testovi koriste privremenu bazu.
