import { expect } from '@playwright/test';

import { test } from './qa-session';

test('deployed application is the QA build', async ({ page }) => {
  await page.goto('/login');

  await expect(page.getByText('QA sign-in', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sign in to QA' })).toBeVisible();
  await expect(page.locator('form.qa-login')).toBeVisible();
});

test('QA authenticated score entry persists to the QA database', async ({ page, signIn }) => {
  await signIn();
  const runId = Date.now();
  const winnerName = `QA Player ${runId}`;

  await page.goto('/games/sea-salt-paper');
  await page.getByLabel('Player 1', { exact: true }).fill(winnerName);
  await page.getByLabel('Player 2', { exact: true }).fill(`QA Opponent ${runId}`);
  const roundInputs = page.locator('.pad tbody input');
  await roundInputs.nth(0).fill('40');
  await roundInputs.nth(1).fill('0');
  await page.getByRole('button', { name: 'Complete & save game' }).click();

  await expect(page).toHaveURL(/\/history$/);
  await expect(page.locator('.history-list')).toContainText(winnerName);
});

test('QA Castle Combo persists a solo 3x3 score sheet', async ({ page, signIn }) => {
  await signIn();
  const runId = Date.now();
  const playerName = `QA Castle ${runId}`;

  await page.goto('/games/castle-combo');
  await page.locator('.setup select').selectOption({ label: '1 players' });
  await page.locator('.name-row .player-choice input').fill(playerName);
  const cardScores = page.locator('.pad tbody input');
  await expect(cardScores).toHaveCount(11);
  await cardScores.nth(0).fill('12');
  await cardScores.nth(8).fill('8');
  await cardScores.nth(9).fill('2');
  await cardScores.nth(10).fill('3');
  await page.getByRole('button', { name: 'Complete & save game' }).click();

  await expect(page).toHaveURL(/\/history$/);
  await expect(page.locator('.history-list')).toContainText(playerName);
  await expect(page.locator('.history-list')).toContainText('Castle Combo');
});
