import { expect, test, type Locator, type Page } from '@playwright/test';

// Getting around the 3D view (ticket 2.8) on seed 42.

const scene = (page: Page) => page.getByTestId('worlds-scene');
const status = (page: Page) => page.getByTestId('stop-status');
const focused = (page: Page) => page.evaluate(() => document.activeElement?.getAttribute('data-subject') ?? null);
const arrivedAt = (page: Page, stop: string) =>
  expect(scene(page)).toHaveAttribute('data-at', stop, { timeout: 15_000 });

async function open(page: Page): Promise<Locator> {
  await page.goto('/');
  await expect(scene(page)).toHaveAttribute('data-ready', 'true', { timeout: 45_000 });
  return scene(page);
}
const camera = async (s: Locator) => ((await s.getAttribute('data-camera')) ?? '').split(',').map(Number);

async function pressUntil(page: Page, key: string, subject: string) {
  for (let i = 0; i < 30 && (await focused(page)) !== subject; i++) await page.keyboard.press(key);
  expect(await focused(page)).toBe(subject);
}

test('System → Mars → Lykos → back, with the keyboard only', async ({ page }) => {
  const s = await open(page);
  await pressUntil(page, 'ArrowRight', 'mars');
  await page.keyboard.press('Enter');
  await expect(status(page)).toHaveText('Mars. 6 places, 5 standards.');
  expect(await s.getAttribute('data-at')).toBeNull(); // it flies, it doesn't cut
  await arrivedAt(page, 'mars');
  await expect.poll(() => focused(page)).toMatch(/^loc_/);

  await pressUntil(page, 'ArrowRight', 'loc_lykos');
  await page.keyboard.press('Enter');
  await expect(status(page)).toHaveText('Lykos. Unrest 40.');
  await arrivedAt(page, 'loc_lykos');
  await expect.poll(() => focused(page)).toBe('loc_lykos');
  await expect(page.getByRole('navigation', { name: 'Where you are' })).toHaveText('Sol›Mars›Lykos');

  await page.keyboard.press('Escape');
  await expect(status(page)).toHaveText('Mars. 6 places, 5 standards.');
  await arrivedAt(page, 'mars');
  await expect.poll(() => focused(page)).toBe('loc_lykos');
  await expect(page.getByRole('tooltip')).toHaveCount(0);

  await page.keyboard.press('Escape');
  await expect(status(page)).toHaveText('The system. 4 worlds, 7 standards.');
  await arrivedAt(page, 'system');
  await expect.poll(() => focused(page)).toBe('mars');
});

test('Esc with the tooltip open only closes it', async ({ page }) => {
  const s = await open(page);
  await s.getByRole('button', { name: /^Mars, world/ }).click();
  await arrivedAt(page, 'mars');
  await s.getByRole('button', { name: /^Yorkton, place/ }).hover();
  await expect(page.getByRole('tooltip')).toHaveText(/^Yorkton: unrest \d+$/);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('tooltip')).toHaveCount(0);
  await expect(s).toHaveAttribute('data-stop', 'mars');
  await page.keyboard.press('Escape');
  await expect(s).toHaveAttribute('data-stop', 'system');
});

test('typing in the chronicle filter or the Hand of Fate does nothing to the view', async ({ page }) => {
  const s = await open(page);
  await s.getByRole('button', { name: /^Mars, world/ }).click();
  await page.getByRole('button', { name: 'Step forward' }).click();
  const search = page.getByRole('searchbox', { name: 'Search the chronicle' });
  await search.click();
  for (const key of ['h', 'f', 'ArrowLeft', 'Escape']) await page.keyboard.press(key);
  await expect(s).toHaveAttribute('data-stop', 'mars');
  await expect(page.getByRole('complementary', { name: 'Lenses' })).toBeVisible();

  await page.getByRole('tab', { name: 'Hand of Fate' }).click();
  await page.locator('#view select, #view input').first().focus();
  for (const key of ['h', 'f', 'Escape']) await page.keyboard.press(key);
  await expect(page.getByRole('complementary', { name: 'Lenses' })).toBeVisible();
  await page.getByRole('tab', { name: 'The Worlds' }).click();
  await expect(s).toHaveAttribute('data-stop', 'mars');
});

test('under reduced motion every move is a cut, and turning it on ends a flight', async ({ page }) => {
  const s = await open(page);
  await s.getByRole('button', { name: /^Mars, world/ }).click();
  await arrivedAt(page, 'mars');
  const there = await camera(s);
  await page.getByRole('button', { name: 'The system' }).click();
  await arrivedAt(page, 'system');

  await s.getByRole('button', { name: /^Mars, world/ }).click();
  expect(await s.getAttribute('data-at')).toBeNull();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(s).toHaveAttribute('data-at', 'mars', { timeout: 1000 });
  await expect.poll(() => camera(s)).toEqual(there);

  // Had it flown, data-at would have gone missing on the way.
  await s.evaluate((el) => {
    new MutationObserver(() => {
      if (!el.hasAttribute('data-at')) el.setAttribute('data-flew', '');
    }).observe(el, { attributes: true, attributeFilter: ['data-at'] });
  });
  await page.mouse.move(0, 0); // off the scene, so no tooltip takes the Esc
  await page.keyboard.press('Escape');
  await arrivedAt(page, 'system');
  expect(await s.getAttribute('data-flew')).toBeNull();
});

test('dragging orbits a world and never clicks it; scrolling zooms; the system stays put', async ({ page }) => {
  const s = await open(page);
  const box = await s.boundingBox();
  if (!box) throw new Error('no scene');
  const [x, y] = [box.x + 60, box.y + box.height - 60]; // empty space, clear of every label
  const drag = async () => {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 120, y + 30, { steps: 6 });
    await page.mouse.up();
  };
  const home = await camera(s);
  await drag();
  expect(await camera(s)).toEqual(home);

  await s.getByRole('button', { name: /^Mars, world/ }).click();
  await arrivedAt(page, 'mars');
  const fitted = await camera(s);
  await drag();
  await expect.poll(() => camera(s)).not.toEqual(fitted);
  await expect(s).toHaveAttribute('data-stop', 'mars');
  await expect(s).toHaveAttribute('data-halos', '');
  await page.waitForTimeout(1500); // the damping runs out
  const turned = await camera(s);
  await page.mouse.wheel(0, 300);
  await expect.poll(() => camera(s)).not.toEqual(turned);
});

test('cinematic mode floats the inspector, and small windows get 44 px targets', async ({ page }) => {
  const s = await open(page);
  await s.getByRole('button', { name: /^Mars, world/ }).click();
  await arrivedAt(page, 'mars');
  await page.keyboard.press('f');
  await expect(page.getByRole('complementary', { name: 'Lenses' })).toHaveCount(0);
  await s.getByRole('button', { name: /^House Augustus, standard/ }).click();
  await expect(page.getByRole('complementary', { name: 'Inspector' })).toContainText('House Augustus');
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'test-results/nav-cinematic.png' });

  await page.setViewportSize({ width: 1000, height: 800 });
  const small = await page.locator('#view button:visible').evaluateAll((all) =>
    all
      .map((el) => ({ name: el.getAttribute('aria-label') ?? el.textContent, r: el.getBoundingClientRect() }))
      .filter(({ r }) => r.width < 44 || r.height < 44)
      .map(({ name }) => name),
  );
  expect(small).toEqual([]);
});
