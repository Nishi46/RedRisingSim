import { expect, test, type Page } from '@playwright/test';

// Smaller windows (viewer.md § Responsive), on a world with a history: 1024–1439 px has drawers, below that it is one
// column with bottom sheets.

const SIZES = [
  { width: 1280, height: 800 },
  { width: 1024, height: 768 },
  { width: 768, height: 1024 },
  { width: 375, height: 812 },
] as const;

const scene = (page: Page) => page.getByTestId('worlds-scene');
/** The camera has come to rest wherever it was going. */
const settled = (page: Page) =>
  expect
    .poll(
      () => scene(page).evaluate((el) => el.dataset['at'] !== undefined && el.dataset['at'] === el.dataset['stop']),
      {
        timeout: 45_000,
      },
    )
    .toBe(true);
const inspector = (page: Page) => page.getByRole('complementary', { name: 'Inspector' });
const toggle = (page: Page) => page.getByRole('button', { name: 'Lenses and the Society' });

/** Nothing sticks out of the window sideways, and the window itself never scrolls. */
async function expectFits(page: Page) {
  const wide = await page.evaluate(() => {
    const shell = document.querySelector('.shell');
    return {
      page: document.documentElement.scrollWidth - innerWidth,
      shell: shell ? shell.scrollWidth - shell.clientWidth : NaN,
      view: Array.from(document.querySelectorAll('#view > section, aside, header'))
        .filter((el) => el.scrollWidth > el.clientWidth + 1) // a panel's corner bracket reaches 1 px out
        .map((el) => el.getAttribute('aria-label')),
    };
  });
  expect(wide).toEqual({ page: 0, shell: 0, view: [] });
}

/** Controls smaller than 44 px in either direction, but for the timeline's marks: the slider is their large alternative. */
const smallTargets = (page: Page) =>
  page
    .locator('button:not(.scrubber-mark):visible, select:visible, input:not([type=checkbox]):visible')
    .evaluateAll((all) =>
      all
        .map((el) => ({ name: el.getAttribute('aria-label') ?? el.textContent, r: el.getBoundingClientRect() }))
        .filter(({ r }) => r.width < 44 || r.height < 44)
        .map(({ name, r }) => `${name} ${String(r.width)}×${String(r.height)}`),
    );

test.beforeEach(async ({ page }) => {
  page.on('pageerror', (e) => {
    throw e;
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

for (const size of SIZES) {
  const small = size.width < 1024;
  test(`everything works at ${String(size.width)} px`, async ({ page }, info) => {
    test.slow();
    const shot = (name: string) =>
      page.screenshot({ path: info.outputPath(`${String(size.width)}-${name}.png`), animations: 'disabled' });
    const checks = async (name: string) => {
      await page.mouse.move(0, 0);
      await shot(name);
      await expectFits(page);
      if (small) expect(await smallTargets(page)).toEqual([]);
    };
    await page.setViewportSize(size);
    // Bellona's standard stands mid-arc at Mars, so its name label has room at every size. (Augustus' stands at the
    // arc's end under the breadcrumb, where at 375 px its label is a ghost: keyboard-only, as the placer designs.)
    await page.goto('/?seed=42&turn=12&stop=mars');
    await expect(scene(page)).toHaveAttribute('data-at', 'mars', { timeout: 45_000 });
    const cell = await scene(page).boundingBox();
    expect(cell?.width).toBeGreaterThan(size.width * 0.9);
    expect(cell?.height).toBeGreaterThanOrEqual(320);
    await checks('worlds');
    // Everything in the timeline stays inside it.
    const timeline = await page.getByRole('banner', { name: 'Timeline' }).boundingBox();
    const slider = await page.getByRole('slider', { name: 'Season', exact: true }).boundingBox();
    if (!timeline || !slider) throw new Error('no timeline');
    expect(slider.y + slider.height).toBeLessThanOrEqual(timeline.y + timeline.height);

    // The way back and the tabs don't cover each other.
    const crumbs = await page.getByRole('navigation', { name: 'Where you are' }).boundingBox();
    const tabs = await page.getByRole('tablist', { name: 'Views' }).boundingBox();
    if (!crumbs || !tabs) throw new Error('no breadcrumb or tabs');
    expect(tabs.y + tabs.height <= crumbs.y || tabs.x >= crumbs.x + crumbs.width).toBe(true);

    // The inspector: a drawer on the right, or a sheet along the bottom.
    await scene(page)
      .getByRole('button', { name: /^House Bellona, standard/ })
      .click();
    await expect(inspector(page)).toContainText('House Bellona');
    const panel = await inspector(page).boundingBox();
    if (!panel) throw new Error('no inspector');
    if (small) {
      expect(panel).toMatchObject({ x: 0, width: size.width });
      expect(panel.y + panel.height).toBeCloseTo(size.height, 0);
      expect(panel.height).toBeLessThanOrEqual(size.height / 2 + 1);
    } else expect(panel.x + panel.width).toBeCloseTo(size.width - 6, 0);
    await checks('inspector');
    await page.keyboard.press('Escape');
    await expect(inspector(page)).toHaveCount(0);
    await expect(scene(page)).toHaveAttribute('data-stop', 'mars');

    // The rail, from its icon.
    await expect(page.getByRole('complementary', { name: 'Lenses' })).toHaveCount(0);
    await toggle(page).click();
    await page.getByRole('checkbox', { name: 'Wars and revolts' }).uncheck();
    await checks('rail');
    await page.getByRole('button', { name: 'Close the lenses' }).click();
    await expect(toggle(page)).toBeFocused();

    // The other tabs, each clickable.
    for (const name of ['Ledgers', 'The Society', 'Hand of Fate']) {
      await page.getByRole('tab', { name }).click();
      await expect(page.getByRole('region', { name })).toBeVisible();
      await checks(name.toLowerCase().replaceAll(' ', '-'));
    }
    await page.getByRole('tab', { name: 'The Worlds' }).click();

    // An event from the chronicle, and why it happened.
    const row = page.getByRole('list', { name: 'Chronicle events' }).getByRole('button').first();
    await row.click();
    await page.getByRole('list', { name: 'Cause tree' }).scrollIntoViewIfNeeded();
    await expect(inspector(page)).toHaveCount(0);
    await settled(page);
    await page.waitForTimeout(300); // the labels are placed a frame after the camera
    await checks('why');

    // Cinematic mode, with and without its card.
    await page.getByRole('button', { name: 'Cinematic mode' }).click();
    await page.waitForTimeout(500); // and again after the resize
    await checks('cinematic');
  });
}

test('the Lie card clears the buttons at 375 px', async ({ page }, info) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/?seed=42&turn=60&stop=loc_lykos');
  await expect(page.getByTestId('lie-card')).toHaveCSS('opacity', '1', { timeout: 45_000 });
  await page.screenshot({ path: info.outputPath('375-lykos.png') });
  const card = await page.getByTestId('lie-card').boundingBox();
  const home = await page.getByRole('button', { name: 'The system' }).boundingBox();
  if (!card || !home) throw new Error('no card or button');
  expect(card.y + card.height <= home.y || card.x + card.width <= home.x).toBe(true);
  expect(card.x).toBeGreaterThanOrEqual(0);
});
