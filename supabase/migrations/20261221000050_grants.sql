-- Nosotros: permisos de la API de datos
-- Los proyectos nuevos de Supabase no dan acceso automático a las tablas creadas por SQL.
-- Estos GRANT permiten que la app las use; RLS sigue limitando cada fila a su pareja.
grant usage on schema public to anon, authenticated;

grant select, insert, update, delete on
  public.profiles, public.couples, public.dates, public.ideas,
  public.memories, public.memory_media, public.memory_comments,
  public.push_subscriptions
to authenticated;

-- Funciones que usan las políticas RLS
grant execute on function public.is_member(uuid), public.my_couple_id() to authenticated;
