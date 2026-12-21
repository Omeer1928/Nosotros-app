import { isSameDay } from 'date-fns';
import { useMemo, useState } from 'react';

import { DateRow, ProposalCard } from '@/components/date-cards';
import { MonthCalendar } from '@/components/month-calendar';
import { Card, Empty, Page, Title } from '@/components/ui';
import { useApp } from '@/hooks/app';
import { useDates } from '@/hooks/data';
import { fmt } from '@/lib/dates';

export default function Agenda() {
  const { userId, couple, partner } = useApp();
  const dates = useDates(couple?.id);
  const [today] = useState(() => new Date());
  const [selected, setSelected] = useState<Date | null>(null);

  const list = useMemo(() => dates.data ?? [], [dates.data]);
  const pending = list.filter((d) => d.status === 'proposed' && d.created_by !== userId);

  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const visible = list.filter((d) => (selected ? isSameDay(new Date(d.starts_at), selected) : new Date(d.starts_at) >= startOfToday));

  return (
    <Page tabs>
      <Title>Agenda</Title>

      <div className="flex flex-col gap-4 md:grid md:grid-cols-[1.1fr_1fr] md:items-start md:gap-6">
        <Card className="rounded-[26px] px-3">
          <MonthCalendar
            toggle
            selected={selected}
            onSelect={setSelected}
            markers={(day) => {
              const first = list.find((d) => isSameDay(new Date(d.starts_at), day));
              return first ? (first.status === 'accepted' ? '#c8364f' : '#5b4b8a') : null;
            }}
          />
        </Card>

        <div className="flex flex-col gap-4">
          {pending.map((d) => (
            <ProposalCard key={d.id} date={d} from={partner} />
          ))}
          <section className="flex flex-col gap-2.5">
            <h2 className="text-lg font-bold first-letter:uppercase">{selected ? fmt(selected, "EEEE d 'de' MMMM") : 'Próximas'}</h2>
            {visible.length ? visible.map((d) => <DateRow key={d.id} date={d} userId={userId} />) : <Empty text={dates.isLoading ? 'Cargando…' : 'No hay citas para estos días'} />}
          </section>
        </div>
      </div>
    </Page>
  );
}
