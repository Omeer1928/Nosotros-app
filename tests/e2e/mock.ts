// Backend de Supabase simulado para las pruebas de pantalla.
// Intercepta las llamadas de la app (REST, RPC, storage y auth) y guarda los datos en memoria,
// así se pueden probar flujos completos (proponer, aceptar, reprogramar…) sin una base real.
import type { BrowserContext, Page, Route } from '@playwright/test';

export const API = 'http://127.0.0.1:54321';
export const A = '11111111-1111-1111-1111-111111111111';
export const B = '22222222-2222-2222-2222-222222222222';
export const CID = 'cccccccc-0000-0000-0000-000000000000';

export type State = 'login' | 'registro' | 'vincular' | 'ok' | 'empty';
type Row = Record<string, unknown>;

const iso = (d: Date) => d.toISOString();
/** Fecha a N días de hoy a la hora dada (hora de Lima). */
export function at(days: number, hour: number, minute = 0) {
  const d = new Date();
  const lima = new Date(d.getTime() - 5 * 3600_000);
  const y = lima.getUTCFullYear();
  const m = lima.getUTCMonth();
  const day = lima.getUTCDate() + days;
  return iso(new Date(Date.UTC(y, m, day, hour + 5, minute)));
}
const dayIso = (days: number) => at(days, 12).slice(0, 10);

function b64(o: unknown) {
  return Buffer.from(JSON.stringify(o)).toString('base64url');
}
const jwt = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: A, exp: Math.floor(Date.now() / 1000) + 86400, role: 'authenticated', email: 'ana@correo.com' })}.sig`;
export const session = {
  access_token: jwt,
  token_type: 'bearer',
  expires_in: 86400,
  expires_at: Math.floor(Date.now() / 1000) + 86400,
  refresh_token: 'r',
  user: { id: A, aud: 'authenticated', role: 'authenticated', email: 'ana@correo.com', app_metadata: {}, user_metadata: {}, created_at: iso(new Date()) },
};

const date = (id: string, title: string, starts_at: string, status: string, created_by: string, extra: Row = {}): Row => ({
  id, couple_id: CID, created_by, title, category: 'Cena', starts_at, place_name: null, place_lat: null, place_lng: null,
  remind_offsets: [1440, 60], reminders_sent: [], repeats_weekly: false, notes: null, status, rescheduled_at: null, created_at: iso(new Date()), ...extra,
});
const memory = (id: string, title: string, memory_date: string, place_name: string | null, tags: string[], fav = false, description: string | null = null): Row => ({
  id, couple_id: CID, date_id: null, created_by: A, title, description, memory_date, place_name, tags, is_favorite: fav, created_at: iso(new Date()),
});

/** Datos de una pareja de prueba en el estado pedido. */
export function seed(state: State) {
  const now = new Date();
  const db: Record<string, Row[]> = {
    profiles: [
      { id: A, full_name: state === 'registro' ? '' : 'Ana Torres', nickname: state === 'registro' ? null : 'Anita', birthday: '2002-05-03', avatar_path: null, created_at: iso(now) },
      { id: B, full_name: 'Luis Ramos', nickname: null, birthday: '2001-01-08', avatar_path: null, created_at: iso(now) },
    ],
    couples: [],
    dates: [],
    memories: [],
    memory_media: [],
    memory_comments: [],
    wishes: [],
    special_dates: [],
    push_subscriptions: [],
  };
  if (state === 'vincular') db.couples.push({ id: CID, user_a: A, user_b: null, together_since: null, how_we_met: null, created_at: iso(now) });
  if (state === 'ok' || state === 'empty') db.couples.push({ id: CID, user_a: A, user_b: B, together_since: '2024-09-12', how_we_met: null, created_at: iso(now) });
  if (state !== 'ok') return db;

  db.dates.push(
    date('d1', 'Noche de pelis', at(4, 21), 'accepted', A, { place_name: 'En casa', repeats_weekly: true }),
    date('d2', 'Cena en Barranco', at(5, 20), 'accepted', A, { place_name: 'Isolina', place_lat: -12.1491, place_lng: -77.0219 }),
    date('d3', 'Navidad con la familia', at(3, 19), 'proposed', B, { place_name: 'Casa de mis papás', rescheduled_at: iso(now) }),
    date('d4', 'Año Nuevo en la playa', at(10, 22), 'proposed', A, { place_name: 'Asia' }),
  );
  db.memories.push(
    memory('m1', 'Picnic en el Malecón', dayIso(-15), 'Miraflores', ['Citas'], true, 'Llevamos sándwiches y vimos el atardecer.'),
    memory('m2', 'Concierto', dayIso(-36), 'Estadio Nacional', ['Citas'], false),
    memory('m3', 'Cocinamos juntos', dayIso(-50), 'En casa', ['En casa'], false),
    memory('m4', 'Viaje a Paracas', dayIso(-365), 'Paracas', ['Viajes'], false),
    memory('m5', 'Un recuerdo con un título larguísimo para ver si se corta bien en pantallas chicas', dayIso(-70), 'Un lugar con nombre muy largo, Lima', ['Citas'], false),
  );
  for (const m of db.memories) for (let i = 0; i < 3; i++) db.memory_media.push({ id: `${m.id}-${i}`, memory_id: m.id, couple_id: CID, path: `${CID}/${m.id}/${i}.jpg`, position: i, created_at: iso(now) });
  db.memory_comments.push({ id: 'c1', memory_id: 'm1', couple_id: CID, author_id: B, body: 'El mejor atardecer del año.', created_at: iso(now) });
  const wish = (id: string, title: string, category: string, extra: Row = {}): Row => ({
    id, couple_id: CID, created_by: A, title, category, place_name: null, place_lat: null, place_lng: null, link: null, notes: null, date_id: null, done_at: null, photos: [], created_at: iso(now), ...extra,
  });
  db.wishes.push(
    wish('w1', 'Probar el ramen de Barranco', 'Restaurantes', {
      created_by: B, place_name: 'Ramen Kenji', place_lat: -12.14, place_lng: -77.02, link: 'https://instagram.com', notes: 'Pedir el tonkotsu picante',
      photos: [`${CID}/w1/a.jpg`, `${CID}/w1/b.jpg`],
    }),
    wish('w2', 'Viaje a Cusco', 'Viajes', { notes: 'En mayo, antes de las lluvias' }),
    wish('w3', 'Parque de la Reserva (circuito mágico del agua, de noche)', 'Parques', { place_name: 'Parque de la Reserva', date_id: 'd2' }),
    wish('w4', 'Jockey Plaza', 'Centros comerciales', { created_by: B }),
    wish('w5', 'Clase de cerámica', 'Actividades', { done_at: iso(now) }),
  );
  db.special_dates.push({
    id: 's1', couple_id: CID, created_by: A, title: 'Primer beso', kind: 'Día especial', date: `2024-${dayIso(9).slice(5)}`, yearly: true, notify_days: [7, 0], notified_keys: [], created_at: iso(now),
  });
  return db;
}

/** Imagen de prueba (degradado) para las fotos. */
function photo(n: number) {
  const hues = [350, 260, 30, 150, 200];
  const h = hues[n % hues.length];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><defs><linearGradient id="g" x2="1" y2="1"><stop offset="0" stop-color="hsl(${h} 70% 70%)"/><stop offset="1" stop-color="hsl(${h + 40} 60% 45%)"/></linearGradient></defs><rect width="800" height="600" fill="url(#g)"/><circle cx="560" cy="180" r="120" fill="#fff" opacity=".25"/></svg>`;
}

type Filter = (r: Row) => boolean;
function parseFilters(params: URLSearchParams): Filter[] {
  const out: Filter[] = [];
  for (const [key, raw] of params) {
    if (['select', 'order', 'limit', 'offset', 'on_conflict', 'columns'].includes(key)) continue;
    if (key === 'or') {
      const parts = raw.replace(/^\(|\)$/g, '').split(',');
      const fs = parts.map((p) => {
        const [col, op, ...v] = p.split('.');
        return cmp(col, op, v.join('.'));
      });
      out.push((r) => fs.some((f) => f(r)));
      continue;
    }
    const [op, ...v] = raw.split('.');
    out.push(cmp(key, op, v.join('.')));
  }
  return out;
}
function cmp(col: string, op: string, value: string): Filter {
  return (r) => {
    const x = r[col];
    const s = x == null ? null : String(x);
    switch (op) {
      case 'eq': return s === value;
      case 'neq': return s !== value;
      case 'gte': return s != null && s >= value;
      case 'lte': return s != null && s <= value;
      case 'gt': return s != null && s > value;
      case 'lt': return s != null && s < value;
      case 'is': return value === 'null' ? x == null : String(x) === value;
      case 'in': return value.replace(/^\(|\)$/g, '').split(',').includes(String(x));
      default: return true;
    }
  };
}

export class MockBackend {
  db: Record<string, Row[]>;
  /** Llamadas que modificaron datos (para comprobar qué envió la app). */
  writes: { method: string; table: string; body: unknown }[] = [];
  /** La cuenta de la sesión fue borrada en Supabase (la sesión guardada sigue en el dispositivo). */
  userGone = false;
  private n = 0;
  state: State;
  constructor(state: State) {
    this.state = state;
    this.db = seed(state);
  }

  async attach(page: Page) {
    await page.route(`${API}/**`, (route) => this.handle(route));
  }

  /** Abre la app con la sesión (o sin ella) y preferencias de prueba. */
  static async prepare(context: BrowserContext, state: State, opts: { lock?: boolean; theme?: 'light' | 'dark' | 'system' } = {}) {
    await context.addInitScript(
      ([s, signed, lock, theme]) => {
        if (sessionStorage.getItem('__seeded')) return; // solo la primera carga
        sessionStorage.setItem('__seeded', '1');
        if (signed) localStorage.setItem('sb-127-auth-token', s as string);
        localStorage.setItem(
          'nosotros-settings',
          JSON.stringify({ state: { themeMode: theme, lockEnabled: lock, lockAfterMin: 5, passkeyId: null, installDismissed: true }, version: 0 }),
        );
      },
      [JSON.stringify(session), state !== 'login', !!opts.lock, opts.theme ?? 'system'] as const,
    );
  }

  private table(path: string) {
    return path.replace('/rest/v1/', '').split('?')[0];
  }

  private embed(table: string, select: string | null, rows: Row[]) {
    if (table === 'memories' && select?.includes('memory_media'))
      return rows.map((m) => ({
        ...m,
        memory_media: this.db.memory_media.filter((x) => x.memory_id === m.id).map(({ path, position }) => ({ path, position })),
      }));
    return rows;
  }

  async handle(route: Route) {
    const req = route.request();
    const url = new URL(req.url());
    const method = req.method();
    const single = (req.headers()['accept'] ?? '').includes('vnd.pgrst.object');
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    const path = url.pathname;

    // ── RPC
    if (path.startsWith('/rest/v1/rpc/')) {
      const fn = path.split('/').pop();
      if (fn === 'create_pair_code') return json('AMOR-7K3QX9');
      if (fn === 'redeem_pair_code') {
        const { p_code } = req.postDataJSON() as { p_code: string };
        if (p_code !== 'AMOR-7K3QX9') return json(null);
        this.db.couples[0] = { ...this.db.couples[0], user_b: B };
        return json(CID);
      }
      if (fn === 'unlink_couple') {
        this.db.couples = [];
        return route.fulfill({ status: 204 });
      }
      return json(null);
    }

    // ── Tablas
    if (path.startsWith('/rest/v1/')) {
      const table = this.table(path);
      const rows = (this.db[table] ??= []);
      const filters = parseFilters(url.searchParams);
      const match = (r: Row) => filters.every((f) => f(r));
      const select = url.searchParams.get('select');

      if (method === 'GET' || method === 'HEAD') {
        let list = rows.filter(match);
        const order = url.searchParams.get('order');
        if (order) {
          const [col, dir] = order.split(',')[0].split('.');
          list = [...list].sort((a, b) => String(a[col] ?? '').localeCompare(String(b[col] ?? '')) * (dir === 'desc' ? -1 : 1));
        }
        list = this.embed(table, select, list);
        if (single) return list.length === 1 ? json(list[0]) : json({ code: 'PGRST116', message: 'JSON object requested, multiple (or no) rows returned' }, 406);
        return json(list);
      }
      if (method === 'POST') {
        const body = req.postDataJSON() as Row | Row[];
        const items = (Array.isArray(body) ? body : [body]).map((b) => ({
          id: `new-${table}-${++this.n}`,
          created_at: new Date().toISOString(),
          ...(table === 'dates' ? { reminders_sent: [], rescheduled_at: null, status: 'proposed' } : {}),
          ...(table === 'wishes' ? { done_at: null, date_id: null, photos: [] } : {}),
          ...b,
          ...(['dates', 'memories', 'wishes', 'special_dates'].includes(table) ? { created_by: A } : {}),
        }));
        this.writes.push({ method, table, body });
        rows.push(...items);
        return single ? json(items[0], 201) : json(items, 201);
      }
      if (method === 'PATCH') {
        const body = req.postDataJSON() as Row;
        this.writes.push({ method, table, body });
        const changed: Row[] = [];
        this.db[table] = rows.map((r) => {
          if (!match(r)) return r;
          const next = { ...r, ...body };
          changed.push(next);
          return next;
        });
        return single ? json(changed[0] ?? null) : json(changed);
      }
      if (method === 'DELETE') {
        this.writes.push({ method, table, body: url.search });
        const removed = rows.filter(match);
        this.db[table] = rows.filter((r) => !match(r));
        // Con ?select=… PostgREST devuelve las filas borradas
        return select ? json(removed) : route.fulfill({ status: 204 });
      }
    }

    // ── Storage
    if (path.startsWith('/storage/v1/object/sign/')) {
      const { paths } = req.postDataJSON() as { paths: string[] };
      return json(paths.map((p) => ({ path: p, signedURL: `/object/img/${p}?token=x`, error: null })));
    }
    if (path.startsWith('/storage/v1/object/img/')) {
      const n = [...path].reduce((a, c) => a + c.charCodeAt(0), 0);
      return route.fulfill({ status: 200, contentType: 'image/svg+xml', body: photo(n) });
    }
    if (path.startsWith('/storage/v1/object/')) return json({ Key: path });

    // ── Auth
    if (path.startsWith('/auth/v1/user'))
      return this.userGone ? json({ code: 403, error_code: 'user_not_found', msg: 'User from sub claim in JWT does not exist' }, 403) : json(session.user);
    if (path.startsWith('/auth/v1/token')) {
      const { email, password } = req.postDataJSON() as { email: string; password: string };
      return email === 'ana@correo.com' && password === 'clave-segura'
        ? json(session)
        : json({ code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' }, 400);
    }
    if (path.startsWith('/auth/v1/signup')) {
      const { email } = req.postDataJSON() as { email: string };
      return email === 'ana@correo.com'
        ? json({ code: 422, error_code: 'user_already_exists', msg: 'User already registered' }, 422)
        : json(session);
    }
    if (path.startsWith('/auth/v1/recover')) return json({});
    if (path.startsWith('/auth/v1/otp')) return json({});
    if (path.startsWith('/auth/v1/verify')) {
      const { token } = req.postDataJSON() as { token: string };
      return token === '123456' ? json(session) : json({ code: 403, error_code: 'otp_expired', msg: 'Token has expired or is invalid' }, 403);
    }
    if (path.startsWith('/auth/v1/logout')) return route.fulfill({ status: 204 });
    return json({});
  }
}
