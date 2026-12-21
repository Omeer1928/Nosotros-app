import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import type { CoupleDate } from './database.types';
import { supabase } from './supabase';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/** Pide permiso, obtiene el Expo push token y lo guarda en el perfil. */
export async function registerForPush(userId: string) {
  if (!Device.isDevice) return null;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'General',
      importance: AndroidImportance.HIGH,
    });
  }

  const current = await Notifications.getPermissionsAsync();
  let granted = current.granted;
  if (!granted) granted = (await Notifications.requestPermissionsAsync()).granted;
  if (!granted) return null;

  const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  if (!projectId) return null; // requiere `eas init`

  const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
  await supabase.from('profiles').update({ push_token: token }).eq('id', userId);
  return token;
}

/** Programa (o reprograma) el recordatorio local de una cita aceptada. */
export async function scheduleDateReminder(date: CoupleDate) {
  const id = `date-${date.id}`;
  await Notifications.cancelScheduledNotificationAsync(id).catch(() => {});
  if (date.status !== 'accepted') return;

  const fireAt = new Date(new Date(date.starts_at).getTime() - date.remind_minutes * 60_000);
  if (fireAt.getTime() <= Date.now()) return;

  await Notifications.scheduleNotificationAsync({
    identifier: id,
    content: {
      title: `Hoy: ${date.title}`,
      body: date.place_name ? `En ${date.place_name}` : 'No lo olvides',
      data: { dateId: date.id },
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: fireAt },
  });
}
