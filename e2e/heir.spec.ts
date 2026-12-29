import { expect, test, type Page } from '@playwright/test';
import { events } from '../src/content/events';
import { TREASON_FLAG } from '../src/sim/constants';
import type { GameState } from '../src/sim/types';
import { heirGame, heirSave } from '../tests/fixtures/heir';

// Playing as a Gold (game.md § A Gold of a small house addendum): the form, a game's panels, its end and the viewer, on a
// phone and on a wide screen, and that nothing calls this player a Red.

const RED = /born Red|clan|the mines|’s face|original Red|Carved/i;
const SIZES = [
  [1440, 900],
  [1024, 768],
  [375, 812],
] as const;
const LONG = 'Maximiliana-Theodora-Aurelia-Septimia';

/** Two tests play from the first card, so they wait for the heir's own cards (ticket G.3) to be in the content. */
const PLAYABLE = events.some(
  (e) =>
    e.act === 1 &&
    e.conditions?.some((c) => (c.k === 'playing' && c.npc === 'npc_heir') || (c.k === 'born' && c.color === 'gold')),
);

const noSideScroll = async (page: Page) => {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
};
const choose = async (page: Page, name?: string) => {
  await page.goto('/play');
  await page.getByRole('button', { name: 'New game' }).click();
  await page.getByRole('radio', { name: 'A Gold of a small house' }).check();
  if (name !== undefined) await page.getByRole('textbox', { name: /^First name/ }).fill(name);
  await page.getByRole('textbox', { name: 'Seed' }).fill('42');
};
const load = async (page: Page, state: GameState) => {
  await page.goto('/play');
  await page.evaluate((text) => {
    localStorage.setItem('rrsim.save.auto', text);
  }, heirSave(state));
  await page.reload();
};
const you = async (page: Page, width: number) => {
  if (width < 768) await page.getByRole('navigation', { name: 'Screens' }).getByRole('button', { name: 'You' }).click();
  else if (width < 1024) await page.locator('#game-status-strip').click();
  return page.getByLabel('You', { exact: true }).first();
};
const people = async (page: Page, width: number) => {
  if (width < 768)
    await page.getByRole('navigation', { name: 'Screens' }).getByRole('button', { name: 'People' }).click();
  else {
    if (width < 1280) await page.locator('#game-tabs-button').click();
    await page.getByRole('tab', { name: /^People/ }).click();
  }
  return page.getByRole('region', { name: 'Family' });
};

test.beforeEach(({ page }) => {
  page.on('pageerror', (e) => {
    throw e;
  });
});

for (const [width, height] of [...SIZES, [1440, 1080]] as const) {
  test(`heir: the form at ${String(width)} × ${String(height)}`, async ({ page }, info) => {
    await page.setViewportSize({ width, height });
    await choose(page, 'Portia');
    const name = page.getByRole('textbox', { name: 'First name (your house’s is added), or blank' });
    await expect(name).toHaveValue('Portia');
    expect((await page.locator('label[for="game-new-name"]').boundingBox())?.height).toBeLessThanOrEqual(16);
    await page.getByRole('textbox', { name: 'Seed' }).fill('x');
    await page.getByRole('textbox', { name: 'Seed' }).press('Enter');
    await expect(page.getByRole('alert')).toBeVisible();
    // Wide and tall enough: everything shows without scrolling the panel, the error too.
    if (width === 1440) {
      const hidden = await page.locator('.game-title-panel').evaluate((el) => el.scrollHeight - el.clientHeight);
      expect(hidden).toBeLessThanOrEqual(1); // the browser rounds its fractional height up
      for (const b of ['Start', 'Cancel'])
        await expect(page.getByRole('button', { name: b })).toBeInViewport({ ratio: 1 });
    }
    await noSideScroll(page);
    await page.screenshot({ path: info.outputPath('form.png') });
  });
}

test('heir: the arrow keys go round the three, and Tab enters the group once', async ({ page }) => {
  await page.goto('/play');
  await page.getByRole('button', { name: 'New game' }).click();
  await expect(page.getByRole('radio', { name: 'An original Red of Lykos' })).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await expect(page.getByRole('radio', { name: 'A Gold of a small house' })).toBeChecked();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('textbox', { name: /^First name/ })).toBeFocused();
});

for (const [width, height] of SIZES) {
  test(`heir: a guilty game with a long name at ${String(width)} px`, async ({ page }, info) => {
    await page.setViewportSize({ width, height });
    await load(
      page,
      heirGame((d) => {
        d.flags[TREASON_FLAG] = true;
        if (d.player) d.player.exposure = 8;
        const parent = d.npcs.npc_heir_parent;
        if (parent) parent.alive = false;
      }, LONG),
    );
    await noSideScroll(page);
    const resume = page.getByRole('button', { name: /^Continue/ });
    await expect(resume).toContainText(/ au \w+, a Gold of a small house · autosaved/);
    await page.screenshot({ path: info.outputPath('title.png') });
    await resume.click();
    await expect(page.locator('.game-surface')).toHaveAttribute('data-surface', 'court');
    await expect(page.getByText('The house wakes…')).toBeVisible();
    if (width < 1024) {
      const strip = page.locator('#game-status-strip');
      const caret = await page.locator('.game-strip-caret').boundingBox();
      expect((caret?.x ?? 999) + (caret?.width ?? 0)).toBeLessThanOrEqual(width - 16);
      await expect(strip).toContainText('Morale');
    }
    await page.screenshot({ path: info.outputPath('card.png') });
    const panel = await you(page, width);
    await expect(panel).toContainText(/Gold · House \w+/);
    await expect(panel).toContainText('guilty of treason, a secret');
    await expect(panel.getByRole('img', { name: 'Exposure 8 of 100' })).toBeVisible();
    await expect(panel).not.toContainText(RED);
    await noSideScroll(page);
    await page.screenshot({ path: info.outputPath('you.png') });
    if (width < 768) await page.keyboard.press('Escape');
    const family = await people(page, width);
    for (const role of ['your parent', 'your younger sibling', 'your nurse']) await expect(family).toContainText(role);
    await expect(page.locator('#game-side')).not.toContainText(RED);
    await noSideScroll(page);
    await page.screenshot({ path: info.outputPath('people.png') });
  });

  test(`heir: the end screen at ${String(width)} px`, async ({ page }, info) => {
    await page.setViewportSize({ width, height });
    await load(
      page,
      heirGame((d) => {
        d.status = 'exposed';
        d.flags[TREASON_FLAG] = true;
        if (d.player) d.player.exposure = 100;
        for (const id of ['npc_heir_parent', 'npc_heir_sibling', 'npc_heir_nurse'] as const) {
          const n = d.npcs[id];
          if (n) n.alive = false;
        }
      }, LONG),
    );
    await page.getByRole('button', { name: /^Continue/ }).click();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('You were named a traitor.');
    const run = page.getByRole('region', { name: 'Your run' });
    await expect(run).toContainText('Agea');
    await expect(run).toContainText('none alive at the end');
    await expect(page.locator('.game-cardcol')).not.toContainText(RED);
    await noSideScroll(page);
    await page.screenshot({ path: info.outputPath('end.png') });
  });
}

for (const [width, height] of SIZES) {
  test(`heir: the end of the war at ${String(width)} px`, async ({ page }, info) => {
    await page.setViewportSize({ width, height });
    await load(
      page,
      heirGame((d) => {
        d.act = 4;
        d.turn = 50;
        d.status = 'won';
        Object.assign(d.flags, {
          [TREASON_FLAG]: true,
          unmasked: true,
          'a3.ending': 'rising',
          'a4.side': 'rising',
          'a4.ending': 'truce',
          'a4.fate': 'won',
          'h4.ending': 'traitor',
        });
        for (const id of ['loc_lykos', 'loc_yorkton', 'loc_elysium'] as const) {
          const l = d.world.locations[id];
          if (l) l.controller = 'fac_sons';
        }
      }, LONG),
    );
    await page.getByRole('button', { name: /^Continue/ }).click();
    const h = page.getByRole('heading', { level: 1 });
    await expect(h).toContainText('You won a border.');
    await expect(h).toContainText('Elysium, Lykos and Yorkton');
    await expect(h).toContainText('Your own people have not forgiven you.');
    await expect(page.locator('.game-cardcol')).not.toContainText(RED);
    await noSideScroll(page);
    await page.screenshot({ path: info.outputPath('war-end.png') });
  });
}

for (const [width, height] of SIZES) {
  test(`heir: a new game through the form at ${String(width)} px`, async ({ page }, info) => {
    test.skip(!PLAYABLE, 'the heir’s Act 1 cards are not in the content yet');
    await page.setViewportSize({ width, height });
    await choose(page, 'Portia');
    await page.getByRole('button', { name: 'Start' }).click();
    await expect(page.locator('h1[tabindex="-1"]').first()).toBeFocused();
    await page.screenshot({ path: info.outputPath('card.png') });
    const panel = await you(page, width);
    await expect(panel).toContainText(/Portia au \w+/);
    await expect(panel).toContainText('at Agea');
    await expect(panel).not.toContainText(RED);
    await expect(panel).not.toContainText('Exposure');
    await page.screenshot({ path: info.outputPath('you.png') });
    if (width < 768) await page.keyboard.press('Escape');
    await expect((await people(page, width)).getByRole('listitem')).toHaveCount(3);
    await page.screenshot({ path: info.outputPath('people.png') });
  });
}

test('heir: the viewer opens the saved game', async ({ page }) => {
  test.skip(!PLAYABLE, 'the heir’s Act 1 cards are not in the content yet');
  await choose(page, 'Portia');
  await page.getByRole('button', { name: 'Start' }).click();
  for (let i = 0; i < 3; i++) {
    await page.locator('button.game-choice:not([aria-disabled="true"])').first().click();
    await page.getByRole('button', { name: /Continue/ }).click();
  }
  await page.goto('/?run=auto');
  const strip = page.getByRole('region', { name: 'Your game' });
  await expect(strip).toContainText('Your story is marked YOU');
  await strip.getByRole('button', { name: 'See it without you' }).click();
  await expect(strip).toBeHidden();
});
