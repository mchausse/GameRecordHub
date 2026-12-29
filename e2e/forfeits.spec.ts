import { expect } from '@playwright/test';

import { test } from './qa-session';

const fits = 'document.documentElement.scrollWidth <= window.innerWidth';

test('gives a two-player game to the other player and keeps it when reopened', async ({ page }) => {
  await page.goto('/games/lost-cities');
  await page.getByRole('textbox', { name: 'Player 1' }).fill('Ada');
  await page.getByRole('textbox', { name: 'Player 2' }).fill('Grace');
  const result = page.locator('.complete-bar strong');

  page.once('dialog', (dialog) => dialog.dismiss());
  await page.getByRole('button', { name: 'Forfeit, Ada' }).click();
  await expect(result).not.toHaveText('Grace wins');

  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Forfeit, Ada' }).click();
  await expect(result).toHaveText('Grace wins');
  await expect(page.getByRole('button', { name: /^Forfeit,/ })).toHaveCount(0);

  await page.reload();
  await expect(result).toHaveText('Grace wins');
  await page.getByRole('button', { name: 'Undo, Ada' }).click();
  await expect(result).not.toHaveText('Grace wins');
});

test('lets the others play on in a larger game', async ({ page }) => {
  await page.goto('/games/azul');
  await page.locator('.setup select').first().selectOption({ label: '3 players' });
  await page.getByRole('button', { name: /^Forfeit,/ }).first().click();
  await expect(page.locator('.forfeit b')).toHaveCount(1);
  await expect(page.getByRole('button', { name: /^Forfeit,/ })).toHaveCount(2);

  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: /^Forfeit,/ }).first().click();
  await expect(page.locator('.complete-bar strong')).toHaveText('Player 3 wins');
});

for (const slug of ['azul', 'skyjo', 'lost-cities', 'sea-salt-paper', 'castle-combo', 'concordia', 'dominion', 'castles-of-burgundy', 'fantasy-realms']) {
  test(`offers a forfeit in ${slug} that fits a phone`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 852 });
    await page.addInitScript(() => localStorage.setItem('game-record-hub-locale', 'de'));
    await page.goto(`/games/${slug}`);
    await expect(page.locator('.name-row')).toBeVisible();
    const count = page.locator('.setup select').first();
    if (await count.count()) await count.selectOption({ index: await count.locator('option').count() - 1 });
    const buttons = page.locator('.forfeit button');
    await expect(buttons.first()).toBeVisible();
    const players = await buttons.count();
    expect(players).toBeGreaterThan(1);
    page.on('dialog', (dialog) => dialog.accept());
    await buttons.first().click();
    await expect(page.locator('.forfeit b')).toHaveCount(1);
    expect(await page.evaluate(fits)).toBe(true);
  });
}

test('saves a two-player forfeit to the QA history', async ({ page, signIn }) => {
  await signIn();
  const winner = `QA forfeit ${Date.now()}`;
  await page.goto('/games/lost-cities');
  await page.getByLabel('Player 2', { exact: true }).fill(winner);
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Forfeit, Player 1' }).click();
  await expect(page).toHaveURL(/\/history$/);
  const card = page.locator('.history-card').filter({ hasText: winner });
  await expect(card).toContainText(`${winner} won`);
  await card.click();
  await page.locator('.player-tabs button').first().click();
  await expect(page.locator('.sheet')).toContainText('Player 1 forfeited this game.');
});

test('saves a larger game that went on after a forfeit to QA', async ({ page, signIn }) => {
  await signIn();
  const winner = `QA forfeit of three ${Date.now()}`;
  await page.goto('/games/azul');
  await page.locator('.setup select').first().selectOption({ label: '3 players' });
  await page.getByLabel('Player 2', { exact: true }).fill(winner);
  await page.getByRole('button', { name: 'Forfeit, Player 1' }).click();
  await page.locator('.pad tbody tr').first().locator('input').nth(1).fill('20');
  await expect(page.locator('.complete-bar strong')).toHaveText(`${winner} wins`);
  await page.getByRole('button', { name: 'Complete & save game' }).click();
  await expect(page).toHaveURL(/\/history$/);
  await expect(page.locator('.history-card').filter({ hasText: winner })).toContainText(`${winner} won`);
});
