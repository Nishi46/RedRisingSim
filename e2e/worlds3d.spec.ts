import { expect, test, type Locator, type Page } from '@playwright/test';
import { REVOLT_SEASON, REVOLT_SEED, REVOLT_SHIPPED, RIM_FALL_SEASON, RIM_FALL_SEED } from './moments';

// The 3D Worlds scene on seed 42: Augustus and Bellona are at war at season 10, and later ones
// are in moments.ts.

const scene = (page: Page) => page.getByTestId('worlds-scene');

async function open(page: Page, seed = 42): Promise<Locator> {
  await page.goto(`/?seed=${String(seed)}`);
  await expect(scene(page)).toHaveAttribute('data-ready', 'true', { timeout: 45_000 });
  return scene(page);
}

async function camera(s: Locator): Promise<number[]> {
  return ((await s.getAttribute('data-camera')) ?? '').split(',').map(Number);
}

async function expectSameCamera(s: Locator, before: number[]) {
  const now = await camera(s);
  expect(now).toHaveLength(3);
  now.forEach((n, i) => {
    expect(Math.abs(n - (before[i] ?? NaN))).toBeLessThan(1e-6);
  });
}

const scrub = (page: Page, season: number) =>
  page.getByRole('slider', { name: 'Season', exact: true }).fill(String(season));

test('seasons change heat, arcs and torchships, and never the camera', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const s = await open(page, REVOLT_SEED);
  await expect(s).toHaveAttribute('data-ships', '0');
  await expect(s).toHaveAttribute('data-arcs', '');
  const home = await camera(s);

  await page.getByRole('button', { name: 'Step forward' }).click();
  await expect(s).not.toHaveAttribute('data-ships', '0');
  await scrub(page, REVOLT_SEASON);
  await expect(s).toHaveAttribute('data-arcs', /revolt:.*fac_sons/);
  await expect(s).toHaveAttribute('data-arcs', /war:/);
  await expect(s.getByText(`He-3 · ${REVOLT_SHIPPED.toFixed(1)} shipped`)).toBeVisible();
  await expectSameCamera(s, home);
  await page.screenshot({ path: 'test-results/worlds3d-system.png' });

  await s.getByRole('button', { name: 'Mars, world, 9 places' }).click();
  await expect(s).toHaveAttribute('data-stop', 'mars');
  await expect(s).toHaveAttribute('data-at', 'mars');
  expect(await camera(s)).not.toEqual(home);
  const mars = await camera(s);
  const lykos = s.getByRole('button', { name: /^Lykos, place/ });
  await expect(lykos).toHaveAccessibleName(/unrest \d+, in revolt, held by House Augustus/);
  await expect(page.getByRole('tooltip')).toHaveCount(0); // the pointer hasn't moved since the click
  await page.screenshot({ path: 'test-results/worlds3d-mars.png' });
  await scrub(page, 0);
  await expect(lykos).toHaveAccessibleName('Lykos, place, unrest 40, held by House Augustus');
  await expectSameCamera(s, mars);
  expect(errors).toEqual([]);
});

test('picking a place by its label selects it and goes there', async ({ page }) => {
  const s = await open(page);
  await s.getByRole('button', { name: /^Mars, world/ }).click();
  await expect(s).toHaveAttribute('data-at', 'mars');
  await s.getByRole('button', { name: /^Yorkton, place/ }).click();
  await expect(s).toHaveAttribute('data-stop', 'loc_yorkton');
  await expect(s).toHaveAttribute('data-halos', 'selected:loc_yorkton');
  await expect(page.getByRole('complementary', { name: 'Inspector' })).toContainText('Yorkton');
});

test('clicking a world or a standard in the canvas picks it', async ({ page }) => {
  const s = await open(page);
  const label = await s.getByRole('button', { name: /^Mars, world/ }).boundingBox();
  if (!label) throw new Error('Mars has no label');
  await page.mouse.click(label.x + label.width / 2, label.y - 30); // the disc sits just above its label
  await expect(s).toHaveAttribute('data-at', 'mars');
  const house = await s.getByRole('button', { name: /^House Augustus, standard/ }).boundingBox();
  if (!house) throw new Error('Augustus has no label');
  await page.mouse.click(house.x + house.width / 2, house.y - 40); // the banner rises above the name
  await expect(s).toHaveAttribute('data-halos', 'selected:fac_augustus');
  await expect(s).toHaveAttribute('data-stop', 'mars');
});

test('a house that falls keeps its selection and its gold rings', async ({ page }) => {
  const s = await open(page, RIM_FALL_SEED);
  await scrub(page, RIM_FALL_SEASON);
  await s.getByRole('button', { name: /^The Rim, world/ }).click();
  await expect(s).toHaveAttribute('data-at', 'saturn');
  await s.getByRole('button', { name: /^The Rim .*, standard/ }).click();
  await expect(s).toHaveAttribute('data-halos', 'selected:fac_rim');
  const before = await camera(s);
  await scrub(page, RIM_FALL_SEASON + 1);
  await expect(s.getByRole('button', { name: /^The Rim .*, standard, .*fallen/ })).toBeVisible();
  await expect(s).toHaveAttribute('data-halos', 'selected:fac_rim');
  await expectSameCamera(s, before);
  await page.screenshot({ path: 'test-results/worlds3d-fallen.png' });
});

test('ambient motion stops under reduced motion, and the scene still follows the season', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const s = await open(page);
  await page.getByRole('button', { name: 'Step forward' }).click();
  await expect(s.getByText('He-3 · 123.0 shipped')).toBeVisible();
  const shot = () => s.locator('canvas').screenshot();
  await page.waitForTimeout(500);
  const a = await shot();
  await page.waitForTimeout(700);
  expect((await shot()).equals(a)).toBe(true);
});

test('when the 3D chunk fails to load, the card shows and the chronicle still works', async ({ page }) => {
  await page.route('**/WorldsScene-*.js', (r) => r.abort());
  await page.goto('/');
  await expect(page.getByRole('alert')).toContainText("The worlds didn't load");
  const step = page.getByRole('button', { name: 'Step forward' });
  await step.click();
  await expect(page.getByTestId('season-readout')).toContainText('Summer 737 PCE');
  // Augustus closes Agea to Bellona's He-3 during Spring, so it shows from Summer on
  await expect(page.getByText(/closed Agea to House Bellona's He-3/).first()).toBeVisible();
});
