// Pruebas de la base de datos: aplica TODAS las migraciones en un Postgres en memoria (PGlite)
// y comprueba permisos (RLS), vinculación, citas, deseos, fechas importantes y avisos.
// Supabase (auth, storage, vault, pg_net, pg_cron) se simula con lo mínimo necesario.
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';

const MIGRATIONS = fileURLToPath(new URL('../migrations/', import.meta.url));

const A = '11111111-1111-1111-1111-111111111111'; // Ana
const B = '22222222-2222-2222-2222-222222222222'; // Luis (pareja de Ana)
const C = '33333333-3333-3333-3333-333333333333'; // Carla (otra persona)
const D = '44444444-4444-4444-4444-444444444444'; // Diego (sin pareja)
const E = '55555555-5555-5555-5555-555555555555'; // Eva (para probar intentos)

let db: PGlite;
let CID = ''; // pareja Ana + Luis
let CID2 = ''; // pareja de Carla (sola)

/** Ejecuta SQL como un usuario de la app (rol authenticated con su id). */
async function as<T = Record<string, unknown>>(uid: string | null, sql: string, params: unknown[] = []) {
  await db.exec(`set role ${uid ? 'authenticated' : 'anon'}; select set_config('request.jwt.uid', '${uid ?? ''}', false);`);
  try {
    return (await db.query<T>(sql, params)).rows;
  } finally {
    await db.exec(`reset role; select set_config('request.jwt.uid', '', false);`);
  }
}
const fails = async (p: Promise<unknown>) => {
  let failed = false;
  try {
    await p;
  } catch {
    failed = true;
  }
  return failed;
};
const one = async (uid: string, sql: string, params: unknown[] = []) => (await as(uid, sql, params))[0] as Record<string, unknown>;
const calls = async () => (await db.query<{ body: { type: string; table?: string; op?: string; actor?: string } }>('select body from net.calls order by n')).rows.map((r) => r.body);

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    create schema auth; create schema storage; create schema vault; create schema net; create schema cron;
    create role authenticated; create role anon;
    create table auth.users (id uuid primary key, raw_user_meta_data jsonb default '{}');
    create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects (id uuid default gen_random_uuid(), bucket_id text, name text);
    alter table storage.objects enable row level security;
    grant usage on schema storage to authenticated; grant select, insert, update, delete on storage.objects to authenticated;
    create function storage.foldername(name text) returns text[] language sql as $$ select string_to_array(name, '/') $$;
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.uid', true), '')::uuid $$;
    grant usage on schema auth to authenticated, anon; grant execute on function auth.uid() to authenticated, anon;
    create publication supabase_realtime;
    create table vault.decrypted_secrets (name text, decrypted_secret text);
    insert into vault.decrypted_secrets values ('project_url', 'https://x.supabase.co'), ('push_secret', 's3cret');
    create table net.calls (n serial, url text, headers jsonb, body jsonb);
    create function net.http_post(url text, headers jsonb, body jsonb) returns bigint language plpgsql as $$
      begin insert into net.calls (url, headers, body) values (url, headers, body); return 1; end $$;
    create table cron.jobs (name text, schedule text, command text);
    create function cron.schedule(n text, s text, c text) returns bigint language sql as $$ insert into cron.jobs values (n, s, c) returning 1::bigint $$;
  `);
  for (const f of readdirSync(MIGRATIONS).filter((x) => x.endsWith('.sql')).sort()) {
    await db.exec(readFileSync(MIGRATIONS + f, 'utf8').replace(/create extension[^;]*;/g, ''));
  }
  await db.exec(`insert into auth.users (id, raw_user_meta_data) values
    ('${A}', '{"full_name":"Ana Torres"}'), ('${B}', '{"full_name":"Luis Ramos"}'), ('${C}', '{}'), ('${D}', '{}'), ('${E}', '{}')`);
});

describe('Migraciones', () => {
  it('crean todas las tablas de la app', async () => {
    const t = (await db.query<{ tablename: string }>(`select tablename from pg_tables where schemaname = 'public' order by 1`)).rows.map((r) => r.tablename);
    for (const name of ['couples', 'dates', 'memories', 'memory_comments', 'memory_media', 'pair_attempts', 'pair_codes', 'profiles', 'push_subscriptions', 'special_dates', 'wishes'])
      expect(t).toContain(name);
    expect(t).not.toContain('ideas');
  });
  it('todas las tablas tienen RLS activado', async () => {
    const r = await db.query<{ tablename: string }>(`select tablename from pg_tables where schemaname = 'public' and not rowsecurity`);
    expect(r.rows).toEqual([]);
  });
  it('programan los recordatorios cada 5 minutos', async () => {
    const r = await db.query<{ schedule: string }>(`select schedule from cron.jobs where name = 'nosotros-reminders'`);
    expect(r.rows[0]?.schedule).toBe('*/5 * * * *');
  });
});

describe('Perfiles', () => {
  it('se crean solos al registrarse, con el nombre si viene', async () => {
    expect(await one(A, `select full_name from profiles where id = auth.uid()`)).toEqual({ full_name: 'Ana Torres' });
    expect(await one(C, `select full_name from profiles where id = auth.uid()`)).toEqual({ full_name: '' });
  });
  it('cada uno edita solo su perfil', async () => {
    await as(C, `update profiles set full_name = 'Carla' where id = auth.uid()`);
    expect((await db.query(`select full_name from profiles where id = '${C}'`)).rows[0]).toEqual({ full_name: 'Carla' });
    await as(C, `update profiles set full_name = 'X' where id = '${A}'`);
    expect((await db.query(`select full_name from profiles where id = '${A}'`)).rows[0]).toEqual({ full_name: 'Ana Torres' });
  });
  it('antes de vincularse no se ve el perfil de nadie más', async () => {
    expect(await as(A, `select id from profiles`)).toEqual([{ id: A }]);
  });
  it('un visitante sin sesión no ve nada', async () => {
    expect(await fails(as(null, `select * from profiles`))).toBe(true);
  });
});

describe('Vinculación con código', () => {
  let code = '';
  it('genera un código AMOR- de 6 caracteres sin letras confusas', async () => {
    code = (await one(A, `select create_pair_code() c`)).c as string;
    expect(code).toMatch(/^AMOR-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/);
  });
  it('100 códigos seguidos son todos válidos y casi nunca se repiten', async () => {
    const seen = new Set<string>();
    for (let i = 0; i < 100; i++) seen.add((await db.query<{ c: string }>(`select random_pair_code() c`)).rows[0].c);
    expect(seen.size).toBeGreaterThan(98);
    for (const c of seen) expect(c).toMatch(/^AMOR-[A-Z2-9]{6}$/);
  });
  it('pedir otro código reemplaza el anterior', async () => {
    const again = (await one(A, `select create_pair_code() c`)).c as string;
    expect((await db.query(`select count(*)::int n from pair_codes`)).rows[0]).toEqual({ n: 1 });
    code = again;
  });
  it('nadie puede leer los códigos directamente', async () => {
    expect(await fails(as(C, `select * from pair_codes`))).toBe(true);
  });
  it('un código equivocado no vincula y devuelve null', async () => {
    expect(await one(B, `select redeem_pair_code('AMOR-ZZZZZZ') r`)).toEqual({ r: null });
    expect(await one(B, `select count(*)::int n from couples`)).toEqual({ n: 0 });
  });
  it('no puedes canjear tu propio código', async () => {
    expect(await one(A, `select redeem_pair_code($1) r`, [code])).toEqual({ r: null });
  });
  it('el código correcto vincula, aunque esté en minúsculas o con espacios', async () => {
    const r = await one(B, `select redeem_pair_code($1) r`, [`  ${code.toLowerCase()} `]);
    expect(r.r).toBeTruthy();
    CID = r.r as string;
    expect(await one(A, `select user_a, user_b from couples`)).toEqual({ user_a: A, user_b: B });
  });
  it('el código ya usado no sirve para una tercera persona', async () => {
    expect(await one(C, `select redeem_pair_code($1) r`, [code])).toEqual({ r: null });
  });
  it('ya vinculados ven el perfil del otro, pero no el de terceros', async () => {
    expect((await as(A, `select id from profiles order by id`)).map((r) => r.id)).toEqual([A, B]);
    expect((await as(B, `select id from profiles order by id`)).map((r) => r.id)).toEqual([A, B]);
  });
  it('alguien ya vinculado no puede generar otro código ni canjear uno', async () => {
    expect(await fails(as(A, `select create_pair_code()`))).toBe(true);
    const c2 = (await one(C, `select create_pair_code() c`)).c as string;
    CID2 = (await one(C, `select id from couples`)).id as string;
    expect(await fails(as(B, `select redeem_pair_code($1)`, [c2]))).toBe(true);
  });
  it('un código vencido no sirve', async () => {
    const c = (await one(D, `select create_pair_code() c`)).c as string;
    await db.exec(`update pair_codes set expires_at = now() - interval '1 second' where code = '${c}'`);
    expect(await one(E, `select redeem_pair_code($1) r`, [c])).toEqual({ r: null });
  });
  it('tras 8 intentos fallidos en 10 minutos bloquea más intentos', async () => {
    await db.exec(`delete from pair_attempts`);
    for (let i = 0; i < 8; i++) expect(await one(E, `select redeem_pair_code('AMOR-QQQQQ${i + 2}') r`)).toEqual({ r: null });
    expect(await fails(as(E, `select redeem_pair_code('AMOR-QQQQQQ')`))).toBe(true);
    // pasado el tiempo vuelve a poder intentar
    await db.exec(`update pair_attempts set created_at = now() - interval '11 minutes'`);
    expect(await one(E, `select redeem_pair_code('AMOR-QQQQQQ') r`)).toEqual({ r: null });
  });
  it('un visitante sin sesión no puede usar las funciones de vinculación', async () => {
    expect(await fails(as(null, `select create_pair_code()`))).toBe(true);
    expect(await fails(as(null, `select redeem_pair_code('AMOR-AAAAAA')`))).toBe(true);
  });
});

describe('Parejas', () => {
  it('solo los miembros ven su pareja', async () => {
    expect(await as(A, `select id from couples`)).toEqual([{ id: CID }]);
    expect(await as(C, `select id from couples`)).toEqual([{ id: CID2 }]);
  });
  it('pueden editar "juntos desde" y "cómo se conocieron"', async () => {
    await as(B, `update couples set together_since = '2024-09-12', how_we_met = 'En la U' where id = '${CID}'`);
    expect(await one(A, `select together_since::text t, how_we_met h from couples`)).toEqual({ t: '2024-09-12', h: 'En la U' });
  });
  it('nadie puede cambiar quiénes forman la pareja', async () => {
    expect(await fails(as(B, `update couples set user_a = '${D}' where id = '${CID}'`))).toBe(true);
    expect(await fails(as(A, `update couples set user_b = '${C}' where id = '${CID}'`))).toBe(true);
    expect(await one(A, `select user_a, user_b from couples`)).toEqual({ user_a: A, user_b: B });
  });
  it('un tercero no puede editar la pareja de otros', async () => {
    await as(C, `update couples set together_since = '2000-01-01' where id = '${CID}'`);
    expect(await one(A, `select together_since::text t from couples`)).toEqual({ t: '2024-09-12' });
  });
  it('no se puede crear una pareja directamente ni borrar la de otros', async () => {
    expect(await fails(as(E, `insert into couples (user_a) values ('${E}')`))).toBe(true);
    await as(C, `delete from couples where id = '${CID}'`);
    expect(await as(A, `select id from couples`)).toEqual([{ id: CID }]);
  });
});

describe('Citas', () => {
  const DID = 'dddddddd-0000-0000-0000-000000000001';
  it('cualquiera de los dos propone una cita; queda como "propuesta"', async () => {
    await db.exec('truncate net.calls');
    await as(A, `insert into dates (id, couple_id, created_by, title, starts_at, remind_offsets) values ('${DID}', '${CID}', '${A}', 'Cena', now() + interval '2 days', '{1440,60}')`);
    expect(await one(B, `select status, title from dates`)).toEqual({ status: 'proposed', title: 'Cena' });
  });
  it('la propuesta avisa a la otra persona', async () => {
    expect((await calls()).at(-1)).toMatchObject({ type: 'event', table: 'dates', op: 'INSERT' });
  });
  it('la autoría es siempre quien la crea, aunque el cliente mande otra', async () => {
    await as(B, `insert into dates (couple_id, created_by, title, starts_at) values ('${CID}', '${A}', 'Falsa', now() + interval '3 days')`);
    expect(await one(A, `select created_by from dates where title = 'Falsa'`)).toEqual({ created_by: B });
    await as(B, `delete from dates where title = 'Falsa'`);
  });
  it('un tercero no ve, no crea y no modifica citas de la pareja', async () => {
    expect(await as(C, `select * from dates`)).toEqual([]);
    expect(await fails(as(C, `insert into dates (couple_id, created_by, title, starts_at) values ('${CID}', '${C}', 'x', now())`))).toBe(true);
    await as(C, `update dates set title = 'hackeado'`);
    await as(C, `delete from dates`);
    expect(await one(A, `select title from dates where id = '${DID}'`)).toEqual({ title: 'Cena' });
  });
  it.each([
    ['título vacío', `title = ''`],
    ['título de más de 120 letras', `title = repeat('a', 121)`],
    ['recordatorio negativo', `remind_offsets = '{-5}'`],
    ['recordatorio de más de 2 semanas', `remind_offsets = '{20161}'`],
    ['más de 6 recordatorios', `remind_offsets = '{1,2,3,4,5,6,7}'`],
  ])('rechaza datos inválidos: %s', async (_, set) => {
    expect(await fails(as(A, `update dates set ${set} where id = '${DID}'`))).toBe(true);
  });
  it('acepta hasta 6 recordatorios y "a la hora" (0)', async () => {
    await as(A, `update dates set remind_offsets = '{10080,1440,180,60,30,0}' where id = '${DID}'`);
    expect(await one(A, `select cardinality(remind_offsets) n from dates where id = '${DID}'`)).toEqual({ n: 6 });
  });
  it('al cambiar la hora se vuelven a enviar los recordatorios', async () => {
    await db.exec(`update dates set reminders_sent = '{1440}' where id = '${DID}'`);
    await as(A, `update dates set starts_at = starts_at + interval '1 hour' where id = '${DID}'`);
    expect(await one(A, `select reminders_sent from dates where id = '${DID}'`)).toEqual({ reminders_sent: [] });
  });
  it('cambiar solo las notas no reinicia los recordatorios', async () => {
    await db.exec(`update dates set reminders_sent = '{1440}' where id = '${DID}'`);
    await as(A, `update dates set notes = 'Reservar' where id = '${DID}'`);
    expect(await one(A, `select reminders_sent from dates where id = '${DID}'`)).toEqual({ reminders_sent: [1440] });
  });
  it('la pareja la acepta y eso avisa a quien la propuso', async () => {
    await db.exec('truncate net.calls');
    await as(B, `update dates set status = 'accepted' where id = '${DID}'`);
    expect((await calls()).at(-1)).toMatchObject({ table: 'dates', op: 'UPDATE' });
  });
  it('aceptada, quien NO la propuso no puede cambiar día, lugar ni título', async () => {
    for (const set of [`starts_at = starts_at + interval '1 day'`, `place_name = 'Otro'`, `title = 'Otra'`, `notes = 'x'`]) {
      expect(await fails(as(B, `update dates set ${set} where id = '${DID}'`))).toBe(true);
    }
  });
  it('aceptada, quien NO la propuso sí puede cambiar sus recordatorios', async () => {
    await as(B, `update dates set remind_offsets = '{30}' where id = '${DID}'`);
    expect(await one(A, `select remind_offsets from dates where id = '${DID}'`)).toEqual({ remind_offsets: [30] });
  });
  it('nadie puede cambiar quién la propuso', async () => {
    await as(B, `update dates set created_by = '${B}' where id = '${DID}'`);
    expect(await one(A, `select created_by from dates where id = '${DID}'`)).toEqual({ created_by: A });
  });
  it('quien la propuso la reprograma: vuelve a "propuesta" y queda marcada', async () => {
    await as(A, `update dates set starts_at = starts_at + interval '1 day', status = 'proposed', rescheduled_at = now() where id = '${DID}'`);
    expect(await one(B, `select status, rescheduled_at is not null r from dates where id = '${DID}'`)).toEqual({ status: 'proposed', r: true });
  });
  it('"Otra fecha": la pareja contrapropone sobre una cita aún no aceptada', async () => {
    await as(B, `update dates set starts_at = starts_at + interval '2 hours', rescheduled_at = now() where id = '${DID}'`);
    expect(await one(A, `select status from dates where id = '${DID}'`)).toEqual({ status: 'proposed' });
  });
  it('cualquiera de los dos puede cancelarla aunque esté aceptada', async () => {
    await as(A, `update dates set status = 'accepted' where id = '${DID}'`);
    await as(B, `update dates set status = 'cancelled' where id = '${DID}'`);
    expect(await one(A, `select status from dates where id = '${DID}'`)).toEqual({ status: 'cancelled' });
  });
  it('un estado inexistente se rechaza', async () => {
    expect(await fails(as(A, `update dates set status = 'maybe' where id = '${DID}'`))).toBe(true);
  });
});

describe('Recuerdos, fotos y comentarios', () => {
  const MID = 'eeeeeeee-0000-0000-0000-000000000001';
  it('se crean y la pareja recibe aviso', async () => {
    await db.exec('truncate net.calls');
    await as(A, `insert into memories (id, couple_id, created_by, title) values ('${MID}', '${CID}', '${A}', 'Picnic')`);
    expect((await calls()).at(-1)).toMatchObject({ table: 'memories', op: 'INSERT' });
    expect(await one(B, `select title from memories`)).toEqual({ title: 'Picnic' });
  });
  it('las fotos quedan en la pareja del recuerdo aunque el cliente mande otra', async () => {
    await as(A, `insert into memory_media (memory_id, couple_id, path) values ('${MID}', '${CID2}', '${CID}/${MID}/0.jpg')`);
    expect(await one(B, `select couple_id from memory_media`)).toEqual({ couple_id: CID });
  });
  it('un tercero no puede colgar fotos ni comentar en recuerdos ajenos', async () => {
    expect(await fails(as(C, `insert into memory_media (memory_id, couple_id, path) values ('${MID}', '${CID2}', 'x')`))).toBe(true);
    expect(await fails(as(C, `insert into memory_comments (memory_id, couple_id, author_id, body) values ('${MID}', '${CID2}', '${C}', 'hola')`))).toBe(true);
    expect(await as(C, `select * from memories`)).toEqual([]);
    expect(await as(C, `select * from memory_media`)).toEqual([]);
  });
  it('los comentarios llevan siempre como autor a quien escribe', async () => {
    await as(B, `insert into memory_comments (memory_id, couple_id, author_id, body) values ('${MID}', '${CID}', '${A}', 'Lindo día')`);
    expect(await one(A, `select author_id from memory_comments`)).toEqual({ author_id: B });
  });
  it('comentario vacío o de más de 1000 letras se rechaza', async () => {
    expect(await fails(as(A, `insert into memory_comments (memory_id, couple_id, author_id, body) values ('${MID}', '${CID}', '${A}', '')`))).toBe(true);
    expect(await fails(as(A, `insert into memory_comments (memory_id, couple_id, author_id, body) values ('${MID}', '${CID}', '${A}', repeat('a', 1001))`))).toBe(true);
  });
  it('marcar favorito funciona para los dos', async () => {
    await as(B, `update memories set is_favorite = true where id = '${MID}'`);
    expect(await one(A, `select is_favorite f from memories`)).toEqual({ f: true });
  });
  it('la pareja NO puede editar el título, la descripción ni la fecha de un recuerdo ajeno', async () => {
    for (const set of [`title = 'Otro'`, `description = 'x'`, `memory_date = '2020-01-01'`, `tags = '{Viajes}'`, `date_id = null, place_name = 'y'`]) {
      expect(await fails(as(B, `update memories set ${set} where id = '${MID}'`)), set).toBe(true);
    }
    expect(await one(A, `select title from memories where id = '${MID}'`)).toEqual({ title: 'Picnic' });
  });
  it('quien lo creó sí puede editarlo', async () => {
    await as(A, `update memories set title = 'Picnic en el Malecón', description = 'Atardecer' where id = '${MID}'`);
    expect(await one(B, `select title, description from memories where id = '${MID}'`)).toEqual({ title: 'Picnic en el Malecón', description: 'Atardecer' });
  });
  it('la pareja no puede borrar un recuerdo ajeno ni sus fotos', async () => {
    await as(B, `delete from memory_media where memory_id = '${MID}'`);
    await as(B, `delete from memories where id = '${MID}'`);
    expect(await one(A, `select count(*)::int n from memories where id = '${MID}'`)).toEqual({ n: 1 });
    expect(await one(A, `select count(*)::int n from memory_media where memory_id = '${MID}'`)).toEqual({ n: 1 });
    expect(await fails(as(B, `insert into memory_media (memory_id, couple_id, path) values ('${MID}', '${CID}', 'x')`))).toBe(true);
  });
  it('quien lo creó agrega y quita fotos', async () => {
    await as(A, `insert into memory_media (memory_id, couple_id, path, position) values ('${MID}', '${CID}', 'nueva', 1)`);
    await as(A, `delete from memory_media where memory_id = '${MID}' and path = 'nueva'`);
    expect(await one(A, `select count(*)::int n from memory_media where memory_id = '${MID}'`)).toEqual({ n: 1 });
  });
  it('un recuerdo se puede vincular a una cita y desvincular', async () => {
    const d = await one(A, `insert into dates (couple_id, created_by, title, starts_at) values ('${CID}', '${A}', 'Cita', now() - interval '1 day') returning id`);
    await as(A, `update memories set date_id = $1 where id = '${MID}'`, [d.id]);
    expect(await one(B, `select date_id from memories where id = '${MID}'`)).toEqual({ date_id: d.id });
    await as(A, `update memories set date_id = null where id = '${MID}'`);
  });

  it('borrar un recuerdo borra sus fotos y comentarios', async () => {
    const tmp = 'eeeeeeee-0000-0000-0000-000000000002';
    await as(A, `insert into memories (id, couple_id, created_by, title) values ('${tmp}', '${CID}', '${A}', 'Tmp')`);
    await as(A, `insert into memory_media (memory_id, couple_id, path) values ('${tmp}', '${CID}', 'p')`);
    await as(A, `delete from memories where id = '${tmp}'`);
    expect(await as(A, `select * from memory_media where memory_id = '${tmp}'`)).toEqual([]);
  });
});

describe('Archivos (storage)', () => {
  it('las fotos solo se suben en la carpeta de la propia pareja, en un recuerdo propio', async () => {
    const m = await one(A, `insert into memories (couple_id, created_by, title) values ('${CID}', '${A}', 'Con fotos') returning id`);
    const path = `${CID}/${m.id}/1.jpg`;
    await as(A, `insert into storage.objects (bucket_id, name) values ('memories', $1)`, [path]);
    expect(await fails(as(C, `insert into storage.objects (bucket_id, name) values ('memories', $1)`, [`${CID}/${m.id}/2.jpg`]))).toBe(true);
    // la pareja ve las fotos pero no puede subir ni borrar en un recuerdo que no creó
    expect(await fails(as(B, `insert into storage.objects (bucket_id, name) values ('memories', $1)`, [`${CID}/${m.id}/3.jpg`]))).toBe(true);
    await as(B, `delete from storage.objects where name = $1`, [path]);
    expect(await as(C, `select name from storage.objects where bucket_id = 'memories'`)).toEqual([]);
    expect(await as(B, `select name from storage.objects where bucket_id = 'memories'`)).toEqual([{ name: path }]);
    // quien lo creó sí puede borrarla
    await as(A, `delete from storage.objects where name = $1`, [path]);
    expect(await as(A, `select name from storage.objects where bucket_id = 'memories'`)).toEqual([]);
  });
  it('cada uno sube su foto de perfil solo en su carpeta; la pareja la ve', async () => {
    await as(A, `insert into storage.objects (bucket_id, name) values ('avatars', '${A}/a.jpg')`);
    expect(await fails(as(A, `insert into storage.objects (bucket_id, name) values ('avatars', '${B}/a.jpg')`))).toBe(true);
    expect(await as(B, `select name from storage.objects where bucket_id = 'avatars'`)).toEqual([{ name: `${A}/a.jpg` }]);
    expect(await as(C, `select name from storage.objects where bucket_id = 'avatars'`)).toEqual([]);
  });
  it('los buckets son privados con límite de tamaño y solo imágenes', async () => {
    const r = (await db.query<{ id: string; public: boolean; allowed_mime_types: string[] }>(`select id, public, allowed_mime_types from storage.buckets order by id`)).rows;
    expect(r.map((x) => x.id)).toEqual(['avatars', 'memories', 'wishes']);
    expect(r.map((x) => x.public)).toEqual([false, false, false]);
    for (const x of r) expect(x.allowed_mime_types).toEqual(['image/jpeg', 'image/png', 'image/webp']);
  });
});

describe('Lista de deseos', () => {
  it('se agrega, avisa a la pareja y la ven los dos', async () => {
    await db.exec('truncate net.calls');
    await as(B, `insert into wishes (couple_id, created_by, title, category) values ('${CID}', '${A}', 'Ramen', 'Restaurantes')`);
    expect((await calls()).at(-1)).toMatchObject({ table: 'wishes', op: 'INSERT' });
    expect(await one(A, `select title, created_by from wishes`)).toEqual({ title: 'Ramen', created_by: B });
  });
  it('"¡Lo hicimos!" y agendar desde un deseo funcionan', async () => {
    const d = await one(A, `insert into dates (couple_id, created_by, title, starts_at) values ('${CID}', '${A}', 'Ramen', now() + interval '1 day') returning id`);
    await as(A, `update wishes set date_id = $1`, [d.id]);
    await as(B, `update wishes set done_at = now()`);
    expect(await one(A, `select date_id is not null d, done_at is not null h from wishes`)).toEqual({ d: true, h: true });
  });
  it('los dos pueden modificar un deseo y ponerle hasta 6 fotos', async () => {
    const w = await one(A, `insert into wishes (couple_id, created_by, title, photos) values ('${CID}', '${A}', 'Con fotos', '{a.jpg}') returning id`);
    await as(B, `update wishes set title = 'Con fotos (editado)', photos = '{a.jpg,b.jpg}' where id = $1`, [w.id]);
    expect(await one(A, `select title, photos from wishes where id = $1`, [w.id])).toEqual({ title: 'Con fotos (editado)', photos: ['a.jpg', 'b.jpg'] });
    expect(await fails(as(A, `update wishes set photos = '{1,2,3,4,5,6,7}' where id = $1`, [w.id]))).toBe(true);
  });
  it('fotos de deseos: la pareja sube y borra en su carpeta; un tercero no', async () => {
    const path = `${CID}/w/1.jpg`;
    await as(A, `insert into storage.objects (bucket_id, name) values ('wishes', $1)`, [path]);
    expect(await as(B, `select name from storage.objects where bucket_id = 'wishes'`)).toEqual([{ name: path }]);
    expect(await as(C, `select name from storage.objects where bucket_id = 'wishes'`)).toEqual([]);
    expect(await fails(as(C, `insert into storage.objects (bucket_id, name) values ('wishes', $1)`, [`${CID}/w/2.jpg`]))).toBe(true);
    await as(B, `delete from storage.objects where name = $1`, [path]);
    expect(await as(A, `select name from storage.objects where bucket_id = 'wishes'`)).toEqual([]);
  });
  it('un tercero no ve ni toca la lista', async () => {
    expect(await as(C, `select * from wishes`)).toEqual([]);
    expect(await fails(as(C, `insert into wishes (couple_id, created_by, title) values ('${CID}', '${C}', 'x')`))).toBe(true);
  });
  it('título vacío se rechaza', async () => {
    expect(await fails(as(A, `insert into wishes (couple_id, created_by, title) values ('${CID}', '${A}', '')`))).toBe(true);
  });
});

describe('Fechas importantes', () => {
  it('se guardan con aviso 7 días antes y el mismo día por defecto', async () => {
    await as(A, `insert into special_dates (couple_id, created_by, title, kind, date) values ('${CID}', '${A}', 'Primer beso', 'Día especial', '2024-01-06')`);
    expect(await one(B, `select notify_days, yearly from special_dates`)).toEqual({ notify_days: [7, 0], yearly: true });
  });
  it('un tercero no las ve ni las borra', async () => {
    expect(await as(C, `select * from special_dates`)).toEqual([]);
    await as(C, `delete from special_dates`);
    expect(await one(A, `select count(*)::int n from special_dates`)).toEqual({ n: 1 });
  });
});

describe('Notificaciones push', () => {
  it('cada uno guarda y ve solo sus suscripciones', async () => {
    await as(A, `insert into push_subscriptions (user_id, endpoint, p256dh, auth) values ('${A}', 'https://push/a', 'k', 'x')`);
    expect(await fails(as(A, `insert into push_subscriptions (user_id, endpoint, p256dh, auth) values ('${B}', 'https://push/b', 'k', 'x')`))).toBe(true);
    expect(await as(B, `select * from push_subscriptions`)).toEqual([]);
  });
  it('los avisos llevan el secreto y van a la función push', async () => {
    const r = (await db.query<{ url: string; headers: Record<string, string> }>(`select url, headers from net.calls limit 1`)).rows[0];
    expect(r.url).toBe('https://x.supabase.co/functions/v1/push');
    expect(r.headers['x-push-secret']).toBe('s3cret');
  });
  it('cada aviso dice quién hizo el cambio (para avisarle a la otra persona)', async () => {
    const r = (await db.query<{ body: { actor: string; table: string } }>(`select body from net.calls where body->>'type' = 'event' order by n desc limit 1`)).rows[0];
    expect(r.body.actor).toMatch(/^[0-9a-f-]{36}$/);
  });
  it('un comentario nuevo también avisa', async () => {
    const m = await one(A, `insert into memories (couple_id, created_by, title) values ('${CID}', '${A}', 'Con aviso') returning id`);
    await db.exec('truncate net.calls');
    await as(B, `insert into memory_comments (memory_id, couple_id, author_id, body) values ($1, '${CID}', '${B}', 'Hola')`, [m.id]);
    const [c] = await calls();
    expect(c).toMatchObject({ table: 'memory_comments', op: 'INSERT', actor: B });
  });
  it('comentarios y fotos van en tiempo real', async () => {
    const r = await db.query<{ tablename: string }>(`select tablename from pg_publication_tables where pubname = 'supabase_realtime' order by 1`);
    expect(r.rows.map((x) => x.tablename)).toEqual(['couples', 'dates', 'memories', 'memory_comments', 'memory_media', 'special_dates', 'wishes']);
  });
  it('la app no puede llamar a la función de avisos directamente', async () => {
    expect(await fails(as(A, `select call_push('{}'::jsonb)`))).toBe(true);
  });
  it('si faltan los secretos, guardar una cita igual funciona (solo no avisa)', async () => {
    await db.exec(`delete from vault.decrypted_secrets`);
    await as(A, `insert into dates (couple_id, created_by, title, starts_at) values ('${CID}', '${A}', 'Sin aviso', now() + interval '1 day')`);
    expect(await one(A, `select count(*)::int n from dates where title = 'Sin aviso'`)).toEqual({ n: 1 });
  });
});

describe('Desvincular', () => {
  it('borra la pareja y sus datos; cada uno conserva su perfil', async () => {
    await as(B, `select unlink_couple()`);
    expect(await as(A, `select * from couples`)).toEqual([]);
    expect(await as(A, `select * from dates`)).toEqual([]);
    expect(await as(A, `select * from wishes`)).toEqual([]);
    expect(await one(A, `select full_name from profiles where id = auth.uid()`)).toEqual({ full_name: 'Ana Torres' });
    expect(await as(A, `select id from profiles`)).toEqual([{ id: A }]);
  });
  it('después pueden volver a vincularse con un código nuevo', async () => {
    const c = (await one(A, `select create_pair_code() c`)).c as string;
    expect((await one(B, `select redeem_pair_code($1) r`, [c])).r).toBeTruthy();
  });
});
