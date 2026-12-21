/// <reference lib="webworker" />
// Service worker de Nosotros: guarda la app para abrir sin conexión y muestra las notificaciones push.
import { clientsClaim } from 'workbox-core';
import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';

declare let self: ServiceWorkerGlobalScope;

self.skipWaiting();
clientsClaim();
cleanupOutdatedCaches();
precacheAndRoute(self.__WB_MANIFEST);

// Cualquier ruta de la app (/agenda, /recuerdo/123…) abre el index guardado
registerRoute(new NavigationRoute(createHandlerBoundToURL('/index.html'), { denylist: [/^\/api\//] }));

type PushMessage = { title: string; body: string; url?: string; tag?: string };

self.addEventListener('push', (event) => {
  const data: PushMessage = event.data?.json() ?? { title: 'Nosotros', body: '' };
  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      tag: data.tag,
      icon: '/pwa-192x192.png',
      badge: '/badge-72x72.png',
      data: { url: data.url ?? '/' },
    }),
  );
});

// Al tocar la notificación: enfoca la app abierta o la abre en la pantalla indicada
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL((event.notification.data as { url?: string })?.url ?? '/', self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (list) => {
      const open = list.find((c) => c.url.startsWith(self.location.origin));
      if (open) {
        await open.focus();
        return open.navigate(url);
      }
      return self.clients.openWindow(url);
    }),
  );
});
