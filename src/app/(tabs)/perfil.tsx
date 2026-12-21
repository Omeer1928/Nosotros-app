import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Alert, Pressable, Text, View } from 'react-native';

import { IconBell, IconCalendar, IconHeart, IconLock, IconMoon, IconUnlink, IconUser } from '@/components/icons';
import { Avatar, Card, IconBadge, Row, Screen, T, Toggle } from '@/components/ui';
import { useApp } from '@/hooks/app';
import { unlinkCouple, useDates, useMemories, useSignedUrls } from '@/hooks/data';
import { fmt, relationshipStats } from '@/lib/dates';
import { clearPin } from '@/lib/pin';
import { AVATARS_BUCKET, supabase } from '@/lib/supabase';
import { TAB_BAR_SPACE, font, radius, useTheme } from '@/lib/theme';
import { useSettings } from '@/stores/settings';

export default function Perfil() {
  const { c, dark } = useTheme();
  const qc = useQueryClient();
  const { me, partner, couple } = useApp();
  const dates = useDates(couple?.id);
  const memories = useMemories(couple?.id);
  const s = useSettings();
  const stats = relationshipStats(couple?.together_since ?? null);
  const avatars = useSignedUrls(AVATARS_BUCKET, [me?.avatar_path, partner?.avatar_path].filter(Boolean) as string[]);

  const toggleLock = async (v: boolean) => {
    if (v) router.push('/seguridad/pin');
    else {
      await clearPin();
      s.setLockEnabled(false);
    }
  };

  const unlink = () =>
    Alert.alert('Desvincular pareja', 'Se eliminarán las citas y recuerdos compartidos. Esta acción no se puede deshacer.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Desvincular',
        style: 'destructive',
        onPress: async () => {
          await unlinkCouple();
          qc.invalidateQueries();
        },
      },
    ]);

  return (
    <Screen padBottom={TAB_BAR_SPACE}>
      <T v="title">Perfil</T>

      <Card style={{ alignItems: 'center', borderRadius: radius.xl, padding: 20 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Avatar name={me?.full_name} uri={me?.avatar_path ? avatars.data?.[me.avatar_path] : null} size={60} />
          <View style={{ width: 26, height: 26, marginHorizontal: -8, zIndex: 1, borderRadius: 13, backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center' }}>
            <IconHeart size={13} color={c.accent} fill={c.accent} />
          </View>
          <Avatar name={partner?.full_name} uri={partner?.avatar_path ? avatars.data?.[partner.avatar_path] : null} size={60} tone="plum" />
        </View>
        <Text style={{ marginTop: 12, fontFamily: font.extrabold, fontSize: 19, color: c.text }}>
          {me?.full_name?.split(' ')[0]} y {partner?.full_name?.split(' ')[0]}
        </Text>
        {couple?.together_since ? <T v="label" style={{ fontWeight: '400' }}>Juntos desde el {fmt(`${couple.together_since}T00:00:00`, 'd MMM yyyy')}</T> : null}
        <View style={{ marginTop: 16, alignSelf: 'stretch', flexDirection: 'row', backgroundColor: c.bg, borderRadius: 18, paddingVertical: 12 }}>
          {[
            [dates.data?.filter((d) => d.status !== 'proposed').length ?? 0, 'citas'],
            [memories.data?.length ?? 0, 'recuerdos'],
            [stats?.days ?? '—', 'días'],
          ].map(([n, label], i) => (
            <View key={String(label)} style={{ flex: 1, alignItems: 'center', borderLeftWidth: i ? 1 : 0, borderColor: c.line }}>
              <Text style={{ fontFamily: font.extrabold, fontSize: 20, color: c.text }}>{n}</Text>
              <T v="caption">{label}</T>
            </View>
          ))}
        </View>
      </Card>

      <Card style={{ paddingVertical: 4 }}>
        <Row icon={<IconBadge><IconUser size={17} color={c.accentFg} /></IconBadge>} label="Mis datos" onPress={() => router.push('/mis-datos')} />
        <Row icon={<IconBadge><IconCalendar size={17} color={c.accentFg} /></IconBadge>} label="Fechas especiales" last onPress={() => router.push('/agenda')} />
      </Card>

      <Card style={{ paddingVertical: 4 }}>
        <Row icon={<IconBadge tone="plum"><IconBell size={17} color={c.plumFg} /></IconBadge>} label="Notificaciones"
          right={<Toggle label="Notificaciones" value={s.notificationsEnabled} onValueChange={s.setNotificationsEnabled} />} />
        <Row icon={<IconBadge tone="plum"><IconMoon color={c.plumFg} /></IconBadge>} label="Modo oscuro"
          right={<Toggle label="Modo oscuro" value={dark} onValueChange={(v) => s.setThemeMode(v ? 'dark' : 'light')} />} />
        <Row icon={<IconBadge tone="plum"><IconLock color={c.plumFg} /></IconBadge>} label="PIN y huella" last
          right={<Toggle label="PIN y huella" value={s.lockEnabled} onValueChange={toggleLock} />} />
      </Card>

      <Card style={{ paddingVertical: 4 }}>
        <Row icon={<IconBadge tone="red"><IconUnlink color={c.redText} /></IconBadge>} label="Desvincular pareja" danger onPress={unlink} />
        <Row icon={<IconBadge tone="soft"><IconUser size={17} color={c.text} /></IconBadge>} label="Cerrar sesión" last onPress={() => supabase.auth.signOut()} />
      </Card>

      <Pressable onPress={() => s.setThemeMode('system')}>
        <T v="caption" style={{ textAlign: 'center' }}>Tema: {s.themeMode === 'system' ? 'según el sistema' : s.themeMode === 'dark' ? 'oscuro' : 'claro'} · toca para usar el del sistema</T>
      </Pressable>
    </Screen>
  );
}
