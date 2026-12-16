import { expect, test } from '@playwright/test';

// The flat map in smaller windows. Its own file, because switching 3D off needs its own browser.
test.use({ launchOptions: { args: ['--disable-3d-apis'] } });

for (const width of [1280, 1024, 768, 375]) {
  test(`the flat map and its note fit a ${String(width)} px window`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 812 });
    await page.goto('/?seed=42&turn=60&stop=mars');
    await expect(page.getByRole('group', { name: 'Flat map of the worlds' })).toBeVisible();
    await page.screenshot({ path: info.outputPath(`${String(width)}.png`) });
    const note = await page.getByText('Flat map: this browser').boundingBox();
    const crumbs = await page.getByRole('navigation', { name: 'Where you are' }).boundingBox();
    const tabs = await page.getByRole('tablist', { name: 'Views' }).boundingBox();
    if (!note || !crumbs || !tabs) throw new Error('no note, breadcrumb or tabs');
    for (const other of [crumbs, tabs]) {
      const apart =
        note.y >= other.y + other.height || note.x >= other.x + other.width || note.x + note.width <= other.x;
      expect(apart).toBe(true);
    }
    expect(note.x).toBeGreaterThanOrEqual(0);
    expect(note.x + note.width).toBeLessThanOrEqual(width);
  });
}
