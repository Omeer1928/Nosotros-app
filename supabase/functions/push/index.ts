// Edge Function "push": envía Web Push a la pareja.
// La llaman los triggers de la base (eventos) y pg_cron (recordatorios), con la cabecera x-push-secret.
// Secretos requeridos: PUSH_SECRET, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (mailto:tu@correo.com)
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@4';

const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

webpush.setVapidDetails(
  Deno.env.get('VAPID_SUBJECT')!,
  Deno.env.get('VAPID_PUBLIC_KEY')!,
  Deno.env.get('VAPID_PRIVATE_KEY')!,
);

type Row = Record<string, unknown>;
type Message = { title: string; body: string; url: string; tag?: string };

async function sendTo(userIds: (string | null)[], msg: Message) {
  const ids = userIds.filter(Boolean) as string[];
  if (!ids.length) return 0;
  const { data: subs } = await supabase.from('push_subscriptions').select('*').in('user_id', ids);
  let sent = 0;
  for (const s of subs ?? []) {
    try {
      await webpush.sendNotification(
        { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        JSON.stringify(msg),
        { TTL: 60 * 60 * 12, urgency: 'high' },
      );
      sent++;
    } catch (e) {
      const status = (e as { statusCode?: number }).statusCode;
      // 404/410: la suscripción ya no existe (app desinstalada o permiso quitado)
      if (status === 404 || status === 410) await supabase.from('push_subscriptions').delete().eq('id', s.id);
      else console.error('push error', status, (e as Error).message);
    }
  }
  return sent;
}

async function members(coupleId: string) {
  const { data } = await supabase.from('couples').select('user_a, user_b').eq('id', coupleId).single();
  return data as { user_a: string; user_b: string | null } | null;
}

async function handleEvent(table: string, op: string, record: Row, old: Row | null) {
  const couple = await members(record.couple_id as string);
  if (!couple) return 0;
  const actor = record.created_by as string;
  const partner = couple.user_a === actor ? couple.user_b : couple.user_a;
  const title = String(record.title);

  if (table === 'dates' && op === 'INSERT' && record.status === 'proposed') {
    return sendTo([partner], { title: 'Nueva propuesta de cita', body: `${title} · toca para responder`, url: '/', tag: `date-${record.id}` });
  }
  // Reprogramada: cambió el día/hora (contrapropuesta o edición de una cita aceptada)
  if (table === 'dates' && op === 'UPDATE' && record.status === 'proposed' && old?.starts_at !== record.starts_at) {
    return sendTo([partner], { title: 'Cita reprogramada', body: `${title} · toca para responder`, url: '/', tag: `date-${record.id}` });
  }
  if (table === 'dates' && op === 'UPDATE' && old?.status !== record.status) {
    // Quien acepta o cancela es la pareja: se avisa a quien la propuso
    if (record.status === 'accepted') return sendTo([actor], { title: 'Cita aceptada', body: `${title} ya está en la agenda`, url: '/agenda', tag: `date-${record.id}` });
    if (record.status === 'cancelled') return sendTo([actor], { title: 'Cita cancelada', body: title, url: '/agenda', tag: `date-${record.id}` });
  }
  if (table === 'wishes' && op === 'INSERT') {
    return sendTo([partner], { title: 'Nuevo deseo en la lista', body: `${title} · ${record.category}`, url: '/deseos' });
  }
  if (table === 'memories' && op === 'INSERT') {
    return sendTo([partner], { title: 'Nuevo recuerdo', body: title, url: `/recuerdo/${record.id}` });
  }
  return 0;
}

const offsetLabel = (min: number) =>
  min === 0 ? '¡Es ahora!' : min < 60 ? `En ${min} min` : min < 1440 ? `En ${min / 60} h` : min === 1440 ? 'Mañana' : `En ${Math.round(min / 1440)} días`;

/** Envía los recordatorios que ya tocan (una cita puede tener varios: 1 día antes, 1 h antes…). */
async function handleReminders() {
  const now = Date.now();
  const { data: upcoming } = await supabase
    .from('dates')
    .select('*')
    .eq('status', 'accepted')
    .gt('starts_at', new Date(now - 5 * 60_000).toISOString())
    .lte('starts_at', new Date(now + 15 * 86400_000).toISOString());

  let sent = 0;
  for (const d of upcoming ?? []) {
    const start = new Date(d.starts_at).getTime();
    const already: number[] = d.reminders_sent ?? [];
    const due = (d.remind_offsets as number[]).filter((o) => !already.includes(o) && start - o * 60_000 <= now);
    if (!due.length) continue;
    // Si varios vencieron a la vez (p. ej. la cita se creó tarde), se envía solo el más cercano
    const closest = Math.min(...due);
    const couple = await members(d.couple_id);
    if (!couple) continue;
    const when = new Intl.DateTimeFormat('es-PE', { timeZone: 'America/Lima', weekday: 'short', hour: 'numeric', minute: '2-digit' }).format(new Date(start));
    sent += await sendTo([couple.user_a, couple.user_b], {
      title: `${offsetLabel(closest)}: ${d.title}`,
      body: `${when}${d.place_name ? ` · ${d.place_name}` : ''}`,
      url: '/agenda',
      tag: `reminder-${d.id}-${closest}`,
    });
    await supabase.from('dates').update({ reminders_sent: [...already, ...due] }).eq('id', d.id);
  }
  return sent;
}

/** Fechas importantes (cumpleaños, aniversarios…): aviso X días antes y el mismo día, cada año. */
async function handleSpecialDates() {
  const lima = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Lima' }));
  const today = new Date(lima.getFullYear(), lima.getMonth(), lima.getDate());
  const { data: rows } = await supabase.from('special_dates').select('*');
  let sent = 0;
  for (const r of rows ?? []) {
    const [y, m, d] = (r.date as string).split('-').map(Number);
    let next = r.yearly ? new Date(today.getFullYear(), m - 1, d) : new Date(y, m - 1, d);
    if (r.yearly && next < today) next = new Date(today.getFullYear() + 1, m - 1, d);
    const days = Math.round((next.getTime() - today.getTime()) / 86400_000);
    if (days < 0 || !(r.notify_days as number[]).includes(days)) continue;
    const key = `${next.getFullYear()}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}:${days}`;
    if ((r.notified_keys as string[]).includes(key)) continue;
    const couple = await members(r.couple_id);
    if (!couple) continue;
    sent += await sendTo([couple.user_a, couple.user_b], {
      title: days === 0 ? `¡Hoy! ${r.title}` : `En ${days} días: ${r.title}`,
      body: days === 0 ? 'Fecha importante de hoy' : 'Fecha importante que se acerca',
      url: '/agenda',
      tag: `special-${r.id}-${days}`,
    });
    await supabase.from('special_dates').update({ notified_keys: [...(r.notified_keys as string[]).slice(-20), key] }).eq('id', r.id);
  }
  return sent;
}

Deno.serve(async (req) => {
  if (req.headers.get('x-push-secret') !== Deno.env.get('PUSH_SECRET')) {
    return new Response('unauthorized', { status: 401 });
  }
  const body = await req.json();
  const sent = body.type === 'reminders'
    ? (await handleReminders()) + (await handleSpecialDates())
    : await handleEvent(body.table, body.op, body.record, body.old_record);
  return Response.json({ sent });
});
