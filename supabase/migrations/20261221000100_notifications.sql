-- Nosotros: notificaciones automáticas
-- Requiere ANTES (una sola vez, en el SQL Editor, con tus valores):
--   select vault.create_secret('https://<tu-ref>.supabase.co', 'project_url');
--   select vault.create_secret('<un-secreto-largo>', 'push_secret');
-- y el mismo push_secret como secreto de la Edge Function "push" (PUSH_SECRET).

create extension if not exists pg_net;
create extension if not exists pg_cron;

-- Llama a la Edge Function "push" sin bloquear la operación que la dispara
create or replace function public.call_push(payload jsonb)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  base text;
  secret text;
begin
  select decrypted_secret into base from vault.decrypted_secrets where name = 'project_url';
  select decrypted_secret into secret from vault.decrypted_secrets where name = 'push_secret';
  if base is null or secret is null then
    raise warning 'Nosotros: faltan los secretos project_url / push_secret en Vault';
    return;
  end if;
  perform net.http_post(
    url := base || '/functions/v1/push',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', secret),
    body := payload
  );
exception when others then
  raise warning 'Nosotros: no se pudo llamar a push: %', sqlerrm;
end;
$$;
revoke all on function public.call_push from public, anon, authenticated;

-- Eventos: nueva propuesta, cita aceptada/cancelada, nuevo recuerdo
create or replace function public.notify_change()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  perform public.call_push(jsonb_build_object(
    'type', 'event',
    'table', tg_table_name,
    'op', tg_op,
    'record', to_jsonb(new),
    'old_record', case when tg_op = 'UPDATE' then to_jsonb(old) end
  ));
  return new;
end;
$$;

create trigger dates_notify after insert or update of status on public.dates
  for each row execute function public.notify_change();
create trigger memories_notify after insert on public.memories
  for each row execute function public.notify_change();

-- Si cambia la hora de una cita, el recordatorio se vuelve a enviar
create or replace function public.reset_reminder()
returns trigger
language plpgsql
as $$
begin
  if new.starts_at is distinct from old.starts_at or new.remind_minutes is distinct from old.remind_minutes then
    new.reminder_sent_at := null;
  end if;
  return new;
end;
$$;
create trigger dates_reset_reminder before update on public.dates
  for each row execute function public.reset_reminder();

-- Recordatorios: cada 5 minutos la función revisa las citas que se acercan
select cron.schedule(
  'nosotros-reminders',
  '*/5 * * * *',
  $$ select public.call_push('{"type":"reminders"}'::jsonb) $$
);
