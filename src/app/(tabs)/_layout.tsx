import { router } from 'expo-router';
import { Tabs, type BottomTabBarProps } from 'expo-router/js-tabs';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IconCalendar, IconHome, IconImage, IconPlus, IconUser } from '@/components/icons';
import { font, useTheme } from '@/lib/theme';

const ITEMS = {
  index: { label: 'Inicio', Icon: IconHome },
  agenda: { label: 'Agenda', Icon: IconCalendar },
  album: { label: 'Álbum', Icon: IconImage },
  perfil: { label: 'Perfil', Icon: IconUser },
} as const;

/** Barra de navegación flotante con botón central para crear cita. */
function FloatingTabBar({ state, navigateToTab, insets }: BottomTabBarProps) {
  const { c, dark } = useTheme();
  const routes = state.routes.filter((r) => r.name in ITEMS);
  const left = routes.slice(0, 2);
  const right = routes.slice(2);

  const item = (route: (typeof routes)[number]) => {
    const { label, Icon } = ITEMS[route.name as keyof typeof ITEMS];
    const focused = state.routes[state.index]?.key === route.key;
    const color = focused ? c.accentFg : c.muted;
    return (
      <Pressable
        key={route.key}
        accessibilityRole="tab"
        accessibilityState={{ selected: focused }}
        accessibilityLabel={label}
        onPress={() => navigateToTab(route.key)}
        style={{ alignItems: 'center', gap: 2, minWidth: 54, paddingVertical: 6 }}>
        <Icon color={color} />
        <Text style={{ fontSize: 10, fontFamily: focused ? font.bold : font.semibold, color }}>{label}</Text>
      </Pressable>
    );
  };

  return (
    <View
      style={{
        position: 'absolute', left: 20, right: 20, bottom: Math.max(insets.bottom, 12) + 4,
        height: 66, borderRadius: 33, backgroundColor: c.surface,
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', paddingHorizontal: 6,
        shadowColor: '#000', shadowOpacity: dark ? 0.5 : 0.12, shadowRadius: 20, shadowOffset: { width: 0, height: 10 }, elevation: 10,
      }}>
      {left.map(item)}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Crear cita"
        onPress={() => router.push('/cita/nueva')}
        style={{ width: 50, height: 50, borderRadius: 25, backgroundColor: c.accent, alignItems: 'center', justifyContent: 'center' }}>
        <IconPlus color="#FFFFFF" />
      </Pressable>
      {right.map(item)}
    </View>
  );
}

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  return (
    <Tabs
      tabBar={(props) => <FloatingTabBar {...props} insets={insets} />}
      screenOptions={{ headerShown: false }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="agenda" />
      <Tabs.Screen name="album" />
      <Tabs.Screen name="perfil" />
    </Tabs>
  );
}
