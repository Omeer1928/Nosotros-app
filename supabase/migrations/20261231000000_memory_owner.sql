-- Nosotros: los recuerdos los modifica o elimina solo quien los creó
-- La pareja puede verlos, marcarlos como favorito y comentar.

-- 1. Recuerdos: ver/crear/editar la pareja; borrar solo quien lo creó
drop policy if exists "memories_rw" on public.memories;
create policy "memories_select" on public.memories for select to authenticated using (public.is_member(couple_id));
create policy "memories_insert" on public.memories for insert to authenticated with check (public.is_member(couple_id));
create policy "memories_update" on public.memories for update to authenticated
  using (public.is_member(couple_id)) with check (public.is_member(couple_id));
create policy "memories_delete" on public.memories for delete to authenticated
  using (public.is_member(couple_id) and created_by = auth.uid());

-- La pareja solo puede cambiar "favorito"; el resto, quien lo creó
create or replace function public.guard_memory_edits()
returns trigger
language plpgsql
as $$
begin
  if auth.uid() is not null and auth.uid() <> old.created_by
     and (to_jsonb(new) - 'is_favorite') is distinct from (to_jsonb(old) - 'is_favorite') then
    raise exception 'Solo quien creó el recuerdo puede modificarlo';
  end if;
  return new;
end;
$$;
-- "b_" para correr después de a_memories_author (que fija created_by)
create trigger b_memories_guard before update on public.memories
  for each row execute function public.guard_memory_edits();

-- 2. Fotos del recuerdo: la pareja las ve; agregar o quitar, solo quien creó el recuerdo
drop policy if exists "memory_media_rw" on public.memory_media;
create policy "memory_media_select" on public.memory_media for select to authenticated using (public.is_member(couple_id));
create policy "memory_media_write" on public.memory_media for all to authenticated
  using (public.is_member(couple_id) and exists (select 1 from public.memories m where m.id = memory_id and m.created_by = auth.uid()))
  with check (public.is_member(couple_id) and exists (select 1 from public.memories m where m.id = memory_id and m.created_by = auth.uid()));

-- 3. Archivos (carpeta pareja/recuerdo/foto.jpg): la pareja los ve; subir o borrar, solo quien creó el recuerdo
drop policy if exists "memories_bucket_rw" on storage.objects;
create policy "memories_bucket_read" on storage.objects for select to authenticated
  using (bucket_id = 'memories' and public.is_member(((storage.foldername(name))[1])::uuid));
create policy "memories_bucket_write" on storage.objects for insert to authenticated
  with check (bucket_id = 'memories' and public.is_member(((storage.foldername(name))[1])::uuid)
    and exists (select 1 from public.memories m where m.id::text = (storage.foldername(name))[2] and m.created_by = auth.uid()));
create policy "memories_bucket_update" on storage.objects for update to authenticated
  using (bucket_id = 'memories' and public.is_member(((storage.foldername(name))[1])::uuid)
    and exists (select 1 from public.memories m where m.id::text = (storage.foldername(name))[2] and m.created_by = auth.uid()));
create policy "memories_bucket_delete" on storage.objects for delete to authenticated
  using (bucket_id = 'memories' and public.is_member(((storage.foldername(name))[1])::uuid)
    and exists (select 1 from public.memories m where m.id::text = (storage.foldername(name))[2] and m.created_by = auth.uid()));
