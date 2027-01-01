-- Nosotros: fotos en los deseos (hasta 6 por deseo)
-- Se guardan en el bucket privado "wishes", en la carpeta pareja/deseo/foto.jpg

alter table public.wishes add column if not exists photos text[] not null default '{}';
alter table public.wishes add constraint wishes_photos_max check (cardinality(photos) <= 6);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('wishes', 'wishes', false, 10485760, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

-- La lista de deseos es compartida: los dos pueden ver, subir y quitar fotos de sus deseos
create policy "wishes_bucket_rw" on storage.objects for all to authenticated
  using (bucket_id = 'wishes' and public.is_member(((storage.foldername(name))[1])::uuid))
  with check (bucket_id = 'wishes' and public.is_member(((storage.foldername(name))[1])::uuid));
