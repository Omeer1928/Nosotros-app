import { addMonths, eachDayOfInterval, endOfMonth, getDay, isSameDay, startOfMonth } from 'date-fns';
import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { DateRow, ProposalCard } from '@/components/date-cards';
import { IconBack, IconChevron } from '@/components/icons';
import { Card, Empty, Screen, T } from '@/components/ui';
import { useApp } from '@/hooks/app';
import { useDates } from '@/hooks/data';
import { fmt } from '@/lib/dates';
import { TAB_BAR_SPACE, font, radius, useTheme } from '@/lib/theme';

export default function Agenda() {
  const { c } = useTheme();
  const { userId, couple, partner } = useApp();
  const dates = useDates(couple?.id);
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const [selected, setSelected] = useState<Date | null>(null);

  const list = dates.data ?? [];
  const pending = list.filter((d) => d.status === 'proposed' && d.created_by !== userId);

  // Celdas del mes (semana empieza el lunes)
  const cells = useMemo(() => {
    const days = eachDayOfInterval({ start: month, end: endOfMonth(month) });
    const offset = (getDay(month) + 6) % 7;
    return [...Array<Date | null>(offset).fill(null), ...days];
  }, [month]);

  const visible = list.filter((d) =>
    selected ? isSameDay(new Date(d.starts_at), selected) : new Date(d.starts_at) >= new Date(new Date().setHours(0, 0, 0, 0)),
  );

  return (
    <Screen padBottom={TAB_BAR_SPACE}>
      <T v="title">Agenda</T>

      <Card style={{ borderRadius: 26, paddingHorizontal: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 6, paddingBottom: 12 }}>
          <Text style={{ fontFamily: font.bold, fontSize: 16, color: c.text, textTransform: 'capitalize' }}>{fmt(month, 'MMMM yyyy')}</Text>
          <View style={{ flexDirection: 'row', gap: 4 }}>
            <Pressable accessibilityLabel="Mes anterior" onPress={() => setMonth((m) => addMonths(m, -1))} style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: c.soft, alignItems: 'center', justifyContent: 'center' }}>
              <IconBack size={16} color={c.text} />
            </Pressable>
            <Pressable accessibilityLabel="Mes siguiente" onPress={() => setMonth((m) => addMonths(m, 1))} style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: c.soft, alignItems: 'center', justifyContent: 'center' }}>
              <IconChevron color={c.text} />
            </Pressable>
          </View>
        </View>
        <View style={{ flexDirection: 'row' }}>
          {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d, i) => (
            <Text key={i} style={{ flex: 1, textAlign: 'center', fontSize: 11, fontFamily: font.semibold, color: c.muted }}>{d}</Text>
          ))}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 6 }}>
          {cells.map((day, i) => {
            if (!day) return <View key={i} style={{ width: `${100 / 7}%`, height: 42 }} />;
            const events = list.filter((d) => isSameDay(new Date(d.starts_at), day));
            const isToday = isSameDay(day, new Date());
            const isSel = selected && isSameDay(day, selected);
            return (
              <Pressable
                key={i}
                accessibilityLabel={`${fmt(day, 'd MMMM')}${events.length ? `, ${events.length} citas` : ''}`}
                onPress={() => setSelected(isSel ? null : day)}
                style={{ width: `${100 / 7}%`, height: 42, alignItems: 'center', justifyContent: 'center', gap: 3 }}>
                <View style={{ width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: isToday ? c.inverse : isSel ? c.accentSoft : 'transparent' }}>
                  <Text style={{ fontSize: 13, fontFamily: isToday ? font.bold : font.medium, color: isToday ? '#FFFFFF' : c.text }}>{day.getDate()}</Text>
                </View>
                <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: events[0] ? (events[0].status === 'accepted' ? c.accent : c.plum) : 'transparent' }} />
              </Pressable>
            );
          })}
        </View>
      </Card>

      {pending.map((d) => (
        <ProposalCard key={d.id} date={d} from={partner} />
      ))}

      <View style={{ gap: 10 }}>
        <T v="h2">{selected ? fmt(selected, "EEEE d 'de' MMMM") : 'Próximas'}</T>
        {visible.length ? visible.map((d) => <DateRow key={d.id} date={d} />) : <Empty text="No hay citas para estos días" />}
      </View>
      <View style={{ height: radius.sm }} />
    </Screen>
  );
}
