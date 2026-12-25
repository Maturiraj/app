# Obiteljski račun

Jedan zajednički račun (`family_accounts`), a svaki član ima vlastitog Supabase korisnika:
svoj email i lozinku ili Google/Facebook/Discord. Napredak ostaje vezan uz studenta.

| Pojam | Izvor istine |
|---|---|
| Admin | isključivo `profiles.role = 'admin'` |
| Roditelj / student | `account_roles.role` — odabir sučelja, nije ovlast |
| Članstvo i zajednički plan | `family_members` (najviše 2 roditelja i 4 studenta) |
| Uvid roditelja u napredak | `parent_children` + consent v2 RLS |

Roditelj poziva studenta ili student roditelja, jednokratnim linkom koji vrijedi 7 dana.
Student zato uvijek sam daje pristanak, a povlači ga izlaskom iz obitelji. Adresa na koju se
poziv šalje ne sprema se i ne ograničava tko ga može prihvatiti, pa prijava Facebookom ili Discordom s drugom adresom ne smeta.

## Uključivanje (ovim redom)

1. Provjeri da vlasnik ima admin ulogu **prije deploya**; `/admin-pragovi` više nema popis emailova:
   `select id, email, role from public.profiles where role = 'admin';`
2. Primijeni migraciju `20261225000000_family_accounts.sql`.
3. U Supabaseu (Authentication → Providers) uključi Google, Facebook i Discord. U konzoli svakog
   providera callback je `https://<projekt>.supabase.co/auth/v1/callback`. Facebook aplikaciji
   treba dozvola `email`. Ne uključuj prijavu korisnika bez emaila.
   Uključi i **Manual linking** da korisnik na `/racun` može dodati još jednu prijavu.
4. U Authentication → URL Configuration dopusti `https://<domena>/auth/callback**`.
   Potvrda emaila (Confirm email) mora biti uključena.
5. Postavi varijable i ponovno deployaj (ugrađuju se pri buildu):

```
NEXT_PUBLIC_AUTH_PROVIDERS=google,facebook,discord
PARENT_PORTAL_ENABLED=true
PARENT_LINKING_V2_ENABLED=true
RESEND_API_KEY=...   # opcionalno: slanje poziva emailom; bez njega korisnik kopira link
```

Bez parent flagova nema obiteljskog računa, uloga ni dijeljenja plana. Bez
`NEXT_PUBLIC_AUTH_PROVIDERS` prikazuje se samo Google.

## Poznata ograničenja

- Supabase automatski spaja prijave s istim potvrđenim emailom u istog korisnika, zato roditelj
  i student trebaju različite emailove.
