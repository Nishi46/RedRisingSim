import { expect, test, type Page } from '@playwright/test';
import { morningAfter, saveText, type Side } from '../tests/fixtures/act4';

// Act 4 on the game screen (ticket A4.5; game.md § Act 4 on the game screen), from a save made on the morning after the
// Strike: the war row on the card, the map in the World tab, and the question before the story ends, on a phone and on a
// wide screen.

async function open(page: Page, side: Side) {
  await page.goto('/play');
  await page.evaluate(
    (text) => {
      localStorage.clear();
      localStorage.setItem('rrsim.save.auto', text);
    },
    saveText(morningAfter(side)),
  );
  await page.reload();
  await page.getByRole('button', { name: /^Continue/ }).click();
  await expect(page.getByRole('heading', { name: 'The morning after', level: 1 })).toBeVisible();
}
const noSideScroll = async (page: Page) => {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
};

for (const width of [375, 1440]) {
  test(`act 4: the war row, the map and the end of the story at ${String(width)} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 812 });
    await open(page, 'rising');
    const card = page.getByRole('article', { name: 'The morning after' });
    await expect(card.getByText('With the rising')).toBeVisible();
    const war = card.getByRole('button', {
      name: /^Sons hold \d of 9 · .+ if it ended this season\. Show the war in the World tab$/,
    });
    expect((await war.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    await noSideScroll(page);

    await war.click();
    await expect(page.getByRole('tab', { name: 'World' })).toBeFocused();
    const nine = page.getByRole('list', { name: 'Who holds the nine places' });
    await expect(nine.getByRole('listitem')).toHaveCount(9);
    await expect(nine).toBeInViewport();
    await noSideScroll(page);
    if (width < 768) {
      await page.keyboard.press('Escape');
      await expect(nine).toBeHidden();
      await expect(war).toBeFocused();
    }

    const end = card.getByRole('button', { name: 'Let the story end here, ends the game' });
    await end.click();
    const ask = card.getByRole('group', { name: /^End your story in \w+ \d+\?$/ });
    const playOn = ask.getByRole('button', { name: 'Play on' });
    await expect(playOn).toBeFocused();
    await expect(playOn).toBeInViewport();
    await page.keyboard.press('Escape');
    await expect(ask).toBeHidden();
    await expect(end).toBeFocused();
    await expect(page.getByRole('dialog')).toHaveCount(0);

    await end.click();
    await ask.getByRole('button', { name: 'End it here' }).click();
    await page.getByRole('button', { name: /^Continue/ }).click();
    await expect(page.getByRole('heading', { level: 1, name: /You rose\./ })).toBeVisible();
    await expect(page.getByRole('list', { name: 'Who holds the nine places' })).toHaveCount(0);
  });
}
