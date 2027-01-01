// Cada pantalla de la app en 10 tamaños (de un celular chico a un monitor Full HD), en claro y oscuro:
// sin errores, sin desbordes, botones de tamaño táctil y nada tapado por la barra de abajo.
import { mkdirSync } from 'node:fs';

import { expect, test } from '@playwright/test';

import { bottomNavCoversContent, layoutProblems, open } from './helpers';
import type { State } from './mock';

const VIEWPORTS = [
  { name: 'iphone-se-1', width: 320, height: 568 },
  { name: 'android', width: 360, height: 740 },
  { name: 'iphone-se', width: 375, height: 667 },
  { name: 'iphone', width: 390, height: 844 },
  { name: 'iphone-pro-max', width: 430, height: 932 },
  { name: 'celular-horizontal', width: 844, height: 390 },
  { name: 'ipad', width: 768, height: 1024 },
  { name: 'ipad-horizontal', width: 1024, height: 768 },
  { name: 'laptop', width: 1280, height: 800 },
  { name: 'pc', width: 1440, height: 900 },
  { name: 'full-hd', width: 1920, height: 1080 },
];

const SCREENS: { name: string; state: State; path: string }[] = [
  { name: 'login', state: 'login', path: '/login' },
  { name: 'registro', state: 'registro', path: '/registro' },
  { name: 'vincular', state: 'vincular', path: '/vincular' },
  { name: 'inicio', state: 'ok', path: '/' },
  { name: 'inicio-vacio', state: 'empty', path: '/' },
  { name: 'agenda', state: 'ok', path: '/agenda' },
  { name: 'agenda-vacia', state: 'empty', path: '/agenda' },
  { name: 'deseos', state: 'ok', path: '/deseos' },
  { name: 'deseos-vacio', state: 'empty', path: '/deseos' },
  { name: 'fechas', state: 'ok', path: '/deseos?tab=fechas' },
  { name: 'album', state: 'ok', path: '/album' },
  { name: 'album-vacio', state: 'empty', path: '/album' },
  { name: 'perfil', state: 'ok', path: '/perfil' },
  { name: 'nueva-cita', state: 'ok', path: '/cita/nueva' },
  { name: 'editar-cita', state: 'ok', path: '/cita/d2/editar' },
  { name: 'otra-fecha', state: 'ok', path: '/cita/d3/otra-fecha' },
  { name: 'recuerdo', state: 'ok', path: '/recuerdo/m1' },
  { name: 'editar-recuerdo', state: 'ok', path: '/recuerdo/m1/editar' },
  { name: 'cita-propia', state: 'ok', path: '/cita/d2' },
  { name: 'cita-por-aceptar', state: 'ok', path: '/cita/d3' },
  { name: 'deseo', state: 'ok', path: '/deseos/w1' },
  { name: 'editar-deseo', state: 'ok', path: '/deseos/w1/editar' },
  { name: 'nuevo-recuerdo', state: 'ok', path: '/recuerdo/nuevo' },
  { name: 'nuevo-deseo', state: 'ok', path: '/deseos/nuevo' },
  { name: 'mis-datos', state: 'ok', path: '/mis-datos' },
  { name: 'pin', state: 'ok', path: '/seguridad/pin' },
  { name: 'bloqueo', state: 'ok', path: '/' },
];

const SHOTS = 'test-results/pantallas';
mkdirSync(SHOTS, { recursive: true });

for (const vp of VIEWPORTS) {
  test.describe(`${vp.name} ${vp.width}×${vp.height}`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height } });
    for (const s of SCREENS) {
      const themes: ('light' | 'dark')[] = ['light', ...([390, 768, 1440].includes(vp.width) ? (['dark'] as const) : [])];
      for (const theme of themes) {
        test(`${s.name} (${theme === 'light' ? 'claro' : 'oscuro'})`, async ({ page }) => {
          const { errors } = await open(page, s.state, s.path, { theme, lock: s.name === 'bloqueo' });
          await page.screenshot({ path: `${SHOTS}/${vp.name}-${s.name}-${theme}.png` });
          expect(await layoutProblems(page), 'problemas de diseño').toEqual([]);
          expect(await bottomNavCoversContent(page), 'la barra de abajo tapa contenido').toBeNull();
          expect(errors, 'errores en la consola').toEqual([]);
        });
      }
    }
  });
}
