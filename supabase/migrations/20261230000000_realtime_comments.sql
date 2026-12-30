-- Nosotros: comentarios y fotos de recuerdos en tiempo real
-- (la pareja ve un comentario nuevo o las fotos de un recuerdo recién subido sin recargar)
alter publication supabase_realtime add table public.memory_comments, public.memory_media;
