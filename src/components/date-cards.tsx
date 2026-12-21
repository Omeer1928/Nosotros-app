import { useNavigate } from 'react-router';

import { useSetDateStatus } from '@/hooks/data';
import type { CoupleDate, Profile } from '@/lib/database.types';
import { firstName, fmt } from '@/lib/dates';

import { IconCalendar, IconCheck, IconPin } from './icons';
import { Avatar } from './ui';
import { cx } from '@/lib/cx';

/** Propuesta pendiente: aceptar, o rechazar y proponer otra fecha. */
export function ProposalCard({ date, from }: { date: CoupleDate; from: Profile | null }) {
  const setStatus = useSetDateStatus();
  const navigate = useNavigate();
  const name = from?.nickname || firstName(from?.full_name) || 'Tu pareja';
  return (
    <div className="flex items-center gap-3 rounded-[22px] bg-plum-soft py-3 pr-3 pl-3.5">
      <Avatar name={from?.full_name} tone="plum" />
      <div className="min-w-0 flex-1">
        <p className="text-xs font-bold text-plum-fg">{name} te propone una cita</p>
        <p className="mt-0.5 truncate text-sm font-bold">{date.title}</p>
        <p className="text-xs font-medium text-muted first-letter:uppercase">{fmt(date.starts_at, "EEE d MMM · h:mm a")}</p>
      </div>
      <button
        type="button"
        aria-label="Proponer otra fecha"
        onClick={() => setStatus.mutate({ id: date.id, status: 'cancelled' }, { onSuccess: () => navigate(`/cita/nueva?titulo=${encodeURIComponent(date.title)}`) })}
        className="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface text-plum-fg">
        <IconCalendar size={18} />
      </button>
      <button
        type="button"
        aria-label="Aceptar cita"
        onClick={() => setStatus.mutate({ id: date.id, status: 'accepted' })}
        className="flex size-10 shrink-0 items-center justify-center rounded-full bg-plum text-white">
        <IconCheck />
      </button>
    </div>
  );
}

/** Fila de cita en la agenda. */
export function DateRow({ date }: { date: CoupleDate }) {
  const proposed = date.status === 'proposed';
  return (
    <div className="flex items-center gap-3">
      <div className="w-11 text-center">
        <p className="text-[11px] font-semibold text-muted uppercase">{fmt(date.starts_at, 'EEE')}</p>
        <p className="text-lg font-extrabold">{fmt(date.starts_at, 'd')}</p>
      </div>
      <div className="flex flex-1 items-center gap-2 rounded-2xl bg-surface px-3.5 py-3 shadow-card dark:shadow-none">
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-bold">{date.title}</p>
          <p className="mt-0.5 truncate text-xs font-medium text-muted">
            {fmt(date.starts_at, 'h:mm a')}
            {date.place_name ? ` · ${date.place_name}` : ''}
            {date.repeats_weekly ? ' · cada semana' : ''}
          </p>
          {date.place_lat != null && date.place_lng != null ? (
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${date.place_lat},${date.place_lng}`}
              target="_blank"
              rel="noreferrer"
              className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-accent-fg">
              <IconPin size={13} /> Cómo llegar
            </a>
          ) : null}
        </div>
        <span className={cx('rounded-full px-2 py-0.5 text-[11px] font-bold', proposed ? 'bg-plum-soft text-plum-fg' : 'bg-green-soft text-green-text')}>
          {proposed ? 'Propuesta' : 'Aceptada'}
        </span>
      </div>
    </div>
  );
}
