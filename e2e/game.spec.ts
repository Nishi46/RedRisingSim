import { expect, test, type Page } from '@playwright/test';

// The game at /play (ticket 4.6, ARCHITECTURE.md §12 E2E): a new game, five cards, a reload, and the same card is
// waiting. Every card choice here is the first enabled one, so the run is the same every time.

const SEED = '42';
const CARDS = 5;

const cardTitle = (page: Page) => page.locator('h1[tabindex="-1"]').first();
const firstEnabledChoice = (page: Page) => page.locator('button.game-choice:not([aria-disabled="true"])').first();

async function playOne(page: Page) {
  await firstEnabledChoice(page).click();
  await page.getByRole('button', { name: /Continue/ }).click();
}

test.beforeEach(async ({ page }) => {
  // Each test starts with no saves.
  await page.goto('/play');
  await page.evaluate(() => {
    localStorage.clear();
  });
  await page.reload();
});

test('game: a first run shows the title with New game and the viewer link', async ({ page }) => {
  await expect(page).toHaveTitle('Red Rising · Fabula');
  await expect(page.getByRole('button', { name: 'New game' })).toBeVisible();
  await expect(page.getByRole('link', { name: /Watch the world without you/ })).toHaveAttribute('href', '/');
});

test('game: new game, five cards, reload, and the same card is waiting', async ({ page }) => {
  await page.getByRole('button', { name: 'New game' }).click();
  await page.getByRole('textbox', { name: 'Seed' }).fill(SEED);
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(cardTitle(page)).toHaveText('Laurel day');

  for (let i = 0; i < CARDS; i++) await playOne(page);
  const waiting = await cardTitle(page).textContent();
  expect(waiting).toBeTruthy();

  await page.reload();
  await page.getByRole('button', { name: /^Continue/ }).click();
  await expect(cardTitle(page)).toHaveText(waiting ?? '');
});

test('game: the number keys choose while the card has focus', async ({ page }) => {
  await page.getByRole('button', { name: 'New game' }).click();
  await page.getByRole('textbox', { name: 'Seed' }).fill(SEED);
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(cardTitle(page)).toBeFocused();
  await page.keyboard.press('2');
  await expect(page.getByText('You chose: Take the cut and keep your head down')).toBeVisible();
});

test('game: a new game as Darrow of Lykos shows his name, and the save says who', async ({ page }) => {
  await page.getByRole('button', { name: 'New game' }).click();
  await expect(page.getByRole('radio', { name: 'An original Red of Lykos' })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('radio', { name: 'Darrow of Lykos' })).toBeChecked();
  await expect(page.getByRole('textbox', { name: 'Your name' })).toHaveValue('Darrow of Lykos');
  await page.getByRole('textbox', { name: 'Seed' }).fill(SEED);
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.getByRole('complementary', { name: 'You', exact: true })).toContainText('Darrow of Lykos');

  await page.reload();
  await expect(page.getByRole('button', { name: /^Continue/ })).toContainText('Darrow of Lykos · autosaved');
});

test('the viewer still opens at /', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('season-readout')).toContainText('Spring 737 PCE');
});
