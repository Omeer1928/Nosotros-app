-- Nosotros: seguridad antes de la beta
-- 1. Nadie puede cambiar quiénes forman una pareja (solo los datos de la relación).
-- 2. La autoría (created_by / author_id) siempre es quien hace la petición.
-- 3. Fotos y comentarios siempre quedan en la pareja de su recuerdo.
-- 4. Códigos de vinculación más largos y límite de intentos (evita adivinarlos).

-- ─────────────────────────────────────────────
-- 1. Parejas: solo "juntos desde" y "cómo se conocieron" se pueden editar
-- ─────────────────────────────────────────────
revoke update on public.couples from authenticated;
grant update (together_since, how_we_met) on public.couples to authenticated;

-- ─────────────────────────────────────────────
-- 2. Autoría
-- ─────────────────────────────────────────────
create or replace function public.set_created_by()
returns trigger
language plpgsql
as $$
begin
  if auth.uid() is not null then
    if tg_op = 'INSERT' then
      new.created_by := auth.uid();
    else
      new.created_by := old.created_by;  -- la autoría no se cambia
    end if;
  end if;
  return new;
end;
$$;

create or replace function public.set_comment_author()
returns trigger
language plpgsql
as $$
begin
  if auth.uid() is not null then
    if tg_op = 'INSERT' then
      new.author_id := auth.uid();
    else
      new.author_id := old.author_id;
    end if;
  end if;
  return new;
end;
$$;

-- "a_" para que corran antes que los demás triggers BEFORE (van en orden alfabético)
create trigger a_dates_author before insert or update on public.dates
  for each row execute function public.set_created_by();
create trigger a_memories_author before insert or update on public.memories
  for each row execute function public.set_created_by();
create trigger a_wishes_author before insert or update on public.wishes
  for each row execute function public.set_created_by();
create trigger a_special_dates_author before insert or update on public.special_dates
  for each row execute function public.set_created_by();
create trigger a_comments_author before insert or update on public.memory_comments
  for each row execute function public.set_comment_author();

-- ─────────────────────────────────────────────
-- 3. Fotos y comentarios: la pareja sale del recuerdo, no de lo que envía el cliente
-- ─────────────────────────────────────────────
create or replace function public.inherit_memory_couple()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  select couple_id into new.couple_id from public.memories where id = new.memory_id;
  if new.couple_id is null then raise exception 'memory not found'; end if;
  return new;
end;
$$;

create trigger a_memory_media_couple before insert or update on public.memory_media
  for each row execute function public.inherit_memory_couple();
create trigger a_memory_comments_couple before insert or update on public.memory_comments
  for each row execute function public.inherit_memory_couple();

-- ─────────────────────────────────────────────
-- 4. Vinculación: códigos de 6 caracteres (≈ 900 millones de combinaciones)
--    y máximo 8 intentos fallidos cada 10 minutos por persona
-- ─────────────────────────────────────────────
create table if not exists public.pair_attempts (
  user_id    uuid not null references public.profiles on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists pair_attempts_user_idx on public.pair_attempts (user_id, created_at);
alter table public.pair_attempts enable row level security;  -- sin políticas: solo vía funciones

create or replace function public.random_pair_code()
returns text
language sql volatile
as $$
  -- sin 0/O, 1/I/L para que no se confundan al escribirlo
  select 'AMOR-' || string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + floor(random() * 31)::int, 1), '')
  from generate_series(1, 6)
$$;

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

  delete from pair_codes where couple_id = cid or expires_at < now();
  loop
    new_code := public.random_pair_code();
    exit when not exists (select 1 from pair_codes where code = new_code);
  end loop;
  insert into pair_codes (code, couple_id) values (new_code, cid);
  return new_code;
end;
$$;

-- Devuelve el id de la pareja, o null si el código no sirve (la app muestra el aviso).
-- No lanza error en un código inválido para que el intento fallido quede registrado.
create or replace function public.redeem_pair_code(p_code text)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  cid uuid;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;

  if (select count(*) from pair_attempts where user_id = auth.uid() and created_at > now() - interval '10 minutes') >= 8 then
    raise exception 'too many attempts';
  end if;

  if exists (select 1 from couples where (user_a = auth.uid() and user_b is not null) or user_b = auth.uid()) then
    raise exception 'already paired';
  end if;

  select couple_id into cid from pair_codes
  where code = upper(trim(p_code)) and expires_at > now();

  if cid is null or exists (select 1 from couples where id = cid and (user_b is not null or user_a = auth.uid())) then
    insert into pair_attempts (user_id) values (auth.uid());
    return null;
  end if;

  -- si el usuario tenía una pareja vacía propia, se elimina
  delete from couples where user_a = auth.uid() and user_b is null and id <> cid;
  update couples set user_b = auth.uid() where id = cid;
  delete from pair_codes where couple_id = cid;
  delete from pair_attempts where user_id = auth.uid();
  return cid;
end;
$$;

revoke all on function public.create_pair_code, public.redeem_pair_code, public.random_pair_code from public, anon;
grant execute on function public.create_pair_code, public.redeem_pair_code to authenticated;
