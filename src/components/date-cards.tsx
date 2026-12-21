import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import type { CoupleDate, Profile } from '@/lib/database.types';
import { fmt } from '@/lib/dates';
import { font, radius, useTheme } from '@/lib/theme';
import { useSetDateStatus } from '@/hooks/data';

import { IconCalendar, IconCheck } from './icons';
import { Avatar } from './ui';

/** Tarjeta de propuesta pendiente: aceptar o proponer otra fecha. */
export function ProposalCard({ date, from }: { date: CoupleDate; from: Profile | null }) {
  const { c } = useTheme();
  const setStatus = useSetDateStatus();
  const name = from?.nickname || from?.full_name?.split(' ')[0] || 'Tu pareja';
  return (
    <View style={{ backgroundColor: c.plumSoft, borderRadius: radius.lg, padding: 12, paddingLeft: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <Avatar name={from?.full_name} size={40} tone="plum" />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={{ fontSize: 12, fontFamily: font.bold, color: c.plumFg }}>{name} te propone una cita</Text>
        <Text numberOfLines={1} style={{ fontSize: 14, fontFamily: font.bold, color: c.text, marginTop: 2 }}>{date.title}</Text>
        <Text style={{ fontSize: 12, fontFamily: font.medium, color: c.muted }}>{fmt(date.starts_at, "EEE d MMM · h:mm a")}</Text>
      </View>
      <Pressable
        accessibilityLabel="Rechazar o proponer otra fecha"
        onPress={() => setStatus.mutate({ id: date.id, status: 'cancelled' }, { onSuccess: () => router.push('/cita/nueva') })}
        style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center' }}>
        <IconCalendar size={18} color={c.plumFg} />
      </Pressable>
      <Pressable
        accessibilityLabel="Aceptar cita"
        onPress={() => setStatus.mutate({ id: date.id, status: 'accepted' })}
        style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: c.plum, alignItems: 'center', justifyContent: 'center' }}>
        <IconCheck color="#FFFFFF" />
      </Pressable>
    </View>
  );
}

/** Fila de cita en listas (agenda). */
export function DateRow({ date }: { date: CoupleDate }) {
  const { c } = useTheme();
  const proposed = date.status === 'proposed';
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <View style={{ width: 44, alignItems: 'center' }}>
        <Text style={{ fontSize: 11, fontFamily: font.semibold, color: c.muted }}>{fmt(date.starts_at, 'EEE').toUpperCase()}</Text>
        <Text style={{ fontSize: 18, fontFamily: font.extrabold, color: c.text }}>{fmt(date.starts_at, 'd')}</Text>
      </View>
      <View style={{ flex: 1, backgroundColor: c.surface, borderRadius: radius.md, padding: 12, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center' }}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 15, fontFamily: font.bold, color: c.text }}>{date.title}</Text>
          <Text style={{ fontSize: 12, fontFamily: font.medium, color: c.muted, marginTop: 2 }}>
            {fmt(date.starts_at, 'h:mm a')}
            {date.place_name ? ` · ${date.place_name}` : ''}
            {date.repeats_weekly ? ' · cada semana' : ''}
          </Text>
        </View>
        <Text
          style={{
            fontSize: 11, fontFamily: font.bold, overflow: 'hidden', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3,
            color: proposed ? c.plumFg : c.greenText, backgroundColor: proposed ? c.plumSoft : c.greenSoft,
          }}>
          {proposed ? 'Propuesta' : 'Aceptada'}
        </Text>
      </View>
    </View>
  );
}
