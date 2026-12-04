// Flujo 1: un cliente conoce el restaurante en el sitio público (sin iniciar sesión).
import { test, expect } from '@playwright/test';

test.describe('Flujo 1: sitio público de La Mesa', () => {
  test('recorre la carta, las sucursales y cómo llegar', async ({ page }) => {
    await test.step('abre la página de inicio', async () => {
      await page.goto('/');
      await expect(page).toHaveTitle(/La Mesa/);
      await expect(page.getByRole('heading', { name: 'El sabor de compartir.' })).toBeVisible();
    });

    await test.step('la navegación lleva a la carta con precios en MXN', async () => {
      await page.getByRole('navigation', { name: 'Navegación de La Mesa' }).getByRole('link', { name: 'Carta' }).click();
      await expect(page).toHaveURL(/#menu$/);
      const carta = page.locator('#menu');
      await expect(carta.getByText(/\$\d+ MXN/).first()).toBeVisible();
      expect(await carta.getByText(/\$\d+ MXN/).count()).toBeGreaterThanOrEqual(4);
    });

    await test.step('muestra las dos sucursales con dirección y horario', async () => {
      await page.locator('#sucursales').scrollIntoViewIfNeeded();
      await expect(page.getByRole('heading', { name: 'Encuentra tu La Mesa.' })).toBeVisible();
      for (const s of ['La Mesa Centro', 'La Mesa Norte']) {
        await expect(page.locator('#sucursales').getByText(s, { exact: true }).filter({ visible: true }).first()).toBeVisible();
      }
      await expect(page.locator('#sucursales').getByText(/Lun a Dom \d{2}:\d{2}–\d{2}:\d{2}/).filter({ visible: true }).first()).toBeVisible();
    });

    await test.step('abre "Cómo llegar" y regresa al inicio', async () => {
      await page.getByRole('navigation', { name: 'Navegación de La Mesa' }).getByRole('link', { name: 'Cómo llegar' }).click();
      await expect(page).toHaveURL(/\/como-llegar$/);
      await expect(page.getByText('La Mesa Centro').first()).toBeVisible();
      await page.goBack();
      await expect(page).toHaveURL(/\/$|#/);
    });

    await test.step('la política de privacidad está disponible', async () => {
      await page.goto('/privacidad');
      await expect(page.getByRole('heading').first()).toBeVisible();
      await expect(page.getByText(/privacidad/i).first()).toBeVisible();
    });
  });

  test('una ruta inexistente no muestra un error del servidor', async ({ page }) => {
    const r = await page.goto('/ruta-que-no-existe-e2e');
    expect(r.status()).toBeLessThan(500);
    await expect(page.getByText(/Exception|Stack trace|Cannot GET/)).toHaveCount(0);
  });
});
