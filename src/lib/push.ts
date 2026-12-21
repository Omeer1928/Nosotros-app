import { supabase } from './supabase';

const VAPID = import.meta.env.VITE_VAPID_PUBLIC_KEY;

export const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

/** iPhone/iPad: las notificaciones solo funcionan con la app instalada en la pantalla de inicio. */
export const isIOS = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

const keyToBytes = (base64: string) => {
  const pad = '='.repeat((4 - (base64.length % 4)) % 4);
  return Uint8Array.from(atob((base64 + pad).replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
};

async function save(userId: string, sub: PushSubscription) {
  const json = sub.toJSON();
  await supabase.from('push_subscriptions').upsert(
    { user_id: userId, endpoint: sub.endpoint, p256dh: json.keys?.p256dh ?? '', auth: json.keys?.auth ?? '', user_agent: navigator.userAgent },
    { onConflict: 'endpoint' },
  );
}

/** Pide permiso (debe llamarse desde un toque del usuario) y registra la suscripción. */
export async function enablePush(userId: string) {
  if (!pushSupported() || !VAPID) return 'unsupported' as const;
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return 'denied' as const;
  const reg = await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyToBytes(VAPID) }));
  await save(userId, sub);
  return 'enabled' as const;
}

export async function disablePush() {
  if (!pushSupported()) return;
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.getSubscription();
  if (sub) {
    await supabase.from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
    await sub.unsubscribe();
  }
}

/**
 * Al abrir la app: si ya hay permiso, renueva la suscripción.
 * En iPhone a veces se pierde sola; así se recupera sin que el usuario haga nada.
 */
export async function refreshPush(userId: string) {
  if (!pushSupported() || !VAPID || Notification.permission !== 'granted') return;
  const reg = await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyToBytes(VAPID) }));
  await save(userId, sub);
}

export const pushState = () => (!pushSupported() ? 'unsupported' : Notification.permission);
