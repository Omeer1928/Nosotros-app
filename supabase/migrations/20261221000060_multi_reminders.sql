-- Nosotros: varios recordatorios por cita (por ejemplo, 1 día antes + 1 hora antes)
-- remind_offsets: minutos antes de la cita en que se avisa
-- reminders_sent: cuáles de esos avisos ya se enviaron

alter table public.dates
  add column remind_offsets int[] not null default '{120}',
  add column reminders_sent int[] not null default '{}';

update public.dates set remind_offsets = array[remind_minutes];

alter table public.dates
  drop column remind_minutes,
  drop column reminder_sent_at,
  add constraint remind_offsets_valid check (
    cardinality(remind_offsets) <= 6
    and 0 <= all (remind_offsets)
    and 20160 >= all (remind_offsets)   -- máximo 2 semanas antes
  );

-- Si cambia la hora o los recordatorios, se vuelven a enviar
create or replace function public.reset_reminders()
returns trigger
language plpgsql
as $$
begin
  if new.starts_at is distinct from old.starts_at or new.remind_offsets is distinct from old.remind_offsets then
    new.reminders_sent := '{}';
  end if;
  return new;
end;
$$;

create trigger dates_reset_reminders before update on public.dates
  for each row execute function public.reset_reminders();
