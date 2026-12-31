import { expect, type Page } from '@playwright/test';

import { MockBackend, type State } from './mock';

/** Errores de la página y de consola (sin el WebSocket de realtime, que no existe en las pruebas). */
export function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const t = m.text();
    if (/WebSocket|realtime|ERR_CONNECTION_REFUSED|Failed to load resource/i.test(t)) return;
    errors.push(`console: ${t}`);
  });
  return errors;
}

export async function open(
  page: Page,
  state: State,
  path: string,
  opts: { lock?: boolean; theme?: 'light' | 'dark' | 'system'; seed?: (db: MockBackend['db'], mock: MockBackend) => void } = {},
) {
  const mock = new MockBackend(state);
  opts.seed?.(mock.db, mock);
  await MockBackend.prepare(page.context(), state, opts);
  await mock.attach(page);
  const errors = collectErrors(page);
  await page.goto(path);
  await page.waitForLoadState('networkidle');
  // Espera a que la app termine de cargar (desaparece el indicador de carga)
  await expect(page.getByRole('status', { name: 'Cargando' })).toHaveCount(0);
  await page.evaluate(() => document.fonts.ready);
  return { mock, errors };
}

/** Problemas de diseño visibles: desborde horizontal, botones chicos, contenido tapado. */
export async function layoutProblems(page: Page) {
  return page.evaluate(() => {
    const problems: string[] = [];
    const vw = window.innerWidth;
    const de = document.documentElement;
    if (de.scrollWidth > vw + 1) problems.push(`la página se desborda a lo ancho: ${de.scrollWidth}px en una pantalla de ${vw}px`);

    const label = (el: Element) =>
      `${el.tagName.toLowerCase()}${el.getAttribute('aria-label') ? `[${el.getAttribute('aria-label')}]` : ''} "${(el.textContent ?? '').trim().slice(0, 40)}"`;

    const clipsX = (el: Element | null): boolean => {
      for (let p = el?.parentElement; p; p = p.parentElement) {
        const s = getComputedStyle(p);
        if (['auto', 'scroll', 'hidden', 'clip'].includes(s.overflowX)) return true;
      }
      return false;
    };
    const visible = (el: Element) => {
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && Number(s.opacity) > 0;
    };

    // Elementos que se salen de la pantalla (salvo dentro de carruseles o filas deslizables)
    for (const el of document.querySelectorAll('body *')) {
      if (!visible(el) || el.closest('[aria-hidden="true"], [inert]')) continue;
      const r = el.getBoundingClientRect();
      if ((r.right > vw + 1 || r.left < -1) && !clipsX(el)) {
        problems.push(`se sale de la pantalla: ${label(el)} (${Math.round(r.left)}→${Math.round(r.right)} de ${vw})`);
        break;
      }
    }

    // Botones y enlaces: área táctil mínima de 24×24 (WCAG 2.2); los enlaces dentro de un texto no cuentan
    for (const el of document.querySelectorAll('button, a[href], [role="tab"], [role="switch"], input:not([type="file"]), select, textarea')) {
      if (!visible(el) || el.closest('[aria-hidden="true"], [inert], p') || el.closest('.leaflet-container')) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 24 || r.height < 24) problems.push(`objetivo táctil muy chico (${Math.round(r.width)}×${Math.round(r.height)}): ${label(el)}`);
    }

    // Texto cortado sin puntos suspensivos (se sale de su caja)
    for (const el of document.querySelectorAll('h1, h2, h3, p, span, button, a, label')) {
      if (!visible(el) || el.closest('[aria-hidden="true"], [inert]') || el.closest('.sr-only')) continue;
      const s = getComputedStyle(el);
      if (s.overflowX === 'hidden' && s.textOverflow !== 'ellipsis' && el.scrollWidth > el.clientWidth + 2 && el.children.length === 0)
        problems.push(`texto cortado: ${label(el)}`);
    }
    return problems;
  });
}

/** El contenido del final no queda debajo de la barra de navegación del celular. */
export async function bottomNavCoversContent(page: Page) {
  const nav = page.locator('nav[aria-label="Navegación principal"]').filter({ visible: true }).last();
  if (!(await nav.count())) return null;
  const box = await nav.boundingBox();
  if (!box || box.width > 600 || box.y < 300) return null; // en escritorio es la barra lateral
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForTimeout(150);
  return page.evaluate((navTop) => {
    const main = document.querySelector('main');
    if (!main) return null;
    const items = [...main.querySelectorAll('a, button, p, h2, img')].filter((e) => e.getBoundingClientRect().height > 0);
    const last = items.at(-1);
    if (!last) return null;
    const r = last.getBoundingClientRect();
    return r.bottom > navTop + 1 ? `"${(last.textContent ?? '').trim().slice(0, 30)}" termina en ${Math.round(r.bottom)} y la barra empieza en ${Math.round(navTop)}` : null;
  }, (await nav.boundingBox())!.y);
}
