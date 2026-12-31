import { Link, useNavigate } from 'react-router';

import { useSetDateStatus } from '@/hooks/data';
import type { CoupleDate, Profile } from '@/lib/database.types';
import { firstName, fmt } from '@/lib/dates';

import { IconCalendar, IconCheck, IconClose, IconPin } from './icons';
import { Avatar } from './ui';
import { cx } from '@/lib/cx';

/** Propuesta pendiente: aceptar, o rechazar y proponer otra fecha. */
export function ProposalCard({ date, from }: { date: CoupleDate; from: Profile | null }) {
  const setStatus = useSetDateStatus();
  const navigate = useNavigate();
  const name = from?.nickname || firstName(from?.full_name) || 'Tu pareja';
  return (
    <div className="flex flex-col gap-3 rounded-[22px] bg-plum-soft p-3.5">
      <div className="flex items-center gap-3">
        <Avatar name={from?.full_name} tone="plum" />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold text-plum-fg">{date.rescheduled_at ? `${name} reprogramó la cita` : `${name} te propone una cita`}</p>
          <Link to={`/cita/${date.id}`} className="mt-0.5 block min-h-6 truncate text-[15px] font-bold underline-offset-2 hover:underline">{date.title}</Link>
          <p className="text-xs font-medium text-muted first-letter:uppercase">
            {fmt(date.starts_at, "EEE d MMM · h:mm a")}
            {date.place_name ? ` · ${date.place_name}` : ''}
          </p>
        </div>
      </div>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setStatus.mutate({ id: date.id, status: 'accepted' })}
          className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-plum text-sm font-bold text-white transition active:scale-[0.98]">
          <IconCheck size={16} /> Aceptar
        </button>
        <button
          type="button"
          onClick={() => navigate(`/cita/${date.id}/otra-fecha`)}
          className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-surface text-sm font-bold text-plum-fg transition active:scale-[0.98]">
          <IconCalendar size={16} /> Otra fecha
        </button>
        <button
          type="button"
          aria-label="Rechazar"
          onClick={() => {
            if (confirm(`¿Rechazar "${date.title}"? ${name} recibirá el aviso.`)) setStatus.mutate({ id: date.id, status: 'cancelled' });
          }}
          className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-surface text-muted">
          <IconClose size={16} />
        </button>
      </div>
    </div>
  );
}

/** Fila de cita en la agenda. Al tocarla se abre el detalle (y desde ahí se acepta, modifica o cancela). */
export function DateRow({ date, userId }: { date: CoupleDate; userId?: string | null }) {
  const proposed = date.status === 'proposed';
  const mine = date.created_by === userId;
  const badge = !proposed
    ? { text: 'Aceptada', cls: 'bg-green-soft text-green-text' }
    : mine
      ? { text: 'Esperando', cls: 'bg-soft text-muted' }
      : date.rescheduled_at
        ? { text: 'Reprogramada', cls: 'bg-amber-soft text-amber-text' }
        : { text: 'Propuesta', cls: 'bg-plum-soft text-plum-fg' };

  const body = (
    <div className="relative flex min-w-0 flex-1 items-center gap-2 rounded-2xl bg-surface px-3.5 py-3 shadow-card dark:shadow-none">
      {/* Toda la tarjeta abre el detalle (sin anidar enlaces: "Cómo llegar" queda encima) */}
      <Link to={`/cita/${date.id}`} className="absolute inset-0 rounded-2xl" aria-label={`Ver cita ${date.title}`} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-bold">{date.title}</p>
        <p className="mt-0.5 truncate text-xs font-medium text-muted">
          {fmt(date.starts_at, 'h:mm a')}
          {date.place_name ? ` · ${date.place_name}` : ''}
          {date.repeats_weekly ? ' · cada semana' : ''}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 whitespace-nowrap">
          {date.place_lat != null && date.place_lng != null ? (
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${date.place_lat},${date.place_lng}`}
              target="_blank"
              rel="noreferrer"
              className="relative z-10 inline-flex min-h-7 items-center gap-1 text-xs font-bold text-accent-fg">
              <IconPin size={13} /> Cómo llegar
            </a>
          ) : null}
          <span className="text-xs font-semibold text-muted">Ver detalle ›</span>
        </div>
      </div>
      <span className={cx('shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold', badge.cls)}>
        {date.rescheduled_at && proposed && mine ? 'Reprogramada · esperando' : badge.text}
      </span>
    </div>
  );

  return (
    <div className="flex items-center gap-3">
      <div className="w-11 shrink-0 text-center">
        <p className="text-[11px] font-semibold text-muted uppercase">{fmt(date.starts_at, 'EEE')}</p>
        <p className="text-lg font-extrabold">{fmt(date.starts_at, 'd')}</p>
      </div>
      {body}
    </div>
  );
}
