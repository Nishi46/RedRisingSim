import { expect, test, type Page } from '@playwright/test';

// A played game opened in the viewer (viewer.md § Your game in the viewer): play a few cards, open the autosave from
// the viewer, reload its address, and see the same world without the player.

/** Seed 42 with first choices: the family's tragedy, and the player's death with it, is the eighth card. */
const CARDS = 8;

async function playSome(page: Page) {
  await page.goto('/play');
  await page.evaluate(() => {
    localStorage.clear();
  });
  await page.reload();
  await page.getByRole('button', { name: 'New game' }).click();
  await page.getByRole('textbox', { name: 'Seed' }).fill('42');
  await page.getByRole('button', { name: 'Start' }).click();
  for (let i = 0; i < CARDS; i++) {
    await page.locator('button.game-choice:not([aria-disabled="true"])').first().click();
    await page.getByRole('button', { name: /Continue/ }).click();
  }
}

test('run: the viewer opens the autosaved game, keeps it over a reload, and shows the world without it', async ({
  page,
}) => {
  await playSome(page);
  await page.goto('/?seed=7');
  await page.getByRole('button', { name: 'Open', exact: true }).click();
  await page
    .getByRole('dialog', { name: 'Open a game' })
    .getByRole('button', { name: /autosaved/ })
    .click();

  const strip = page.getByRole('region', { name: 'Your game' });
  await expect(strip).toContainText('Your story is marked YOU');
  await expect(page.getByRole('textbox', { name: 'Seed' })).toHaveValue('42');
  await expect(page).toHaveURL(/run=auto/);
  await page.getByRole('button', { name: 'Yours', exact: true }).click();
  await expect(page.getByRole('list', { name: 'Chronicle events' }).getByRole('button').first()).toContainText('You');

  await page.reload();
  await expect(strip).toBeVisible();
  await strip.getByRole('button', { name: 'See it without you' }).click();
  await expect(strip).toBeHidden();
  await expect(page).not.toHaveURL(/run=/);
});

test('run: the end screen opens the finished run in the viewer', async ({ page }) => {
  await playSome(page);
  await page.getByRole('link', { name: 'Watch this world go on' }).click();
  await expect(page).toHaveURL(/run=auto/);
  await expect(page.getByRole('region', { name: 'Your game' })).toContainText('Your story is marked YOU');
});

test('run: on a phone the panel of games fits the screen', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/?seed=42');
  await page.getByRole('button', { name: 'Open', exact: true }).click();
  const box = await page.getByRole('dialog', { name: 'Open a game' }).boundingBox();
  expect(box?.x).toBeGreaterThanOrEqual(0);
  expect((box?.x ?? 0) + (box?.width ?? 999)).toBeLessThanOrEqual(375);
  await expect(page.getByText('No saved games in this browser.')).toBeVisible();
});

test('run: a link to a game this browser doesn’t have says so and shows the seed', async ({ page }) => {
  await page.goto('/?run=2&seed=42&turn=5');
  await expect(page.getByText(/isn’t in this browser\. This is seed 42, without you/)).toBeVisible();
  await expect(page.getByTestId('season-readout')).toContainText('Summer 738');
});

test('run: a game opened from a file asks to be opened again after a reload', async ({ page }) => {
  await page.goto('/?run=file&seed=42&turn=5');
  await expect(page.getByText(/opened from a file has to be opened again\. This is seed 42/)).toBeVisible();
});
