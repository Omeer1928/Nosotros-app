import { formatDistanceToNow } from 'date-fns';
import { es } from 'date-fns/locale';
import { useRef, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router';

import { IconBack, IconCalendar, IconEdit, IconHeart, IconSend, IconTrash } from '@/components/icons';
import { Avatar, Card, Spinner } from '@/components/ui';
import { cx } from '@/lib/cx';
import { useApp } from '@/hooks/app';
import { useAddComment, useDate, useDeleteMemory, useMemory, useSignedUrls, useToggleFavorite } from '@/hooks/data';
import { firstName, fmt } from '@/lib/dates';
import { MEMORIES_BUCKET } from '@/lib/supabase';

const TAG_TONES = ['bg-accent-soft text-accent-text', 'bg-plum-soft text-plum-fg', 'bg-amber-soft text-amber-text'];

export default function Recuerdo() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { userId, me, partner } = useApp();
  const q = useMemory(id);
  const fav = useToggleFavorite();
  const addComment = useAddComment();
  const del = useDeleteMemory();
  const [comment, setComment] = useState('');
  const [page, setPage] = useState(0);
  const strip = useRef<HTMLDivElement>(null);

  const memory = q.data?.memory;
  const paths = memory ? [...memory.memory_media].sort((a, b) => a.position - b.position).map((m) => m.path) : [];
  const urls = useSignedUrls(MEMORIES_BUCKET, paths);
  const linked = useDate(memory?.date_id ?? undefined);
  if (!memory) return <Spinner />;

  const send = (e: FormEvent) => {
    e.preventDefault();
    if (!comment.trim() || !userId) return;
    addComment.mutate({ memory_id: memory.id, couple_id: memory.couple_id, author_id: userId, body: comment.trim() });
    setComment('');
  };

  const circle = 'flex size-11 items-center justify-center rounded-full bg-surface/95 backdrop-blur';
  const mine = memory.created_by === userId;
  const remove = () => {
    const n = memory.memory_media.length;
    if (!confirm(`¿Eliminar "${memory.title}"${n ? ` y sus ${n} ${n === 1 ? 'foto' : 'fotos'}` : ''}? No se puede deshacer.`)) return;
    del.mutate(memory, { onSuccess: () => navigate('/album', { replace: true }), onError: (e) => alert(e.message) });
  };

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col md:min-h-0 md:px-4">
      {/* Carrusel de fotos (deslizable) */}
      <div className="relative h-[380px] shrink-0 bg-accent-soft md:mt-4 md:h-[460px] md:overflow-hidden md:rounded-[28px]">
        <div
          ref={strip}
          onScroll={(e) => setPage(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
          tabIndex={0}
          role="region"
          aria-label="Fotos (desliza para ver más)"
          className="flex size-full snap-x snap-mandatory overflow-x-auto [scrollbar-width:none]">
          {paths.map((p, i) => (
            <img key={p} src={urls.data?.[p]} alt={`Foto ${i + 1} de ${paths.length}`} className="size-full shrink-0 snap-center object-cover" />
          ))}
        </div>
        <div className="pt-safe absolute inset-x-4 top-0 flex justify-between">
          <button type="button" aria-label="Volver" onClick={() => (history.length > 1 ? navigate(-1) : navigate('/album'))} className={circle}>
            <IconBack />
          </button>
          <div className="flex gap-2">
            {/* Editar y eliminar: solo quien creó el recuerdo */}
            {mine ? (
              <>
                <button type="button" aria-label="Editar recuerdo" onClick={() => navigate(`/recuerdo/${memory.id}/editar`)} className={circle}>
                  <IconEdit size={20} />
                </button>
                <button type="button" aria-label="Eliminar recuerdo" onClick={remove} disabled={del.isPending} className={cx(circle, 'text-red-text')}>
                  <IconTrash size={19} />
                </button>
              </>
            ) : null}
            <button type="button" aria-label={memory.is_favorite ? 'Quitar de favoritos' : 'Marcar como favorito'} onClick={() => fav.mutate({ id: memory.id, value: !memory.is_favorite })} className={cx(circle, 'text-accent')}>
              <IconHeart filled={memory.is_favorite} />
            </button>
          </div>
        </div>
        {paths.length > 1 ? (
          <span className="absolute right-4 bottom-9 rounded-full bg-black/60 px-2.5 py-1 text-xs font-bold text-white md:bottom-4">
            {page + 1} / {paths.length}
          </span>
        ) : null}
      </div>

      <div className="relative -mt-6 flex flex-1 flex-col gap-4 rounded-t-[28px] bg-bg px-[22px] pt-6 pb-4 md:mt-0">
        <div>
          <h1 className="text-[26px] leading-tight font-extrabold tracking-tight">{memory.title}</h1>
          <p className="mt-1.5 text-[13px] text-muted first-letter:uppercase">
            {fmt(memory.memory_date, "EEEE d 'de' MMMM yyyy")}
            {memory.place_name ? ` · ${memory.place_name}` : ''}
          </p>
          {linked.data ? (
            <p className="mt-2 inline-flex items-center gap-1.5 rounded-[10px] bg-plum-soft px-3 py-1.5 text-xs font-semibold text-plum-fg">
              <IconCalendar size={14} /> De la cita: {linked.data.title}
            </p>
          ) : null}
        </div>
        {memory.description ? <p className="text-[15px] leading-relaxed whitespace-pre-line text-ink2">{memory.description}</p> : null}
        {memory.tags.length ? (
          <div className="flex flex-wrap gap-2">
            {memory.tags.map((t, i) => (
              <span key={t} className={cx('rounded-[10px] px-3 py-1.5 text-xs font-semibold', TAG_TONES[i % 3])}>{t}</span>
            ))}
          </div>
        ) : null}

        <section className="flex flex-col gap-2.5" aria-label="Comentarios">
          {(q.data?.comments ?? []).map((c) => {
            const mine = c.author_id === userId;
            const author = mine ? me : partner;
            return (
              <Card key={c.id} className="flex gap-2.5 p-3.5">
                <Avatar name={author?.full_name} size={34} tone={mine ? 'accent' : 'plum'} />
                <div>
                  <p className="text-[13px] font-bold">
                    {firstName(author?.full_name)} <span className="font-medium text-muted">· {formatDistanceToNow(new Date(c.created_at), { locale: es, addSuffix: true })}</span>
                  </p>
                  <p className="mt-0.5 text-sm">{c.body}</p>
                </div>
              </Card>
            );
          })}
        </section>

        <form onSubmit={send} className="pb-safe sticky bottom-0 mt-auto flex gap-2 bg-bg pt-2">
          <input
            aria-label="Escribe un comentario"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Escribe un comentario…"
            className="h-12 flex-1 rounded-2xl border border-line bg-surface px-4 text-sm outline-none focus:border-accent-fg"
          />
          <button type="submit" aria-label="Enviar comentario" disabled={!comment.trim()} className="flex size-12 items-center justify-center rounded-2xl bg-accent text-white disabled:opacity-60">
            <IconSend />
          </button>
        </form>
      </div>
    </div>
  );
}
