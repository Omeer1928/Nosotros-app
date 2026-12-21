// Edge Function: envía una notificación push a la pareja.
// Conéctala con un Database Webhook (Dashboard → Database → Webhooks) en
// INSERT/UPDATE de public.dates e INSERT de public.memories.
import { createClient } from 'npm:@supabase/supabase-js@2';

type Payload = {
  type: 'INSERT' | 'UPDATE' | 'DELETE';
  table: 'dates' | 'memories';
  record: Record<string, unknown>;
  old_record: Record<string, unknown> | null;
};

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
);

Deno.serve(async (req) => {
  // Protege el webhook con un secreto compartido
  if (req.headers.get('x-webhook-secret') !== Deno.env.get('WEBHOOK_SECRET')) {
    return new Response('unauthorized', { status: 401 });
  }

  const { type, table, record, old_record }: Payload = await req.json();
  const actor = (record.created_by ?? null) as string | null;
  const coupleId = record.couple_id as string;

  let title = '';
  let body = '';
  if (table === 'dates' && type === 'INSERT' && record.status === 'proposed') {
    title = 'Nueva propuesta de cita';
    body = `${record.title} · toca para aceptar`;
  } else if (table === 'dates' && type === 'UPDATE' && old_record?.status !== record.status) {
    if (record.status === 'accepted') { title = 'Cita aceptada'; body = `${record.title} ya está en la agenda`; }
    else if (record.status === 'cancelled') { title = 'Cita cancelada'; body = String(record.title); }
  } else if (table === 'memories' && type === 'INSERT') {
    title = 'Nuevo recuerdo';
    body = String(record.title);
  }
  if (!title) return new Response('skip');

  const { data: couple } = await supabase
    .from('couples').select('user_a, user_b').eq('id', coupleId).single();
  if (!couple) return new Response('no couple');

  // INSERT: avisa a la pareja de quien creó. UPDATE (aceptar/cancelar lo hace la pareja): avisa a quien la propuso.
  const partner = couple.user_a === actor ? couple.user_b : couple.user_a;
  const target = type === 'UPDATE' ? actor : partner;
  if (!target) return new Response('no partner');

  const { data: profile } = await supabase
    .from('profiles').select('push_token').eq('id', target).single();
  if (!profile?.push_token) return new Response('no token');

  const res = await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ to: profile.push_token, title, body, sound: 'default', data: { table, id: record.id } }),
  });
  return new Response(await res.text(), { status: res.status });
});
