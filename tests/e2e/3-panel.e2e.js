// Flujo 3: el gerente entra al panel y atiende la solicitud del flujo 2. Primero la matriz de acceso
// (partición de equivalencia sobre correo y contraseña); luego confirma la reserva, el cliente ve el
// cambio en el sitio y, para dejar staging limpio, el gerente la cancela.
import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { claveDePrueba, consultar, CORREO_GERENTE, fecha, RESERVA, resultado } from './apoyo.js';

const campos = (page) => ({
  correo: page.getByLabel('Correo'),
  clave: page.getByLabel('Contraseña', { exact: true }),
  entrar: page.getByRole('button', { name: 'Entrar' }),
});

test.describe('Flujo 3: panel del gerente', () => {
  test('matriz de acceso: entradas inválidas no entran al panel', async ({ page }) => {
    await page.goto('/acceso');
    const c = campos(page);
    const casos = [
      ['correo y contraseña vacíos', '', '', 'navegador', /./],
      ['correo sin @ (formato inválido)', 'gerente', 'x', 'navegador', /@/],
      ['inyección en el correo', "' OR 1=1 --@restia.test", 'x', 'navegador', /./],
      ['usuario que no existe', 'nadie.e2e@restia.test', 'ClaveIncorrecta123', 'api', /Correo o contraseña incorrectos/],
      ['contraseña de 2,000 caracteres (sobre el máximo de 1,024)', 'nadie.e2e@restia.test', 'x'.repeat(2000), 'api', /Los datos enviados no son válidos/],
      ['contraseña equivocada del gerente', CORREO_GERENTE, 'NoEsLaClave-2026', 'api', /Correo o contraseña incorrectos/],
    ];
    for (const [caso, correo, clave, quien, mensaje] of casos) {
      await test.step(caso, async () => {
        await c.correo.fill(correo);
        await c.clave.fill(clave);
        if (quien === 'navegador') {
          // La validación del navegador (type=email, required) bloquea el envío.
          const msg = await c.correo.evaluate((el) => (el.validity.valid ? '' : el.validationMessage));
          expect(msg).toMatch(mensaje);
          await expect(c.entrar).toBeDisabled();
        } else {
          await c.entrar.click();
          await expect(page.getByRole('alert').or(page.getByText(mensaje)).first()).toContainText(mensaje);
        }
        await expect(page).toHaveURL(/\/acceso$/);
      });
    }
  });

  test('una ruta del panel sin sesión regresa al acceso', async ({ page }) => {
    await page.goto('/panel/reservaciones');
    await expect(page).toHaveURL(/\/acceso/);
  });

  test('confirma la solicitud del cliente y luego la cancela', async ({ page }) => {
    const folio = readFileSync('resultados-e2e/folio.txt', 'utf8').trim();
    const c = campos(page);

    await test.step('entra con la cuenta de gerente', async () => {
      await page.goto('/acceso');
      await c.correo.fill(CORREO_GERENTE);
      await c.clave.fill(claveDePrueba());
      await c.entrar.click();
      await expect(page).toHaveURL(/\/panel/);
      await expect(page.getByRole('link', { name: 'Reservaciones' })).toBeVisible();
    });

    const fila = () => page.getByRole('row').filter({ hasText: folio });

    await test.step('encuentra la solicitud por su folio en la agenda del día', async () => {
      await page.getByRole('link', { name: 'Reservaciones' }).click();
      await page.getByLabel('Día de la agenda').fill(fecha(RESERVA.dias));
      await expect(fila()).toBeVisible();
      await expect(fila()).toContainText(RESERVA.nombre);
      await expect(fila()).toContainText('Por confirmar');
    });

    await test.step('confirma la reservación', async () => {
      await fila().getByRole('button', { name: 'Confirmar' }).click();
      const dialogo = page.getByRole('dialog');
      if (await dialogo.isVisible().catch(() => false)) {
        console.log('Diálogo de confirmación: ' + (await dialogo.innerText()).replace(/\n/g, ' | '));
        await dialogo.getByRole('button', { name: 'Confirmar' }).click();
      }
      await expect(fila()).toContainText('Confirmada');
    });

    await test.step('el cliente ve la reserva confirmada en el sitio', async () => {
      const cliente = await page.context().newPage();
      await cliente.goto('/#reservar');
      await consultar(cliente, folio, RESERVA.telefono);
      await expect(resultado(cliente).getByText(/Confirmad/)).toBeVisible();
      await cliente.close();
    });

    await test.step('cancela las reservaciones de prueba para dejar staging limpio', async () => {
      const pruebas = page.getByRole('row').filter({ hasText: RESERVA.nombre }).filter({ has: page.getByRole('button', { name: 'Cancelar' }) });
      while (await pruebas.count()) {
        await pruebas.first().getByRole('button', { name: 'Cancelar' }).click();
        const dialogo = page.getByRole('dialog');
        await dialogo.getByLabel('Motivo').fill('Reserva de prueba automatizada (Act. 4.1).');
        await dialogo.getByRole('button', { name: 'Confirmar' }).click();
        await expect(dialogo).toBeHidden();
      }
      await expect(fila()).toContainText('Cancelada');
    });
  });
});
