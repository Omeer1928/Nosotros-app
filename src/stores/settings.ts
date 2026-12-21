import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

type ThemeMode = 'system' | 'light' | 'dark';

type SettingsState = {
  themeMode: ThemeMode;
  lockEnabled: boolean;
  biometricEnabled: boolean;
  notificationsEnabled: boolean;
  setThemeMode: (m: ThemeMode) => void;
  setLockEnabled: (v: boolean) => void;
  setBiometricEnabled: (v: boolean) => void;
  setNotificationsEnabled: (v: boolean) => void;
};

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      themeMode: 'system',
      lockEnabled: false,
      biometricEnabled: true,
      notificationsEnabled: true,
      setThemeMode: (themeMode) => set({ themeMode }),
      setLockEnabled: (lockEnabled) => set({ lockEnabled }),
      setBiometricEnabled: (biometricEnabled) => set({ biometricEnabled }),
      setNotificationsEnabled: (notificationsEnabled) => set({ notificationsEnabled }),
    }),
    { name: 'nosotros-settings', storage: createJSONStorage(() => AsyncStorage) },
  ),
);

/** Estado en memoria: la app arranca bloqueada si el PIN está activo. */
type LockState = { unlocked: boolean; setUnlocked: (v: boolean) => void };
export const useLock = create<LockState>((set) => ({
  unlocked: false,
  setUnlocked: (unlocked) => set({ unlocked }),
}));
