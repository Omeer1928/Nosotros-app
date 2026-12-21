import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type ThemeMode = 'system' | 'light' | 'dark';

type SettingsState = {
  themeMode: ThemeMode;
  lockEnabled: boolean;
  passkeyId: string | null;
  installDismissed: boolean;
  setThemeMode: (m: ThemeMode) => void;
  setLockEnabled: (v: boolean) => void;
  setPasskeyId: (id: string | null) => void;
  dismissInstall: () => void;
};

/** Preferencias guardadas en este dispositivo. */
export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      themeMode: 'system',
      lockEnabled: false,
      passkeyId: null,
      installDismissed: false,
      setThemeMode: (themeMode) => set({ themeMode }),
      setLockEnabled: (lockEnabled) => set({ lockEnabled }),
      setPasskeyId: (passkeyId) => set({ passkeyId }),
      dismissInstall: () => set({ installDismissed: true }),
    }),
    { name: 'nosotros-settings' },
  ),
);

/** Estado en memoria: con PIN activo, la app arranca bloqueada. */
type LockState = { unlocked: boolean; setUnlocked: (v: boolean) => void };
export const useLock = create<LockState>((set) => ({
  unlocked: false,
  setUnlocked: (unlocked) => set({ unlocked }),
}));
