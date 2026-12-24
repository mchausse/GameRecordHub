import { expect, test } from '@playwright/test';

test.describe('startup fallback', () => {
  test.use({ javaScriptEnabled: false });

  for (const [path, title] of [
    ['/', 'Board game score calculators'],
    ['/games/azul', 'Azul'],
  ]) {
    test(`shows a styled, usable fallback at ${path} before the app loads`, async ({ page }) => {
      await page.goto(path);
      const fallback = page.locator('.seo-fallback');
      await expect(fallback.getByRole('heading', { name: title, exact: true })).toBeVisible();
      const link = fallback.getByRole('link', { name: 'Wingspan' });
      await expect(link).toHaveAttribute('href', '/games/wingspan');
      await expect(link).toHaveCSS('background-color', 'rgb(255, 255, 255)');
      await expect(fallback.locator('ul')).toHaveCSS('list-style-type', 'none');
    });
  }
});

test('replaces the fallback with the interactive app after startup', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.library')).toBeVisible();
  await expect(page.locator('.seo-fallback')).toHaveCount(0);
});

test('switches language and keeps it after a reload', async ({ page }) => {
  await page.goto('/games');
  await expect(page.locator('h1')).toHaveText('What are you playing?');
  await page.getByRole('button', { name: 'Open menu' }).click();
  await page.locator('app-locale-select select:visible').selectOption('fr-CA');
  await expect(page.locator('h1')).toHaveText('À quoi jouez-vous ?');
  await page.reload();
  await expect(page.locator('h1')).toHaveText('À quoi jouez-vous ?');
});
