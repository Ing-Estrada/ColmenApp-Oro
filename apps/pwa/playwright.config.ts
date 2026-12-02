import { defineConfig, devices } from '@playwright/test';

/**
 * Pruebas de punta a punta de la interfaz de campo (docs/06 y docs/14).
 *
 * Corren contra la compilación de PRODUCCIÓN: el modo sin conexión depende del
 * service worker, que no existe en `next dev`. Requisitos:
 *
 *   pnpm build && pnpm --filter @colmenapp/api start & pnpm --filter @colmenapp/pwa start
 *   E2E_CONTRASENA=… pnpm --filter @colmenapp/pwa test:e2e
 *
 * Variables:
 *   E2E_URL         origen de la PWA (por omisión http://localhost:3000)
 *   E2E_USUARIO     registrador de prueba (por omisión «registrador»)
 *   E2E_CONTRASENA  su contraseña; sin ella las pruebas se omiten
 *   E2E_CANAL       navegador instalado, p. ej. «msedge» o «chrome»; por omisión,
 *                   el Chromium de Playwright (npx playwright install chromium)
 *
 * Un solo trabajador y pruebas en serie: comparten una sesión. El refresco de
 * sesión rota el token en cada uso y detecta su reutilización (docs/04), así
 * que no se puede copiar la sesión a otros contextos; y el ingreso está
 * limitado a 5 intentos por minuto.
 */
export default defineConfig({
  testDir: './pruebas-e2e',
  testMatch: /.*\.e2e\.ts/,
  timeout: 180_000,
  expect: { timeout: 20_000 },
  workers: 1,
  fullyParallel: false,
  reporter: [['list']],
  use: {
    ...devices['Pixel 7'],
    baseURL: process.env['E2E_URL'] ?? 'http://localhost:3000',
    locale: 'es-CO',
    timezoneId: 'America/Bogota',
    permissions: ['geolocation'],
    geolocation: { latitude: 2.1986, longitude: -75.9797, accuracy: 8 },
    ...(process.env['E2E_CANAL'] ? { channel: process.env['E2E_CANAL'] } : {}),
    trace: 'retain-on-failure',
  },
});
