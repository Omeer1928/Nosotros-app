import { useColorScheme } from 'react-native';

import { useSettings } from '@/stores/settings';

// Tokens del diseño "Nosotros" (claro / oscuro)
export const palettes = {
  light: {
    bg: '#FAF8F8',
    surface: '#FFFFFF',
    inverse: '#1F1A1C',
    onInverse: '#FFFFFF',
    text: '#1F1A1C',
    text2: '#3A3135',
    muted: '#75696D',
    line: '#EFE9EA',
    soft: '#F1ECED',
    accent: '#C8364F',
    accentFg: '#C8364F',
    accentSoft: '#FDEEF0',
    accentText: '#A42A41',
    plum: '#5B4B8A',
    plumFg: '#5B4B8A',
    plumSoft: '#F1EEF8',
    amberSoft: '#FFF4E2',
    amberText: '#8A5300',
    greenSoft: '#E6F4EC',
    greenText: '#1D6B45',
    redSoft: '#FCEBEA',
    redText: '#B3261E',
    off: '#D9CFD2',
    shadow: 'rgba(31,26,28,0.08)',
  },
  dark: {
    bg: '#141113',
    surface: '#211C1F',
    inverse: '#3A3236',
    onInverse: '#FFFFFF',
    text: '#F4EEF0',
    text2: '#D9CFD2',
    muted: '#A89DA1',
    line: '#352E31',
    soft: '#2A2427',
    accent: '#C8364F',
    accentFg: '#F0708A',
    accentSoft: '#3A1E25',
    accentText: '#F28A9C',
    plum: '#5B4B8A',
    plumFg: '#B3A5E6',
    plumSoft: '#2A2540',
    amberSoft: '#3A2E18',
    amberText: '#E8B45C',
    greenSoft: '#173326',
    greenText: '#6FD3A0',
    redSoft: '#3A1D1B',
    redText: '#F2867E',
    off: '#4A4246',
    shadow: 'rgba(0,0,0,0.4)',
  },
} as const;

export type Palette = { [K in keyof typeof palettes.light]: string };

export const radius = { sm: 12, md: 16, lg: 22, xl: 28, pill: 999 } as const;
export const space = (n: number) => n * 4;
/** Espacio inferior para que el contenido no quede bajo la barra flotante. */
export const TAB_BAR_SPACE = 120;

export const font = {
  regular: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium',
  semibold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
  extrabold: 'PlusJakartaSans_800ExtraBold',
} as const;

/** Tema activo según la preferencia del usuario (sistema, claro u oscuro). */
export function useTheme(): { c: Palette; dark: boolean } {
  const system = useColorScheme();
  const mode = useSettings((s) => s.themeMode);
  const dark = mode === 'system' ? system === 'dark' : mode === 'dark';
  return { c: dark ? palettes.dark : palettes.light, dark };
}
