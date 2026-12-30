import { expect, test, type Page } from '@playwright/test';
import { REVOLT_SEASON, REVOLT_SEED } from './moments';

// Standing in a place (docs/PLACES.md): the scene that opens after the camera arrives over it.

const place = (page: Page) => page.getByTestId('place');
const worlds = (page: Page) => page.getByTestId('worlds-scene');

async function stand(page: Page, url: string) {
  await page.goto(url);
  await expect(place(page)).toHaveAttribute('data-ready', 'true', { timeout: 45_000 });
}
const picture = (page: Page) => place(page).locator('canvas').screenshot();

test('flying to Agea goes down into it, and Esc comes back up', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?seed=42&stop=mars');
  await expect(worlds(page)).toHaveAttribute('data-at', 'mars', { timeout: 45_000 });
  await worlds(page)
    .getByRole('button', { name: /^Agea, place/ })
    .press('Enter');
  await expect(place(page)).toHaveAttribute('data-ready', 'true', { timeout: 45_000 });
  await expect(worlds(page)).toHaveAttribute('inert', '');
  const region = page.getByRole('group', { name: /^Agea\. Held by House Augustus/ });
  await expect(region).toBeFocused();

  await page.keyboard.press('Escape');
  await expect(place(page)).toHaveCount(0);
  await expect(worlds(page)).toHaveAttribute('data-at', 'mars');
  await expect.poll(() => page.evaluate(() => document.activeElement?.getAttribute('data-subject'))).toBe('loc_agea');
  expect(errors).toEqual([]);
});

test('the arrow keys and dragging look around', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); // nothing moves by itself, so a changed picture is the turn
  await stand(page, '/?seed=42&stop=loc_agea');
  await page.mouse.move(0, 0);
  const before = await picture(page);
  expect((await picture(page)).equals(before)).toBe(true);
  await page.locator('.place-region').focus();
  await page.keyboard.press('ArrowLeft');
  await expect.poll(async () => (await picture(page)).equals(before)).toBe(false);
  const turned = await picture(page);
  const box = await place(page).boundingBox();
  if (!box) throw new Error('no picture');
  await page.mouse.move(box.x + 300, box.y + 120);
  await page.mouse.down();
  await page.mouse.move(box.x + 200, box.y + 120, { steps: 4 });
  await page.mouse.up();
  await expect.poll(async () => (await picture(page)).equals(turned)).toBe(false);
  await expect(worlds(page)).toHaveAttribute('data-stop', 'loc_agea'); // the view's own arrow keys stayed out of it
});

test('Lykos in revolt says so, and its buttons open the inspector and the reasons', async ({ page }) => {
  await stand(page, `/?seed=${String(REVOLT_SEED)}&turn=${String(REVOLT_SEASON)}&stop=loc_lykos`);
  await expect(page.getByRole('group', { name: /^Lykos\. Held by House Augustus, in open revolt/ })).toBeVisible();
  await place(page).getByRole('button', { name: 'The people, in revolt' }).click();
  await expect(page.getByRole('complementary', { name: 'Inspector' })).toContainText('Lykos');
  await place(page).getByRole('button', { name: 'House Augustus' }).click();
  await expect(page.getByRole('complementary', { name: 'Inspector' })).toContainText('House Augustus');
});

test('"From above" gives the map view back, and "Stand here" returns', async ({ page }) => {
  await stand(page, '/?seed=42&stop=loc_agea');
  await page.getByRole('button', { name: 'From above' }).click();
  await expect(place(page)).toHaveCount(0);
  await expect(worlds(page)).not.toHaveAttribute('inert', '');
  await page.waitForTimeout(1200); // it stays up once you have asked for it
  await expect(place(page)).toHaveCount(0);
  await page.getByRole('button', { name: 'Stand here' }).click();
  await expect(place(page)).toHaveAttribute('data-ready', 'true');
});

test('a place that will not download leaves the map view working', async ({ page }) => {
  await page.route(/assets\/agea-.*\.js/, (r) => r.abort());
  await page.goto('/?seed=42&stop=loc_agea');
  await expect(worlds(page)).toHaveAttribute('data-at', 'loc_agea', { timeout: 45_000 });
  await expect(page.getByRole('button', { name: /From above|Stand here/ })).toHaveCount(0, { timeout: 15_000 });
  await expect(worlds(page).getByRole('button', { name: /^Agea, place/ })).toBeVisible();
});
