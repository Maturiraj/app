import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { PGlite } from '@electric-sql/pglite'

// Izvršava stvarne migracije u Postgresu (PGlite), kao uloga authenticated.
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const migration = name => readFileSync(resolve(root, 'supabase/migrations', name), 'utf8')

const id = n => '00000000-0000-4000-8000-' + String(n).padStart(12, '0')
const MAMA = id(1), TATA = id(2), ANA = id(3), LUKA = id(4), STRANAC = id(5), NOVI = id(6)

let pg

async function as(user, sql, params = []) {
  await pg.query("select set_config('request.jwt.claims', $1, false)", [JSON.stringify({ sub: user })])
  await pg.exec('set role authenticated')
  try { return (await pg.query(sql, params)).rows } finally { await pg.exec('reset role') }
}
const one = async (user, sql, params) => Object.values((await as(user, sql, params))[0])[0]
const setRole = (user, role) => one(user, 'select public.set_account_role($1)', [role])
const invite = user => one(user, 'select public.create_family_invite()')
const respond = (user, token, decision = 'accept') =>
  one(user, 'select public.respond_to_family_invite($1, $2)', [token, decision])
const family = user => one(user, 'select public.get_my_family()')
const readable = async (user, child) =>
  (await as(user, 'select 1 from public.activity_events where user_id = $1', [child])).length

beforeEach(async () => {
  pg = new PGlite()
  await pg.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth;
    grant usage on schema auth, public to anon, authenticated, service_role;
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
    alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
    create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz default now(),
      raw_user_meta_data jsonb default '{}');
    create function auth.jwt() returns jsonb language sql stable as
      $f$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $f$;
    create function auth.uid() returns uuid language sql stable as $f$ select (auth.jwt() ->> 'sub')::uuid $f$;
    create table public.profiles (id uuid primary key references auth.users on delete cascade,
      plan_type text, pro_expires_at timestamptz, role text default 'user');
    create table public.study_plans (id uuid primary key default gen_random_uuid(), user_id uuid);
    create table public.plan_weeks (id uuid primary key default gen_random_uuid(), plan_id uuid);
    create table public.activity_events (id serial primary key, user_id uuid);
    create table public.checklist_progress (user_id uuid);
    create table public.user_predmet_progress (user_id uuid);
    create table public.user_target_studiji (user_id uuid);
    create table public.simulator_attempts (user_id uuid);
    alter table public.activity_events enable row level security;
    alter table public.profiles enable row level security;
  `)
  await pg.exec(migration('20260407000000_parent_children.sql'))
  await pg.exec(migration('20260715020000_parent_consent_v2.sql'))
  await pg.query(
    'insert into auth.users (id, email, raw_user_meta_data) values ' +
    "($1,'mama@x.hr','{\"full_name\":\"Mama\",\"role\":\"parent\"}'),($2,'tata@x.hr','{\"role\":\"parent\"}')," +
    "($3,'ana@x.hr','{\"full_name\":\"Ana\"}'),($4,'luka@x.hr','{}'),($5,'stranac@x.hr','{\"role\":\"admin\"}')",
    [MAMA, TATA, ANA, LUKA, STRANAC])
  await pg.exec('insert into public.profiles (id) select id from auth.users')
  await pg.exec(migration('20261225000000_family_accounts.sql'))
  await pg.query("insert into auth.users (id, email) values ($1, 'novi@x.hr')", [NOVI])
  await pg.query('insert into public.activity_events (user_id) values ($1), ($2)', [ANA, LUKA])
})
afterEach(() => pg.close())

describe('uloga računa', () => {
  it('postojećim korisnicima upisuje ulogu, a novima je ostavlja praznu', async () => {
    expect((await family(MAMA)).role).toBe('parent')
    expect((await family(ANA)).role).toBe('student')
    expect((await family(STRANAC)).role).toBe('student')
    expect((await family(NOVI)).role).toBeNull()
  })

  it('ne dopušta admin ni izravan upis', async () => {
    await expect(setRole(NOVI, 'admin')).rejects.toThrow('FAMILY_ROLE_INVALID')
    await expect(as(NOVI, "insert into public.account_roles values ($1, 'parent')", [NOVI])).rejects.toThrow(/permission denied/)
  })

  it('zaključava ulogu dok je korisnik u obitelji', async () => {
    await invite(MAMA)
    await expect(setRole(MAMA, 'student')).rejects.toThrow('FAMILY_ROLE_LOCKED')
  })
})

describe('povezivanje', () => {
  it('uvid nastaje tek kad student prihvati, neovisno o emailu', async () => {
    const { token } = await invite(MAMA)
    expect(await readable(MAMA, ANA)).toBe(0)
    const preview = await one(ANA, 'select public.preview_family_invite($1)', [token])
    expect(preview).toMatchObject({ role: 'student', inviter_name: 'Mama', parents: ['Mama'] })
    await respond(ANA, token)
    expect(await readable(MAMA, ANA)).toBe(1)
    expect(await readable(MAMA, LUKA)).toBe(0)
    expect(await readable(STRANAC, ANA)).toBe(0)
    expect(await readable(ANA, ANA)).toBe(0) // veza ne daje studentu ništa preko ove politike
  })

  it('student može pozvati roditelja', async () => {
    const { token, role } = await invite(ANA)
    expect(role).toBe('parent')
    await respond(TATA, token)
    expect(await readable(TATA, ANA)).toBe(1)
  })

  it('drugi roditelj na poziv jednog djeteta ne dobiva uvid u drugo', async () => {
    await respond(ANA, (await invite(MAMA)).token)
    await respond(LUKA, (await invite(MAMA)).token)
    await respond(TATA, (await invite(ANA)).token)
    expect(await readable(TATA, ANA)).toBe(1)
    expect(await readable(TATA, LUKA)).toBe(0)
    await respond(TATA, (await invite(LUKA)).token)
    expect(await readable(TATA, LUKA)).toBe(1)
  })

  it('ne povezuje roditelja koji je ušao nakon što je poziv nastao', async () => {
    await respond(ANA, (await invite(MAMA)).token)
    const stari = (await invite(MAMA)).token
    await respond(TATA, (await invite(ANA)).token)
    await respond(LUKA, stari)
    expect(await readable(MAMA, LUKA)).toBe(1)
    expect(await readable(TATA, LUKA)).toBe(0)
  })

  it('poziv je jednokratan, istječe i ne vrijedi za pogrešnu ulogu', async () => {
    const a = await invite(MAMA)
    await expect(respond(MAMA, a.token)).rejects.toThrow('FAMILY_INVITE_INVALID')
    await expect(respond(TATA, a.token)).rejects.toThrow('FAMILY_ROLE_MISMATCH')
    await respond(ANA, a.token)
    await expect(respond(LUKA, a.token)).rejects.toThrow('FAMILY_INVITE_INVALID')
    const b = await invite(MAMA)
    await pg.exec("update public.family_invites set expires_at = now() - interval '1 second' where status = 'pending'")
    await expect(respond(LUKA, b.token)).rejects.toThrow('FAMILY_INVITE_INVALID')
  })

  it('odbijen i opozvan poziv ne vrijede; tuđi se ne može opozvati', async () => {
    const a = await invite(MAMA)
    await respond(ANA, a.token, 'decline')
    await expect(respond(ANA, a.token)).rejects.toThrow('FAMILY_INVITE_INVALID')
    const b = await invite(MAMA)
    expect(await one(STRANAC, 'select public.cancel_family_invite($1)', [b.id])).toBe(false)
    expect(await one(MAMA, 'select public.cancel_family_invite($1)', [b.id])).toBe(true)
    await expect(respond(ANA, b.token)).rejects.toThrow('FAMILY_INVITE_INVALID')
  })

  it('novi korisnik dobiva ulogu iz poziva', async () => {
    await respond(NOVI, (await invite(MAMA)).token)
    expect((await family(NOVI)).role).toBe('student')
  })

  it('član jedne obitelji ne može u drugu, osim ako je u svojoj sam', async () => {
    await respond(ANA, (await invite(MAMA)).token)
    await expect(respond(ANA, (await invite(TATA)).token)).rejects.toThrow('FAMILY_ALREADY_MEMBER')
    await invite(LUKA) // Luka je sada sam u svojoj obitelji
    await respond(LUKA, (await invite(MAMA)).token)
    expect((await family(MAMA)).members).toHaveLength(3)
  })

  it('ograničava broj studenata po obitelji', async () => {
    for (let n = 10; n < 14; n++) {
      await pg.query('insert into auth.users (id, email) values ($1, $2)', [id(n), n + '@x.hr'])
      await respond(id(n), (await invite(MAMA)).token)
    }
    await expect(respond(ANA, (await invite(MAMA)).token)).rejects.toThrow('FAMILY_FULL')
  })
})

describe('dnevna granica poziva', () => {
  it('ne može se zaobići opozivom ni izlaskom iz obitelji', async () => {
    for (let n = 0; n < 9; n++) {
      await one(MAMA, 'select public.cancel_family_invite($1)', [(await invite(MAMA)).id])
    }
    await one(MAMA, 'select public.remove_family_member($1)', [MAMA])
    await invite(MAMA)
    await expect(invite(MAMA)).rejects.toThrow('FAMILY_TOO_MANY_INVITES')
  })
})

describe('izlazak i brisanje', () => {
  it('odlaskom studenta nestaju uvid i zajednički plan', async () => {
    await respond(ANA, (await invite(MAMA)).token)
    await pg.query("update public.profiles set plan_type = 'pro' where id = $1", [MAMA])
    expect(await as(ANA, 'select * from public.get_my_family_plan()')).toHaveLength(1)
    await one(ANA, 'select public.remove_family_member($1)', [ANA])
    expect(await readable(MAMA, ANA)).toBe(0)
    expect(await as(ANA, 'select * from public.get_my_family_plan()')).toHaveLength(0)
  })

  it('student ne može ukloniti roditelja, stranac nikoga', async () => {
    await respond(ANA, (await invite(MAMA)).token)
    await expect(one(ANA, 'select public.remove_family_member($1)', [MAMA])).rejects.toThrow('FAMILY_FORBIDDEN')
    expect(await one(STRANAC, 'select public.remove_family_member($1)', [ANA])).toBe(false)
    expect(await one(MAMA, 'select public.remove_family_member($1)', [ANA])).toBe(true)
  })

  it('račun povezanog studenta može se obrisati', async () => {
    await respond(ANA, (await invite(MAMA)).token)
    await pg.query('delete from auth.users where id = $1', [ANA])
    expect((await family(MAMA)).members).toHaveLength(1)
  })
})

describe('zajednički plan i izolacija', () => {
  it('vraća samo važeći plan drugih članova iste obitelji', async () => {
    await respond(ANA, (await invite(MAMA)).token)
    const plan = () => as(ANA, 'select plan_type from public.get_my_family_plan()')
    await pg.query("update public.profiles set plan_type = 'pro' where id = $1", [TATA])
    expect(await plan()).toEqual([])
    await pg.query("update public.profiles set plan_type = 'pro', pro_expires_at = now() - interval '1 day' where id = $1", [MAMA])
    expect(await plan()).toEqual([])
    await pg.query("update public.profiles set pro_expires_at = now() + interval '1 day' where id = $1", [MAMA])
    expect(await plan()).toEqual([{ plan_type: 'pro' }])
    const { rows } = await pg.query('select public.family_pro_user_ids() as id')
    expect(rows).toEqual([{ id: ANA }])
    await expect(as(ANA, 'select public.family_pro_user_ids()')).rejects.toThrow(/permission denied/)
  })

  it('klijent ne može čitati tablice ni zvati interne funkcije', async () => {
    await invite(MAMA)
    for (const t of ['family_accounts', 'family_members', 'family_invites']) {
      await expect(as(MAMA, 'select * from public.' + t)).rejects.toThrow(/permission denied/)
    }
    await expect(as(STRANAC, 'select * from public.family_plan_for_user($1)', [MAMA])).rejects.toThrow(/permission denied/)
    await expect(as(STRANAC, 'select public.family_display_name($1)', [MAMA])).rejects.toThrow(/permission denied/)
    expect(await as(STRANAC, 'select * from public.account_roles')).toHaveLength(1)
  })

  it('sprema samo hash tokena', async () => {
    const { token } = await invite(MAMA)
    const { rows } = await pg.query('select token_hash from public.family_invites')
    expect(rows[0].token_hash).toMatch(/^[0-9a-f]{64}$/)
    expect(rows[0].token_hash).not.toBe(token)
  })
})
