import { expect, test, type Page } from '@playwright/test';
import { REVOLT_SEASON, REVOLT_SEED } from './moments';

// The Lykos cutaway (ticket 2.9) in a season when the Sons are in revolt there.

const scene = (page: Page) => page.getByTestId('worlds-scene');
const card = (page: Page) => page.getByTestId('lie-card');

async function goToLykos(page: Page) {
  await page.goto(`/?seed=${String(REVOLT_SEED)}`);
  const s = scene(page);
  await expect(s).toHaveAttribute('data-ready', 'true', { timeout: 45_000 });
  await page.getByRole('slider', { name: 'Season', exact: true }).fill(String(REVOLT_SEASON));
  await s.getByRole('button', { name: /^Mars, world/ }).click();
  await expect(s).toHaveAttribute('data-at', 'mars');
  await s.getByRole('button', { name: /^Lykos, place/ }).click();
  await expect(s).toHaveAttribute('data-stop', 'loc_lykos');
}

test('arriving at Lykos opens the wedge and shows the Lie; leaving closes both', async ({ page }) => {
  await goToLykos(page);
  const s = scene(page);
  await expect(card(page)).toHaveCSS('opacity', '0'); // it waits for the camera
  await expect(s).toHaveAttribute('data-at', 'loc_lykos');
  await expect(s).toHaveAttribute('data-peel', '1');
  await expect(card(page)).toHaveCSS('opacity', '1');
  await expect(card(page)).toContainText('told the surface is still poison');

  await page.getByRole('button', { name: 'Mars', exact: true }).click();
  await expect(card(page)).toHaveCount(0);
  await expect(s).toHaveAttribute('data-peel', '0');
});

test('the cutaway looks as designed', async ({ page }) => {
  // Text is drawn differently on every system, and the baseline was made on a Mac.
  test.skip(process.platform !== 'darwin', 'the baseline is for macOS');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(`/?seed=${String(REVOLT_SEED)}&turn=${String(REVOLT_SEASON)}&stop=loc_lykos&select=loc_lykos`);
  await expect(scene(page)).toHaveAttribute('data-at', 'loc_lykos', { timeout: 45_000 });
  await expect(scene(page)).toHaveAttribute('data-peel', '1');
  await expect(card(page)).toHaveCSS('opacity', '1');
  // Asking for the view from above keeps it: otherwise the place's own scene opens after a few seconds.
  await page.getByRole('button', { name: 'Stand here' }).click();
  await page.getByRole('button', { name: 'From above' }).click();
  await expect(page.getByTestId('place')).toHaveCount(0);
  await page.mouse.move(0, 0);
  await expect(page).toHaveScreenshot('lykos-cutaway.png', { maxDiffPixelRatio: 0.01 });
});
