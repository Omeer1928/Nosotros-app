# Nosotros — app web para parejas (PWA)

Agenden citas, reciban avisos y guarden sus recuerdos en un álbum compartido. Es una web que se **instala como app** en Android, iPhone y PC (sin tiendas ni emuladores).

## Stack

| Capa | Tecnología |
| --- | --- |
| Web | React 19 · Vite 8 · TypeScript · React Router 8 · Tailwind CSS 4 |
| App instalable | vite-plugin-pwa (Workbox): manifiesto, modo offline, Web Push |
| Datos | Supabase: Postgres + Auth + Storage + Realtime + Edge Functions + pg_cron |
| Estado | TanStack Query 5 (datos del servidor) · Zustand 5 (preferencias) |
| Seguridad | Row Level Security por pareja · fotos privadas con URLs firmadas · PIN + huella/Face ID (passkey) en el dispositivo |

## Estructura

```
src/
  main.tsx            Rutas y reglas de acceso (login → registro → vincular → app)
  sw.ts               Service worker: offline + notificaciones push
  routes/             Pantallas (inicio, agenda, nueva cita, álbum, recuerdo, perfil, vincular, PIN…)
  components/         UI, barra de navegación, PIN, tarjetas de cita, aviso de instalación
  hooks/              Datos (TanStack Query) y contexto de la app
  lib/                Supabase, tema, PIN/passkey, push, fechas
  stores/             Preferencias (tema, PIN)
supabase/
  migrations/         Esquema + RLS + vinculación (init) y avisos automáticos (notifications)
  functions/push/     Envía Web Push (propuestas, aceptaciones, recuerdos y recordatorios)
```

## Desarrollo local

Requisitos: **Node.js 24 LTS** y **Git**. Editor recomendado: **VS Code**.

```bash
git clone https://github.com/Omeer1928/Nosotros-app.git
cd Nosotros-app
npm install
cp .env.example .env.local     # completa las variables (ver abajo)
npm run dev                    # http://localhost:5173
```

- **Probar en tu celular:** con la PC y el celular en la misma red Wi‑Fi, abre la dirección "Network" que muestra `npm run dev`. La cámara y las notificaciones exigen HTTPS, así que esas dos funciones se prueban en la versión publicada en Vercel.
- **Verificar antes de subir:** `npm run build` (tipos + build) y `npm run lint`.

## Supabase (base de datos)

1. Crea un proyecto en https://supabase.com.
2. **SQL Editor** → pega y ejecuta, en orden:
   - `supabase/migrations/20261221000000_init.sql` (tablas, RLS, vinculación, fotos)
   - `supabase/migrations/20261221000050_grants.sql` (permisos; sin esto sale *permission denied for table …*)
   - `supabase/migrations/20261221000060_multi_reminders.sql` (varios recordatorios por cita)
   - `supabase/migrations/20261221000070_wishes_special_dates.sql` (reprogramadas, lista de deseos y fechas importantes)
   - `supabase/migrations/20261229000000_hardening.sql` (seguridad: nadie cambia quién forma la pareja, autoría real, códigos de vinculación de 6 caracteres y límite de intentos)
3. **Ingreso por correo:** con la plantilla por defecto llega un **enlace** que inicia sesión al tocarlo. Para que además llegue un **código** (útil en el iPhone con la app instalada) hay que configurar SMTP propio (Authentication → Emails → SMTP Settings, por ejemplo con Resend) y agregar `{{ .Token }}` en la plantilla *Magic link or OTP*.
4. **Authentication → URL Configuration**: Site URL = la URL de Vercel (o `http://localhost:5173` mientras pruebas) y en Redirect URLs agrega `http://localhost:5173/**` y la de Vercel.
5. **Project Settings → API Keys**: copia la URL y la *publishable key* a `.env.local`.

### Comentarios y fotos en tiempo real

Ejecuta `supabase/migrations/20261230000000_realtime_comments.sql` (una línea; se puede correr en cualquier momento).

### Notificaciones push (con la app ya publicada en Vercel)

En la terminal del proyecto (PowerShell):

```bash
npx web-push generate-vapid-keys                                          # llave pública y privada
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"   # PUSH_SECRET
npx supabase login
npx supabase link --project-ref <tu-ref>
npx supabase secrets set PUSH_SECRET=<secreto> VAPID_PUBLIC_KEY=<pública> VAPID_PRIVATE_KEY=<privada> VAPID_SUBJECT=mailto:tu@correo.com
npx supabase functions deploy push --no-verify-jwt --use-api
```

En el SQL Editor:

```sql
select vault.create_secret('https://<tu-ref>.supabase.co', 'project_url');
select vault.create_secret('<el mismo PUSH_SECRET>', 'push_secret');
```

y luego ejecuta `supabase/migrations/20261221000100_notifications.sql`.

En Vercel agrega `VITE_VAPID_PUBLIC_KEY=<pública>` y vuelve a desplegar. En la app: Perfil → Notificaciones.
En iPhone solo funcionan con la app agregada a la pantalla de inicio (iOS 16.4 o más nuevo).

Avisos: propuesta, reprogramada, aceptada, cancelada, recuerdo, comentario y deseo nuevos (siempre a la otra persona,
con el nombre de quien lo hizo); recordatorios antes de cada cita (revisión cada 5 minutos) y fechas importantes
(desde las 8 a. m., hora de Lima).

## Pruebas

```bash
npm test            # lógica (fechas, PIN…) y base de datos real en memoria (RLS, triggers, vinculación)
npm run test:e2e    # pantallas en Chromium con Supabase simulado: 11 tamaños, claro/oscuro, flujos y accesibilidad
npm run test:all    # todo lo anterior + tipos + lint
```

La primera vez, para las pruebas de pantalla: `npx playwright install chromium`.
El informe queda en `playwright-report/` (`npx playwright show-report`) y las capturas de cada pantalla en `test-results/pantallas/`.

## Publicar (Vercel)

1. En https://vercel.com → *Add New Project* → importa `Omeer1928/Nosotros-app` (Vite se detecta solo).
2. Agrega las variables `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` y `VITE_VAPID_PUBLIC_KEY`.
3. Cada `git push` a `main` publica una versión nueva; la app instalada se actualiza sola.

## Instalar en el celular

- **Android (Chrome):** abre la URL → aparece "Instalar app" (o menú ⋮ → *Instalar app*).
- **iPhone (Safari):** Compartir → **"Agregar a pantalla de inicio"**. Es necesario para recibir notificaciones (iOS 16.4 o superior).
- **PC (Chrome/Edge):** ícono de instalar en la barra de direcciones.

## Pendiente

- Repetición semanal real de citas (hoy se guarda la marca).
- Mapa de recuerdos.
- El mapa usa OpenStreetMap (gratis, sin llave). Para mucho tráfico conviene un proveedor de mosaicos propio (MapTiler, Stadia…).
- Exportar recuerdos.
- Pruebas automatizadas (Vitest + Playwright) y CI.
