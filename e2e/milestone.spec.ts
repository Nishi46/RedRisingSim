import { expect, test, type Page } from '@playwright/test';

// The Living World milestone (ARCHITECTURE.md §17), on a seed no other test uses: run any seed for 300+ seasons, fly
// to any world, ask why about anything, and bend the history. All against the production build.

const SEED = 7;
const scene = (page: Page) => page.getByTestId('worlds-scene');
const readout = (page: Page) => page.getByTestId('season-readout');
const arrivedAt = (page: Page, stop: string) => expect(scene(page)).toHaveAttribute('data-at', stop);
const chronicle = (page: Page) => page.getByRole('region', { name: 'Chronicle', exact: true });
const inspector = (page: Page) => page.getByRole('complementary', { name: 'Inspector' });

test.beforeEach(async ({ page }) => {
  page.on('pageerror', (e) => {
    throw e;
  });
  await page.emulateMedia({ reducedMotion: 'reduce' }); // flights have their own tests
});

test('type a seed, play it past season 300, and the link brings you back', async ({ page }) => {
  await page.goto('/');
  const seed = page.getByRole('textbox', { name: 'Seed' });
  await seed.fill(String(SEED));
  await seed.press('Enter');
  await page.getByRole('slider', { name: 'Season', exact: true }).fill('290');
  await page.getByRole('button', { name: '16×' }).click();
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(readout(page)).toContainText('season 400 / 400');
  await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeVisible(); // it stopped by itself
  await expect(page).toHaveURL(/\?seed=7&turn=400$/);

  await scene(page)
    .getByRole('button', { name: /^Mars, world/ })
    .click();
  await arrivedAt(page, 'mars');
  const first = await chronicle(page).getByRole('listitem').first().textContent();
  await expect(page).toHaveURL(/stop=mars/);
  await page.reload();
  await arrivedAt(page, 'mars');
  await expect(seed).toHaveValue(String(SEED));
  await expect(readout(page)).toContainText('season 400 / 400');
  await expect(chronicle(page).getByRole('listitem').first()).toHaveText(first ?? '');
});

test('every world can be visited, and every house says why it last moved', async ({ page }) => {
  await page.goto(`/?seed=${String(SEED)}&turn=120`);
  for (const [name, stop] of [
    ['The Core', 'earth'],
    ['Luna', 'luna'],
    ['Mars', 'mars'],
    ['The Rim', 'saturn'],
  ] as const) {
    await arrivedAt(page, 'system');
    await scene(page)
      .getByRole('button', { name: new RegExp(`^${name}, world`) })
      .click();
    await arrivedAt(page, stop);
    await page.getByRole('button', { name: 'The system' }).click();
  }
  for (const id of ['sovereign', 'augustus', 'bellona', 'telemanus', 'julii', 'rim', 'sons']) {
    await page.goto(`/?seed=${String(SEED)}&turn=120&select=fac_${id}`);
    await expect(inspector(page)).toContainText('Why its last move');
  }
});

test('a chronicle event shows the chain of causes behind it', async ({ page }) => {
  await page.goto(`/?seed=${String(SEED)}&turn=200`);
  await chronicle(page).getByRole('combobox', { name: 'Event type' }).selectOption({ label: 'Battle' });
  await chronicle(page).getByRole('list', { name: 'Chronicle events' }).getByRole('button').first().click();
  const causes = page.getByRole('list', { name: 'Cause tree' }).getByRole('listitem');
  expect(await causes.count()).toBeGreaterThan(1);
  await expect(page).toHaveURL(/event=we_\d+/);
});

test('an intervention changes the history after it, and a new seed asks before dropping it', async ({ page }) => {
  await page.goto(`/?seed=${String(SEED)}&turn=10&tab=fate`);
  const fate = page.getByRole('region', { name: 'Hand of Fate' });
  await page.getByRole('slider', { name: 'Season', exact: true }).fill('40');
  const before = await chronicle(page).textContent();
  const quota = fate.getByRole('form', { name: /quota/i });
  await quota.getByRole('spinbutton', { name: /season/i }).fill('10');
  await quota.getByRole('spinbutton', { name: /quota/i }).fill('200');
  await quota.getByRole('button', { name: 'Apply' }).click();
  await expect(fate.getByRole('status')).toContainText('history recomputed');
  await expect.poll(() => chronicle(page).textContent()).not.toBe(before);

  await page.getByRole('button', { name: 'New seed' }).click();
  await expect(page.getByRole('alertdialog', { name: 'Discard 1 intervention?' })).toBeVisible();
  await page.getByRole('button', { name: /^Discard, use seed/ }).click(); // and nothing covers it
  await expect(readout(page)).toContainText('season 0 / 400');
});
