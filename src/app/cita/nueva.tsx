import { addDays, setHours, setMinutes } from 'date-fns';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, Switch, Text, TextInput, View } from 'react-native';

import { IconBell, IconCalendar, IconClock, IconClose, IconPin } from '@/components/icons';
import { Button, Card, Chip, Field, IconBadge, Screen, T } from '@/components/ui';
import { useApp } from '@/hooks/app';
import { useCreateDate } from '@/hooks/data';
import { fmt } from '@/lib/dates';
import { font, useTheme } from '@/lib/theme';

const CATEGORIES = ['Cena', 'Cine', 'Viaje', 'En casa', 'Aventura'];
const REMINDERS = [
  { label: '1 día antes', min: 1440 },
  { label: '2 h antes', min: 120 },
  { label: '30 min antes', min: 30 },
];

export default function NuevaCita() {
  const { c } = useTheme();
  const { userId, couple, partner } = useApp();
  const create = useCreateDate();

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Cena');
  const [dayOffset, setDayOffset] = useState(1);
  const [hour, setHour] = useState(20);
  const [place, setPlace] = useState('');
  const [remind, setRemind] = useState(120);
  const [weekly, setWeekly] = useState(false);
  const [notes, setNotes] = useState('');

  const startsAt = setMinutes(setHours(addDays(new Date(), dayOffset), hour), 0);

  const submit = () => {
    if (!couple || !userId) return;
    create.mutate(
      {
        couple_id: couple.id, created_by: userId, title: title.trim(), category,
        starts_at: startsAt.toISOString(), place_name: place.trim() || null,
        remind_minutes: remind, repeats_weekly: weekly, notes: notes.trim() || null,
      },
      { onSuccess: () => router.back(), onError: (e) => Alert.alert('No se pudo crear', e.message) },
    );
  };

  const stepper = (value: string, onMinus: () => void, onPlus: () => void, label: string) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <Pressable accessibilityLabel={`${label} anterior`} onPress={onMinus} hitSlop={8}><Text style={{ fontSize: 20, color: c.muted }}>‹</Text></Pressable>
      <Text style={{ fontFamily: font.semibold, fontSize: 15, color: c.text, minWidth: 92, textAlign: 'center' }}>{value}</Text>
      <Pressable accessibilityLabel={`${label} siguiente`} onPress={onPlus} hitSlop={8}><Text style={{ fontSize: 20, color: c.muted }}>›</Text></Pressable>
    </View>
  );

  const row = (icon: React.ReactNode, label: string, right: React.ReactNode, last = false) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12, borderBottomWidth: last ? 0 : 1, borderColor: c.line }}>
      {icon}
      <Text style={{ flex: 1, fontFamily: font.medium, color: c.muted, fontSize: 14 }}>{label}</Text>
      {right}
    </View>
  );

  return (
    <Screen edges={['top', 'bottom']}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Pressable accessibilityLabel="Cerrar" onPress={() => router.back()} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center' }}>
          <IconClose color={c.text} />
        </Pressable>
        <T v="h2" style={{ fontSize: 17 }}>Nueva cita</T>
        <View style={{ width: 44 }} />
      </View>

      <TextInput
        accessibilityLabel="Título de la cita"
        value={title}
        onChangeText={setTitle}
        placeholder="¿Qué van a hacer?"
        placeholderTextColor={c.muted}
        style={{ fontFamily: font.extrabold, fontSize: 28, color: c.text, letterSpacing: -0.5 }}
      />

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {CATEGORIES.map((k) => <Chip key={k} label={k} selected={category === k} onPress={() => setCategory(k)} />)}
      </View>

      <Card style={{ paddingVertical: 4 }}>
        {row(<IconBadge><IconCalendar size={18} color={c.accentFg} /></IconBadge>, 'Fecha',
          stepper(fmt(startsAt, 'EEE d MMM'), () => setDayOffset((d) => Math.max(0, d - 1)), () => setDayOffset((d) => d + 1), 'Día'))}
        {row(<IconBadge><IconClock color={c.accentFg} /></IconBadge>, 'Hora',
          stepper(fmt(startsAt, 'h:mm a'), () => setHour((h) => (h + 23) % 24), () => setHour((h) => (h + 1) % 24), 'Hora'))}
        {row(<IconBadge><IconPin color={c.accentFg} /></IconBadge>, 'Lugar',
          <TextInput accessibilityLabel="Lugar" value={place} onChangeText={setPlace} placeholder="Opcional" placeholderTextColor={c.muted}
            style={{ minWidth: 140, textAlign: 'right', fontFamily: font.semibold, fontSize: 15, color: c.text }} />)}
        {row(<IconBadge tone="plum"><IconBell size={18} color={c.plumFg} /></IconBadge>, 'Recordatorio',
          <Pressable onPress={() => setRemind(REMINDERS[(REMINDERS.findIndex((r) => r.min === remind) + 1) % REMINDERS.length].min)}>
            <Text style={{ fontFamily: font.semibold, fontSize: 15, color: c.text }}>{REMINDERS.find((r) => r.min === remind)?.label}</Text>
          </Pressable>)}
        {row(<IconBadge tone="plum"><IconCalendar size={18} color={c.plumFg} /></IconBadge>, 'Repetir cada semana',
          <Switch value={weekly} onValueChange={setWeekly} trackColor={{ true: c.accent, false: c.off }} thumbColor="#FFFFFF" accessibilityLabel="Repetir cada semana" />, true)}
      </Card>

      <Field label="Notas" value={notes} onChangeText={setNotes} multiline numberOfLines={3} placeholder="Reservar mesa en la terraza" />

      <Button title="Proponer cita" disabled={!title.trim()} loading={create.isPending} onPress={submit} />
      <T v="caption" style={{ textAlign: 'center' }}>
        {partner?.full_name?.split(' ')[0] ?? 'Tu pareja'} recibirá una notificación para aceptarla
      </T>
    </Screen>
  );
}
