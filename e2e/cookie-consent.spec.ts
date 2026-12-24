import { expect, test } from '@playwright/test';

test.use({ storageState: { cookies: [], origins: [] } });

for (const width of [393, 320]) {
  test(`asks about cookies once and reopens from the footer at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 852 });
    await page.goto('/games');
    const banner = page.locator('app-consent-banner section');
    await expect(banner).toBeVisible();
    const box = (await banner.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width);
    await page.getByRole('button', { name: 'Decline' }).click();
    await expect(banner).toHaveCount(0);
    await page.reload();
    await expect(page.locator('.library')).toBeVisible();
    await expect(banner).toHaveCount(0);
    await page.getByRole('button', { name: 'Cookie settings' }).click();
    await expect(banner).toBeFocused();
    await page.getByRole('button', { name: 'Accept' }).click();
    await expect(banner).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Cookie settings' })).toBeFocused();
  });
}
