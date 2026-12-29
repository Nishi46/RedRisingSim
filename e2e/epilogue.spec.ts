import { expect, test, type Page } from '@playwright/test';
import { saveText } from '../tests/fixtures/act4';
import { firstYear, lastPage } from '../tests/fixtures/years';
import type { GameState } from '../src/sim';

// The years after the war (ticket E.5; game.md § The years after the war addendum), from saves made on the first card
// and after the last page, at the three widths. The cards' own words may change; the flags and the ending choice don't.

async function open(page: Page, state: GameState) {
  page.on('pageerror', (e) => {
    throw e;
  });
  await page.goto('/play');
  await page.evaluate((text) => {
    localStorage.clear();
    localStorage.setItem('rrsim.save.auto', text);
  }, saveText(state));
  await page.reload();
  await page.getByRole('button', { name: /^Continue/ }).click();
}
const noSideScroll = async (page: Page) => {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
};
/** The years stand on one line of the top bar, inside the window. */
const barFits = async (page: Page, width: number, long: string, short: string) => {
  const said = page.locator(width < 768 ? '.game-brand-season' : '.game-readout-main');
  await expect(said).toContainText(width < 1024 ? short : long, { ignoreCase: true });
  expect((await said.boundingBox())?.height).toBeLessThanOrEqual(20);
};

for (const [width, height] of [
  [375, 812],
  [768, 1024],
  [1024, 768],
  [1440, 900],
] as const) {
  test(`epilogue: a card, its question, the years that pass, and Mars at ${String(width)} px`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height });
    const shot = (name: string) =>
      page.screenshot({ animations: 'disabled', path: info.outputPath(`${String(width)}-${name}.png`) });
    await open(page, firstYear('signed'));
    await barFits(page, width, 'After the war', 'after the war');
    await expect(page.locator('.game-warrow')).toHaveCount(0);
    await noSideScroll(page);
    await shot('card');

    const end = page.getByRole('button', { name: 'Let the story end here, ends the game' });
    expect((await end.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    await end.click();
    const ask = page.getByRole('group', { name: /^End your story in \w+ \d+\?$/ });
    const playOn = ask.getByRole('button', { name: 'Play on' });
    await expect(playOn).toBeFocused();
    await expect(playOn).toBeInViewport();
    await noSideScroll(page);
    await shot('question');
    await page.keyboard.press('Escape');
    await expect(end).toBeFocused();

    await page.locator('button.game-choice:not([aria-disabled="true"])').first().click();
    await expect(page.getByRole('heading', { level: 2, name: 'Two years pass.' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
    await barFits(page, width, '2 years after the war', '2 years on');
    await noSideScroll(page);
    await shot('result');
    await page.getByRole('button', { name: /^Continue/ }).click();

    if (width < 768) await page.getByRole('button', { name: 'World', exact: true }).click();
    else if (width < 1280) await page.getByRole('button', { name: /^Tabs/ }).click();
    await expect(page.getByRole('heading', { name: 'Mars after the war' })).toBeVisible();
    await expect(page.getByRole('list', { name: 'Who holds the nine places' }).getByRole('listitem')).toHaveCount(9);
    await noSideScroll(page);
    await shot('world');
  });

  test(`epilogue: the end after the last page at ${String(width)} px`, async ({ page }, info) => {
    await page.setViewportSize({ width, height });
    await open(page, lastPage('border'));
    await expect(page.getByRole('heading', { level: 1, name: /^You won a border\./ })).toBeVisible();
    await barFits(page, width, '10 years after the war', '10 years on');
    await expect(page.getByRole('heading', { level: 2, name: 'Ten years later' })).toBeVisible();
    await noSideScroll(page);
    await page.screenshot({ animations: 'disabled', path: info.outputPath(`${String(width)}-end.png`) });
    const years = page.getByRole('heading', { level: 3, name: 'The years after' });
    await years.scrollIntoViewIfNeeded();
    await expect(page.getByText('you told it as it was')).toBeVisible();
    await page.screenshot({ animations: 'disabled', path: info.outputPath(`${String(width)}-years.png`) });
  });
}

test('epilogue: stopping at once on a phone gives the end screen of before, and so does dying', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await open(page, firstYear('signed'));
  await page.getByRole('button', { name: /^Let the story end here/ }).click();
  await page.getByRole('button', { name: 'End it here' }).click();
  await page.getByRole('button', { name: /^Continue/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: /^You signed the truce\./ })).toBeVisible();
  await expect(page.getByText('The years after')).toHaveCount(0);
  await page.goto('about:blank');
  await open(page, firstYear('died'));
  await expect(page.locator('#game-status-strip')).toContainText('Dead');
  await page.screenshot({ animations: 'disabled', path: info.outputPath('375-dead.png') });
  await page.locator('button.game-choice').first().click();
  await page.getByRole('button', { name: /^Continue/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: /^You died\./ })).toBeVisible();
  await expect(page.getByText('The years after')).toHaveCount(0);
});
