import { expect, test } from '@playwright/test';

test.use({ viewport: { width: 393, height: 852 } });

async function expectNoPageOverflow(page: import('@playwright/test').Page) {
  const widths = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    document: document.documentElement.scrollWidth,
  }));
  expect(widths.document).toBeLessThanOrEqual(widths.viewport);
}

test('keeps the mobile header compact and exposes navigation and account actions in the menu', async ({ page }) => {
  await page.goto('/games');
  const header = page.locator('.app-bar');
  const toggle = page.getByRole('button', { name: 'Open menu' });
  await expect(toggle).toBeVisible();
  await expect(page.locator('#header-menu')).toBeHidden();
  expect((await header.boundingBox())!.height).toBeLessThanOrEqual(64);
  await toggle.click();
  await expect(page.getByRole('button', { name: 'Close menu' })).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByRole('link', { name: 'Sign in to save', exact: true })).toBeVisible();
  await expect(page.getByLabel('Language')).toBeVisible();
  await expectNoPageOverflow(page);
  await page.keyboard.press('Escape');
  await expect(toggle).toBeFocused();
  await expect(page.locator('#header-menu')).toBeHidden();
  await expectNoPageOverflow(page);
});

for (const locale of ['en-CA', 'fr-CA', 'es', 'de']) {
  for (const width of [393, 320]) {
    test(`fits the login page in ${locale} at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 852 });
      await page.addInitScript((value) => localStorage.setItem('game-record-hub-locale', value), locale);
      await page.goto('/login');
      await expect(page.locator('.login-card h1')).toBeVisible();
      await expectNoPageOverflow(page);
    });
  }
}

for (const path of [
  '/games/azul', '/games/clank-catacombs', '/games/harmonies', '/games/wingspan',
  '/games/dominion', '/games/castle-combo', '/games/lost-cities',
  '/games/sea-salt-paper', '/games/castles-of-burgundy', '/games/concordia',
  '/games/targi', '/games/its-a-wonderful-world', '/games/hansa-teutonica', '/games/zenith', '/games/catan-duel',
  '/games/catan', '/games/mlem', '/games/dice-hospital', '/games/skyjo', '/games/scattergories',
  '/games/ticket-to-ride', '/games/carcassonne', '/games/terraforming-mars', '/games/ark-nova', '/games/dune-imperium-uprising',
  '/games/everdell', '/games/7-wonders', '/games/7-wonders-duel', '/games/flip-7',
  '/games/agricola', '/games/scythe', '/games/cascadia', '/games/sushi-go', '/games/sushi-go-party', '/games/fantasy-realms', '/games/skull-king', '/games/wizard',
  '/games/splendor', '/games/splendor-duel', '/games/kingdomino', '/games/qwixx', '/games/yahtzee', '/games/patchwork', '/games/forest-shuffle',
  '/games/calico', '/games/point-salad', '/games/faraway', '/games/great-western-trail', '/games/lost-ruins-of-arnak', '/games/brass-birmingham',
  '/games/viticulture', '/games/earth', '/games/seti', '/games/6-nimmt', '/games/hearts', '/games/uno', '/games/rummikub', '/games/qwirkle',
  '/games/phase-10', '/games/tarot', '/games/belote',
]) {
  test(`fits ${path} with maximum players and long names`, async ({ page }) => {
    await page.goto(path);
    const count = page.locator('.setup select').first();
    if (await count.count()) {
      const last = await count.locator('option:last-child').getAttribute('value');
      if (last) await count.selectOption(last);
    }
    const names = page.locator('.name-row input');
    for (let index = 0; index < await names.count(); index++) {
      await names.nth(index).fill('ABCDEFGHIJKLMNOPQRSTUVWXYZABCDEFGHIJKLMNOPQRSTUVWX');
    }
    await expectNoPageOverflow(page);
    const clipped = await page.evaluate(() => {
      const viewport = document.documentElement.clientWidth;
      return [...document.querySelectorAll('.pad, .complete-bar strong, .entry-head')]
        .filter((element) => {
          const box = element.getBoundingClientRect();
          return box.width > 0 && (box.left < 0 || box.right > viewport);
        }).length;
    });
    expect(clipped).toBe(0);
    // iOS Safari zooms in on focused controls smaller than 16px.
    const smallControls = await page.evaluate(() =>
      [...document.querySelectorAll('input:not([type="checkbox"], [type="radio"]), select, textarea')]
        .filter((element) => parseFloat(getComputedStyle(element).fontSize) < 16).length);
    expect(smallControls).toBe(0);
  });
}

for (const locale of ['en-CA', 'fr-CA', 'es', 'de']) {
  test(`opens the feedback page from the footer and checks the form in ${locale}`, async ({ page }) => {
    await page.addInitScript((value) => localStorage.setItem('game-record-hub-locale', value), locale);
    await page.goto('/games');
    await page.locator('footer a[href="/feedback"]').click();
    await expect(page.locator('.feedback h1')).toBeVisible();
    await page.locator('.feedback button[type="submit"]').click();
    await expect(page.locator('.feedback [role="alert"]')).toBeVisible();
    await expectNoPageOverflow(page);
  });
}
