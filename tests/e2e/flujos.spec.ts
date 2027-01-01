// Flujos completos de la app, como los haría una pareja de verdad.
import { addDays, format } from 'date-fns';
import { es } from 'date-fns/locale';

import { expect, test, type Page } from '@playwright/test';

import { open } from './helpers';
import { A, B } from './mock';

const MOBILE = { width: 390, height: 844 };
const DESKTOP = { width: 1440, height: 900 };
const dayLabel = (d: Date) => format(d, "EEEE d 'de' MMMM", { locale: es });

/** El día del calendario (si cae en otro mes, avanza el calendario). */
async function pickDay(page: Page, d: Date) {
  const btn = page.getByRole('button', { name: dayLabel(d), exact: true });
  if (!(await btn.count())) await page.getByRole('button', { name: 'Mes siguiente' }).click();
  await btn.click();
}
const nav = (page: Page) => page.getByRole('navigation', { name: 'Navegación principal' }).filter({ visible: true });

test.describe('Ingreso, registro y vinculación', () => {
  test.use({ viewport: MOBILE });

  test('login con contraseña: una incorrecta avisa y la correcta entra (sin enlaces de correo)', async ({ page }) => {
    const { errors } = await open(page, 'login', '/login');
    await page.getByLabel('Correo').fill('ana@correo.com');
    await page.getByLabel('Contraseña').fill('equivocada');
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(page.getByRole('alert')).toHaveText('Correo o contraseña incorrectos.');
    await page.getByLabel('Contraseña').fill('clave-segura');
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(page).not.toHaveURL(/\/login/);
    expect(errors).toEqual([]);
  });

  test('login: valida el correo y el largo de la contraseña antes de enviar', async ({ page }) => {
    await open(page, 'login', '/login');
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(page.getByRole('alert')).toHaveText('Escribe tu correo.');
    await page.getByLabel('Correo').fill('ana@correo.com');
    await page.getByLabel('Contraseña').fill('123');
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText('al menos 8 caracteres');
  });

  test('crear cuenta: las contraseñas deben coincidir; un correo ya usado avisa; uno nuevo entra', async ({ page }) => {
    await open(page, 'login', '/login');
    await page.getByRole('tab', { name: 'Crear cuenta' }).click();
    await page.getByLabel('Correo').fill('luis@correo.com');
    await page.getByLabel('Contraseña', { exact: true }).fill('clave-segura');
    await page.getByLabel('Repite la contraseña').fill('otra-clave');
    await page.getByRole('button', { name: 'Crear cuenta', exact: true }).click();
    await expect(page.getByRole('alert')).toHaveText('Las contraseñas no coinciden.');
    await page.getByLabel('Correo').fill('ana@correo.com');
    await page.getByLabel('Repite la contraseña').fill('clave-segura');
    await page.getByRole('button', { name: 'Crear cuenta', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText('ya tiene una cuenta');
    await page.getByLabel('Correo').fill('luis@correo.com');
    await page.getByRole('button', { name: 'Crear cuenta', exact: true }).click();
    await expect(page).not.toHaveURL(/\/login/);
  });

  test('mostrar/ocultar contraseña y "olvidé mi contraseña"', async ({ page }) => {
    await open(page, 'login', '/login');
    const pass = page.getByLabel('Contraseña');
    await expect(pass).toHaveAttribute('type', 'password');
    await page.getByRole('button', { name: 'Mostrar' }).click();
    await expect(pass).toHaveAttribute('type', 'text');
    await page.getByRole('button', { name: '¿Olvidaste tu contraseña?' }).click();
    await page.getByLabel('Correo').fill('ana@correo.com');
    await page.getByRole('button', { name: 'Enviar enlace' }).click();
    await expect(page.getByRole('status')).toContainText('Te enviamos un correo');
  });

  test('una sesión guardada de una cuenta borrada lleva al login (no se traba en el registro)', async ({ page }) => {
    await open(page, 'ok', '/', { seed: (_db, mock) => void (mock.userGone = true) });
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole('tab', { name: 'Crear cuenta' })).toBeVisible();
  });

  test('si el perfil ya no existe, guardar el registro cierra la sesión en vez de quedarse cargando', async ({ page }) => {
    await open(page, 'registro', '/registro', { seed: (db) => void (db.profiles = db.profiles.filter((p) => p.id !== A)) });
    await expect(page).toHaveURL(/\/login$/);
  });

  test('sin sesión, cualquier pantalla lleva al login', async ({ page }) => {
    for (const path of ['/', '/agenda', '/cita/nueva', '/perfil', '/recuerdo/m1']) {
      await open(page, 'login', path);
      await expect(page).toHaveURL(/\/login$/);
    }
  });

  test('registro: el botón se activa con un nombre de 2+ letras y guarda los datos', async ({ page }) => {
    const { mock } = await open(page, 'registro', '/');
    await expect(page).toHaveURL(/\/registro$/);
    const next = page.getByRole('button', { name: /Continuar|Guardar|Siguiente/ });
    await page.getByLabel('Nombre').fill('A');
    await expect(next).toBeDisabled();
    await page.getByLabel('Nombre').fill('Ana Torres');
    await page.getByLabel('¿Cómo te dice tu pareja?').fill('Anita');
    await next.click();
    await expect.poll(() => mock.writes.find((w) => w.table === 'profiles')?.body).toMatchObject({ full_name: 'Ana Torres', nickname: 'Anita' });
  });

  test('vincular: muestra el código, rechaza uno equivocado y acepta el correcto', async ({ page }) => {
    await open(page, 'vincular', '/');
    await expect(page).toHaveURL(/\/vincular$/);
    await expect(page.getByText('AMOR-7K3QX9').first()).toBeVisible();
    await page.getByRole('tab', { name: 'Escanear' }).click();
    await page.getByLabel('O escribe el código').fill('AMOR-ZZZZZZ');
    await page.getByRole('button', { name: 'Vincular' }).click();
    await expect(page.getByText('El código no es válido o ya venció')).toBeVisible();
    await page.waitForTimeout(1600); // pausa entre intentos
    await page.getByLabel('O escribe el código').fill('amor-7k3qx9');
    await page.getByRole('button', { name: 'Vincular' }).click();
    await expect(page).toHaveURL(/\/seguridad\/pin\?registro=1/);
  });
});

test.describe('Citas', () => {
  test.use({ viewport: MOBILE });

  test('nueva cita: explica qué falta en vez de dejar el botón gris', async ({ page }) => {
    await open(page, 'ok', '/cita/nueva');
    const submit = page.getByRole('button', { name: 'Proponer cita' });
    await expect(submit).toBeEnabled();
    await submit.click();
    await expect(page.getByRole('alert')).toContainText('Escribe qué van a hacer');
    await page.getByLabel('¿Qué van a hacer?').fill('Cine');
    await page.getByRole('button', { name: 'Proponer cita' }).click();
    await expect(page.getByRole('alert')).toContainText('Elige el día');
  });

  test('nueva cita: no deja elegir días pasados', async ({ page }) => {
    await open(page, 'ok', '/cita/nueva');
    const yesterday = addDays(new Date(), -1);
    const btn = page.getByRole('button', { name: dayLabel(yesterday), exact: true });
    if (await btn.count()) await expect(btn).toBeDisabled();
  });

  test('nueva cita: se propone con día, hora, lugar y varios recordatorios', async ({ page }) => {
    const { mock } = await open(page, 'ok', '/cita/nueva');
    await page.getByLabel('¿Qué van a hacer?').fill('Cena de aniversario');
    await page.getByRole('button', { name: 'Cine', exact: true }).click();
    const day = addDays(new Date(), 3);
    await pickDay(page, day);
    await page.getByLabel('Hora').fill('20:30');
    await page.getByLabel('Lugar').fill('Central, Barranco');
    await page.getByRole('button', { name: '1 semana antes' }).click();
    await page.getByRole('button', { name: '1 h antes' }).click(); // lo quita
    await page.getByLabel('Notas').fill('Reservé mesa');
    await page.getByRole('button', { name: 'Proponer cita' }).click();
    await expect(page).toHaveURL(/\/agenda$/);
    const sent = mock.writes.find((w) => w.table === 'dates' && w.method === 'POST')!.body as Record<string, unknown>;
    expect(sent).toMatchObject({ title: 'Cena de aniversario', category: 'Cine', place_name: 'Central, Barranco', notes: 'Reservé mesa', status: 'proposed', remind_offsets: [10080, 1440] });
    const start = new Date(sent.starts_at as string);
    expect(format(start, 'yyyy-MM-dd HH:mm')).toBe(`${format(day, 'yyyy-MM-dd')} 20:30`);
    await expect(page.getByText('Cena de aniversario')).toBeVisible();
  });

  test('nueva cita: hoy a una hora que ya pasó se rechaza', async ({ page }) => {
    await open(page, 'ok', '/cita/nueva');
    await page.getByLabel('¿Qué van a hacer?').fill('Café');
    await pickDay(page, new Date());
    await page.getByLabel('Hora').fill('00:00');
    await page.getByRole('button', { name: 'Proponer cita' }).click();
    await expect(page.getByRole('alert')).toContainText('Esa hora ya pasó');
  });

  test('una cita de hoy dentro de 1 hora dice "en 1 h" (no "mañana")', async ({ page }) => {
    // Reloj fijo: hoy al mediodía (hora de Lima) y la cita a la 1:01 p. m.
    const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Lima' });
    const noon = new Date(`${today}T12:00:00-05:00`);
    await page.clock.setFixedTime(noon);
    const inOneHour = new Date(noon.getTime() + 61 * 60_000).toISOString();
    await open(page, 'ok', '/', {
      seed: (db) => {
        db.dates = db.dates.map((d) => (d.id === 'd1' ? { ...d, starts_at: inOneHour } : d));
      },
    });
    await expect(page.getByText('Noche de pelis')).toBeVisible();
    await expect(page.getByText(/^en 1 h$/)).toBeVisible();
    await expect(page.getByText('mañana', { exact: true })).toHaveCount(0);
  });

  test('borrador: lo escrito en una cita nueva sigue ahí al recargar y se borra al guardar', async ({ page }) => {
    await open(page, 'ok', '/cita/nueva');
    await page.getByLabel('¿Qué van a hacer?').fill('Cine en Larcomar');
    await page.getByLabel('Lugar').fill('Larcomar');
    const day = addDays(new Date(), 4);
    await pickDay(page, day);
    await page.reload();
    await expect(page.getByText('Recuperamos lo que estabas llenando.')).toBeVisible();
    await expect(page.getByLabel('¿Qué van a hacer?')).toHaveValue('Cine en Larcomar');
    await expect(page.getByLabel('Lugar')).toHaveValue('Larcomar');
    await expect(page.getByRole('button', { name: dayLabel(day), exact: true })).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: 'Proponer cita' }).click();
    await expect(page).toHaveURL(/\/agenda$/);
    await page.goto('/cita/nueva');
    await expect(page.getByLabel('¿Qué van a hacer?')).toHaveValue('');
  });

  test('borrador: "Empezar de cero" limpia el formulario', async ({ page }) => {
    await open(page, 'ok', '/cita/nueva');
    await page.getByLabel('¿Qué van a hacer?').fill('Algo');
    await page.reload();
    await page.getByRole('button', { name: 'Empezar de cero' }).click();
    await expect(page.getByLabel('¿Qué van a hacer?')).toHaveValue('');
  });

  test('propuesta en Inicio: Aceptar la confirma', async ({ page }) => {
    const { mock } = await open(page, 'ok', '/');
    await expect(page.getByText('Luis reprogramó la cita')).toBeVisible();
    await page.getByRole('button', { name: 'Aceptar' }).click();
    await expect.poll(() => mock.writes.find((w) => w.method === 'PATCH' && w.table === 'dates')?.body).toEqual({ status: 'accepted' });
    await expect(page.getByText('Luis reprogramó la cita')).toHaveCount(0);
  });

  test('propuesta: Rechazar pide confirmación; si se cancela no hace nada', async ({ page }) => {
    const { mock } = await open(page, 'ok', '/');
    page.once('dialog', (d) => d.dismiss());
    await page.getByRole('button', { name: 'Rechazar' }).click();
    await page.waitForTimeout(300);
    expect(mock.writes.filter((w) => w.method === 'PATCH')).toEqual([]);
    page.once('dialog', (d) => d.accept());
    await page.getByRole('button', { name: 'Rechazar' }).click();
    await expect.poll(() => mock.writes.find((w) => w.method === 'PATCH')?.body).toEqual({ status: 'cancelled' });
  });

  test('propuesta: "Otra fecha" reprograma la misma cita (no la cancela)', async ({ page }) => {
    const { mock } = await open(page, 'ok', '/');
    await page.getByRole('button', { name: 'Otra fecha' }).click();
    await expect(page).toHaveURL(/\/cita\/d3\/otra-fecha$/);
    await expect(page.getByLabel('¿Qué van a hacer?')).toHaveValue('Navidad con la familia');
    await pickDay(page, addDays(new Date(), 6));
    await page.getByRole('button', { name: 'Enviar nueva propuesta' }).click();
    await expect(page).toHaveURL(/\/agenda$/);
    const patch = mock.writes.find((w) => w.method === 'PATCH')!.body as Record<string, unknown>;
    expect(patch.status).toBe('proposed');
    expect(patch.rescheduled_at).toBeTruthy();
    expect(mock.writes.some((w) => (w.body as Record<string, unknown>)?.status === 'cancelled')).toBe(false);
  });

  test('cita propia aceptada: cambiar solo las notas no la vuelve a mandar', async ({ page }) => {
    const { mock } = await open(page, 'ok', '/cita/d2/editar');
    await expect(page.getByText('tendrá que aceptarla de nuevo')).toBeVisible();
    await page.getByLabel('Notas').fill('Llevar regalo');
    await page.getByRole('button', { name: 'Guardar cambios' }).click();
    await expect(page).toHaveURL(/\/agenda$/);
    const patch = mock.writes.find((w) => w.method === 'PATCH')!.body as Record<string, unknown>;
    expect(patch.notes).toBe('Llevar regalo');
    expect(patch.status).toBeUndefined();
  });

  test('cita propia aceptada: cambiar el lugar la deja "Reprogramada"', async ({ page }) => {
    const { mock } = await open(page, 'ok', '/cita/d2/editar');
    await page.getByLabel('Lugar').fill('Otro restaurante');
    await page.getByRole('button', { name: 'Guardar cambios' }).click();
    await expect(page).toHaveURL(/\/agenda$/);
    expect(mock.writes.find((w) => w.method === 'PATCH')!.body).toMatchObject({ status: 'proposed', place_name: 'Otro restaurante' });
  });

  test('cita propia: "Cancelar esta cita" pide confirmación y la cancela', async ({ page }) => {
    const { mock } = await open(page, 'ok', '/cita/d2/editar');
    page.once('dialog', (d) => d.accept());
    await page.getByRole('button', { name: 'Cancelar esta cita' }).click();
    await expect(page).toHaveURL(/\/agenda$/);
    expect(mock.writes.find((w) => w.method === 'PATCH')!.body).toEqual({ status: 'cancelled' });
  });

  test('agenda: tocar un día filtra las citas; tocarlo otra vez vuelve a "Próximas"', async ({ page }) => {
    await open(page, 'ok', '/agenda');
    await expect(page.getByRole('heading', { name: 'Próximas' })).toBeVisible();
    const day = addDays(new Date(), 5);
    await pickDay(page, day);
    await expect(page.getByText('Cena en Barranco')).toBeVisible();
    await expect(page.getByText('Noche de pelis')).toHaveCount(0);
    await page.getByRole('button', { name: dayLabel(day), exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Próximas' })).toBeVisible();
  });

  test('agenda: cada cita abre su detalle y "Cómo llegar" va a Google Maps', async ({ page }) => {
    await open(page, 'ok', '/agenda');
    const maps = page.getByRole('link', { name: 'Cómo llegar' }).first();
    await expect(maps).toHaveAttribute('href', /google\.com\/maps.*-12\.1491/);
    await expect(maps).toHaveAttribute('target', '_blank');
    await page.getByRole('link', { name: 'Ver cita Cena en Barranco' }).click();
    await expect(page).toHaveURL(/\/cita\/d2$/);
    await expect(page.getByRole('heading', { name: 'Cena en Barranco' })).toBeVisible();
    await expect(page.getByText('La propusiste tú')).toBeVisible();
    await expect(page.getByText('1 día antes · 1 h antes')).toBeVisible();
    await page.getByRole('link', { name: 'Modificar' }).click();
    await expect(page).toHaveURL(/\/cita\/d2\/editar$/);
  });

  test('detalle de una propuesta de la pareja: se acepta desde ahí y no se puede modificar', async ({ page }) => {
    const { mock } = await open(page, 'ok', '/agenda');
    await page.getByRole('link', { name: 'Ver cita Navidad con la familia' }).click();
    await expect(page).toHaveURL(/\/cita\/d3$/);
    await expect(page.getByText('Reprogramada', { exact: true })).toBeVisible();
    await expect(page.getByText('La propuso Luis')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Modificar' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Aceptar' }).click();
    await expect.poll(() => mock.writes.find((w) => w.method === 'PATCH')?.body).toEqual({ status: 'accepted' });
  });

  test('detalle: "Otra fecha" y "Rechazar" desde una propuesta', async ({ page }) => {
    const { mock } = await open(page, 'ok', '/cita/d3');
    page.once('dialog', (d) => d.accept());
    await page.getByRole('button', { name: 'Rechazar' }).click();
    await expect.poll(() => mock.writes.find((w) => w.method === 'PATCH')?.body).toEqual({ status: 'cancelled' });
    await expect(page).toHaveURL(/\/agenda$/);
  });

  test('detalle de cita propia aceptada: cancelar pide confirmación', async ({ page }) => {
    const { mock } = await open(page, 'ok', '/cita/d2');
    await expect(page.getByText('Aceptada', { exact: true })).toBeVisible();
    page.once('dialog', (d) => d.dismiss());
    await page.getByRole('button', { name: 'Cancelar cita' }).click();
    await page.waitForTimeout(300);
    expect(mock.writes).toEqual([]);
    page.once('dialog', (d) => d.accept());
    await page.getByRole('button', { name: 'Cancelar cita' }).click();
    await expect.poll(() => mock.writes.find((w) => w.method === 'PATCH')?.body).toEqual({ status: 'cancelled' });
  });

  test('detalle de una cita aceptada de la pareja: solo se puede cancelar', async ({ page }) => {
    await open(page, 'ok', '/cita/d1', { seed: (db) => void (db.dates = db.dates.map((d) => (d.id === 'd1' ? { ...d, created_by: B } : d))) });
    await expect(page.getByRole('link', { name: 'Modificar' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Cancelar cita' })).toBeVisible();
    await expect(page.getByText('Solo Luis puede cambiar el día, la hora o el lugar.')).toBeVisible();
  });

  test('una cita que ya pasó ofrece guardar un recuerdo vinculado a ella', async ({ page }) => {
    const yesterday = new Date(Date.now() - 24 * 3600_000).toISOString();
    await open(page, 'ok', '/cita/d2', { seed: (db) => void (db.dates = db.dates.map((d) => (d.id === 'd2' ? { ...d, starts_at: yesterday } : d))) });
    await expect(page.getByText('Ya pasó')).toBeVisible();
    await page.getByRole('link', { name: 'Guardar un recuerdo de esta cita' }).click();
    await expect(page).toHaveURL(/\/recuerdo\/nuevo\?cita=d2$/);
    await expect(page.getByRole('button', { name: /Cena en Barranco/ })).toHaveAttribute('aria-pressed', 'true');
  });

  test('una cita que no existe muestra un aviso', async ({ page }) => {
    await open(page, 'ok', '/cita/no-existe');
    await expect(page.getByText('Esta cita ya no existe')).toBeVisible();
  });
});

test.describe('Deseos y fechas importantes', () => {
  test.use({ viewport: MOBILE });

  test('filtrar por categoría y ver los cumplidos', async ({ page }) => {
    await open(page, 'ok', '/deseos');
    await expect(page.getByRole('button', { name: 'Todos · 4' })).toBeVisible();
    await page.getByRole('button', { name: 'Viajes · 1' }).click();
    await expect(page.getByText('Viaje a Cusco')).toBeVisible();
    await expect(page.getByText('Jockey Plaza')).toHaveCount(0);
    await page.getByRole('button', { name: 'Todos · 4' }).click();
    await page.getByRole('switch', { name: 'Ver deseos cumplidos' }).click();
    await expect(page.getByText('Clase de cerámica')).toBeVisible();
  });

  test('detalle de un deseo: datos completos, marcar hecho y eliminar', async ({ page }) => {
    const { mock } = await open(page, 'ok', '/deseos');
    await page.getByRole('link', { name: 'Ver deseo Probar el ramen de Barranco' }).click();
    await expect(page).toHaveURL(/\/deseos\/w1$/);
    await expect(page.getByRole('heading', { name: 'Probar el ramen de Barranco' })).toBeVisible();
    await expect(page.getByText(/lo agregó Luis/)).toBeVisible();
    await expect(page.getByText('Pedir el tonkotsu picante')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Ver en el mapa ›' })).toHaveAttribute('href', /google\.com\/maps/);
    await expect(page.getByRole('link', { name: 'https://instagram.com' })).toBeVisible();
    await page.getByRole('button', { name: /Lo hicimos/ }).click();
    await expect.poll(() => (mock.writes.find((w) => w.method === 'PATCH')?.body as Record<string, unknown>)?.done_at).toBeTruthy();
    page.once('dialog', (d) => d.accept());
    await page.getByRole('button', { name: 'Eliminar de la lista' }).click();
    await expect(page).toHaveURL(/\/deseos$/);
    expect(mock.writes.some((w) => w.method === 'DELETE' && w.table === 'wishes')).toBe(true);
  });

  test('el detalle de un deseo muestra sus fotos y se pueden ampliar', async ({ page }) => {
    await open(page, 'ok', '/deseos/w1');
    await expect(page.getByRole('img', { name: 'Foto 1 de 2' })).toBeVisible();
    await expect(page.getByRole('img', { name: 'Foto 2 de 2' })).toBeVisible();
    await page.getByRole('button', { name: 'Ver foto 2 de 2' }).click();
    await expect(page.getByRole('dialog', { name: 'Foto' })).toBeVisible();
    await page.getByRole('button', { name: 'Cerrar foto' }).click();
    await expect(page.getByRole('dialog', { name: 'Foto' })).toHaveCount(0);
  });

  test('la tarjeta del deseo muestra su primera foto', async ({ page }) => {
    await open(page, 'ok', '/deseos');
    await expect(page.getByRole('link', { name: 'Ver deseo Probar el ramen de Barranco' }).locator('..').locator('img')).toHaveCount(1);
    await expect(page.getByText('+1')).toBeVisible();
  });

  test('agregar un deseo con fotos', async ({ page }) => {
    const { mock } = await open(page, 'ok', '/deseos/nuevo');
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP8z8DAwMDAxMDAwMDAAAANHQEDasKb6QAAAABJRU5ErkJggg==', 'base64');
    await page.getByLabel('Agregar fotos').setInputFiles([
      { name: 'a.png', mimeType: 'image/png', buffer: png },
      { name: 'b.png', mimeType: 'image/png', buffer: png },
    ]);
    await expect(page.getByRole('button', { name: /Quitar foto/ })).toHaveCount(2);
    await page.getByLabel('¿Qué quieren hacer o conocer?').fill('Ir a Huacachina');
    await page.getByRole('button', { name: 'Agregar a la lista' }).click();
    await expect(page).toHaveURL(/\/deseos$/);
    const patch = mock.writes.find((w) => w.table === 'wishes' && w.method === 'PATCH')!.body as { photos: string[] };
    expect(patch.photos).toHaveLength(2);
    expect(patch.photos[0]).toMatch(/^cccccccc-0000-0000-0000-000000000000\/new-wishes-\d+\/.+\.jpg$/);
  });

  test('modificar un deseo (aunque lo haya agregado la pareja): datos y quitar una foto', async ({ page }) => {
    const { mock } = await open(page, 'ok', '/deseos/w1');
    await page.getByRole('link', { name: 'Modificar' }).click();
    await expect(page).toHaveURL(/\/deseos\/w1\/editar$/);
    await expect(page.getByLabel('¿Qué quieren hacer o conocer?')).toHaveValue('Probar el ramen de Barranco');
    await expect(page.getByLabel('Notas')).toHaveValue('Pedir el tonkotsu picante');
    await expect(page.getByRole('button', { name: /Quitar foto/ })).toHaveCount(2);
    await page.getByLabel('¿Qué quieren hacer o conocer?').fill('Ramen Kenji en Barranco');
    await page.getByRole('button', { name: 'Quitar foto 1' }).click();
    await page.getByRole('button', { name: 'Guardar cambios' }).click();
    await expect(page).toHaveURL(/\/deseos\/w1$/);
    const patches = mock.writes.filter((w) => w.table === 'wishes' && w.method === 'PATCH').map((w) => w.body as Record<string, unknown>);
    expect(patches[0]).toMatchObject({ title: 'Ramen Kenji en Barranco', notes: 'Pedir el tonkotsu picante' });
    expect(patches.at(-1)).toEqual({ photos: ['cccccccc-0000-0000-0000-000000000000/w1/b.jpg'] });
    await expect(page.getByRole('heading', { name: 'Ramen Kenji en Barranco' })).toBeVisible();
    await expect(page.getByRole('img', { name: 'Foto 1 de 1' })).toBeVisible();
  });

  test('modificar un deseo no guarda borrador (no pisa el de un deseo nuevo)', async ({ page }) => {
    await open(page, 'ok', '/deseos/w2/editar');
    await page.getByLabel('¿Qué quieren hacer o conocer?').fill('Cambio sin guardar');
    await page.goto('/deseos/nuevo');
    await expect(page.getByLabel('¿Qué quieren hacer o conocer?')).toHaveValue('');
  });

  test('un deseo agendado muestra su cita y lleva a ella', async ({ page }) => {
    await open(page, 'ok', '/deseos/w3');
    await page.getByRole('link', { name: /Agendado: Cena en Barranco/ }).click();
    await expect(page).toHaveURL(/\/cita\/d2$/);
  });

  test('los botones de la tarjeta de deseo siguen funcionando sin abrir el detalle', async ({ page }) => {
    const { mock } = await open(page, 'ok', '/deseos');
    await page.getByRole('button', { name: /Lo hicimos/ }).first().click();
    await expect.poll(() => mock.writes.length).toBeGreaterThan(0);
    await expect(page).toHaveURL(/\/deseos$/);
  });

  test('agregar un deseo', async ({ page }) => {
    const { mock } = await open(page, 'ok', '/deseos/nuevo');
    await page.getByRole('button', { name: 'Viajes' }).click();
    await page.getByLabel('¿Qué quieren hacer o conocer?').fill('Ir a Máncora');
    await page.getByLabel('Enlace').fill('https://tiktok.com/x');
    await page.getByRole('button', { name: 'Agregar a la lista' }).click();
    await expect(page).toHaveURL(/\/deseos$/);
    expect(mock.writes.find((w) => w.table === 'wishes')!.body).toMatchObject({ title: 'Ir a Máncora', category: 'Viajes', link: 'https://tiktok.com/x' });
  });

  test('borrador de deseo: sigue al recargar', async ({ page }) => {
    await open(page, 'ok', '/deseos/nuevo');
    await page.getByLabel('¿Qué quieren hacer o conocer?').fill('Ir a Huacachina');
    await page.reload();
    await expect(page.getByLabel('¿Qué quieren hacer o conocer?')).toHaveValue('Ir a Huacachina');
  });

  test('un deseo sin título no se guarda', async ({ page }) => {
    const { mock } = await open(page, 'ok', '/deseos/nuevo');
    await page.getByRole('button', { name: 'Agregar a la lista' }).click();
    await page.waitForTimeout(300);
    expect(mock.writes).toEqual([]);
    await expect(page).toHaveURL(/\/deseos\/nuevo$/);
  });

  test('"Agendar cita" desde un deseo llena la cita y luego lo marca', async ({ page }) => {
    const { mock } = await open(page, 'ok', '/deseos');
    await page.getByRole('button', { name: 'Viajes · 1' }).click();
    await page.getByRole('link', { name: /Agendar cita/ }).first().click();
    await expect(page).toHaveURL(/\/cita\/nueva\?/);
    await expect(page.getByLabel('¿Qué van a hacer?')).toHaveValue('Viaje a Cusco');
    await pickDay(page, addDays(new Date(), 8));
    await page.getByRole('button', { name: 'Proponer cita' }).click();
    await expect(page).toHaveURL(/\/agenda$/);
    await expect.poll(() => mock.writes.find((w) => w.table === 'wishes' && w.method === 'PATCH')?.body).toMatchObject({ date_id: expect.any(String) });
  });

  test('"¡Lo hicimos!" marca el deseo como cumplido', async ({ page }) => {
    const { mock } = await open(page, 'ok', '/deseos');
    await page.getByRole('button', { name: /Lo hicimos/ }).first().click();
    await expect.poll(() => (mock.writes.find((w) => w.method === 'PATCH')?.body as Record<string, unknown>)?.done_at).toBeTruthy();
  });

  test('fechas importantes: incluye cumpleaños y aniversario automáticos, y se agrega una nueva', async ({ page }) => {
    const { mock } = await open(page, 'ok', '/deseos?tab=fechas');
    await expect(page.getByText('Cumpleaños de Luis')).toBeVisible();
    await expect(page.getByText('Cumpleaños de Anita')).toBeVisible();
    await expect(page.getByText('Nuestro aniversario')).toBeVisible();
    await expect(page.getByText('Primer beso')).toBeVisible();
    await page.getByRole('button', { name: 'Agregar fecha importante' }).click();
    await page.getByRole('button', { name: 'Guardar fecha' }).click();
    await expect(page.getByRole('alert')).not.toBeEmpty();
    await page.getByLabel('Nombre').fill('Día que nos mudamos');
    await page.getByLabel('Fecha').fill('2025-03-15');
    await page.getByRole('button', { name: 'Guardar fecha' }).click();
    await expect.poll(() => mock.writes.find((w) => w.table === 'special_dates')?.body).toMatchObject({ title: 'Día que nos mudamos', date: '2025-03-15', yearly: true });
  });

  test('las fechas automáticas no se pueden borrar; las propias sí', async ({ page }) => {
    await open(page, 'ok', '/deseos?tab=fechas');
    await expect(page.getByRole('button', { name: 'Eliminar Primer beso' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Eliminar Nuestro aniversario' })).toHaveCount(0);
  });
});

test.describe('Álbum y recuerdos', () => {
  test.use({ viewport: MOBILE });

  test('filtro Favoritos y Viajes', async ({ page }) => {
    await open(page, 'ok', '/album');
    await page.getByRole('button', { name: 'Favoritos' }).click();
    await expect(page.getByText('Picnic en el Malecón')).toBeVisible();
    await expect(page.getByText('Concierto')).toHaveCount(0);
    await page.getByRole('button', { name: 'Viajes' }).click();
    await expect(page.getByText('Viaje a Paracas')).toBeVisible();
  });

  test('abrir un recuerdo, comentar, marcar favorito y volver', async ({ page }) => {
    const { mock } = await open(page, 'ok', '/album');
    await page.getByRole('link', { name: /Concierto/ }).click();
    await expect(page).toHaveURL(/\/recuerdo\/m2$/);
    await expect(page.getByRole('img', { name: 'Foto 1 de 3' })).toBeVisible();
    const send = page.getByRole('button', { name: 'Enviar comentario' });
    await expect(send).toBeDisabled();
    await page.getByLabel('Escribe un comentario').fill('¡Qué noche!');
    await send.click();
    await expect.poll(() => mock.writes.find((w) => w.table === 'memory_comments')?.body).toMatchObject({ body: '¡Qué noche!', author_id: A });
    await page.getByRole('button', { name: 'Marcar como favorito' }).click();
    await expect.poll(() => mock.writes.find((w) => w.table === 'memories')?.body).toEqual({ is_favorite: true });
    await page.getByRole('button', { name: 'Volver' }).click();
    await expect(page).toHaveURL(/\/album$/);
  });

  test('recuerdo vinculado a una cita pasada: completa los datos y guarda la cita', async ({ page }) => {
    const yesterday = new Date(Date.now() - 24 * 3600_000).toISOString();
    const { mock } = await open(page, 'ok', '/recuerdo/nuevo', {
      seed: (db) => {
        db.dates = db.dates.map((d) => (d.id === 'd2' ? { ...d, starts_at: yesterday } : d));
      },
    });
    await expect(page.getByRole('button', { name: 'Sin cita' })).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: /Cena en Barranco/ }).click();
    await expect(page.getByLabel('Título')).toHaveValue('Cena en Barranco');
    await expect(page.getByLabel('Lugar')).toHaveValue('Isolina');
    await page.getByRole('button', { name: 'Guardar recuerdo' }).click();
    await expect(page).toHaveURL(/\/recuerdo\/new-memories-/);
    expect(mock.writes.find((w) => w.table === 'memories')!.body).toMatchObject({ date_id: 'd2', title: 'Cena en Barranco' });
    await expect(page.getByText('De la cita: Cena en Barranco')).toBeVisible();
  });

  test('recuerdo sin cita: date_id queda vacío y las citas futuras no aparecen', async ({ page }) => {
    const { mock } = await open(page, 'ok', '/recuerdo/nuevo');
    await expect(page.getByRole('button', { name: /Noche de pelis/ })).toHaveCount(0);
    await page.getByLabel('Título').fill('Tarde de juegos');
    await page.getByRole('button', { name: 'Guardar recuerdo' }).click();
    await expect(page).toHaveURL(/\/recuerdo\/new-memories-/);
    expect((mock.writes.find((w) => w.table === 'memories')!.body as Record<string, unknown>).date_id ?? null).toBeNull();
  });

  test('borrador de recuerdo: textos y fotos siguen ahí al recargar', async ({ page }) => {
    await open(page, 'ok', '/recuerdo/nuevo');
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP8z8DAwMDAxMDAwMDAAAANHQEDasKb6QAAAABJRU5ErkJggg==', 'base64');
    await page.locator('input[type="file"]').setInputFiles([{ name: 'a.png', mimeType: 'image/png', buffer: png }]);
    await page.getByLabel('Título').fill('Playa');
    await page.waitForTimeout(400); // guardado en IndexedDB
    await page.reload();
    await expect(page.getByLabel('Título')).toHaveValue('Playa');
    await expect(page.getByRole('button', { name: /Quitar foto/ })).toHaveCount(1);
  });

  test('editar un recuerdo propio: cambia datos, quita una foto y vuelve al detalle', async ({ page }) => {
    const { mock } = await open(page, 'ok', '/recuerdo/m1');
    await page.getByRole('button', { name: 'Editar recuerdo' }).click();
    await expect(page).toHaveURL(/\/recuerdo\/m1\/editar$/);
    await expect(page.getByLabel('Título')).toHaveValue('Picnic en el Malecón');
    await expect(page.getByRole('button', { name: /Quitar foto/ })).toHaveCount(3);
    await page.getByLabel('Título').fill('Picnic al atardecer');
    await page.getByRole('button', { name: 'Quitar foto 2' }).click();
    await page.getByRole('button', { name: 'Guardar cambios' }).click();
    await expect(page).toHaveURL(/\/recuerdo\/m1$/);
    expect(mock.writes.find((w) => w.table === 'memories' && w.method === 'PATCH')!.body).toMatchObject({ title: 'Picnic al atardecer' });
    expect(mock.writes.some((w) => w.table === 'memory_media' && w.method === 'DELETE')).toBe(true);
    await expect(page.getByRole('img', { name: 'Foto 1 de 2' })).toBeVisible();
  });

  test('eliminar un recuerdo propio pide confirmación y vuelve al álbum', async ({ page }) => {
    const { mock } = await open(page, 'ok', '/recuerdo/m1');
    page.once('dialog', (d) => d.dismiss());
    await page.getByRole('button', { name: 'Eliminar recuerdo' }).click();
    await page.waitForTimeout(300);
    expect(mock.writes.filter((w) => w.method === 'DELETE')).toEqual([]);
    page.once('dialog', (d) => d.accept());
    await page.getByRole('button', { name: 'Eliminar recuerdo' }).click();
    await expect(page).toHaveURL(/\/album$/);
    expect(mock.writes.some((w) => w.table === 'memories' && w.method === 'DELETE')).toBe(true);
    await expect(page.getByText('Picnic en el Malecón')).toHaveCount(0);
  });

  test('un recuerdo de la pareja no se puede editar ni eliminar (sí marcar favorito)', async ({ page }) => {
    await open(page, 'ok', '/recuerdo/m2', { seed: (db) => void (db.memories = db.memories.map((m) => (m.id === 'm2' ? { ...m, created_by: B } : m))) });
    await expect(page.getByRole('button', { name: 'Marcar como favorito' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Editar recuerdo' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Eliminar recuerdo' })).toHaveCount(0);
    await page.goto('/recuerdo/m2/editar');
    await expect(page).toHaveURL(/\/recuerdo\/m2$/);
  });

  test('subir un recuerdo con fotos', async ({ page }) => {
    const { mock } = await open(page, 'ok', '/recuerdo/nuevo');
    // Foto de prueba (PNG de 2×2)
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP8z8DAwMDAxMDAwMDAAAANHQEDasKb6QAAAABJRU5ErkJggg==', 'base64');
    await page.locator('input[type="file"]').setInputFiles([
      { name: 'a.png', mimeType: 'image/png', buffer: png },
      { name: 'b.png', mimeType: 'image/png', buffer: png },
    ]);
    await expect(page.getByRole('button', { name: /Quitar foto/ })).toHaveCount(2);
    await page.getByRole('button', { name: 'Quitar foto 2' }).click();
    await expect(page.getByRole('button', { name: /Quitar foto/ })).toHaveCount(1);
    const save = page.getByRole('button', { name: 'Guardar recuerdo' });
    await expect(save).toBeDisabled();
    await page.getByLabel('Título').fill('Atardecer en Barranco');
    await save.click();
    await expect(page).toHaveURL(/\/recuerdo\/new-memories-/);
    expect(mock.writes.find((w) => w.table === 'memories')!.body).toMatchObject({ title: 'Atardecer en Barranco' });
    expect((mock.writes.find((w) => w.table === 'memory_media')!.body as unknown[]).length).toBe(1);
  });
});

test.describe('Perfil, tema y PIN', () => {
  test.use({ viewport: MOBILE });

  test('modo oscuro se activa y se mantiene al recargar', async ({ page }) => {
    await open(page, 'ok', '/perfil', { theme: 'light' });
    await expect(page.locator('html')).not.toHaveClass(/dark/);
    await page.getByRole('switch', { name: 'Modo oscuro' }).click();
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.reload();
    await expect(page.locator('html')).toHaveClass(/dark/);
  });

  test('crear PIN: si no coinciden avisa; si coinciden lo guarda y activa el bloqueo', async ({ page }) => {
    await open(page, 'ok', '/seguridad/pin');
    for (const d of '1234') await page.getByRole('button', { name: d, exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Confirma tu PIN' })).toBeVisible();
    for (const d of '9999') await page.getByRole('button', { name: d, exact: true }).click();
    await expect(page.getByRole('alert')).toHaveText('Los PIN no coinciden, intenta de nuevo');
    for (const d of '2580') await page.keyboard.press(d);
    for (const d of '2580') await page.keyboard.press(d);
    await expect(page).toHaveURL(/\/perfil$/);
    const settings = await page.evaluate(() => JSON.parse(localStorage.getItem('nosotros-settings')!).state);
    expect(settings.lockEnabled).toBe(true);
    expect(await page.evaluate(() => localStorage.getItem('nosotros-pin'))).not.toContain('2580');
  });

  test('bloqueo: PIN incorrecto avisa, el correcto abre; recargar enseguida no lo vuelve a pedir', async ({ page }) => {
    await open(page, 'ok', '/seguridad/pin');
    for (const d of '24682468') await page.keyboard.press(d);
    await expect(page).toHaveURL(/\/perfil$/);
    // Simula que pasaron 10 minutos sin usar la app
    await page.evaluate(() => localStorage.setItem('nosotros-last-active', String(Date.now() - 10 * 60_000)));
    await page.reload();
    await expect(page.getByText('Ingresa tu PIN para abrir Nosotros')).toBeVisible();
    // Lo de atrás no se puede tocar
    await expect(page.getByRole('switch', { name: 'Modo oscuro' })).toHaveCount(0);
    for (const d of '1111') await page.keyboard.press(d);
    await expect(page.getByRole('alert')).toHaveText('PIN incorrecto');
    for (const d of '2468') await page.keyboard.press(d);
    await expect(page.getByText('Ingresa tu PIN para abrir Nosotros')).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole('switch', { name: 'Modo oscuro' })).toBeVisible();
    await expect(page.getByText('Ingresa tu PIN para abrir Nosotros')).toHaveCount(0);
  });

  test('desvincular pide confirmación y lleva a vincular', async ({ page }) => {
    await open(page, 'ok', '/perfil');
    page.once('dialog', (d) => d.accept());
    await page.getByRole('button', { name: 'Desvincular pareja' }).click();
    await expect(page).toHaveURL(/\/vincular$/);
  });

  test('cerrar sesión lleva al login', async ({ page }) => {
    await open(page, 'ok', '/perfil');
    await page.getByRole('button', { name: 'Cerrar sesión' }).click();
    await expect(page).toHaveURL(/\/login$/);
  });

  test('mis datos: guarda el nombre y vuelve', async ({ page }) => {
    const { mock } = await open(page, 'ok', '/perfil');
    await page.getByRole('button', { name: 'Mis datos' }).click();
    await expect(page.getByLabel('Nombre')).toHaveValue('Ana Torres');
    await page.getByLabel('Nombre').fill('Ana María Torres');
    await page.getByRole('button', { name: /Guardar/ }).click();
    await expect(page).toHaveURL(/\/perfil$/);
    expect(mock.writes.find((w) => w.table === 'profiles')!.body).toMatchObject({ full_name: 'Ana María Torres' });
  });
});

test.describe('Navegación en el celular', () => {
  test.use({ viewport: MOBILE });

  test('la barra de abajo lleva a cada pestaña y marca la actual', async ({ page }) => {
    await open(page, 'ok', '/');
    for (const [name, url] of [['Agenda', /\/agenda$/], ['Deseos', /\/deseos$/], ['Álbum', /\/album$/], ['Perfil', /\/perfil$/], ['Inicio', /\/$/]] as const) {
      await nav(page).getByRole('link', { name }).click();
      await expect(page).toHaveURL(url);
      await expect(nav(page).getByRole('link', { name })).toHaveAttribute('aria-current', 'page');
    }
  });

  test('el botón + abre nueva cita y ahí no se ve la barra de abajo', async ({ page }) => {
    await open(page, 'ok', '/');
    await page.getByRole('link', { name: 'Crear cita' }).click();
    await expect(page).toHaveURL(/\/cita\/nueva$/);
    await expect(nav(page)).toHaveCount(0);
    await page.getByRole('button', { name: 'Cerrar' }).click();
    await expect(page).toHaveURL(/\/$/);
  });

  test('una dirección que no existe vuelve al inicio', async ({ page }) => {
    await open(page, 'ok', '/no-existe');
    await expect(page).toHaveURL(/\/$/);
  });

  test('no hay barra lateral en el celular', async ({ page }) => {
    await open(page, 'ok', '/');
    await expect(page.locator('aside')).toBeHidden();
  });
});

test.describe('Escritorio', () => {
  test.use({ viewport: DESKTOP });

  test('barra lateral: navega, marca la actual y muestra la pareja', async ({ page }) => {
    await open(page, 'ok', '/');
    const side = page.locator('aside');
    await expect(side).toBeVisible();
    await expect(side.getByText('Ana y Luis')).toBeVisible();
    await expect(side.getByText(/\d+ días juntos/)).toBeVisible();
    for (const [name, url] of [['Agenda', /\/agenda$/], ['Deseos', /\/deseos$/], ['Álbum', /\/album$/], ['Perfil', /\/perfil$/]] as const) {
      await side.getByRole('link', { name: new RegExp(`^${name}`) }).click();
      await expect(page).toHaveURL(url);
      await expect(side.getByRole('link', { name: new RegExp(`^${name}`) })).toHaveAttribute('aria-current', 'page');
    }
  });

  test('no se ve la barra de abajo del celular', async ({ page }) => {
    await open(page, 'ok', '/');
    await expect(page.getByRole('link', { name: 'Crear cita' })).toBeHidden();
  });

  test('nueva cita se abre como ventana sobre la pestaña actual y se cierra con Esc', async ({ page }) => {
    await open(page, 'ok', '/agenda');
    await page.locator('aside').getByRole('link', { name: 'Nueva cita' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel('¿Qué van a hacer?')).toBeVisible();
    // La agenda sigue detrás, sin poder tocarse
    await expect(page.locator('[inert] h1', { hasText: 'Agenda' })).toHaveCount(1);
    await expect(page.getByRole('heading', { name: 'Agenda', exact: true })).toHaveCount(0); // oculta para lectores de pantalla
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(page).toHaveURL(/\/agenda$/);
  });

  test('la ventana se cierra con un clic afuera y con la X', async ({ page }) => {
    await open(page, 'ok', '/deseos');
    await page.getByRole('link', { name: 'Agregar deseo' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.mouse.click(10, 450);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.getByRole('link', { name: 'Agregar deseo' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Cerrar' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page).toHaveURL(/\/deseos$/);
  });

  test('abrir una ventana por enlace directo muestra el inicio detrás y al cerrar vuelve ahí', async ({ page }) => {
    await open(page, 'ok', '/cita/nueva');
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page).toHaveURL(/\/$/);
  });

  test('crear una cita completa desde la ventana', async ({ page }) => {
    const { mock } = await open(page, 'ok', '/');
    await page.locator('aside').getByRole('link', { name: 'Nueva cita' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('¿Qué van a hacer?').fill('Museo Larco');
    await pickDay(page, addDays(new Date(), 2));
    await dialog.getByRole('button', { name: 'Proponer cita' }).click();
    await expect(page).toHaveURL(/\/agenda$/);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(mock.writes.find((w) => w.table === 'dates')!.body).toMatchObject({ title: 'Museo Larco' });
  });

  test('recuerdo abierto desde el álbum se ve en ventana con sus fotos', async ({ page }) => {
    await open(page, 'ok', '/album');
    await page.getByRole('link', { name: /Concierto/ }).click();
    await expect(page.getByRole('dialog').getByRole('img', { name: 'Foto 1 de 3' })).toBeVisible();
  });

  test('Inicio en escritorio muestra deseos y últimos recuerdos', async ({ page }) => {
    await open(page, 'ok', '/');
    await expect(page.getByRole('heading', { name: 'Deseos pendientes' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Últimos recuerdos' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Subir recuerdo' })).toBeVisible();
  });

  test('con el teclado se recorre el menú y el foco se ve', async ({ page }) => {
    await open(page, 'ok', '/');
    const seen: string[] = [];
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press('Tab');
      const f = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement;
        const s = getComputedStyle(el);
        return { name: (el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 20), outline: s.outlineStyle !== 'none' && s.outlineWidth !== '0px' };
      });
      expect(f.outline, `foco visible en "${f.name}"`).toBe(true);
      seen.push(f.name);
    }
    expect(seen.join(' ')).toMatch(/Nueva cita.*Inicio.*Agenda/);
    // Enter abre lo enfocado
    await page.locator('aside').getByRole('link', { name: /^Deseos/ }).focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/deseos$/);
  });

  test('el login se ve dividido con el panel de la marca', async ({ page }) => {
    await open(page, 'login', '/login');
    await expect(page.getByRole('heading', { name: /Sus citas, sus fotos/ })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Entrar' })).toBeVisible();
  });
});

test.describe('Tablet', () => {
  test.use({ viewport: { width: 820, height: 1180 } });

  test('barra lateral solo con íconos, pero cada uno tiene nombre', async ({ page }) => {
    await open(page, 'ok', '/');
    const side = page.locator('aside');
    await expect(side).toBeVisible();
    await expect(side.getByText('Nosotros')).toHaveClass(/sr-only/); // solo para lectores de pantalla
    for (const name of ['Inicio', 'Agenda', 'Deseos', 'Álbum', 'Perfil']) await expect(side.getByRole('link', { name: new RegExp(`^${name}`) })).toBeVisible();
    await expect(side.getByRole('link', { name: 'Nueva cita' })).toBeVisible();
  });
});

test.describe('Errores del servidor', () => {
  test.use({ viewport: MOBILE });

  test('si falla guardar una cita se muestra el error y no se pierde lo escrito', async ({ page }) => {
    await open(page, 'ok', '/cita/nueva');
    await page.route('**/rest/v1/dates*', (r) =>
      r.request().method() === 'POST' ? r.fulfill({ status: 500, contentType: 'application/json', body: '{"message":"Servidor no disponible"}' }) : r.fallback(),
    );
    await page.getByLabel('¿Qué van a hacer?').fill('Picnic');
    await pickDay(page, addDays(new Date(), 2));
    await page.getByRole('button', { name: 'Proponer cita' }).click();
    await expect(page.getByRole('alert')).toContainText('Servidor no disponible');
    await expect(page.getByLabel('¿Qué van a hacer?')).toHaveValue('Picnic');
  });

  test('si la lista de citas no carga, la app no se rompe', async ({ page }) => {
    const { errors } = await open(page, 'ok', '/agenda');
    await page.route('**/rest/v1/dates*', (r) => r.fulfill({ status: 500, body: '{"message":"x"}', contentType: 'application/json' }));
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Agenda' })).toBeVisible();
    expect(errors.filter((e) => e.startsWith('pageerror'))).toEqual([]);
  });
});
