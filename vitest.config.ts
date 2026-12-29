import { fileURLToPath } from 'node:url';

import { defineConfig } from 'vitest/config';

// Pruebas unitarias de la lógica (sin navegador). Las de pantalla están en tests/e2e (Playwright).
export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: {
    include: ['src/**/*.test.ts', 'supabase/tests/**/*.test.ts'],
    testTimeout: 30_000,
    environment: 'node',
  },
});
