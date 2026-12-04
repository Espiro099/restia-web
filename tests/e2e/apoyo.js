import { readFileSync } from 'node:fs';

/** Fecha local (YYYY-MM-DD) a `dias` de hoy. */
export function fecha(dias) {
  const d = new Date(Date.now() + dias * 86_400_000);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mexico_City' }).format(d);
}

/** Contraseña de la cuenta de prueba: de E2E_PASSWORD o del archivo de E2E_PASSWORD_FILE; nunca del código. */
export function claveDePrueba() {
  if (process.env.E2E_PASSWORD) return process.env.E2E_PASSWORD;
  if (process.env.E2E_PASSWORD_FILE) return readFileSync(process.env.E2E_PASSWORD_FILE, 'utf8').trim();
  throw new Error('Define E2E_PASSWORD o E2E_PASSWORD_FILE');
}

export const CORREO_GERENTE = process.env.E2E_EMAIL || 'gerente.prueba@restia.test';

/** Datos que comparte el flujo de reserva con el del panel. */
export const RESERVA = {
  nombre: 'Prueba E2E Playwright',
  telefono: '3399887766',
  sucursal: 'La Mesa Centro',
  dias: 3,
  hora: '14:00',
  personas: '2',
};

export const consulta = (page) => page.locator('form').filter({ has: page.getByLabel('Folio') });
// El resultado de la consulta se muestra junto al formulario, dentro del mismo desplegable.
export const resultado = (page) => page.locator('#reservar details, #reservar').filter({ has: page.getByLabel('Folio') }).first();

export async function consultar(page, folio, telefono) {
  const c = consulta(page);
  // El desplegable puede estar cerrado; abrirlo solo si el folio no se ve.
  if (!(await c.getByLabel('Folio').isVisible())) await page.getByText('¿Ya enviaste una solicitud? Consulta su estado').click();
  await c.getByLabel('Sucursal').selectOption({ label: RESERVA.sucursal });
  await c.getByLabel('Folio').fill(folio);
  await c.getByLabel('Teléfono').fill(telefono);
  await c.getByRole('button').last().click();
  await page.waitForLoadState('networkidle');
}
