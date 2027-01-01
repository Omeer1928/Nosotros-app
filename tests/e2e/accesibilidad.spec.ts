// Accesibilidad con axe-core (las reglas WCAG 2.2 A/AA): contraste, nombres de botones, etiquetas,
// estructura… en celular y PC, claro y oscuro. Falla con problemas "serios" o "críticos".
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

import { open } from './helpers';
import type { State } from './mock';

const SCREENS: [string, State, string][] = [
  ['login', 'login', '/login'],
  ['registro', 'registro', '/registro'],
  ['vincular', 'vincular', '/vincular'],
  ['inicio', 'ok', '/'],
  ['agenda', 'ok', '/agenda'],
  ['deseos', 'ok', '/deseos'],
  ['fechas', 'ok', '/deseos?tab=fechas'],
  ['álbum', 'ok', '/album'],
  ['perfil', 'ok', '/perfil'],
  ['nueva cita', 'ok', '/cita/nueva'],
  ['editar cita', 'ok', '/cita/d2/editar'],
  ['recuerdo', 'ok', '/recuerdo/m1'],
  ['editar recuerdo', 'ok', '/recuerdo/m1/editar'],
  ['detalle de cita', 'ok', '/cita/d3'],
  ['detalle de deseo', 'ok', '/deseos/w1'],
  ['modificar deseo', 'ok', '/deseos/w1/editar'],
  ['nuevo recuerdo', 'ok', '/recuerdo/nuevo'],
  ['nuevo deseo', 'ok', '/deseos/nuevo'],
  ['mis datos', 'ok', '/mis-datos'],
  ['PIN', 'ok', '/seguridad/pin'],
  ['bloqueo', 'ok', '/'],
];

for (const [device, viewport] of [
  ['celular', { width: 390, height: 844 }],
  ['PC', { width: 1440, height: 900 }],
] as const) {
  for (const theme of ['light', 'dark'] as const) {
    test.describe(`${device} ${theme === 'light' ? 'claro' : 'oscuro'}`, () => {
      test.use({ viewport });
      for (const [name, state, path] of SCREENS) {
        test(name, async ({ page }) => {
          await open(page, state, path, { theme, lock: name === 'bloqueo' });
          const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
          const serious = violations
            .filter((v) => v.impact === 'serious' || v.impact === 'critical')
            .map((v) => `${v.id}: ${v.help} → ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`);
          expect(serious).toEqual([]);
        });
      }
    });
  }
}
