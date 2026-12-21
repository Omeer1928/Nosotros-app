# Nosotros — app de citas para parejas

App móvil (Android e iOS) para agendar citas con la pareja, recibir recordatorios y guardar recuerdos en un álbum compartido.

## Stack

| Capa | Tecnología |
| --- | --- |
| App | Expo SDK 58 · React Native 0.88 · React 19 · TypeScript · Expo Router (rutas por archivos, `Stack.Protected`) |
| Datos | Supabase (Postgres + Auth + Storage + Realtime + Edge Functions) |
| Estado | TanStack Query 5 (servidor, caché, actualizaciones optimistas) · Zustand 5 (preferencias persistidas) |
| Seguridad | Row Level Security por pareja · PIN con hash SHA-256 + sal en el llavero (expo-secure-store) · huella / Face ID (expo-local-authentication) · fotos en buckets privados con URLs firmadas |
| Notificaciones | Recordatorios locales (expo-notifications) + push a la pareja (Edge Function + Expo Push) |

## Estructura

```
src/
  app/                    Rutas (Expo Router)
    _layout.tsx           Proveedores, tema, guardas de acceso y bloqueo con PIN
    login.tsx             Acceso con código de 6 dígitos al correo
    onboarding/perfil     Paso 1: datos personales
    onboarding/vincular   Paso 2: QR propio / escanear QR de la pareja
    seguridad/pin         Paso 3: fecha de la relación + PIN
    (tabs)/               Inicio · Agenda · Álbum · Perfil (barra flotante)
    cita/nueva            Proponer cita (modal)
    recuerdo/nuevo        Crear recuerdo con fotos (modal)
    recuerdo/[id]         Detalle, favoritos y comentarios
    mis-datos             Editar perfil
  components/             UI (tarjetas, botones, íconos, teclado de PIN)
  hooks/                  Datos (queries y mutaciones) y contexto de la app
  lib/                    Supabase, tema claro/oscuro, PIN, notificaciones, fechas
  stores/                 Preferencias (tema, PIN, notificaciones)
supabase/
  migrations/             Esquema, RLS, funciones de vinculación y storage
  functions/notify-partner  Push a la pareja al proponer/aceptar citas o subir recuerdos
```

## Puesta en marcha

1. **Instala dependencias**
   ```bash
   npm install
   ```

2. **Crea el proyecto en Supabase** (https://supabase.com) y aplica la migración:
   ```bash
   npx supabase link --project-ref <tu-ref>
   npx supabase db push
   ```
   (o pega `supabase/migrations/20261214000000_init.sql` en el SQL Editor).

3. **Configura el correo con código**: en *Authentication → Email Templates → Magic Link* usa `{{ .Token }}` en el cuerpo para que llegue el código de 6 dígitos.

4. **Variables de entorno**: copia `.env.example` a `.env.local` y pon la URL y la *publishable key* del proyecto (*Project Settings → API Keys*).

5. **Notificaciones push** (opcional al inicio):
   ```bash
   npx eas-cli@latest init                      # agrega el projectId que necesita el push token
   npx supabase functions deploy notify-partner --no-verify-jwt
   npx supabase secrets set WEBHOOK_SECRET=<un-secreto-largo>
   ```
   Luego crea un *Database Webhook* (Dashboard → Database → Webhooks) para `INSERT, UPDATE` en `dates` e `INSERT` en `memories`, apuntando a la función, con la cabecera `x-webhook-secret: <el mismo secreto>`.

6. **Ejecuta la app**. Usa cámara, biometría y push, así que necesita un *development build* (no Expo Go):
   ```bash
   npx expo run:android      # o run:ios en una Mac
   # sin Android Studio / Xcode:
   npx eas-cli@latest build --profile development --platform android
   npx expo start
   ```

## Comandos útiles

```bash
npm run typecheck   # TypeScript
npm run lint        # ESLint (config de Expo)
npx supabase gen types typescript --project-id <id> > src/lib/database.types.ts
```

## Cómo funciona la vinculación

1. Ana entra, llena sus datos y ve su QR (`create_pair_code()` crea la pareja y un código `AMOR-1234` que vence en 10 min).
2. Luis escanea el QR o escribe el código (`redeem_pair_code()` lo une como segundo miembro y borra el código).
3. Por Realtime, la app de Ana detecta la vinculación y pasa al inicio.

Todas las tablas usan la misma regla RLS: solo los dos miembros de la pareja leen o escriben sus filas (`is_member(couple_id)`). Las fotos se guardan en `memories/<couple_id>/...` y solo se sirven con URLs firmadas de 1 hora.

## Pendiente / siguientes pasos

- Selector nativo de fecha y hora (hoy la fecha se ajusta con flechas).
- Mapa del álbum y lugar con coordenadas (columnas `place_lat` / `place_lng` ya existen).
- Banco de ideas (tabla `ideas` lista) y botón "sorpréndenos".
- Repetición semanal real de citas (hoy se guarda la marca `repeats_weekly`).
- Exportar recuerdos y "Hace un año" como notificación.
- Pruebas automatizadas (Jest + React Native Testing Library) y CI con EAS.
