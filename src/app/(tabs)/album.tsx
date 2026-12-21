import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { IconHeart, IconPlus } from '@/components/icons';
import { Chip, Empty, Screen, T } from '@/components/ui';
import { useApp } from '@/hooks/app';
import { useMemories, useSignedUrls, type MemoryWithMedia } from '@/hooks/data';
import { fmt } from '@/lib/dates';
import { MEMORIES_BUCKET } from '@/lib/supabase';
import { TAB_BAR_SPACE, font, radius, useTheme } from '@/lib/theme';

const FILTERS = ['Todos', 'Citas', 'Viajes', 'Favoritos'] as const;
const cover = (m: MemoryWithMedia) => [...m.memory_media].sort((a, b) => a.position - b.position)[0]?.path;

export default function Album() {
  const { c } = useTheme();
  const { couple } = useApp();
  const memories = useMemories(couple?.id);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('Todos');

  const list = (memories.data ?? []).filter((m) =>
    filter === 'Todos' ? true : filter === 'Favoritos' ? m.is_favorite : filter === 'Citas' ? !!m.date_id || m.tags.includes('Citas') : m.tags.includes('Viajes'),
  );
  const paths = list.map(cover).filter(Boolean) as string[];
  const urls = useSignedUrls(MEMORIES_BUCKET, paths);
  const photoCount = (memories.data ?? []).reduce((n, m) => n + m.memory_media.length, 0);

  // Agrupa por mes
  const groups = useMemo(() => {
    const g: { key: string; items: MemoryWithMedia[] }[] = [];
    for (const m of list.slice(1)) {
      const key = fmt(`${m.memory_date}T00:00:00`, 'MMMM yyyy');
      const last = g[g.length - 1];
      if (last?.key === key) last.items.push(m);
      else g.push({ key, items: [m] });
    }
    return g;
  }, [list]);

  const featured = list[0];

  return (
    <Screen padBottom={TAB_BAR_SPACE}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View>
          <T v="title">Nuestro álbum</T>
          <T v="label" style={{ fontWeight: '400' }}>{memories.data?.length ?? 0} recuerdos · {photoCount} fotos</T>
        </View>
        <Pressable accessibilityLabel="Nuevo recuerdo" onPress={() => router.push('/recuerdo/nuevo')} style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center' }}>
          <IconPlus color={c.text} />
        </Pressable>
      </View>

      <View style={{ flexDirection: 'row', gap: 8 }}>
        {FILTERS.map((f) => <Chip key={f} label={f} selected={filter === f} onPress={() => setFilter(f)} />)}
      </View>

      {!featured ? (
        <Empty text="Aún no hay recuerdos. Sube su primera foto juntos." />
      ) : (
        <Pressable onPress={() => router.push(`/recuerdo/${featured.id}`)} style={{ height: 250, borderRadius: radius.xl, overflow: 'hidden', backgroundColor: c.accentSoft }}>
          {cover(featured) && urls.data?.[cover(featured)!] ? (
            <Image source={{ uri: urls.data[cover(featured)!] ?? undefined }} style={{ flex: 1 }} contentFit="cover" transition={200} />
          ) : null}
          <View style={{ position: 'absolute', left: 12, right: 12, bottom: 12, backgroundColor: c.surface, opacity: 0.96, borderRadius: 18, padding: 12, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: font.bold, fontSize: 16, color: c.text }}>{featured.title}</Text>
              <Text style={{ fontFamily: font.medium, fontSize: 12, color: c.muted, marginTop: 2 }}>
                {fmt(`${featured.memory_date}T00:00:00`, 'd MMM')}{featured.place_name ? ` · ${featured.place_name}` : ''} · {featured.memory_media.length} fotos
              </Text>
            </View>
            {featured.is_favorite && <IconHeart color={c.accent} fill={c.accent} />}
          </View>
        </Pressable>
      )}

      {groups.map((g) => (
        <View key={g.key} style={{ gap: 10 }}>
          <Text style={{ fontFamily: font.bold, fontSize: 13, color: c.muted, textTransform: 'capitalize' }}>{g.key}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 14 }}>
            {g.items.map((m) => {
              const p = cover(m);
              return (
                <Pressable key={m.id} onPress={() => router.push(`/recuerdo/${m.id}`)} style={{ width: '48%', gap: 8 }}>
                  <View style={{ height: 150, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: c.plumSoft }}>
                    {p && urls.data?.[p] ? <Image source={{ uri: urls.data[p] }} style={{ flex: 1 }} contentFit="cover" transition={200} /> : null}
                  </View>
                  <View style={{ paddingHorizontal: 4 }}>
                    <Text numberOfLines={1} style={{ fontFamily: font.bold, fontSize: 14, color: c.text }}>{m.title}</Text>
                    <Text numberOfLines={1} style={{ fontFamily: font.medium, fontSize: 12, color: c.muted }}>
                      {fmt(`${m.memory_date}T00:00:00`, 'd MMM')}{m.place_name ? ` · ${m.place_name}` : ''}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}
    </Screen>
  );
}
