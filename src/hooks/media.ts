import { useSyncExternalStore } from 'react';

/** true mientras la ventana cumple la media query (se actualiza al redimensionar). */
export function useMediaQuery(query: string) {
  return useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia(query);
      mq.addEventListener('change', onChange);
      return () => mq.removeEventListener('change', onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/** Desde 768 px la app usa el diseño de escritorio: barra lateral y formularios en ventana. */
export const DESKTOP_QUERY = '(min-width: 768px)';
export const useIsDesktop = () => useMediaQuery(DESKTOP_QUERY);
