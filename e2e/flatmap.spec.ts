import { expect, test } from '@playwright/test';
import { REVOLT_BATTLE, REVOLT_READOUT, REVOLT_SEASON, REVOLT_SEED, REVOLT_SHIPPED } from './moments';

// Chrome with every 3D API switched off, so canvas.getContext('webgl2') returns null.
test.use({ launchOptions: { args: ['--disable-3d-apis'] } });

test('without WebGL the Worlds cell shows the flat map, with the same selection and event rings', async ({
  page,
}, info) => {
  const shot = (name: string) => page.screenshot({ path: info.outputPath(`${name}.png`) });
  await page.goto(`/?seed=${String(REVOLT_SEED)}`);
  const map = page.getByRole('group', { name: 'Flat map of the worlds' });
  await expect(map).toBeVisible();
  expect(await page.evaluate(() => document.createElement('canvas').getContext('webgl2'))).toBeNull();

  // The note says why, and the rest of the shell is unchanged.
  await expect(page.getByText("Flat map: this browser can't draw the 3D view.")).toBeVisible();
  for (const name of ['Lenses', 'Inspector']) await expect(page.getByRole('complementary', { name })).toBeVisible();
  for (const name of ['Chronicle', 'Why did this happen?'])
    await expect(page.getByRole('region', { name })).toBeVisible();
  await expect(page.getByRole('banner', { name: 'Timeline' })).toBeVisible();
  await expect(map.getByRole('button', { name: /, place,/ })).toHaveCount(12);
  await expect(map.getByRole('button', { name: /, standard,/ })).toHaveCount(7);
  await shot('season-0');

  await page.getByRole('slider', { name: 'Season' }).fill(String(REVOLT_SEASON));
  await expect(page.getByTestId('season-readout')).toContainText(REVOLT_READOUT);

  // Augustus, by its banner: two gold rings, and the inspector opens.
  await map.locator('[data-mark="fac_augustus"]').click();
  await expect(map.locator('[data-mark="fac_augustus"] [data-ring="selected"]')).toHaveCount(2);
  await expect(page.getByRole('complementary', { name: 'Inspector' })).toContainText('House Augustus');
  await shot('augustus');

  // The battle at Lykos: dashed rings on exactly what it and its causes ref, while Augustus stays selected in gold.
  await page
    .getByRole('region', { name: 'Chronicle' })
    .getByRole('button', { name: new RegExp(REVOLT_BATTLE) })
    .click();
  await expect(map.locator('[data-ring="event"]')).toHaveCount(4);
  for (const id of ['fac_sons', 'fac_rim', 'loc_lykos', 'loc_rim'])
    await expect(map.locator(`[data-mark="${id}"] [data-ring="event"]`)).toHaveAttribute('stroke-dasharray', '5 4');
  await expect(map.locator('[data-ring="selected"]')).toHaveCount(2);
  await expect(map.locator('[data-mark="fac_augustus"] [data-ring="selected"]')).toHaveCount(2);
  await shot(REVOLT_BATTLE);

  await expect(map.getByText(`He-3 · ${String(REVOLT_SHIPPED)} shipped`)).toBeVisible();

  // Captions stay clear of their marks on the real page, with the real fonts.
  const tooClose = await map.evaluate((root) => {
    const close: string[] = [];
    for (const el of Array.from(root.querySelectorAll<HTMLElement>('[data-caption]:not([data-ghost])'))) {
      const mark = root.querySelector(`[data-mark="${el.dataset['caption'] ?? ''}"]`);
      if (!mark) continue;
      const a = el.getBoundingClientRect();
      for (const ring of Array.from(mark.querySelectorAll('[data-ring], path'))) {
        const b = ring.getBoundingClientRect();
        const gap = Math.max(b.left - a.right, a.left - b.right, b.top - a.bottom, a.top - b.bottom);
        // Half a pixel of rounding.
        if (gap < 5) close.push(`${el.dataset['caption'] ?? ''}: ${String(gap)}`);
      }
    }
    return close;
  });
  expect(tooClose).toEqual([]);

  await page.getByRole('button', { name: 'Cinematic mode' }).click();
  await shot('cinematic');
});
