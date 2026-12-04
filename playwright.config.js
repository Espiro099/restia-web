// Pruebas de caja negra (E2E) del sitio público y del panel con Playwright. Graban video y traza de
// cada prueba. Por omisión van contra staging; E2E_BASE_URL permite otra URL.
//   npx playwright test            (usa el Chrome instalado)
//   npx playwright show-report
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  testMatch: '**/*.e2e.js',
  timeout: 120_000,
  expect: { timeout: 30_000 },
  // En serie: el flujo 3 revisa en el panel la reserva que crea el flujo 2.
  workers: 1,
  fullyParallel: false,
  retries: 0,
  reporter: [['list'], ['html', { outputFolder: 'resultados-e2e/reporte', open: 'never' }], ['json', { outputFile: 'resultados-e2e/resultados.json' }]],
  outputDir: 'resultados-e2e/evidencia',
  use: {
    baseURL: process.env.E2E_BASE_URL || 'https://restia-web-staging.onrender.com',
    channel: 'chrome',
    viewport: { width: 1280, height: 800 },
    locale: 'es-MX',
    timezoneId: 'America/Mexico_City',
    video: 'on',
    trace: 'on',
    screenshot: 'on',
  },
});
