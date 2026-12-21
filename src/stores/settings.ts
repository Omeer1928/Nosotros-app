import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type ThemeMode = 'system' | 'light' | 'dark';

type SettingsState = {
  themeMode: ThemeMode;
  lockEnabled: boolean;
  /** Minutos sin usar la app antes de volver a pedir el PIN */
  lockAfterMin: number;
  passkeyId: string | null;
  installDismissed: boolean;
  setThemeMode: (m: ThemeMode) => void;
  setLockEnabled: (v: boolean) => void;
  setLockAfterMin: (m: number) => void;
  setPasskeyId: (id: string | null) => void;
  dismissInstall: () => void;
};

/** Preferencias guardadas en este dispositivo. */
export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      themeMode: 'system',
      lockEnabled: false,
      lockAfterMin: 5,
      passkeyId: null,
      installDismissed: false,
      setThemeMode: (themeMode) => set({ themeMode }),
      setLockEnabled: (lockEnabled) => set({ lockEnabled }),
      setLockAfterMin: (lockAfterMin) => set({ lockAfterMin }),
      setPasskeyId: (passkeyId) => set({ passkeyId }),
      dismissInstall: () => set({ installDismissed: true }),
    }),
    { name: 'nosotros-settings' },
  ),
);

// ─── Bloqueo con PIN ─────────────────────────────────────
// Se guarda la última vez que se usó la app. Al volver (o al recargar la página) solo se
// pide el PIN si pasó más tiempo que "lockAfterMin". Así no lo pide en cada recarga.
const LAST_ACTIVE = 'nosotros-last-active';

export const touchActivity = () => localStorage.setItem(LAST_ACTIVE, String(Date.now()));

export const inactiveFor = () => Date.now() - Number(localStorage.getItem(LAST_ACTIVE) ?? 0);

const startsUnlocked = () => {
  const { lockAfterMin } = useSettings.getState();
  return inactiveFor() < lockAfterMin * 60_000;
};

type LockState = { unlocked: boolean; setUnlocked: (v: boolean) => void };
export const useLock = create<LockState>((set) => ({
  unlocked: startsUnlocked(),
  setUnlocked: (unlocked) => {
    if (unlocked) touchActivity();
    set({ unlocked });
  },
}));
