import { defineConfig, devices } from '@playwright/test';

// Pruebas de pantalla: compila la app apuntando a un Supabase simulado (tests/e2e/mock.ts)
// y la abre en Chromium en muchos tamaños de pantalla.
//   npm run test:e2e            → todas
//   npm run test:e2e -- --ui    → con interfaz para verlas paso a paso
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  workers: process.env.CI ? 2 : undefined,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  timeout: 30_000,
  expect: { timeout: 7_000 },
  use: {
    baseURL: 'http://localhost:4173',
    locale: 'es-PE',
    timezoneId: 'America/Lima',
    serviceWorkers: 'block',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command:
      'npx vite build --outDir dist-e2e --emptyOutDir --logLevel error && npx vite preview --outDir dist-e2e --port 4173 --strictPort',
    url: 'http://localhost:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
    env: {
      VITE_SUPABASE_URL: 'http://127.0.0.1:54321',
      VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_e2e',
      VITE_VAPID_PUBLIC_KEY: 'BPlaceholderKeyForTests',
    },
  },
});
