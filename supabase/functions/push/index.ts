// Edge Function "push": envía Web Push a la pareja.
// La llaman los triggers de la base (eventos) y pg_cron (recordatorios), con la cabecera x-push-secret.
// Secretos requeridos: PUSH_SECRET, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (mailto:tu@correo.com)
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@4';

import { eventMessage, offsetLabel, type Message, type Row } from './messages.ts';

const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

webpush.setVapidDetails(
  Deno.env.get('VAPID_SUBJECT')!,
  Deno.env.get('VAPID_PUBLIC_KEY')!,
  Deno.env.get('VAPID_PRIVATE_KEY')!,
);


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

/** Nombre corto para los avisos: apodo o primer nombre. */
async function nameOf(userId: string | null) {
  if (!userId) return 'Tu pareja';
  const { data } = await supabase.from('profiles').select('full_name, nickname').eq('id', userId).single();
  return (data?.nickname || String(data?.full_name ?? '').trim().split(' ')[0] || 'Tu pareja') as string;
}

async function handleEvent(table: string, op: string, record: Row, old: Row | null, actorId: string | null) {
  const couple = await members(record.couple_id as string);
  if (!couple?.user_b) return 0;
  // Quien hizo el cambio (viene del trigger); si no llega, quien creó la fila
  const actor = actorId ?? ((record.created_by ?? record.author_id) as string);
  const other = couple.user_a === actor ? couple.user_b : couple.user_a;
  let memoryTitle: string | undefined;
  if (table === 'memory_comments') {
    const { data } = await supabase.from('memories').select('title').eq('id', record.memory_id).single();
    memoryTitle = data?.title;
  }
  const msg = eventMessage(table, op, record, old, await nameOf(actor), memoryTitle);
  return msg ? sendTo([other], msg) : 0;
}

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
  // No despertar a nadie: los avisos de fechas importantes salen desde las 8 a. m. (hora de Lima)
  if (lima.getHours() < 8) return 0;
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
    : await handleEvent(body.table, body.op, body.record, body.old_record, body.actor ?? null);
  return Response.json({ sent });
});
