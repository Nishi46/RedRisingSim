import { expect, test, type Page } from '@playwright/test';
import { BOOKS_SEED } from './moments';

// Two worlds of one seed in the viewer (viewer.md § Two worlds).

/** Ten years on, a free world and one that follows the books have surely parted. */
const SEASON = 40;
const panel = (page: Page) => page.getByRole('region', { name: 'Two worlds' });
const open = (page: Page, season = SEASON) =>
  page.goto(`/?seed=${String(BOOKS_SEED)}&turn=${String(season)}&tab=compare`);

test.beforeEach(async ({ page }) => {
  page.on('pageerror', (e) => {
    throw e;
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

test('compare: both worlds stay on the season on the timeline, and can change places', async ({ page }) => {
  await open(page, 0);
  await expect(panel(page)).toContainText('Not parted yet.');
  await open(page);
  await expect(panel(page)).toContainText('Parted in');
  const lykos = panel(page).getByRole('list', { name: 'The map' }).getByRole('listitem').first();
  const before = await lykos.textContent();
  await panel(page).getByRole('button', { name: 'Put the other on screen' }).click();
  await expect(page.getByRole('switch', { name: 'Follow the books' })).toHaveAttribute('aria-checked', 'true');
  await expect(page).toHaveURL(/canon=1/);
  await expect(page).toHaveURL(/tab=compare/);
  await panel(page).getByRole('button', { name: 'Put the other on screen' }).click();
  await expect(lykos).toHaveText(before ?? '');

  await page.getByRole('button', { name: /^The two worlds part/ }).click();
  await expect(panel(page)).toContainText('Parted in');
  await open(page);
  const event = panel(page)
    .getByRole('button', { name: /^(Spring|Summer|Autumn|Winter) \d+/ })
    .last();
  await event.click();
  await expect(event).toHaveAttribute('aria-current', 'true');
  await expect(page.getByRole('list', { name: 'Cause tree' })).toBeVisible();
});

for (const [width, height] of [
  [1440, 900],
  [1024, 768],
  [768, 1024],
  [375, 812],
] as const) {
  test(`compare: fits at ${String(width)} px`, async ({ page }, info) => {
    await page.setViewportSize({ width, height });
    await open(page);
    await expect(panel(page)).toContainText('Parted in');
    const sideways = await panel(page).evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(sideways).toBeLessThanOrEqual(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    const swap = await panel(page).getByRole('button', { name: 'Put the other on screen' }).boundingBox();
    if (width < 1024) expect(swap?.height).toBeGreaterThanOrEqual(44);
    await page.screenshot({ path: info.outputPath(`compare-${String(width)}.png`) });
    await panel(page).getByRole('list', { name: 'The powers' }).scrollIntoViewIfNeeded();
    await page.screenshot({ path: info.outputPath(`compare-${String(width)}-powers.png`) });
  });
}
