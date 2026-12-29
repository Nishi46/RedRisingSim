import { expect, test, type Page } from '@playwright/test';
import { BOOKS_LANDED_BY, BOOKS_SEED } from './moments';

// Canon mode in the viewer (viewer.md § The books): the switch, the list of beats, and the link.

const list = (page: Page) => page.getByRole('region', { name: 'The books so far' });
const rows = (page: Page) => list(page).getByRole('listitem');
const toggle = (page: Page) => page.getByRole('switch', { name: 'Follow the books' });
const readout = (page: Page) => page.getByTestId('season-readout');
const landed = (page: Page) => list(page).locator('li[data-status=happened]');

test.beforeEach(async ({ page }) => {
  page.on('pageerror', (e) => {
    throw e;
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

test('books: the switch makes a world where a beat lands, and its link brings the same world back', async ({
  page,
}) => {
  await page.goto(`/?seed=${String(BOOKS_SEED)}&tab=books`);
  await expect(toggle(page)).toHaveAttribute('aria-checked', 'false');
  await expect(list(page)).toContainText("This world isn't following the books.");

  await toggle(page).focus();
  await page.keyboard.press('Space');
  await expect(toggle(page)).toHaveAttribute('aria-checked', 'true');
  await expect(toggle(page)).toBeFocused();
  await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeVisible(); // Space didn't play it
  await expect(list(page)).toContainText('This world follows the books.');
  await expect(page.getByRole('textbox', { name: 'Seed' })).toHaveValue(String(BOOKS_SEED));
  await expect(rows(page).filter({ hasText: 'Still to come' })).toHaveCount(await rows(page).count());

  const step = page.getByRole('button', { name: 'Step forward' });
  for (let season = 0; season < BOOKS_LANDED_BY && (await landed(page).count()) === 0; season++) {
    await step.click();
    await expect(readout(page)).toContainText(`season ${String(season + 1)} /`);
  }
  const event = landed(page).first().getByRole('button').first();
  await event.click();
  await expect(event).toHaveAttribute('aria-current', 'true');
  await expect(page.getByRole('list', { name: 'Cause tree' }).getByRole('button').first()).toBeVisible();

  await expect(page).toHaveURL(/[?&]canon=1(&|$)/);
  await expect(page).toHaveURL(/[?&]event=/);
  const before = { rows: await rows(page).allTextContents(), season: await readout(page).textContent() };
  await page.reload();
  await expect(toggle(page)).toHaveAttribute('aria-checked', 'true');
  await expect(readout(page)).toHaveText(before.season ?? '');
  expect(await rows(page).allTextContents()).toEqual(before.rows);

  // And off again: the free world of the same seed, on the same season.
  await toggle(page).click();
  await expect(list(page)).toContainText("This world isn't following the books.");
  await expect(readout(page)).toHaveText(before.season ?? '');
  await expect(landed(page)).toHaveCount(0);
  await expect(page).not.toHaveURL(/canon=/);
});

for (const width of [1440, 1024, 768, 375]) {
  test(`books: the question about interventions fits at ${String(width)} px`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`/?seed=${String(BOOKS_SEED)}&tab=fate`);
    const quota = page.getByRole('form', { name: /quota/i });
    await quota.getByRole('spinbutton', { name: /quota/i }).fill('90');
    await quota.getByRole('button', { name: 'Apply' }).click();
    await toggle(page).click();
    const ask = page.getByRole('alertdialog', { name: 'Discard 1 intervention?' });
    await expect(ask).toBeInViewport({ ratio: 1 });
    await expect(toggle(page)).toHaveAttribute('aria-checked', 'false');
    await page.screenshot({ path: info.outputPath(`${String(width)}-ask.png`) });
    await ask.getByRole('button', { name: 'Discard, follow the books' }).click();
    await expect(toggle(page)).toHaveAttribute('aria-checked', 'true');
    await expect(toggle(page)).toBeFocused();
  });

  test(`books: the list and the switch fit at ${String(width)} px`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: width < 1024 ? 900 : 800 });
    await page.goto(`/?seed=${String(BOOKS_SEED)}&turn=${String(BOOKS_LANDED_BY)}&canon=1&tab=books`);
    await expect(landed(page).first()).toBeVisible();
    await page.screenshot({ path: info.outputPath(`${String(width)}-books.png`) });

    const wide = await page.evaluate(() => {
      const over = (el: Element | null) => (el ? el.scrollWidth - el.clientWidth : NaN);
      return {
        page: document.documentElement.scrollWidth - innerWidth,
        shell: over(document.querySelector('.shell')),
        list: over(document.querySelector('#books')),
        tabs: Array.from(document.querySelectorAll('[role=tab]'), over).filter((n) => n > 0),
      };
    });
    expect(wide).toEqual({ page: 0, shell: 0, list: 0, tabs: [] });
    // Scrolled rows never pass under the tabs, which lie over the view from 1024 px.
    const area = await list(page).boundingBox();
    const row = await page.getByRole('tablist', { name: 'Views' }).boundingBox();
    expect(area?.y).toBeGreaterThanOrEqual((row?.y ?? NaN) + (row?.height ?? NaN) - 1);
    // The switch stays inside the timeline, and the last tab inside the window.
    const bar = await page.getByRole('banner', { name: 'Timeline' }).boundingBox();
    const flip = await toggle(page).boundingBox();
    const tab = await page.getByRole('tab', { name: 'Books' }).boundingBox();
    if (!bar || !flip || !tab) throw new Error('not drawn');
    expect(flip.y).toBeGreaterThanOrEqual(bar.y);
    expect(flip.y + flip.height).toBeLessThanOrEqual(bar.y + bar.height);
    expect(tab.x + tab.width).toBeLessThanOrEqual(width);

    const event = landed(page).first().getByRole('button').first();
    if (width >= 1024) {
      await event.click();
      await expect(event).toBeFocused();
      return;
    }
    for (const el of [flip, tab, await event.boundingBox()]) expect(el?.height).toBeGreaterThanOrEqual(44);
    await event.click();
    const why = page.getByRole('heading', { name: 'Why did this happen?' });
    await expect(why).toBeFocused();
    await expect(why).toBeInViewport();
    await page.screenshot({ path: info.outputPath(`${String(width)}-why.png`) });
    await page.getByRole('button', { name: 'Back to the books' }).click();
    await expect(event).toBeFocused();
    await expect(event).toBeInViewport();
  });
}

test('books: the tabs clear a long breadcrumb at 1440 px', async ({ page }) => {
  await page.goto(`/?seed=${String(BOOKS_SEED)}&stop=loc_institute`);
  await expect(page.getByTestId('worlds-scene')).toHaveAttribute('data-at', 'loc_institute', { timeout: 45_000 });
  const crumbs = await page.getByRole('navigation', { name: 'Where you are' }).boundingBox();
  const tabs = await page.getByRole('tablist', { name: 'Views' }).boundingBox();
  if (!crumbs || !tabs) throw new Error('no breadcrumb or tabs');
  // As wide as the longest crumb, "Sol › War declared · 2 worlds" (about 290 px).
  expect(tabs.x - crumbs.x).toBeGreaterThanOrEqual(Math.max(290, crumbs.width));
});
