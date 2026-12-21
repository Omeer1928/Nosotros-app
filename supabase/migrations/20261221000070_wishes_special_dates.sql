-- Nosotros: citas reprogramadas, edición protegida, lista de deseos y fechas importantes

-- ─────────────────────────────────────────────
-- Citas: marca de reprogramación
-- ─────────────────────────────────────────────
alter table public.dates add column rescheduled_at timestamptz;

-- Una cita ya aceptada solo la puede modificar quien la propuso.
-- (Cualquiera de los dos puede cancelarla o cambiar sus recordatorios.)
create or replace function public.guard_accepted_edits()
returns trigger
language plpgsql
as $$
begin
  if old.status = 'accepted'
     and auth.uid() is not null
     and auth.uid() is distinct from old.created_by
     and (new.title, new.category, new.starts_at, new.place_name, new.place_lat, new.place_lng, new.notes, new.repeats_weekly, new.created_by)
         is distinct from
         (old.title, old.category, old.starts_at, old.place_name, old.place_lat, old.place_lng, old.notes, old.repeats_weekly, old.created_by)
  then
    raise exception 'Solo quien propuso la cita puede modificarla';
  end if;
  return new;
end;
$$;

create trigger dates_guard_accepted before update on public.dates
  for each row execute function public.guard_accepted_edits();

-- ─────────────────────────────────────────────
-- Lista de deseos (reemplaza la tabla "ideas", que no se usaba)
-- ─────────────────────────────────────────────
drop table if exists public.ideas;

create table public.wishes (
  id           uuid primary key default gen_random_uuid(),
  couple_id    uuid not null references public.couples on delete cascade,
  created_by   uuid not null references public.profiles,
  title        text not null check (char_length(title) between 1 and 120),
  category     text not null default 'Restaurantes',
  place_name   text,
  place_lat    double precision,
  place_lng    double precision,
  link         text,
  notes        text,
  date_id      uuid references public.dates on delete set null,  -- si ya se agendó
  done_at      timestamptz,                                       -- "¡Lo hicimos!"
  created_at   timestamptz not null default now()
);
create index wishes_couple_idx on public.wishes (couple_id, created_at desc);

-- ─────────────────────────────────────────────
-- Fechas importantes (se repiten cada año si yearly = true)
-- ─────────────────────────────────────────────
create table public.special_dates (
  id             uuid primary key default gen_random_uuid(),
  couple_id      uuid not null references public.couples on delete cascade,
  created_by     uuid not null references public.profiles,
  title          text not null check (char_length(title) between 1 and 120),
  kind           text not null default 'Otro',   -- Aniversario, Cumpleaños, Día especial, Otro
  date           date not null,
  yearly         boolean not null default true,
  notify_days    int[] not null default '{7,0}', -- días antes en que se avisa (0 = el mismo día)
  notified_keys  text[] not null default '{}',   -- 'AAAA-MM-DD:días' ya enviados
  created_at     timestamptz not null default now()
);
create index special_dates_couple_idx on public.special_dates (couple_id, date);

alter table public.wishes enable row level security;
alter table public.special_dates enable row level security;

create policy "wishes_rw" on public.wishes for all to authenticated
  using (public.is_member(couple_id)) with check (public.is_member(couple_id));
create policy "special_dates_rw" on public.special_dates for all to authenticated
  using (public.is_member(couple_id)) with check (public.is_member(couple_id));

grant select, insert, update, delete on public.wishes, public.special_dates to authenticated;

alter publication supabase_realtime add table public.wishes, public.special_dates;
