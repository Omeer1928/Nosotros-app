import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';

import { IconCalendar, IconCheck, IconClose, IconEdit, IconLink, IconPin, IconTrash } from '@/components/icons';
import { Card, Page, Spinner, TopBar } from '@/components/ui';
import { catOf } from '@/components/wish-categories';
import { useApp } from '@/hooks/app';
import { useDate, useDeleteWish, useSaveWish, useSignedUrls, useWishes } from '@/hooks/data';
import { cx } from '@/lib/cx';
import { firstName, fmt } from '@/lib/dates';
import { mapsUrl } from '@/lib/reminders';
import { WISHES_BUCKET } from '@/lib/supabase';

/** Detalle de un deseo de la lista: todo lo guardado y sus acciones (agendar, hecho, eliminar). */
export default function Deseo() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { userId, couple, partner } = useApp();
  const wishes = useWishes(couple?.id);
  const save = useSaveWish();
  const del = useDeleteWish();
  const wish = wishes.data?.find((w) => w.id === id);
  const linked = useDate(wish?.date_id ?? undefined);
  const photos = useSignedUrls(WISHES_BUCKET, wish?.photos ?? []);
  const [zoom, setZoom] = useState<number | null>(null);

  if (!wishes.data) return <Spinner />;
  if (!wish) {
    return (
      <Page size="lg">
        <TopBar title="Deseo" close />
        <Card className="text-sm text-ink2">Este deseo ya no está en la lista.</Card>
      </Page>
    );
  }

  const { Icon, tone } = catOf(wish.category);
  const mine = wish.created_by === userId;
  const maps = mapsUrl(wish.place_name, wish.place_lat, wish.place_lng);
  const schedule = new URLSearchParams({ titulo: wish.title, deseo: wish.id, ...(wish.place_name ? { lugar: wish.place_name } : {}) });
  if (wish.place_lat != null && wish.place_lng != null) {
    schedule.set('lat', String(wish.place_lat));
    schedule.set('lng', String(wish.place_lng));
  }
  // min-h fija: dentro de una columna flex-1 los aplastaría
  const btn = 'flex min-h-12 flex-1 basis-auto items-center justify-center gap-2 rounded-2xl px-3 text-sm font-bold transition active:scale-[0.98]';

  return (
    <Page size="lg">
      <TopBar title="Deseo" close />

      {wish.photos.length ? (
        <div className="-mx-5 flex snap-x snap-mandatory gap-2.5 overflow-x-auto scroll-px-5 px-5 [scrollbar-width:none] md:mx-0 md:px-0" role="region" aria-label="Fotos del deseo" tabIndex={0}>
          {wish.photos.map((p, i) => (
            <button
              key={p}
              type="button"
              onClick={() => setZoom(i)}
              aria-label={`Ver foto ${i + 1} de ${wish.photos.length}`}
              className={cx('shrink-0 snap-start overflow-hidden rounded-[22px] bg-soft', wish.photos.length === 1 ? 'aspect-[4/3] w-full' : 'aspect-[3/4] w-[62%] max-w-[260px]')}>
              {photos.data?.[p] ? <img src={photos.data[p]} alt={`Foto ${i + 1} de ${wish.photos.length}`} className="size-full object-cover" /> : null}
            </button>
          ))}
        </div>
      ) : null}

      <div className="flex items-start gap-3.5">
        <span className={cx('flex size-14 shrink-0 items-center justify-center rounded-2xl', tone)}>
          <Icon size={26} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[24px] leading-tight font-extrabold tracking-tight break-words">{wish.title}</h2>
          <p className="mt-1 text-[13px] text-muted">
            {wish.category} · {mine ? 'lo agregaste tú' : `lo agregó ${partner?.nickname || firstName(partner?.full_name) || 'tu pareja'}`} el {fmt(wish.created_at, "d 'de' MMMM")}
          </p>
        </div>
      </div>

      {wish.done_at ? (
        <div className="flex items-center gap-2 rounded-2xl bg-green-soft px-4 py-3 text-sm font-bold text-green-text">
          <IconCheck size={16} /> ¡Lo hicieron el {fmt(wish.done_at, "d 'de' MMMM yyyy")}!
        </div>
      ) : linked.data ? (
        <Link to={`/cita/${linked.data.id}`} className="flex min-h-12 items-center gap-2 rounded-2xl bg-plum-soft px-4 py-3 text-sm font-bold text-plum-fg">
          <IconCalendar size={16} /> Agendado: {linked.data.title} · {fmt(linked.data.starts_at, "EEE d MMM, h:mm a")} ›
        </Link>
      ) : null}

      {wish.place_name || wish.link || wish.notes ? (
        <Card className="flex flex-col gap-3.5">
          {wish.place_name ? (
            <div className="flex gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-soft text-ink2"><IconPin size={18} /></span>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-muted">Lugar</p>
                <p className="text-[15px] font-semibold">{wish.place_name}</p>
                {maps ? (
                  <a href={maps} target="_blank" rel="noreferrer" className="flex min-h-8 w-fit items-center text-[13px] font-bold text-accent-fg">Ver en el mapa ›</a>
                ) : null}
              </div>
            </div>
          ) : null}
          {wish.link ? (
            <div className="flex gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-soft text-ink2"><IconLink size={18} /></span>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-muted">Enlace</p>
                <a href={wish.link} target="_blank" rel="noreferrer" className="flex min-h-8 items-center text-[14px] font-semibold break-all text-accent-fg underline">{wish.link}</a>
              </div>
            </div>
          ) : null}
          {wish.notes ? (
            <div>
              <p className="text-xs font-semibold text-muted">Notas</p>
              <p className="mt-0.5 text-[15px] whitespace-pre-line text-ink2">{wish.notes}</p>
            </div>
          ) : null}
        </Card>
      ) : null}

      <div className="flex flex-col gap-2">
        {wish.done_at ? (
          <button type="button" onClick={() => save.mutate({ id: wish.id, done_at: null })} className={cx(btn, 'bg-soft text-ink')}>
            Marcar como pendiente
          </button>
        ) : (
          <div className="flex gap-2">
            {!wish.date_id ? (
              <Link to={`/cita/nueva?${schedule}`} className={cx(btn, 'bg-accent text-white')}>
                <IconCalendar size={17} /> Agendar cita
              </Link>
            ) : null}
            <button type="button" onClick={() => save.mutate({ id: wish.id, done_at: new Date().toISOString() })} className={cx(btn, 'bg-green-soft text-green-text')}>
              <IconCheck size={17} /> ¡Lo hicimos!
            </button>
          </div>
        )}
        <Link to={`/deseos/${wish.id}/editar`} className={cx(btn, 'bg-inverse text-white dark:bg-accent')}>
          <IconEdit size={17} /> Modificar
        </Link>
        <button
          type="button"
          onClick={() => confirm(`¿Eliminar "${wish.title}" de la lista${wish.photos.length ? ' con sus fotos' : ''}?`) && del.mutate(wish, { onSuccess: () => navigate('/deseos', { replace: true }) })}
          className={cx(btn, 'bg-red-soft text-red-text')}>
          <IconTrash size={17} /> Eliminar de la lista
        </button>
      </div>
      {zoom != null && photos.data?.[wish.photos[zoom]] ? (
        <div role="dialog" aria-modal="true" aria-label="Foto" className="fixed inset-0 z-[60] flex items-center justify-center bg-black/90 p-4" onClick={() => setZoom(null)}>
          <img src={photos.data[wish.photos[zoom]]} alt={`Foto ${zoom + 1} de ${wish.photos.length}`} className="max-h-full max-w-full rounded-2xl object-contain" />
          <button type="button" aria-label="Cerrar foto" onClick={() => setZoom(null)} className="pt-safe absolute top-4 right-4 flex size-11 items-center justify-center rounded-full bg-white/15 text-white">
            <IconClose />
          </button>
        </div>
      ) : null}
    </Page>
  );
}
