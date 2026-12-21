import { addMonths, eachDayOfInterval, endOfMonth, getDay, isBefore, isSameDay, startOfDay, startOfMonth } from 'date-fns';
import { useMemo, useState } from 'react';

import { cx } from '@/lib/cx';
import { fmt } from '@/lib/dates';

import { IconBack, IconChevron } from './icons';

type Props = {
  selected: Date | null;
  onSelect: (d: Date | null) => void;
  /** Color del punto bajo cada día que tiene citas */
  markers?: (day: Date) => string | null;
  /** Días anteriores a esta fecha no se pueden elegir */
  minDate?: Date;
  /** Permite des-seleccionar tocando el mismo día (agenda) */
  toggle?: boolean;
  size?: 'md' | 'lg';
};

/** Calendario mensual (semana de lunes a domingo). Se usa en la Agenda y al crear una cita. */
export function MonthCalendar({ selected, onSelect, markers, minDate, toggle, size = 'md' }: Props) {
  const [month, setMonth] = useState(() => startOfMonth(selected ?? new Date()));
  const [today] = useState(() => new Date());
  const min = minDate ? startOfDay(minDate) : null;

  const cells = useMemo(() => {
    const days = eachDayOfInterval({ start: month, end: endOfMonth(month) });
    const offset = (getDay(month) + 6) % 7;
    return [...Array<Date | null>(offset).fill(null), ...days];
  }, [month]);

  const cellH = size === 'lg' ? 'h-12' : 'h-[42px]';
  const dayBox = size === 'lg' ? 'size-10 text-[15px]' : 'size-[30px] text-[13px]';
  const canPrev = !min || isBefore(min, month);

  return (
    <div>
      <div className="flex items-center justify-between px-1.5 pb-3">
        <p className="text-base font-bold first-letter:uppercase">{fmt(month, 'MMMM yyyy')}</p>
        <div className="flex gap-1">
          <button type="button" aria-label="Mes anterior" disabled={!canPrev} onClick={() => setMonth((m) => addMonths(m, -1))} className="flex size-9 items-center justify-center rounded-[10px] bg-soft disabled:opacity-40">
            <IconBack size={16} />
          </button>
          <button type="button" aria-label="Mes siguiente" onClick={() => setMonth((m) => addMonths(m, 1))} className="flex size-9 items-center justify-center rounded-[10px] bg-soft">
            <IconChevron />
          </button>
        </div>
      </div>
      <div className="grid grid-cols-7 text-center text-[11px] font-semibold text-muted">
        {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d, i) => <span key={i}>{d}</span>)}
      </div>
      <div className="mt-1.5 grid grid-cols-7">
        {cells.map((day, i) => {
          if (!day) return <span key={i} className={cellH} />;
          const isToday = isSameDay(day, today);
          const isSel = !!selected && isSameDay(day, selected);
          const disabled = !!min && isBefore(day, min);
          const dot = markers?.(day);
          return (
            <button
              key={i}
              type="button"
              disabled={disabled}
              aria-pressed={isSel}
              aria-label={fmt(day, "EEEE d 'de' MMMM")}
              onClick={() => onSelect(isSel && toggle ? null : day)}
              className={cx('flex flex-col items-center justify-center gap-[3px] disabled:opacity-30', cellH)}>
              <span
                className={cx(
                  'flex items-center justify-center rounded-xl transition',
                  dayBox,
                  isSel ? 'bg-accent font-bold text-white' : isToday ? 'bg-inverse font-bold text-white' : 'font-medium',
                )}>
                {day.getDate()}
              </span>
              <span className="size-[5px] rounded-full" style={{ background: dot ?? 'transparent' }} />
            </button>
          );
        })}
      </div>
    </div>
  );
}
