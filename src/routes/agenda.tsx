import { isSameDay } from 'date-fns';
import { useMemo, useState } from 'react';

import { DateRow, ProposalCard } from '@/components/date-cards';
import { MonthCalendar } from '@/components/month-calendar';
import { Card, Empty, Page, Title } from '@/components/ui';
import { useApp } from '@/hooks/app';
import { useMediaQuery } from '@/hooks/media';
import { useDates, useSpecialDates } from '@/hooks/data';
import { upcomingSpecialDates } from '@/lib/special';
import { Link } from 'react-router';
import { fmt } from '@/lib/dates';

export default function Agenda() {
  const { userId, couple, partner, me } = useApp();
  const dates = useDates(couple?.id);
  const special = useSpecialDates(couple?.id);
  const [today] = useState(() => new Date());
  const [selected, setSelected] = useState<Date | null>(null);
  const wide = useMediaQuery('(min-width: 1024px)');

  const list = useMemo(() => dates.data ?? [], [dates.data]);
  const specials = useMemo(() => upcomingSpecialDates(special.data ?? [], me, partner, couple, today), [special.data, me, partner, couple, today]);
  const pending = list.filter((d) => d.status === 'proposed' && d.created_by !== userId);

  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const visible = list.filter((d) => (selected ? isSameDay(new Date(d.starts_at), selected) : new Date(d.starts_at) >= startOfToday));

  return (
    <Page tabs>
      <div className="flex items-center justify-between">
        <Title>Agenda</Title>
        <Link to="/deseos?tab=fechas" className="rounded-full bg-amber-soft px-3.5 py-2 text-xs font-bold text-amber-text">Fechas importantes</Link>
      </div>

      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[1.5fr_1fr] lg:items-start lg:gap-6">
        <Card className="rounded-[26px] px-3 lg:sticky lg:top-8 lg:p-6">
          <MonthCalendar
            toggle
            size={wide ? 'lg' : 'md'}
            selected={selected}
            onSelect={setSelected}
            markers={(day) => {
              const first = list.find((d) => isSameDay(new Date(d.starts_at), day));
              if (first) return first.status === 'accepted' ? '#c8364f' : '#5b4b8a';
              return specials.some((s) => isSameDay(s.next, day)) ? '#d99a2b' : null;
            }}
          />
        </Card>

        <div className="flex flex-col gap-4">
          {pending.map((d) => (
            <ProposalCard key={d.id} date={d} from={partner} />
          ))}
          <section className="flex flex-col gap-2.5">
            <h2 className="text-lg font-bold first-letter:uppercase">{selected ? fmt(selected, "EEEE d 'de' MMMM") : 'Próximas'}</h2>
            {selected
              ? specials.filter((s) => isSameDay(s.next, selected)).map((s) => (
                  <p key={s.key} className="rounded-2xl bg-amber-soft px-4 py-3 text-sm font-bold text-amber-text">{s.title}</p>
                ))
              : null}
            {visible.length ? visible.map((d) => <DateRow key={d.id} date={d} userId={userId} />) : <Empty text={dates.isLoading ? 'Cargando…' : 'No hay citas para estos días'} />}
          </section>
        </div>
      </div>
    </Page>
  );
}
