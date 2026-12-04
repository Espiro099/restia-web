// Flujo 2: un cliente pide una mesa desde el sitio. Matriz de partición de equivalencia y valores límite
// sobre el formulario y, al final, una solicitud válida y la consulta de su estado con el folio.
import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { consultar, fecha, RESERVA, resultado } from './apoyo.js';

const formulario = (page) => page.locator('form').filter({ has: page.getByRole('button', { name: 'Enviar solicitud' }) });

async function elegirHorario(f, { sucursal = RESERVA.sucursal, dias = RESERVA.dias, personas = RESERVA.personas, hora = RESERVA.hora } = {}) {
  await f.getByLabel('Sucursal').selectOption({ label: sucursal });
  await f.getByLabel('Día').fill(fecha(dias));
  await f.getByLabel('Personas').selectOption(personas);
  await f.locator('label.rsv-slot', { hasText: hora }).click();
}

// [caso, nombre, teléfono, ¿se puede enviar?, mensaje esperado]
const MATRIZ = [
  ['nombre vacío (inválida)', '', '3399887766', false, 'Escribe tu nombre.'],
  ['nombre solo espacios (inválida)', '   ', '3399887766', false, 'Escribe tu nombre.'],
  ['nombre de 1 carácter (límite inferior - 1)', 'A', '3399887766', false, 'Escribe tu nombre.'],
  ['nombre de 2 caracteres (límite inferior)', 'Al', '3399887766', true, 'La sucursal revisará'],
  ['nombre con acentos y ñ (válida)', 'Begoña Núñez', '3399887766', true, 'La sucursal revisará'],
  ['nombre con caracteres especiales <script> (válida, se guarda como texto)', '<script>alert(1)</script>', '3399887766', true, 'La sucursal revisará'],
  ['teléfono vacío (inválida)', 'Ana López', '', false, 'Escribe tu teléfono a 10 dígitos.'],
  ['teléfono de 9 dígitos (límite - 1)', 'Ana López', '339988776', false, 'Escribe tu teléfono a 10 dígitos.'],
  ['teléfono de 10 dígitos (límite)', 'Ana López', '3399887766', true, 'La sucursal revisará'],
  ['teléfono de 11 dígitos (límite + 1)', 'Ana López', '33998877661', false, 'Escribe tu teléfono a 10 dígitos.'],
  ['teléfono con letras (inválida)', 'Ana López', 'abcdefghij', false, 'Escribe tu teléfono a 10 dígitos.'],
  ['teléfono con espacios (válida, se normaliza)', 'Ana López', '33 9988 7766', true, 'La sucursal revisará'],
  ['teléfono con lada +52 (inválida)', 'Ana López', '+52 33 9988 7766', false, 'Escribe tu teléfono a 10 dígitos.'],
];

test.describe('Flujo 2: solicitud de reserva', () => {
  test('el formulario exige cada dato en orden', async ({ page }) => {
    await page.goto('/#reservar');
    const f = formulario(page);
    const enviar = f.getByRole('button', { name: 'Enviar solicitud' });
    await expect(enviar).toBeDisabled();
    await expect(f.getByText('Elige la sucursal.')).toBeVisible();
    await f.getByLabel('Sucursal').selectOption({ label: RESERVA.sucursal });
    await expect(f.getByText('Elige el día.')).toBeVisible();
    await f.getByLabel('Día').fill(fecha(RESERVA.dias));
    await f.getByLabel('Personas').selectOption(RESERVA.personas);
    await expect(f.getByText('Elige la hora.')).toBeVisible();
    await expect(enviar).toBeDisabled();
  });

  test('partición de equivalencia y valores límite de nombre y teléfono', async ({ page }) => {
    await page.goto('/#reservar');
    const f = formulario(page);
    await elegirHorario(f);
    for (const [caso, nombre, telefono, habilitado, mensaje] of MATRIZ) {
      await test.step(caso, async () => {
        await f.getByLabel('Nombre').fill(nombre);
        await f.getByLabel('Teléfono (10 dígitos)').fill(telefono);
        await expect(f.getByText(mensaje)).toBeVisible();
        if (habilitado) await expect(f.getByRole('button', { name: 'Enviar solicitud' })).toBeEnabled();
        else await expect(f.getByRole('button', { name: 'Enviar solicitud' })).toBeDisabled();
      });
    }
  });

  test('cadenas extremadamente largas se recortan al máximo permitido', async ({ page }) => {
    await page.goto('/#reservar');
    const f = formulario(page);
    await f.getByLabel('Nombre').fill('N'.repeat(5000));
    expect((await f.getByLabel('Nombre').inputValue()).length).toBe(120);
    await f.getByLabel('Comentarios (opcional)').fill('c'.repeat(5000));
    expect((await f.getByLabel('Comentarios (opcional)').inputValue()).length).toBe(300);
    await f.getByLabel('Teléfono (10 dígitos)').fill('9'.repeat(100));
    expect((await f.getByLabel('Teléfono (10 dígitos)').inputValue()).length).toBe(20);
  });

  test('el día respeta la ventana de hoy a 60 días', async ({ page }) => {
    await page.goto('/#reservar');
    const dia = formulario(page).getByLabel('Día');
    await expect(dia).toHaveAttribute('min', fecha(0));
    await expect(dia).toHaveAttribute('max', fecha(60));
  });

  test('envía una solicitud válida y consulta su estado con el folio', async ({ page }) => {
    await page.goto('/#reservar');
    const f = formulario(page);
    await elegirHorario(f);
    await f.getByLabel('Nombre').fill(RESERVA.nombre);
    await f.getByLabel('Teléfono (10 dígitos)').fill(RESERVA.telefono);
    await f.getByLabel('Comentarios (opcional)').fill('Reserva de prueba automatizada (Act. 4.1).');
    await f.getByRole('button', { name: 'Enviar solicitud' }).click();

    const seccion = page.locator('#reservar');
    await expect(seccion.getByText('Solicitud recibida')).toBeVisible();
    const folio = (await seccion.getByText(/^[A-Z0-9]{8}$/).first().innerText()).trim();
    expect(folio).toMatch(/^[A-Z0-9]{8}$/);
    mkdirSync('resultados-e2e', { recursive: true });
    writeFileSync('resultados-e2e/folio.txt', folio);

    await test.step('consulta el estado con folio y teléfono', async () => {
      await consultar(page, folio, RESERVA.telefono);
      await expect(resultado(page).getByText(/Pendiente: la sucursal la confirmará contigo/)).toBeVisible();
      await expect(resultado(page).getByText(/14:00, 2 personas/)).toBeVisible();
    });

    await test.step('con el teléfono equivocado no revela la reserva', async () => {
      await consultar(page, folio, '3311111111');
      await expect(resultado(page).getByText(/Pendiente:/)).toHaveCount(0);
      await expect(resultado(page).getByText(/14:00, 2 personas/)).toHaveCount(0);
      console.log('Mensaje con teléfono equivocado: ' + (await resultado(page).innerText()).split('\n').slice(-2).join(' '));
    });
  });
});
