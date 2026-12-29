// La app se puede instalar (Chrome/Android y iPhone) y funciona sin conexión una vez abierta.
import { expect, test } from '@playwright/test';

test('el manifiesto tiene lo necesario para instalarla', async ({ request }) => {
  const html = await (await request.get('/')).text();
  const href = html.match(/<link rel="manifest" href="([^"]+)"/)?.[1];
  expect(href, 'index.html enlaza el manifiesto').toBeTruthy();
  const m = await (await request.get(href!)).json();
  expect(m).toMatchObject({ name: expect.any(String), short_name: expect.any(String), display: 'standalone', start_url: expect.any(String), lang: 'es' });
  const sizes = m.icons.map((i: { sizes: string }) => i.sizes);
  expect(sizes).toEqual(expect.arrayContaining(['192x192', '512x512']));
  expect(m.icons.some((i: { purpose?: string }) => i.purpose?.includes('maskable'))).toBe(true);
  for (const icon of m.icons) expect((await request.get(`/${icon.src}`)).status(), icon.src).toBe(200);
});

test('iPhone: ícono, pantalla completa y área segura', async ({ request }) => {
  const html = await (await request.get('/')).text();
  expect(html).toContain('viewport-fit=cover');
  expect(html).toContain('apple-mobile-web-app-capable');
  expect(html).toContain('apple-mobile-web-app-title');
  expect((await request.get('/apple-touch-icon.png')).status()).toBe(200);
  expect(html).toContain('lang="es"');
});

test('el service worker existe y precarga la app', async ({ request }) => {
  const sw = await request.get('/sw.js');
  expect(sw.status()).toBe(200);
  const code = await sw.text();
  expect(code).toContain('index.html');
  expect(code).toContain('push'); // maneja las notificaciones
});

test('rutas internas cargan la app (para Vercel y recargas)', async ({ request }) => {
  for (const p of ['/agenda', '/cita/nueva', '/recuerdo/m1']) {
    const r = await request.get(p);
    expect(r.status(), p).toBe(200);
    expect(await r.text()).toContain('<div id="root">');
  }
});
