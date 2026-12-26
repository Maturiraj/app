# Jedinstven zapis pokušaja: stanje i prijedlog

Provjereno čitanjem koda na `main` (26. 12. 2026.). Udaljena baza nije pregledana, pa ne znam koliko redaka postoji ni jesu li sve migracije pokrenute.

## 1. Tko danas što piše i čita

| Zapis | Piše | Čita | Stanje |
|---|---|---|---|
| `sim_progress` | ispiti: ruta `/api/sim/[subject]/grade` (eng, soc, bio); preglednik (mat, hrv i rezervni put) | dashboard, percentil, administracija, uvoz povijesti u igru | jedini živi zapis rezultata, jedan red po ispitu |
| `discere_sim_state` | ispiti (povijest, popis grešaka, ponavljanje, XP u jednom JSON-u) | samo isti simulator, igra pri uvozu | vježbe izvan pravih ispita (dnevni izazov, greške, prilagođeno) ostaju samo ovdje |
| `learning_attempt_events`, `user_concept_mastery` | igra; hrv simulator preko rute igre | igra | samo `hrv` (ograničenje u tablici), iza ugašene zastavice |
| `game_sessions` | igra | igra | stanje partije, nije rezultat |
| `chapter_progress` | skripte iz matematike preko `useMatProgress`, samo plaćeni računi | dashboard, okidač za `user_predmet_progress` | postotak čitanja, nije rezultat; predmet je `mat-a`, drugdje `mat` |
| `activity_events` | app (`usePageTracking`) | roditelji, tjedni podsjetnik | samo vrijeme na stranici |
| `user_predmet_progress` | samo okidači | **roditelji i medicinar** | dobiva samo postotke skripti iz matematike |
| `discere_answer_events`, `simulator_attempts` | **nitko** | okidači, roditelji, medicinar | mrtvi izvori: zato su „vježbe” i „simulator” prazni |
| localStorage | skripte: kvizovi (eng, mat, hrv, soc) | isti preglednik | gubi se promjenom uređaja |

Potvrđeno: „Spremnost za prijemni” ne vidi rezultate jer nitko ne piše u tablice iz kojih se puni.

**Nađeno usput**
1. Ruta za ocjenjivanje i `lib/discere/progress.js` već šalju `earned_points`, `max_points`, `score_pct`, `result_version`, `manual_pending`, `unanswered`, ali nijedna migracija te stupce ne stvara. Ruta ih zato ispušta, a `progress.js` (kanonski predmeti, još neobjavljeni) uopće ne spremi rezultat.
2. Mat i hrv ne šalju `attempt_id`, a mat ne sprema ni odgovore. Dvostruki upis se ne može prepoznati, a greška po zadatku ne može izvesti.
3. Roditelji: `skripte_total_chapters` broji samo otvorena poglavlja, pa udio pregledanog gradiva ispada oko 100 %.
4. Okidač za slabe teme briše svaku temu s manje od 5 odgovora pri svakom upisu, pa se nijedna ne bi skupila ni kad bi netko pisao.

## 2. Ugovor: proširen `sim_progress`, bez nove tablice

| Podatak | Stupac | |
|---|---|---|
| predmet | `subject` | postoji; uvijek kratka šifra (`mat`, ne `mat-a`) |
| izvor | `source` | **novo**, `not null default 'ispit'`; `ispit`, `skripta`, `igra`, `prijemni`. Ispit ili vježba i dalje kaže `exam_mode` |
| zadatak ili ispit | `exam_key` | postoji; ostali izvori: `skripta:p07`, `igra:quick_review` |
| bodovi, najveći bodovi | `earned_points`, `max_points` | **novo**, s ostalim stupcima koje kod već šalje (točka 1). `pct` ostaje |
| tema | `topic_breakdown` | postoji; novi pisci koriste `{tema: {correct, total}}` |
| vrijeme | `created_at` | postoji, postavlja ga baza |
| ključ pokušaja | `attempt_id` | postoji, jedinstven po korisniku; za nove pisce obavezan |
| ishod po zadatku | `question_results` | **novo**, `{id: true/false/null}`, null = ručno ocjenjivanje. Bez teksta odgovora |
| ocijenio poslužitelj | `verified` | **novo**, `default false`; korisnik ga kroz RLS ne može postaviti na `true` |

`learning_attempt_events` ostaje detaljan dnevnik igre. Igra na kraju partije dodaje jedan sažeti red u `sim_progress`, s ID-jem partije kao `attempt_id`.

## 3. Čitatelji

- **Statistika (dashboard):** isti upit kao danas. „Zadnji ispit” i percentil dobivaju uvjet `source = 'ispit'`.
- **Plan:** zadnja tri pokušaja po predmetu daju najslabiju temu (funkcija već postoji u `dashboard/lib/dashboard/teme.js`). Danas plan gleda samo označene tjedne.
- **Roditelji i medicinar:** i dalje čitaju `user_predmet_progress`. Novi okidač na `sim_progress` ponovno izračuna redak predmeta (ne zbraja, pa ponovni upis ne kvari broj): ispiti pune `simulator_*`, vježbe, skripte i igra `vjezbe_*`, a teme `weak_topics`. Kod tih modula se ne mijenja. Roditelj ne dobiva odgovore ni ishode po zadatku.
- **Spremnost ostaje skrivena i nakon ovoga:** biologija je u provjeri, kemija i fizika nisu objavljene, a simulator prijemnog ne piše ništa. Zastavicu paliti tek kad ti predmeti imaju pokušaje.

## 4. Kasnije, iz istog zapisa

- **„Danas ponovi”:** zadaci čiji je zadnji ishod `false`, a prošlo je 1, 3, 7 ili 21 dan. To je upit, ne nova tablica.
- **Bodovi za ispravljenu grešku:** zadatak ima raniji `false` i kasniji `true` barem dan poslije, oba `verified`. Računa se iz zapisa i vrijedi jednom po zadatku. Mat i hrv trebaju ocjenjivanje na poslužitelju prije nego što donose bodove.

## 5. Redoslijed (svaki korak zaseban PR)

1. **server:** stupci, RLS za `verified`, okidač, jednokratno punjenje `user_predmet_progress` iz postojećih redaka.
2. **ispiti (Codex):** `attempt_id` za mat i hrv, `question_results` i `verified` iz rute.
3. **dashboard, percentil, uvoz u igru:** uvjet `source = 'ispit'`. Mora biti prije koraka 4, inače kviz iz skripte postane „zadnji ispit”.
4. **skripte, igra:** upis sažetka na kraju kviza ili partije. Stari localStorage se ne uvozi jer se ne može provjeriti.

## 6. Odluke

1. Smije li se ishod po zadatku (točno/netočno) spremati trajno, dok postoji račun? Preporuka: da, jer se odgovori u `sim_progress` već čuvaju.
2. Vide li roditelji i vježbe ili samo ispite? Preporuka: oboje, samo kao postotak po predmetu.
