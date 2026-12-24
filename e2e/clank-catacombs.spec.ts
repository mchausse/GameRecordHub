import { expect, Page } from '@playwright/test';

import { test } from './qa-session';

async function scorePlayers(page: Page, count: number) {
  const first = page.locator('.pad tbody tr').nth(0).locator('input');
  const second = page.locator('.pad tbody tr').nth(1).locator('input');
  await first.nth(0).fill('10');
  await second.nth(0).fill('5');
  await first.nth(1).fill('15');
  await second.nth(1).fill('20');
  for (let index = 0; index < count; index++) {
    await page.getByLabel('Player outcome').nth(index).selectOption(['escaped', 'rescued'][index] ?? 'lost');
  }
}

for (const count of [2, 3, 4]) {
  test(`Clank! Catacombs scoring and outcomes for ${count} players`, async ({ page }) => {
    await page.goto('/games/clank-catacombs');
    await page.locator('.setup select').selectOption({ label: `${count} players` });
    await scorePlayers(page, count);
    await expect(page.locator('.pad tfoot td').nth(0)).toHaveText('35');
    await expect(page.locator('.pad tfoot td').nth(1)).toHaveText('35');
    await expect(page.locator('.complete-bar')).toContainText('Player 2 wins');
    await page.getByLabel('Player outcome').nth(1).selectOption('lost');
    await expect(page.locator('.pad tfoot td').nth(1)).toHaveText('0');
    await expect(page.locator('.complete-bar')).toContainText('Player 1 wins');
    await page.getByLabel('Player outcome').nth(1).selectOption('rescued');
    await page.locator('.pad tbody input').nth(1).fill('0');
    await expect(page.locator('.complete-bar')).toContainText('Correct the invalid score fields.');
  });

  test(`Clank! Catacombs saves and reloads ${count} players in QA`, async ({ page, signIn }) => {
    await signIn();
    const name = `QA Clank ${count} ${Date.now()}`;
    await page.goto('/games/clank-catacombs');
    await page.locator('.setup select').selectOption({ label: `${count} players` });
    await page.getByLabel('Player 1', { exact: true }).fill(name);
    await scorePlayers(page, count);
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
