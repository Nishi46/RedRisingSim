import { expect, test } from '@playwright/test';

// The crash banner in the real build. Every roll the engine makes goes through Math.imul, so breaking that breaks it.

test.use({ permissions: ['clipboard-read', 'clipboard-write'] });

for (const width of [1440, 375]) {
  test(`a crash stops playback and offers a repro and a way back at ${String(width)} px`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 812 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/?seed=42&turn=8');
    await expect(page.getByTestId('worlds-scene')).toHaveAttribute('data-at', 'system', { timeout: 45_000 });
    await page.evaluate(() => {
      Math.imul = () => {
        throw new Error('broken on purpose');
      };
    });
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    const banner = page.getByRole('alert');
    await expect(banner).toContainText('The world crashed at season 8 (seed 42)');
    await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeVisible(); // it stopped
    const timeline = await page.getByRole('banner', { name: 'Timeline' }).boundingBox();
    const slider = await page.getByRole('slider', { name: 'Season', exact: true }).boundingBox();
    if (!timeline || !slider) throw new Error('no timeline');
    expect(slider.y + slider.height).toBeLessThanOrEqual(timeline.y + timeline.height); // the banner didn't squash it
    await page.screenshot({ path: info.outputPath(`${String(width)}-crash.png`) });

    await banner.getByRole('button', { name: 'Copy repro' }).click();
    await expect(banner).toContainText('Copied.');
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(JSON.parse(copied)).toEqual({ seed: 42, season: 8, interventions: [], error: 'broken on purpose' });

    await page.getByRole('button', { name: 'Cinematic mode' }).click();
    await expect(banner).toBeInViewport({ ratio: 1 });
    await page.waitForTimeout(500); // the labels follow the resize
    await page.screenshot({ path: info.outputPath(`${String(width)}-crash-cinematic.png`) });
    await banner.getByRole('button', { name: 'Go back one season' }).click();
    await expect(banner).toHaveCount(0);
    await expect(page.getByTestId('season-readout')).toContainText('season 7 /');
  });
}
