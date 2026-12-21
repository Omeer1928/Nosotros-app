-- Nosotros (PWA): esquema inicial
-- Ejecutar con: supabase db push  (o pegar en el SQL Editor)


-- ─────────────────────────────────────────────
-- Perfiles (1:1 con auth.users)
-- ─────────────────────────────────────────────
create table public.profiles (
  id           uuid primary key references auth.users on delete cascade,
  full_name    text not null default '',
  nickname     text,
  birthday     date,
  avatar_path  text,
  created_at   timestamptz not null default now()
);

-- ─────────────────────────────────────────────
-- Parejas
-- ─────────────────────────────────────────────
create table public.couples (
  id               uuid primary key default gen_random_uuid(),
  user_a           uuid not null references public.profiles on delete cascade,
  user_b           uuid references public.profiles on delete set null,
  together_since   date,
  how_we_met       text,
  created_at       timestamptz not null default now(),
  constraint different_users check (user_a <> user_b)
);
-- Una persona solo puede estar en una pareja
create unique index couples_user_a_uq on public.couples (user_a);
create unique index couples_user_b_uq on public.couples (user_b) where user_b is not null;

-- Códigos de vinculación (QR / texto), vencen a los 10 minutos
create table public.pair_codes (
  code        text primary key,
  couple_id   uuid not null references public.couples on delete cascade,
  expires_at  timestamptz not null default now() + interval '10 minutes'
);

-- ─────────────────────────────────────────────
-- Citas
-- ─────────────────────────────────────────────
create type public.date_status as enum ('proposed', 'accepted', 'done', 'cancelled');

create table public.dates (
  id               uuid primary key default gen_random_uuid(),
  couple_id        uuid not null references public.couples on delete cascade,
  created_by       uuid not null references public.profiles,
  title            text not null check (char_length(title) between 1 and 120),
  category         text not null default 'Cena',
  starts_at        timestamptz not null,
  place_name       text,
  place_lat        double precision,
  place_lng        double precision,
  remind_minutes   int not null default 120,
  repeats_weekly   boolean not null default false,
  notes            text,
  status           public.date_status not null default 'proposed',
  reminder_sent_at timestamptz,
  created_at       timestamptz not null default now()
);
create index dates_couple_starts_idx on public.dates (couple_id, starts_at);

-- Banco de ideas
create table public.ideas (
  id          uuid primary key default gen_random_uuid(),
  couple_id   uuid not null references public.couples on delete cascade,
  title       text not null,
  done        boolean not null default false,
  created_at  timestamptz not null default now()
);

-- ─────────────────────────────────────────────
-- Álbum
-- ─────────────────────────────────────────────
create table public.memories (
  id           uuid primary key default gen_random_uuid(),
  couple_id    uuid not null references public.couples on delete cascade,
  date_id      uuid references public.dates on delete set null,
  created_by   uuid not null references public.profiles,
  title        text not null,
  description  text,
  memory_date  date not null default current_date,
  place_name   text,
  tags         text[] not null default '{}',
  is_favorite  boolean not null default false,
  created_at   timestamptz not null default now()
);
create index memories_couple_date_idx on public.memories (couple_id, memory_date desc);

create table public.memory_media (
  id          uuid primary key default gen_random_uuid(),
  memory_id   uuid not null references public.memories on delete cascade,
  couple_id   uuid not null references public.couples on delete cascade,
  path        text not null,           -- ruta en el bucket "memories"
  position    int not null default 0,
  created_at  timestamptz not null default now()
);

create table public.memory_comments (
  id          uuid primary key default gen_random_uuid(),
  memory_id   uuid not null references public.memories on delete cascade,
  couple_id   uuid not null references public.couples on delete cascade,
  author_id   uuid not null references public.profiles,
  body        text not null check (char_length(body) between 1 and 1000),
  created_at  timestamptz not null default now()
);

-- Suscripciones Web Push (una por navegador/dispositivo)
create table public.push_subscriptions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles on delete cascade,
  endpoint    text not null unique,
  p256dh      text not null,
  auth        text not null,
  user_agent  text,
  created_at  timestamptz not null default now()
);

-- ─────────────────────────────────────────────
-- Helpers
-- ─────────────────────────────────────────────
create or replace function public.my_couple_id()
returns uuid
language sql stable security definer set search_path = public
as $$
  select id from public.couples
  where user_a = auth.uid() or user_b = auth.uid()
  limit 1
$$;

create or replace function public.is_member(cid uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.couples
    where id = cid and (user_a = auth.uid() or user_b = auth.uid())
  )
$$;

-- Crea el perfil automáticamente al registrarse
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', ''));
  return new;
end;
$$;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ─────────────────────────────────────────────
-- Vinculación por QR
-- ─────────────────────────────────────────────
-- Genera (o renueva) el código de la pareja del usuario. Crea la pareja si no existe.
create or replace function public.create_pair_code()
returns text
language plpgsql security definer set search_path = public
as $$
declare
  cid uuid;
  new_code text;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;

  select id into cid from couples where user_a = auth.uid() and user_b is null;
  if cid is null then
    if exists (select 1 from couples where user_a = auth.uid() or user_b = auth.uid()) then
      raise exception 'already paired';
    end if;
    insert into couples (user_a) values (auth.uid()) returning id into cid;
  end if;

  delete from pair_codes where couple_id = cid;
  new_code := 'AMOR-' || lpad((floor(random() * 10000))::int::text, 4, '0');
  while exists (select 1 from pair_codes where code = new_code) loop
    new_code := 'AMOR-' || lpad((floor(random() * 10000))::int::text, 4, '0');
  end loop;
  insert into pair_codes (code, couple_id) values (new_code, cid);
  return new_code;
end;
$$;

-- Canjea el código de la pareja y une al usuario como user_b
create or replace function public.redeem_pair_code(p_code text)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  cid uuid;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;

  select couple_id into cid from pair_codes
  where code = upper(trim(p_code)) and expires_at > now();
  if cid is null then raise exception 'invalid or expired code'; end if;

  -- si el usuario tenía una pareja vacía propia, se elimina
  delete from couples where user_a = auth.uid() and user_b is null and id <> cid;

  update couples set user_b = auth.uid()
  where id = cid and user_b is null and user_a <> auth.uid();
  if not found then raise exception 'code already used'; end if;

  delete from pair_codes where couple_id = cid;
  return cid;
end;
$$;

-- Desvincular (cada uno conserva sus datos de perfil; la pareja se elimina)
create or replace function public.unlink_couple()
returns void
language sql security definer set search_path = public
as $$
  delete from public.couples where user_a = auth.uid() or user_b = auth.uid();
$$;

revoke all on function public.create_pair_code, public.redeem_pair_code, public.unlink_couple from public, anon;
grant execute on function public.create_pair_code, public.redeem_pair_code, public.unlink_couple to authenticated;

-- ─────────────────────────────────────────────
-- Row Level Security
-- ─────────────────────────────────────────────
alter table public.profiles        enable row level security;
alter table public.couples         enable row level security;
alter table public.pair_codes      enable row level security;
alter table public.dates           enable row level security;
alter table public.ideas           enable row level security;
alter table public.memories        enable row level security;
alter table public.memory_media    enable row level security;
alter table public.memory_comments enable row level security;
alter table public.push_subscriptions enable row level security;

-- Perfiles: me veo a mí y a mi pareja; solo edito el mío
create policy "profiles_select" on public.profiles for select to authenticated
  using (id = auth.uid() or exists (
    select 1 from public.couples c
    where (c.user_a = auth.uid() and c.user_b = profiles.id)
       or (c.user_b = auth.uid() and c.user_a = profiles.id)));
create policy "profiles_update" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- Parejas: solo los miembros
create policy "couples_select" on public.couples for select to authenticated
  using (user_a = auth.uid() or user_b = auth.uid());
create policy "couples_update" on public.couples for update to authenticated
  using (user_a = auth.uid() or user_b = auth.uid())
  with check (user_a = auth.uid() or user_b = auth.uid());

-- pair_codes: solo vía funciones (sin políticas = sin acceso directo)

-- Suscripciones push: cada usuario maneja solo las suyas
create policy "push_own" on public.push_subscriptions for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Tablas de la pareja: misma regla para todo
do $$
declare t text;
begin
  foreach t in array array['dates','ideas','memories','memory_media','memory_comments'] loop
    execute format('create policy "%1$s_rw" on public.%1$I for all to authenticated
      using (public.is_member(couple_id)) with check (public.is_member(couple_id))', t);
  end loop;
end $$;

-- ─────────────────────────────────────────────
-- Storage: bucket privado, carpeta = couple_id
-- ─────────────────────────────────────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('memories', 'memories', false, 10485760, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

create policy "memories_bucket_rw" on storage.objects for all to authenticated
  using (bucket_id = 'memories' and public.is_member(((storage.foldername(name))[1])::uuid))
  with check (bucket_id = 'memories' and public.is_member(((storage.foldername(name))[1])::uuid));

-- Avatares: cada usuario escribe en su carpeta; lo ven él y su pareja
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', false, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

create policy "avatars_write_own" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "avatars_update_own" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "avatars_read_couple" on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (
    (storage.foldername(name))[1] = auth.uid()::text
    or exists (select 1 from public.couples c
      where (c.user_a = auth.uid() and c.user_b::text = (storage.foldername(name))[1])
         or (c.user_b = auth.uid() and c.user_a::text = (storage.foldername(name))[1]))));

-- ─────────────────────────────────────────────
-- Realtime: avisar cambios de citas y recuerdos
-- ─────────────────────────────────────────────
alter publication supabase_realtime add table public.dates, public.memories, public.couples;
