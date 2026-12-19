import { expect, Page, test } from '@playwright/test';

const qaEmail = process.env['QA_E2E_EMAIL'];
const qaPassword = process.env['QA_E2E_PASSWORD'];

async function scorePlayers(page: Page) {
  const inputs = page.locator('.castle-grid input');
  await inputs.nth(0).fill('10');
  await inputs.nth(1).fill('5');
  await page.getByLabel('Player outcome').selectOption('escaped');
  await page.locator('.player-tabs button').nth(1).click();
  await inputs.nth(0).fill('15');
  await inputs.nth(1).fill('20');
  await page.getByLabel('Player outcome').selectOption('rescued');
  const tabs = page.locator('.player-tabs button');
  for (let index = 2; index < await tabs.count(); index++) {
    await tabs.nth(index).click();
    await page.getByLabel('Player outcome').selectOption('lost');
  }
  await tabs.nth(1).click();
}

for (const count of [2, 3, 4]) {
  test(`Clank! Catacombs scoring and outcomes for ${count} players`, async ({ page }) => {
    await page.goto('/games/clank-catacombs');
    await page.locator('.setup select').selectOption({ label: `${count} players` });
    await scorePlayers(page);
    await expect(page.locator('.player-tabs button').first()).toContainText('35');
    await expect(page.locator('.player-tabs button').nth(1)).toContainText('35');
    await expect(page.locator('.complete-bar')).toContainText('Player 2 wins');
    await page.getByLabel('Player outcome').selectOption('lost');
    await expect(page.locator('.player-tabs button').nth(1)).toContainText('0');
    await expect(page.locator('.complete-bar')).toContainText('Player 1 wins');
    await page.getByLabel('Player outcome').selectOption('rescued');
    await page.locator('.castle-grid input').first().fill('0');
    await expect(page.locator('.complete-bar')).toContainText('Correct the invalid score fields.');
  });

  test(`Clank! Catacombs saves and reloads ${count} players in QA`, async ({ page }) => {
    test.skip(!qaEmail || !qaPassword, 'Set QA_E2E_EMAIL and QA_E2E_PASSWORD to test persistence.');
    const name = `QA Clank ${count} ${Date.now()}`;
    await page.goto('/login');
    await expect(page.getByText('QA sign-in', { exact: true })).toBeVisible();
    await page.getByLabel('Email', { exact: true }).fill(qaEmail!);
    await page.getByLabel('Password', { exact: true }).fill(qaPassword!);
    await page.getByRole('button', { name: 'Sign in to QA' }).click();
    await expect(page).toHaveURL(/\/games$/);
    await page.goto('/games/clank-catacombs');
    await page.locator('.setup select').selectOption({ label: `${count} players` });
    await page.getByLabel('Player 1', { exact: true }).fill(name);
    await scorePlayers(page);
    await page.getByRole('button', { name: 'Complete & save game' }).click();
    await expect(page).toHaveURL(/\/history$/);
    const card = page.locator('.history-card').filter({ hasText: name });
    await expect(card).toContainText('Clank! Catacombs');
    await expect(card).toContainText('Player 2 won');
    await card.click();
    await expect(page.locator('.sheet')).toContainText('Escaped with an artifact');
    await expect(page.locator('.sheet')).toContainText('Artifact points');
    await page.locator('.player-tabs button').nth(1).click();
    await expect(page.locator('.sheet')).toContainText('Knocked out outside the Depths with an artifact');
  });
}
