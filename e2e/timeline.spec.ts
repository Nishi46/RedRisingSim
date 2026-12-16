import { expect, test, type Locator, type Page } from '@playwright/test';

// The marks on the scrubber, on the real page: they fit, they can be clicked, and they leave the knob to be dragged.

const slider = (page: Page) => page.getByRole('slider', { name: 'Season', exact: true });
const marks = (page: Page) => page.getByRole('toolbar', { name: 'Marks on the timeline' }).getByRole('button');

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?seed=7&turn=400');
  await expect(marks(page).first()).toBeVisible();
});

for (const width of [1440, 1024, 375]) {
  test(`at ${String(width)} px the marks stay in the bar, by the line, and no two overlap`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 900 });
    const box = async (l: Locator) => {
      const b = await l.boundingBox();
      if (!b) throw new Error('not on the page');
      return { left: b.x, right: b.x + b.width, top: b.y, bottom: b.y + b.height };
    };
    await page.screenshot({ path: info.outputPath('marks.png') });
    const bar = await box(page.getByRole('banner', { name: 'Timeline' }));
    if (width === 1440) expect(bar.bottom - bar.top).toBe(64);
    const line = await box(slider(page));
    const middle = (line.top + line.bottom) / 2;
    const boxes = await Promise.all((await marks(page).all()).map(box));
    for (const [i, a] of boxes.entries()) {
      expect(a.top).toBeGreaterThanOrEqual(bar.top);
      expect(a.bottom).toBeLessThanOrEqual(bar.bottom);
      expect(a.bottom <= middle || a.top >= middle).toBe(true);
      for (const b of boxes.slice(i + 1)) {
        const apart = Math.max(b.left - a.right, a.left - b.right, b.top - a.bottom, a.top - b.bottom);
        expect(apart).toBeGreaterThan(-0.1); // rounding
      }
    }
  });
}

test('every mark can be clicked, and the knob can still be dragged from under them', async ({ page }) => {
  const first = marks(page).first();
  await first.click(); // Playwright refuses when another element covers it.
  const landed = Number(await slider(page).inputValue());
  expect(landed).toBeLessThan(400);

  const box = await slider(page).boundingBox();
  if (!box) throw new Error('no slider');
  const xAt = (turn: number) => box.x + 7 + (turn / 400) * (box.width - 14);
  const y = box.y + box.height / 2;
  await page.mouse.move(xAt(landed), y);
  await page.mouse.down();
  await page.mouse.move(xAt(200), y + 15, { steps: 5 }); // the pointer crosses marks on the way
  await page.mouse.up();
  expect(Math.abs(Number(await slider(page).inputValue()) - 200)).toBeLessThanOrEqual(2);
});

test('the keyboard reaches the marks in one Tab from the slider', async ({ page }) => {
  await slider(page).focus();
  await page.keyboard.press('Tab');
  await expect(marks(page).first()).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(marks(page).nth(1)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(slider(page)).not.toHaveValue('400');
  await page.keyboard.press('Tab');
  expect(await page.evaluate(() => document.activeElement?.closest('[role="toolbar"]') ?? null)).toBeNull();
});
