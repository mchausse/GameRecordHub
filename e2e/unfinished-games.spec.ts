import { expect, test } from '@playwright/test';

test('continues any of several unfinished games after reopening the app', async ({ context }) => {
  let page = await context.newPage();
  const firstScore = () => page.locator('.pad tbody input[type="number"]').first();
  for (const [slug, player, score] of [['skyjo', 'Ada', '12'], ['sushi-go', 'Grace', '7'], ['sushi-go-party', 'Linus', '9'], ['skyjo', 'Mia', '30']]) {
    await page.goto('/games');
    await page.locator(`.library a[href="/games/${slug}"]`).click();
    await expect(firstScore()).toHaveValue('0');
    await page.getByRole('textbox', { name: 'Player 1' }).fill(player);
    await firstScore().fill(score);
  }
  // The game is saved a moment after the last change, along with its address.
  await expect(page).toHaveURL(/[?&]game=/);
  await page.reload();
  await expect(firstScore()).toHaveValue('30');

  await page.close();
  page = await context.newPage();
  await page.goto('/');
  const games = page.locator('.unfinished-game');
  await expect(games).toHaveCount(4);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  for (const [player, score] of [['Ada', '12'], ['Grace', '7'], ['Linus', '9']]) {
    await games.filter({ hasText: player }).getByRole('link').click();
    await expect(firstScore()).toHaveValue(score);
    await page.getByRole('link', { name: /Back to games/ }).click();
  }

  page.once('dialog', (dialog) => dialog.accept());
  await games.filter({ hasText: 'Mia' }).getByRole('button').click();
  await expect(games).toHaveCount(3);
});
