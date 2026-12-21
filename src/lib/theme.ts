import { useEffect, useSyncExternalStore } from 'react';

import { useSettings } from '@/stores/settings';

const media = typeof window !== 'undefined' ? window.matchMedia('(prefers-color-scheme: dark)') : null;

function useSystemDark() {
  return useSyncExternalStore(
    (cb) => {
      media?.addEventListener('change', cb);
      return () => media?.removeEventListener('change', cb);
    },
    () => media?.matches ?? false,
  );
}

/** Tema activo (sistema, claro u oscuro). Aplica la clase .dark y el color de la barra del sistema. */
export function useTheme() {
  const mode = useSettings((s) => s.themeMode);
  const systemDark = useSystemDark();
  const dark = mode === 'system' ? systemDark : mode === 'dark';

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#141113' : '#faf8f8');
  }, [dark]);

  return { dark, mode };
}
