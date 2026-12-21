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
2. **SQL Editor** → pega y ejecuta `supabase/migrations/20261221000000_init.sql`.
3. **Authentication → Email Templates → Magic Link**: agrega `{{ .Token }}` al mensaje para que llegue el código de 6 dígitos.
4. **Authentication → URL Configuration**: pon la URL de Vercel (y `http://localhost:5173`) como Site URL / Redirect URLs.
5. **Project Settings → API Keys**: copia la URL y la *publishable key* a `.env.local`.

### Notificaciones push (opcional, cuando ya esté publicada)

```bash
npx web-push generate-vapid-keys           # genera la llave pública y la privada
```

1. Pon la llave **pública** en `VITE_VAPID_PUBLIC_KEY` (`.env.local` y Vercel).
2. Despliega la función y sus secretos:
   ```bash
   npx supabase functions deploy push --no-verify-jwt
   npx supabase secrets set PUSH_SECRET=<secreto-largo> VAPID_PUBLIC_KEY=<pública> VAPID_PRIVATE_KEY=<privada> VAPID_SUBJECT=mailto:tu@correo.com
   ```
3. En el SQL Editor guarda los secretos en Vault y ejecuta la segunda migración:
   ```sql
   select vault.create_secret('https://<tu-ref>.supabase.co', 'project_url');
   select vault.create_secret('<el mismo PUSH_SECRET>', 'push_secret');
   ```
   Luego ejecuta `supabase/migrations/20261221000100_notifications.sql`.

Con eso: la pareja recibe aviso al proponer/aceptar citas y al subir recuerdos, y ambos reciben el **recordatorio** antes de cada cita (pg_cron revisa cada 5 minutos).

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
- Banco de ideas (tabla `ideas` lista) y mapa de recuerdos.
- Exportar recuerdos.
- Pruebas automatizadas (Vitest + Playwright) y CI.
