import { addMonths, eachDayOfInterval, endOfMonth, getDay, isSameDay, startOfMonth } from 'date-fns';
import { useMemo, useState } from 'react';

import { DateRow, ProposalCard } from '@/components/date-cards';
import { IconBack, IconChevron } from '@/components/icons';
import { Card, Empty, Page, Title } from '@/components/ui';
import { cx } from '@/lib/cx';
import { useApp } from '@/hooks/app';
import { useDates } from '@/hooks/data';
import { fmt } from '@/lib/dates';

export default function Agenda() {
  const { userId, couple, partner } = useApp();
  const dates = useDates(couple?.id);
  const [today] = useState(() => new Date());
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const [selected, setSelected] = useState<Date | null>(null);

  const list = useMemo(() => dates.data ?? [], [dates.data]);
  const pending = list.filter((d) => d.status === 'proposed' && d.created_by !== userId);

  // Celdas del mes (la semana empieza el lunes)
  const cells = useMemo(() => {
    const days = eachDayOfInterval({ start: month, end: endOfMonth(month) });
    const offset = (getDay(month) + 6) % 7;
    return [...Array<Date | null>(offset).fill(null), ...days];
  }, [month]);

  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const visible = list.filter((d) => (selected ? isSameDay(new Date(d.starts_at), selected) : new Date(d.starts_at) >= startOfToday));

  return (
    <Page tabs>
      <Title>Agenda</Title>

      <div className="flex flex-col gap-4 md:grid md:grid-cols-[1.1fr_1fr] md:items-start md:gap-6">
        <Card className="rounded-[26px] px-3">
          <div className="flex items-center justify-between px-1.5 pb-3">
            <p className="text-base font-bold first-letter:uppercase">{fmt(month, 'MMMM yyyy')}</p>
            <div className="flex gap-1">
              <button type="button" aria-label="Mes anterior" onClick={() => setMonth((m) => addMonths(m, -1))} className="flex size-9 items-center justify-center rounded-[10px] bg-soft">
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
              if (!day) return <span key={i} className="h-[42px]" />;
              const events = list.filter((d) => isSameDay(new Date(d.starts_at), day));
              const isToday = isSameDay(day, today);
              const isSel = !!selected && isSameDay(day, selected);
              return (
                <button
                  key={i}
                  type="button"
                  aria-label={`${fmt(day, "d 'de' MMMM")}${events.length ? `, ${events.length} citas` : ''}`}
                  aria-pressed={isSel}
                  onClick={() => setSelected(isSel ? null : day)}
                  className="flex h-[42px] flex-col items-center justify-center gap-[3px]">
                  <span className={cx('flex size-[30px] items-center justify-center rounded-[10px] text-[13px]', isToday ? 'bg-inverse font-bold text-white' : isSel ? 'bg-accent-soft font-bold text-accent-text' : 'font-medium')}>
                    {day.getDate()}
                  </span>
                  <span className={cx('size-[5px] rounded-full', events[0] ? (events[0].status === 'accepted' ? 'bg-accent' : 'bg-plum') : 'bg-transparent')} />
                </button>
              );
            })}
          </div>
        </Card>

        <div className="flex flex-col gap-4">
          {pending.map((d) => (
            <ProposalCard key={d.id} date={d} from={partner} />
          ))}
          <section className="flex flex-col gap-2.5">
            <h2 className="text-lg font-bold first-letter:uppercase">{selected ? fmt(selected, "EEEE d 'de' MMMM") : 'Próximas'}</h2>
            {visible.length ? visible.map((d) => <DateRow key={d.id} date={d} />) : <Empty text={dates.isLoading ? 'Cargando…' : 'No hay citas para estos días'} />}
          </section>
        </div>
      </div>
    </Page>
  );
}
