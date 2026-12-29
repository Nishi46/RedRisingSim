import { expect, test } from '@playwright/test';

// A game that follows the books (game.md § Follow the books addendum): the box on the form, and the same kind of world
// again when the game is opened in the viewer.

test('a game that follows the books says so on its save and opens so in the viewer', async ({ page }) => {
  page.on('pageerror', (e) => {
    throw e;
  });
  await page.goto('/play');
  await page.getByRole('button', { name: 'New game' }).click();
  const box = page.getByRole('checkbox', { name: 'Follow the books' });
  await expect(box).not.toBeChecked();
  await box.check();
  await page.getByRole('textbox', { name: 'Seed' }).fill('42');
  await page.getByRole('button', { name: 'Start' }).click();
  await page.locator('button.game-choice:not([aria-disabled="true"])').first().click();
  await page.getByRole('button', { name: /Continue/ }).click();

  await page.reload();
  await expect(page.getByRole('button', { name: /^Continue/ })).toContainText('follows the books');
  await page.goto('/?run=auto&tab=books');
  const books = page.getByRole('region', { name: 'The books so far' });
  await expect(books).toContainText('Your game follows the books.');
  await expect(books.getByRole('listitem').filter({ hasText: 'Your story covers it' })).toHaveCount(9);
});

for (const [width, height] of [
  [1440, 900],
  [1024, 768],
  [768, 1024],
  [375, 812],
] as const) {
  test(`the new-game form fits at ${String(width)} × ${String(height)}`, async ({ page }, info) => {
    await page.setViewportSize({ width, height });
    await page.goto('/play');
    await page.getByRole('button', { name: 'New game' }).click();
    await page.getByRole('textbox', { name: 'Seed' }).fill('x');
    const start = page.getByRole('button', { name: 'Start' });
    await start.click();
    await expect(page.getByRole('alert')).toBeVisible();
    await expect(start).toBeInViewport({ ratio: 1 });
    const box = page.getByRole('checkbox', { name: 'Follow the books' });
    await box.focus();
    await page.keyboard.press('Space');
    await expect(box).toBeChecked();
    const size = await box.boundingBox();
    expect([size?.width, size?.height]).toEqual([20, 20]);
    const row = await page.locator('.game-books').boundingBox();
    expect(row?.height).toBeGreaterThanOrEqual(width < 768 ? 48 : 44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
    await page.screenshot({ path: info.outputPath(`${String(width)}-form.png`) });
  });
}
