import { Image } from 'expo-image';
import { Link, router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { ProposalCard } from '@/components/date-cards';
import { IconBell, IconBulb, IconCalendar, IconChevron, IconImage } from '@/components/icons';
import { Avatar, Card, Screen, T } from '@/components/ui';
import { useApp } from '@/hooks/app';
import { useDates, useMemories, useSignedUrls } from '@/hooks/data';
import { fmt, relationshipStats } from '@/lib/dates';
import { MEMORIES_BUCKET } from '@/lib/supabase';
import { TAB_BAR_SPACE, font, radius, useTheme } from '@/lib/theme';

export default function Inicio() {
  const { c } = useTheme();
  const { userId, me, partner, couple } = useApp();
  const dates = useDates(couple?.id);
  const memories = useMemories(couple?.id);

  const all = dates.data ?? [];
  const pending = all.filter((d) => d.status === 'proposed' && d.created_by !== userId);
  const next = all.find((d) => d.status === 'accepted' && new Date(d.starts_at) > new Date());
  const stats = relationshipStats(couple?.together_since ?? null);

  // "Hace un año": recuerdo del mismo día (±3) del año pasado
  const today = new Date();
  const lastYear = (memories.data ?? []).find((m) => {
    const d = new Date(`${m.memory_date}T00:00:00`);
    return d.getFullYear() === today.getFullYear() - 1 && Math.abs(d.getMonth() * 31 + d.getDate() - (today.getMonth() * 31 + today.getDate())) <= 3;
  });
  const coverPath = lastYear?.memory_media.sort((a, b) => a.position - b.position)[0]?.path;
  const urls = useSignedUrls(MEMORIES_BUCKET, coverPath ? [coverPath] : []);

  const [now] = useState(() => Date.now());
  const daysTo = next ? Math.ceil((new Date(next.starts_at).getTime() - now) / 86400_000) : 0;

  return (
    <Screen padBottom={TAB_BAR_SPACE}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View>
          <T v="label">{fmt(today, "EEEE, d 'de' MMMM")}</T>
          <T v="title">Hola, {me?.nickname || me?.full_name?.split(' ')[0]}</T>
        </View>
        <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center' }}>
          <IconBell color={c.text} />
          {pending.length > 0 && <View style={{ position: 'absolute', top: 11, right: 12, width: 9, height: 9, borderRadius: 5, backgroundColor: c.accent, borderWidth: 2, borderColor: c.surface }} />}
        </View>
      </View>

      {pending.map((d) => (
        <ProposalCard key={d.id} date={d} from={partner} />
      ))}

      <Card style={{ borderRadius: radius.xl, padding: 22 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View>
            <T v="label">
              {me?.full_name?.split(' ')[0]} y {partner?.full_name?.split(' ')[0]} llevan
            </T>
            <Text style={{ fontFamily: font.extrabold, fontSize: 52, letterSpacing: -2, color: c.accentFg, lineHeight: 58 }}>
              {stats?.days ?? '—'} <Text style={{ fontSize: 18, letterSpacing: 0, color: c.text, fontFamily: font.bold }}>días juntos</Text>
            </Text>
          </View>
          <View style={{ flexDirection: 'row' }}>
            <Avatar name={me?.full_name} />
            <View style={{ marginLeft: -12 }}>
              <Avatar name={partner?.full_name} tone="plum" />
            </View>
          </View>
        </View>
        {stats ? (
          <>
            <View style={{ marginTop: 18, height: 6, borderRadius: 3, backgroundColor: c.soft, overflow: 'hidden' }}>
              <View style={{ width: `${Math.round(stats.progress * 100)}%`, height: '100%', backgroundColor: c.accent, borderRadius: 3 }} />
            </View>
            <T v="label" style={{ marginTop: 8, fontWeight: '400' }}>
              {stats.toNext === 0 ? '¡Hoy es su aniversario!' : `${stats.toNext} días para su aniversario n.° ${stats.years} · ${fmt(stats.nextDate, 'd MMM')}`}
            </T>
          </>
        ) : (
          <T v="label" style={{ marginTop: 8 }} onPress={() => router.push('/perfil')}>Agrega desde cuándo están juntos en Perfil</T>
        )}
      </Card>

      <View style={{ flexDirection: 'row', justifyContent: 'space-around' }}>
        <Quick label="Nueva cita" bg={c.accentSoft} onPress={() => router.push('/cita/nueva')}><IconCalendar color={c.accentFg} /></Quick>
        <Quick label="Recuerdo" bg={c.plumSoft} onPress={() => router.push('/recuerdo/nuevo')}><IconImage color={c.plumFg} /></Quick>
        <Quick label="Agenda" bg={c.amberSoft} onPress={() => router.push('/agenda')}><IconBulb color={c.amberText} /></Quick>
      </View>

      <View style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <T v="h2">Próxima cita</T>
          <Link href="/agenda" style={{ color: c.accentFg, fontFamily: font.semibold, fontSize: 13 }}>Ver todo</Link>
        </View>
        {next ? (
          <View style={{ backgroundColor: c.inverse, borderRadius: radius.lg, padding: 18, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <View style={{ width: 58, height: 64, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.1)', alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: '#FFFFFF', opacity: 0.8, fontSize: 11, fontFamily: font.semibold }}>{fmt(next.starts_at, 'EEE').toUpperCase()}</Text>
              <Text style={{ color: '#FFFFFF', fontSize: 24, fontFamily: font.extrabold }}>{fmt(next.starts_at, 'd')}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: '#FFFFFF', fontSize: 16, fontFamily: font.bold }}>{next.title}</Text>
              <Text style={{ color: '#FFFFFF', opacity: 0.75, fontSize: 13, fontFamily: font.medium, marginTop: 3 }}>
                {fmt(next.starts_at, 'h:mm a')}{next.place_name ? ` · ${next.place_name}` : ''}
              </Text>
            </View>
            <Text style={{ color: '#FFFFFF', backgroundColor: c.accent, overflow: 'hidden', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6, fontSize: 12, fontFamily: font.bold }}>
              {daysTo <= 0 ? 'hoy' : daysTo === 1 ? 'mañana' : `en ${daysTo} días`}
            </Text>
          </View>
        ) : (
          <Card><T v="label">Aún no hay citas aceptadas. ¡Propón una!</T></Card>
        )}
      </View>

      {lastYear && (
        <Pressable onPress={() => router.push(`/recuerdo/${lastYear.id}`)}>
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 12 }}>
            <View style={{ width: 76, height: 76, borderRadius: 16, backgroundColor: c.plumSoft, overflow: 'hidden' }}>
              {coverPath && urls.data?.[coverPath] ? <Image source={{ uri: urls.data[coverPath] }} style={{ flex: 1 }} contentFit="cover" /> : null}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: c.plumFg, fontFamily: font.bold, fontSize: 12 }}>Hace un año</Text>
              <T style={{ fontFamily: font.bold, marginTop: 3 }}>{lastYear.title}</T>
              <T v="label" style={{ fontWeight: '400' }}>{fmt(`${lastYear.memory_date}T00:00:00`, 'd MMM yyyy')}</T>
            </View>
            <IconChevron color={c.muted} />
          </Card>
        </Pressable>
      )}
    </Screen>
  );
}

function Quick({ label, bg, onPress, children }: { label: string; bg: string; onPress: () => void; children: React.ReactNode }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={{ alignItems: 'center', gap: 8, width: 90 }}>
      <View style={{ width: 56, height: 56, borderRadius: 20, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>{children}</View>
      <T v="label">{label}</T>
    </Pressable>
  );
}
