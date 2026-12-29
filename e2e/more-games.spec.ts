import { expect, Page } from '@playwright/test';

import { test } from './qa-session';

interface Sheet {
  slug: string;
  name: string;
  min: number;
  max: number;
  /** Entries by row label. Checkbox rows use true. The first player wins. */
  first: Record<string, number | true>;
  second: Record<string, number | true>;
  totals: [string, string];
}

const sheets: Sheet[] = [
  { slug: 'targi', name: 'Targi', min: 2, max: 2, totals: ['41', '41'],
    first: { 'Victory point tokens': 12, 'Tribe card points': 18, 'Tribe card bonuses': 3, 'Rows with 4 identical symbols': 1, 'Rows with 4 different symbols': 2, 'Gold left': 2 },
    second: { 'Victory point tokens': 41, 'Gold left': 1, 'Goods left': 9 } },
  { slug: 'its-a-wonderful-world', name: 'It’s a Wonderful World', min: 1, max: 5, totals: ['57', '57'],
    first: { 'Points printed on cards': 14, 'Points per card type': 20, 'Financier tokens': 5, 'Bonus points per Financier': 2, 'General tokens': 4, 'Bonus points per General': 1, 'Cards in the empire': 15 },
    second: { 'Points printed on cards': 57, 'Cards in the empire': 14 } },
  { slug: 'hansa-teutonica', name: 'Hansa Teutonica', min: 2, max: 5, totals: ['75', '75'],
    first: { 'Prestige track points': 22, 'Fully developed abilities': 3, 'Bonus markers collected': 5, 'Controlled cities': 4, 'Coellen table points': 9, 'Offices in the largest network': 6, 'Town Keys value': 3 },
    second: { 'Prestige track points': 75, 'Actions upgrades': 1 } },
  { slug: 'zenith', name: 'Zenith', min: 2, max: 2, totals: ['3', '4'],
    first: { 'Mercury discs': 3 }, second: { 'Venus discs': 2, 'Mars discs': 2 } },
  { slug: 'catan-duel', name: 'Catan Duel', min: 2, max: 2, totals: ['8', '3'],
    first: { Settlements: 2, Cities: 2, 'Points on other cards': 1, 'Trade advantage': true, 'Played the last turn': true },
    second: { Settlements: 2, 'Strength advantage': true } },
  { slug: 'catan', name: 'Catan', min: 3, max: 6, totals: ['11', '6'],
    first: { Settlements: 2, Cities: 2, 'Victory point cards': 1, 'Longest Road': true, 'Largest Army': true, 'Played the last turn': true },
    second: { Settlements: 4, Cities: 1 } },
  { slug: 'mlem', name: 'MLEM: Space Agency', min: 2, max: 5, totals: ['73', '30'],
    first: { 'Moon points': 12, 'Planet points': 20, 'Deep space points': 14, 'Goal tokens': 2, 'Exploration token points': 3, 'Secret missions completed': 3, 'UFO token points': 4 },
    second: { 'Planet points': 30 } },
  { slug: 'dice-hospital', name: 'Dice Hospital', min: 1, max: 4, totals: ['58', '58'],
    first: { 'Score track before final scoring': 60, 'Blood bags left': 4, Fatalities: 3, 'Patients left in the hospital': 2 },
    second: { 'Score track before final scoring': 58, 'Patients left in the hospital': 3 } },
  { slug: 'ticket-to-ride', name: 'Ticket to Ride', min: 2, max: 5, totals: ['102', '102'],
    first: { 'Route points': 60, 'Completed ticket points': 40, 'Failed ticket points': 8, 'Longest path': true, 'Completed tickets': 4 },
    second: { 'Route points': 92, 'Longest path': true, 'Completed tickets': 3 } },
  { slug: 'carcassonne', name: 'Carcassonne', min: 2, max: 5, totals: ['84', '80'],
    first: { 'Score track before final scoring': 60, 'Unfinished road points': 4, 'Unfinished city points': 5, 'Unfinished monastery points': 6, 'Completed cities next to your fields': 3 },
    second: { 'Score track before final scoring': 80 } },
  { slug: 'terraforming-mars', name: 'Terraforming Mars', min: 1, max: 5, totals: ['85', '85'],
    first: { 'Terraform rating': 35, 'Milestones claimed': 2, 'Award points': 7, 'Greenery tiles': 5, 'Greenery tiles next to your cities': 8, 'Card points': 20, 'MegaCredits left': 12 },
    second: { 'Terraform rating': 85, 'MegaCredits left': 11 } },
  { slug: 'ark-nova', name: 'Ark Nova', min: 1, max: 4, totals: ['9', '-4'],
    first: { Appeal: 79, 'Conservation points': 18 }, second: { Appeal: 72, 'Conservation points': 16 } },
  { slug: 'dune-imperium-uprising', name: 'Dune: Imperium – Uprising', min: 1, max: 4, totals: ['10', '10'],
    first: { 'Victory points': 10, 'Spice left': 2 }, second: { 'Victory points': 10, 'Spice left': 1, 'Solari left': 9, 'Last to take a Reveal turn': true } },
  { slug: 'everdell', name: 'Everdell', min: 1, max: 4, totals: ['56', '56'],
    first: { 'Points printed on cards': 30, 'Point tokens': 5, 'Purple card bonuses': 8, 'Journey points': 4, 'Event points': 9, 'Events achieved': 3 },
    second: { 'Points printed on cards': 56, 'Events achieved': 2, 'Resources left': 9 } },
  { slug: '7-wonders', name: '7 Wonders', min: 3, max: 7, totals: ['216', '-6'],
    first: { 'Military victory points': 9, 'Defeat tokens': 2, 'Coins left': 8, 'Wonder points': 10, 'Civilian card points': 12, 'Commercial card points': 4, 'Guild card points': 6, 'Compass symbols': 9, 'Gear symbols': 8, 'Tablet symbols': 3 },
    second: { 'Defeat tokens': 6 } },
  { slug: '7-wonders-duel', name: '7 Wonders Duel', min: 2, max: 2, totals: ['12', '20'],
    first: { 'Civilian card points': 12, 'Military or scientific supremacy': true }, second: { 'Civilian card points': 17, 'Coins left': 10 } },
  { slug: 'agricola', name: 'Agricola', min: 1, max: 4, totals: ['49', '-26'],
    first: { 'Field tiles': 5, Pastures: 3, Grain: 8, Vegetables: 2, Sheep: 4, 'Wild boar': 3, Cattle: 1, 'Unused farmyard spaces': 2, 'Fenced stables': 2, 'Stone rooms': 5, 'Family members': 5, 'Card points and bonuses': 6 },
    second: { 'Unused farmyard spaces': 13, 'Begging markers': 4 } },
  { slug: 'scythe', name: 'Scythe', min: 1, max: 5, totals: ['100', '12'],
    first: { Popularity: 13, 'Stars placed': 6, 'Territories controlled': 9, 'Resources controlled': 7, 'Structure bonus': 5, 'Coins before final scoring': 20 },
    second: { Popularity: 6, 'Stars placed': 1, 'Territories controlled': 2, 'Resources controlled': 3, 'Coins before final scoring': 4 } },
];

const cell = (page: Page, player: number, label: string) => page.getByLabel(`Player ${player}, ${label}`, { exact: true });
const total = (page: Page, player: number) => page.locator('.pad tfoot td').nth(player - 1);

async function open(page: Page, slug: string, count: number) {
  await page.goto(`/games/${slug}`);
  await page.locator('.setup select').first().selectOption({ label: `${count} players` });
  await expect(page.locator('.pad tfoot td')).toHaveCount(count);
}

async function enter(page: Page, sheet: Sheet, count: number) {
  for (const [index, entries] of [sheet.first, sheet.second].slice(0, count).entries()) {
    for (const [label, value] of Object.entries(entries)) {
      const input = cell(page, index + 1, label);
      // Solo sheets hide tie-breaks.
      if (count === 1 && !await input.count()) continue;
      if (value === true) await input.check();
      else await input.fill(String(value));
    }
  }
}

/** Adds players to the account until it has enough to fill the table. */
async function ensureSavedPlayers(page: Page, count: number) {
  await page.goto('/players');
  const cards = page.locator('.player-card');
  await expect(cards.or(page.getByText('No saved players yet')).first()).toBeVisible();
  for (let existing = await cards.count(); existing < count; existing++) {
    await page.getByLabel('New player').fill(`QA Player ${existing + 1}`);
    await page.getByRole('button', { name: '+ Add player' }).click();
    await expect(cards).toHaveCount(existing + 1);
  }
}

/** Seats a different saved player everywhere. Enter scores first: field labels use the player names. */
async function seatSavedPlayers(page: Page, count: number) {
  for (let seat = 1; seat <= count; seat++) {
    const select = page.getByLabel(`Saved player for seat ${seat}`, { exact: true });
    // Option 0 is the temporary player.
    await select.selectOption({ index: seat });
    await expect(select).not.toHaveValue('');
  }
}

async function saveAndOpen(page: Page, name: string, outcome: string) {
  await page.getByRole('button', { name: 'Complete & save game' }).click();
  await expect(page).toHaveURL(/\/history$/);
  const card = page.locator('.history-card').filter({ hasText: name });
  await expect(card).toContainText(outcome);
  await card.click();
}

for (const sheet of sheets) {
  for (let count = sheet.min; count <= sheet.max; count++) {
    test(`${sheet.name}: calculates scores for ${count} players`, async ({ page }) => {
      await open(page, sheet.slug, count);
      await enter(page, sheet, count);
      await expect(total(page, 1)).toHaveText(sheet.totals[0]);
      if (count > 1) await expect(total(page, 2)).toHaveText(sheet.totals[1]);
      await expect(page.locator('.complete-bar')).toContainText(count === 1 ? 'Solo score' : 'Player 1 wins');
      await page.locator('.pad tbody input[type="number"]').first().fill('-1');
      await expect(page.locator('.complete-bar')).toContainText('Correct the invalid score fields.');
    });

    test(`${sheet.name}: saves and reloads ${count} players in QA`, async ({ page, signIn }) => {
      await signIn();
      const name = `QA ${sheet.slug} ${count} ${Date.now()}`;
      await open(page, sheet.slug, count);
      await enter(page, sheet, count);
      await page.getByLabel('Player 1', { exact: true }).fill(name);
      await saveAndOpen(page, name, count === 1 ? 'Solo score' : `${name} won`);
      await expect(page.locator('.heading h1')).toHaveText(sheet.name);
      await expect(page.locator('.player-tabs button')).toHaveCount(count);
      await expect(page.locator('.player-tabs button').first()).toContainText(sheet.totals[0]);
      const [label, value] = Object.entries(sheet.first)[0];
      await expect(page.locator('.sheet .detail-row').filter({ hasText: label }).locator('b')).toHaveText(String(value));
    });
  }
}

test('gives Longest Road to one player and needs 10 points to finish Catan', async ({ page }) => {
  await open(page, 'catan', 3);
  await cell(page, 1, 'Longest Road').check();
  await cell(page, 2, 'Longest Road').check();
  await expect(cell(page, 1, 'Longest Road')).not.toBeChecked();
  await expect(total(page, 1)).toHaveText('0');
  await expect(total(page, 2)).toHaveText('2');
  await expect(page.locator('.complete-bar')).toContainText('10 points needed to finish');
});

async function enterSkyjo(page: Page, count: number) {
  for (let player = 1; player <= count; player++) {
    await cell(page, player, 'Round 1').fill(String(player === 1 ? 45 : player - 4));
  }
  await page.getByLabel('Round 1, Ended the round').selectOption({ label: 'Player 1' });
  await page.getByRole('button', { name: '+ Add round' }).click();
  for (let player = 1; player <= count; player++) await cell(page, player, 'Round 2').fill(String(10 + player));
  await page.getByLabel('Round 2, Ended the round').selectOption({ label: 'Player 1' });
}

for (let count = 2; count <= 8; count++) {
  test(`Skyjo: doubles penalties and finds the lowest total with ${count} players`, async ({ page }) => {
    await open(page, 'skyjo', count);
    await enterSkyjo(page, count);
    // 45 doubles because others scored less; 11 does not because it is the lowest.
    await expect(page.locator('.adjusted')).toHaveText(['×2 = 90']);
    await expect(total(page, 1)).toHaveText('101');
    await expect(total(page, 2)).toHaveText('10');
    await expect(page.locator('.complete-bar')).toContainText('Player 2 wins');
    await expect(page.locator('.pad tfoot .best')).toHaveText('10');
  });

  test(`Skyjo: saves and reloads ${count} players in QA`, async ({ page, signIn }) => {
    await signIn();
    const name = `QA skyjo ${count} ${Date.now()}`;
    await open(page, 'skyjo', count);
    await enterSkyjo(page, count);
    await page.getByLabel('Player 2', { exact: true }).fill(name);
    await saveAndOpen(page, name, `${name} won`);
    await expect(page.locator('.player-tabs button')).toHaveCount(count);
    await expect(page.locator('.sheet .detail-row').first()).toContainText('45 × 2');
    await expect(page.locator('.sheet .detail-row b')).toHaveText(['90', '11']);
  });
}

async function enterFlip7(page: Page, count: number) {
  await open(page, 'flip-7', count);
  for (const player of [1, 2]) await cell(page, player, 'Round 1').fill('100');
  await expect(page.locator('.complete-bar')).toContainText('200 points needed to finish');
  await page.getByRole('button', { name: '+ Add round' }).click();
  for (const player of [1, 2]) await cell(page, player, 'Round 2').fill('100');
  await expect(page.locator('.complete-bar')).toContainText('Play another round to break the tie.');
  await page.getByRole('button', { name: '+ Add round' }).click();
  await cell(page, 1, 'Round 3').fill('12');
}

for (let count = 3; count <= 8; count++) {
  test(`Flip 7: plays off ties at 200 with ${count} players`, async ({ page }) => {
    await enterFlip7(page, count);
    await expect(total(page, 1)).toHaveText('212');
    await expect(page.locator('.complete-bar')).toContainText('Player 1 wins');
  });

  test(`Flip 7: saves and reloads ${count} players in QA`, async ({ page, signIn }) => {
    await signIn();
    const name = `QA flip-7 ${count} ${Date.now()}`;
    await enterFlip7(page, count);
    await page.getByLabel('Player 1', { exact: true }).fill(name);
    await saveAndOpen(page, name, `${name} won`);
    await expect(page.locator('.sheet .detail-row b')).toHaveText(['100', '100', '12']);
  });
}

for (let count = 2; count <= 6; count++) {
  test(`Scattergories: adds up rounds for ${count} players`, async ({ page }) => {
    await open(page, 'scattergories', count);
    await expect(page.locator('.pad tbody tr')).toHaveCount(3);
    for (const [round, score] of [8, 6, 9].entries()) await cell(page, 1, `Round ${round + 1}`).fill(String(score));
    await cell(page, 2, 'Round 1').fill('23');
    await expect(page.locator('.complete-bar')).toContainText('Match tied');
    await page.getByRole('button', { name: '+ Add round' }).click();
    await cell(page, 2, 'Round 4').fill('5');
    await expect(total(page, 1)).toHaveText('23');
    await expect(total(page, 2)).toHaveText('28');
    await expect(page.locator('.complete-bar')).toContainText('Player 2 wins');
  });

  test(`Scattergories: saves and reloads ${count} players in QA`, async ({ page, signIn }) => {
    await signIn();
    const name = `QA scattergories ${count} ${Date.now()}`;
    await open(page, 'scattergories', count);
    for (const [round, score] of [8, 6, 9].entries()) await cell(page, 1, `Round ${round + 1}`).fill(String(score));
    await page.getByLabel('Player 1', { exact: true }).fill(name);
    await saveAndOpen(page, name, `${name} won`);
    await expect(page.locator('.sheet .detail-row b')).toHaveText(['8', '6', '9']);
  });
}

for (const [slug, label] of [
  ['targi', 'Gold left'], ['its-a-wonderful-world', 'General tokens'], ['hansa-teutonica', 'Controlled cities'],
  ['zenith', 'Terra discs'], ['catan-duel', 'Cities'], ['catan', 'Settlements'], ['mlem', 'Goal tokens'],
  ['ticket-to-ride', 'Completed tickets'], ['carcassonne', 'Unfinished road points'], ['terraforming-mars', 'Greenery tiles'],
  ['ark-nova', 'Appeal'], ['dune-imperium-uprising', 'Water left'], ['everdell', 'Point tokens'], ['7-wonders', 'Gear symbols'],
  ['7-wonders-duel', 'Wonder points'], ['flip-7', 'Round 1'],
  ['dice-hospital', 'Fatalities'], ['skyjo', 'Round 1'], ['scattergories', 'Round 2'],
]) {
  test(`${slug}: clears a zero when entering a field and keeps other values`, async ({ page }) => {
    await page.goto(`/games/${slug}`);
    const input = cell(page, 1, label);
    await expect(input).toHaveValue('0');
    await input.click();
    await expect(input).toHaveValue('');
    await page.keyboard.type('3');
    await cell(page, 2, label).click();
    await expect(input).toHaveValue('3');
    await input.click();
    await expect(input).toHaveValue('3');
    await page.keyboard.type('2');
    await expect(input).toHaveValue('2');
    await input.fill('');
    await input.blur();
    await expect(input).toHaveValue('0');
  });
}

// Rules look up every saved player, so a full table is the most expensive game to save.
const fullTables = [
  ...sheets.map((sheet) => ({
    name: sheet.name, count: sheet.max,
    enter: async (page: Page) => {
      await open(page, sheet.slug, sheet.max);
      await enter(page, sheet, sheet.max);
      // Larger scores can cost the rules more, so the other seats get them too. Checkboxes stay with the first player.
      for (let player = 3; player <= sheet.max; player++) {
        for (const [label, value] of Object.entries(sheet.first)) {
          if (value !== true) await cell(page, player, label).fill(String(value));
        }
      }
    },
  })),
  { name: 'Skyjo', count: 8, enter: async (page: Page) => { await open(page, 'skyjo', 8); await enterSkyjo(page, 8); } },
  { name: 'Flip 7', count: 8, enter: (page: Page) => enterFlip7(page, 8) },
  { name: 'Scattergories', count: 6, enter: async (page: Page) => {
    await open(page, 'scattergories', 6);
    await cell(page, 1, 'Round 1').fill('8');
  } },
];
for (const table of fullTables) {
  test(`${table.name}: saves a full table of ${table.count} saved players in QA`, async ({ page, signIn }) => {
    await signIn();
    await ensureSavedPlayers(page, table.count);
    await table.enter(page);
    await seatSavedPlayers(page, table.count);
    await page.getByRole('button', { name: 'Complete & save game' }).click();
    await expect(page).toHaveURL(/\/history$/);
  });
}

test('lists the lowest Skyjo totals first on its leaderboard', async ({ page, signIn }) => {
  await signIn();
  await page.goto('/games/skyjo');
  await enterSkyjo(page, 2);
  await page.getByRole('button', { name: 'Complete & save game' }).click();
  await expect(page).toHaveURL(/\/history$/);
  await page.goto('/leaderboards/skyjo');
  await expect(page.getByText('lowest first')).toBeVisible();
  await expect(page.locator('tbody tr').nth(1)).toBeVisible();
  const scores = (await page.locator('tbody td:last-child').allTextContents()).map(Number);
  expect(scores).toEqual([...scores].sort((a, b) => a - b));
});

for (let count = 1; count <= 4; count++) {
  test(`Harmonies: takes points or calculates them from the board for ${count} players`, async ({ page }) => {
    await open(page, 'harmonies', count);
    await cell(page, 1, 'Mountain points').fill('12');
    await expect(total(page, 1)).toHaveText('12');
    await page.locator('.setup select').nth(1).selectOption({ label: 'Calculate from the board' });
    await cell(page, 1, 'Mountain points, Mountains 3 high').fill('2');
    await cell(page, 1, 'Water points, Tokens in the longest river').fill('7');
    await cell(page, 1, 'Animal points').fill('10');
    await expect(total(page, 1)).toHaveText('43');
    await page.locator('.setup select').nth(2).selectOption({ label: 'Side B: islands' });
    await expect(cell(page, 1, 'Water points, Islands separated by water')).toBeVisible();
    await expect(page.locator('.complete-bar')).toContainText(count === 1 ? 'Solo score' : 'Player 1 wins');
  });
}

for (let count = 1; count <= 4; count++) {
  test(`Cascadia: scores wildlife cards for ${count} players`, async ({ page }) => {
    await open(page, 'cascadia', count);
    await page.locator('.setup select').nth(1).selectOption({ label: 'Calculate from the board' });
    await cell(page, 1, 'Bear points, Pairs of bears').fill('4');
    await cell(page, 1, 'Nature tokens left').fill('3');
    await expect(page.locator('.complete-bar')).toContainText(count === 1 ? 'Solo score' : 'Player 1 wins');
    await expect(page.locator('.pad tr.group').first().locator('td').first()).toHaveText('27');
  });
}

for (let count = 2; count <= 5; count++) {
  test(`Sushi Go!: scores rounds and puddings for ${count} players`, async ({ page }) => {
    await open(page, 'sushi-go', count);
    await cell(page, 1, 'Round 1 points').fill('12');
    await cell(page, 1, 'Puddings').fill('1');
    await expect(total(page, 1)).toHaveText('18');
    await page.getByLabel('Scoring').selectOption('Calculate from the cards');
    await cell(page, 1, 'Round 1 points, Maki roll icons').fill('5');
    await page.locator('.tabs button').nth(2).click();
    await cell(page, 1, 'Round 3 points, Squid nigiri on wasabi').fill('1');
    await expect(total(page, 1)).toHaveText('21');
    await expect(page.locator('.complete-bar')).toContainText('Player 1 wins');
  });
}

for (let count = 2; count <= 8; count++) {
  test(`Sushi Go Party!: adds round and dessert points for ${count} players`, async ({ page }) => {
    await open(page, 'sushi-go-party', count);
    for (const [round, points] of [14, -3, 20].entries()) await cell(page, 1, `Round ${round + 1} points`).fill(String(points));
    await cell(page, 1, 'Dessert points').fill('-6');
    await cell(page, 1, 'Dessert cards').fill('1');
    await cell(page, 2, 'Round 1 points').fill('25');
    await expect(total(page, 1)).toHaveText('25');
    await expect(page.locator('.complete-bar')).toContainText('Player 1 wins');
  });
}

const realms = ['Mountain', 'Smoke', 'Wildfire', 'Protection Rune', 'Gem of Order', 'Candle', 'Forge'];

for (let count = 2; count <= 6; count++) {
  test(`Fantasy Realms: scores tapped hands for ${count} players`, async ({ page }) => {
    await open(page, 'fantasy-realms', count);
    for (const name of realms) await page.locator('.suit').getByRole('button', { name }).click();
    await expect(page.locator('.complete-bar')).toContainText('Choose 7 cards for each player.');
    for (let player = 1; player < count; player++) {
      await page.locator('.tabs button').nth(player).click();
      const free = page.locator('.suit button:enabled[aria-pressed="false"]');
      for (let card = 0; card < 7; card++) {
        await free.first().click();
        await expect(page.locator('.suit button:enabled[aria-pressed="true"]')).toHaveCount(card + 1);
      }
    }
    await expect(page.locator('.complete-bar')).toContainText(/wins|Match tied/);
    await expect(total(page, 1)).toHaveText('161');
  });
}

for (const [slug, min, max] of [['skull-king', 2, 8], ['wizard', 3, 6]] as const) {
  for (let count = min; count <= max; count++) {
    test(`${slug}: scores bids and tricks for ${count} players`, async ({ page }) => {
      await open(page, slug, count);
      for (let player = 1; player <= count; player++) {
        for (const label of ['Bid', 'Tricks won']) await cell(page, player, `Round 1, ${label}`).fill(player === 1 ? '1' : '0');
      }
      await expect(total(page, 1)).toHaveText(slug === 'wizard' ? '30' : '20');
      await expect(total(page, 2)).toHaveText(slug === 'wizard' ? '20' : '10');
      await expect(page.locator('.complete-bar')).toContainText('Round 1 of');
      await page.getByRole('button', { name: '+ Add round' }).click();
      await expect(page.locator('.complete-bar')).toContainText('Enter the bids and tricks of round 2.');
    });
  }
}

test('hearts: gives everyone else 26 points for shooting the moon', async ({ page }) => {
  await open(page, 'hearts', 4);
  await cell(page, 1, 'Round 1').fill('26');
  await expect(total(page, 1)).toHaveText('0');
  await expect(total(page, 2)).toHaveText('26');
});

test('tarot: scores a deal for the taker and the defenders', async ({ page }) => {
  await open(page, 'tarot', 4);
  await page.getByLabel('Round 1, Taker', { exact: true }).selectOption('Player 1');
  await page.getByLabel('Round 1, Contract').selectOption('Garde');
  await page.getByLabel('Round 1, Taker’s bouts').fill('2');
  await page.getByLabel('Round 1, Taker’s card points').fill('56');
  await expect(total(page, 1)).toHaveText('240');
  await expect(total(page, 2)).toHaveText('-80');
});
