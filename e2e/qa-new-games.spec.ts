import { expect, Page, test } from '@playwright/test';

const qaEmail = process.env['QA_E2E_EMAIL'];
const qaPassword = process.env['QA_E2E_PASSWORD'];

const games = [
  { slug: 'azul', name: 'Azul', min: 2, max: 4, fields: 4, firstField: 'Score track before final bonuses' },
  { slug: 'harmonies', name: 'Harmonies', min: 1, max: 4, fields: 6, firstField: 'Mountain points' },
  { slug: 'wingspan', name: 'Wingspan', min: 1, max: 5, fields: 6, firstField: 'Bird points' },
] as const;

async function enterScores(page: Page, slug: typeof games[number]['slug'], count: number) {
  const inputs = page.locator('.castle-grid input');
  await inputs.nth(0).fill(slug === 'azul' ? '8' : '10');
  if (slug === 'azul') await inputs.nth(1).fill('1');
  else if (count > 1) await page.locator('.extras input').fill('2');

  if (count > 1) {
    await page.locator('.player-tabs button').nth(1).click();
    await inputs.nth(0).fill('10');
    if (slug !== 'azul') await page.locator('.extras input').fill('1');
  }
}

for (const game of games) {
  for (let count = game.min; count <= game.max; count++) {
    test(`${game.name}: scores and resolves ties with ${count} players`, async ({ page }) => {
      await page.goto(`/games/${game.slug}`);
      await page.locator('.setup select').selectOption({ label: `${count} players` });
      await expect(page.locator('.player-tabs button')).toHaveCount(count);
      await expect(page.locator('.castle-grid input')).toHaveCount(game.fields);
      await enterScores(page, game.slug, count);

      await expect(page.locator('.player-tabs button').first()).toContainText('10');
      await expect(page.locator('.complete-bar')).toContainText(count === 1 ? 'Solo score' : 'Player 1 wins');
      if (count > 1) await expect(page.locator('.player-tabs button').nth(1)).toContainText('10');

      const input = page.locator('.castle-grid input').first();
      await input.fill('-1');
      await expect(page.locator('.complete-bar')).toContainText('Correct the invalid score fields.');
    });
  }

  for (let count = game.min; count <= game.max; count++) {
    test(`${game.name}: saves and reloads a ${count}-player score sheet in QA`, async ({ page }) => {
      test.skip(!qaEmail || !qaPassword, 'Set QA_E2E_EMAIL and QA_E2E_PASSWORD to test persistence.');
      const playerName = `QA ${game.name} ${count} ${Date.now()}`;
      await page.goto('/login');
      await expect(page.getByText('QA sign-in', { exact: true })).toBeVisible();
      await page.getByLabel('Email', { exact: true }).fill(qaEmail!);
      await page.getByLabel('Password', { exact: true }).fill(qaPassword!);
      await page.getByRole('button', { name: 'Sign in to QA' }).click();
      await expect(page).toHaveURL(/\/games$/);

      await page.goto(`/games/${game.slug}`);
      await page.locator('.setup select').selectOption({ label: `${count} players` });
      await page.getByLabel('Player 1', { exact: true }).fill(playerName);
      await enterScores(page, game.slug, count);
      await page.getByRole('button', { name: 'Complete & save game' }).click();

      await expect(page).toHaveURL(/\/history$/);
      const card = page.locator('.history-card').filter({ hasText: playerName });
      await expect(card).toContainText(game.name);
      await expect(card).toContainText(count === 1 ? 'Solo score' : `${playerName} won`);
      await card.click();
      await expect(page.locator('.heading h1')).toHaveText(game.name);
      await expect(page.locator('.sheet')).toContainText(game.firstField);
      await expect(page.locator('.sheet .detail-row').first()).toContainText(game.slug === 'azul' ? '8' : '10');
      await expect(page.locator('.player-tabs button')).toHaveCount(count);
    });
  }
}
