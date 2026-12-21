import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/plus-jakarta-sans';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { LockScreen } from '@/components/lock-screen';
import { AppProvider, useApp } from '@/hooks/app';
import { useTheme } from '@/lib/theme';
import { useLock, useSettings } from '@/stores/settings';

SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, retry: 1 } },
});

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });
  if (!fontsLoaded) return null;

  return (
    <QueryClientProvider client={queryClient}>
      <AppProvider>
        <Root />
      </AppProvider>
    </QueryClientProvider>
  );
}

function Root() {
  const { ready, signedIn, onboarded, paired } = useApp();
  const { c, dark } = useTheme();
  const lockEnabled = useSettings((s) => s.lockEnabled);
  const { unlocked, setUnlocked } = useLock();

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  // Se vuelve a bloquear si la app pasa más de 30 s en segundo plano
  const leftAt = useRef<number | null>(null);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'background') leftAt.current = Date.now();
      if (s === 'active' && leftAt.current && Date.now() - leftAt.current > 30_000) setUnlocked(false);
    });
    return () => sub.remove();
  }, [setUnlocked]);

  if (!ready) return null;

  const theme = dark ? DarkTheme : DefaultTheme;
  const showLock = signedIn && paired && lockEnabled && !unlocked;

  return (
    <ThemeProvider value={{ ...theme, colors: { ...theme.colors, background: c.bg, card: c.bg, text: c.text, primary: c.accent } }}>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }}>
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="login" />
        </Stack.Protected>
        <Stack.Protected guard={signedIn && !onboarded}>
          <Stack.Screen name="onboarding/perfil" />
        </Stack.Protected>
        <Stack.Protected guard={signedIn && onboarded && !paired}>
          <Stack.Screen name="onboarding/vincular" />
        </Stack.Protected>
        <Stack.Protected guard={signedIn && paired}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="seguridad/pin" />
          <Stack.Screen name="mis-datos" />
          <Stack.Screen name="cita/nueva" options={{ presentation: 'modal' }} />
          <Stack.Screen name="recuerdo/nuevo" options={{ presentation: 'modal' }} />
          <Stack.Screen name="recuerdo/[id]" />
        </Stack.Protected>
      </Stack>
      {showLock && <LockScreen onUnlock={() => setUnlocked(true)} />}
    </ThemeProvider>
  );
}
