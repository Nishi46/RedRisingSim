// @vitest-environment jsdom
// The years after the war on the game screen (ticket E.5; game.md § The years after the war addendum), over the real
// store, cards and world. The cards' own words may change, so only their flags and the ending choice are relied on.
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { canonContent, darrow, lykosRed } from '../../../src/content';
import type { GameState } from '../../../src/sim';
import { DOOR_FLAG, HOME_FLAG } from '../../../src/sim/constants';
import { createGameStore } from '../../../src/store/gameStore';
import { slotKey, type SaveStorage } from '../../../src/store/save';
import { GameScreen } from '../../../src/ui/game/GameScreen';
import { GameStoreProvider } from '../../../src/ui/game/GameStoreContext';
import { ResultView, type ResultViewProps } from '../../../src/ui/game/ResultView';
import { SideTabs } from '../../../src/ui/game/side/SideTabs';
import { WarSection } from '../../../src/ui/game/side/WarSection';
import { timePasses, yearsAfterWar, yearsOn } from '../../../src/ui/game/format';
import { slotLine } from '../../../src/ui/game/saveCopy';
import { registry, saveText } from '../../fixtures/act4';
import { CLOSING, firstYear, lastBattle, lastPage, seized, WARS } from '../../fixtures/years';
import { AUGUSTUS, SONS, tragedyResult, warOn } from './views';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function play(state: GameState) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('reduced-motion'),
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
  const slots = new Map([[slotKey('auto'), saveText(state)]]);
  const storage: SaveStorage = {
    getItem: (k) => slots.get(k) ?? null,
    setItem: (k, v) => void slots.set(k, v),
    removeItem: (k) => void slots.delete(k),
  };
  const store = createGameStore({
    content: canonContent,
    events: registry,
    player: lykosRed,
    others: [darrow],
    storage,
  });
  expect(store.getState().load('auto')).toBe(true);
  render(
    <GameStoreProvider store={store}>
      <GameScreen side={<SideTabs />} />
    </GameStoreProvider>,
  );
  return store;
}
const text = (el: Element | null | undefined) => el?.textContent.replace(/\s+/g, ' ').trim() ?? '';
const choices = () => screen.getAllByRole('button').filter((b) => b.classList.contains('game-choice'));
const take = (label: RegExp) => {
  const found = choices().find(
    (b) => label.test(text(b.querySelector('.game-choice-label'))) && b.getAttribute('aria-disabled') === null,
  );
  if (!found) throw new Error(`no choice ${String(label)}`);
  fireEvent.click(found);
};
const goOn = () => {
  fireEvent.click(screen.getByRole('button', { name: /^Continue/ }));
};
const bar = () => text(screen.getByTestId('game-season'));
const surface = () => document.querySelector('.game-surface')?.getAttribute('data-surface');
const you = () => text(document.querySelector('.game-you'));
const heading = () => text(screen.getByRole('heading', { level: 1 }));
const row = (label: string) => text(screen.queryByText(label)?.nextElementSibling);

it('words the time', () => {
  expect([1, 3, 4, 8, 48].map(timePasses)).toEqual([
    'A season passes.',
    'Three seasons pass.',
    'A year passes.',
    'Two years pass.',
    '12 years pass.',
  ]);
  expect([0, 1, 10].map(yearsAfterWar)).toEqual(['After the war', '1 year after the war', '10 years after the war']);
  expect([0, 1, 10].map(yearsOn)).toEqual(['after the war', '1 year on', '10 years on']);
  const save = {
    season: 'Winter 752',
    name: 'Doran',
    npc: null,
    canon: false,
    savedAt: '',
    status: 'playing',
  } as const;
  expect(slotLine({ ...save, act: 5 })).toBe('Winter 752 · Doran · After the war');
  expect(slotLine({ ...save, act: 4 })).toBe('Winter 752 · Doran · Act IV');
});

describe('the cards', () => {
  it('the war’s last result is still Act 4’s, and the years start with the next card', () => {
    play(lastBattle('signed'));
    take(WARS.signed[2]);
    expect(bar()).toContain('Act IV');
    expect(document.querySelector('.game-warrow')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'The war for Mars' })).toBeTruthy();
    expect(you()).toContain('Exposure');
    goOn();
    expect(bar()).toContain('After the war');
    expect(document.querySelector('.game-warrow')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Mars after the war' })).toBeTruthy();
    expect(screen.getByText(/What reaches you: rumour/)).toBeTruthy();
    expect(surface()).toBe('act3');
    for (const gone of ['Exposure', 'Command', 'The Sons', 'With the Society', 'serving'])
      expect(you()).not.toContain(gone);
    expect(you()).toContain('born Red, a secret');
  });

  it('a card lets two years pass, and says so before the next', () => {
    play(firstYear('border'));
    expect(surface()).toBe('rising');
    take(/./);
    const passed = screen.getByRole('heading', { name: 'Two years pass.' });
    expect(passed.tagName).toBe('H2');
    expect(screen.queryByText(/Meanwhile/)).toBeNull();
    expect(document.querySelectorAll('.game-news li').length).toBeLessThanOrEqual(5);
    expect(bar()).toContain('2 years after the war');
    goOn();
    expect(screen.queryByText('or stop here')).toBeNull();
  });

  it('“Let the story end here” asks, quotes the ending, and gives the end screen of before', () => {
    const store = play(firstYear('signed'));
    expect(text(choices().at(-1))).toContain('This is an ending: “You signed the truce.”');
    take(/Let the story end here/);
    const ask = screen.getByRole('group', { name: /^End your story in \w+ \d+\?$/ });
    expect(text(ask)).toContain('End it here and you won’t play the years after.');
    expect(document.activeElement).toBe(within(ask).getByRole('button', { name: 'Play on' }));
    fireEvent.click(within(ask).getByRole('button', { name: 'End it here' }));
    expect(screen.queryByText(/pass(es)?\.$/)).toBeNull();
    expect(you()).not.toContain('Exposure');
    goOn();
    expect(heading()).toContain('You signed the truce.');
    expect(screen.getByText(store.getState().game?.ending?.text.split('\n')[0] ?? '-')).toBeTruthy();
    expect(bar()).toContain('Act IV');
    expect(store.getState().slots.find((x) => x.slot === 'auto')?.save?.act).toBe(4);
    expect(screen.queryByText('The years after')).toBeNull();
    expect(screen.queryByText(/years later/)).toBeNull();
    expect(row('Exposure at the end')).toMatch(/of 100/);
    expect(row('Command at the end')).toMatch(/of 100/);
  });

  it('the dead have one page with no meters, then their end screen', () => {
    play(firstYear('died'));
    expect(surface()).toBe('dark');
    expect(you()).toContain('dead since the last battle');
    expect(you()).not.toContain('Health');
    expect(text(document.getElementById('game-status-strip'))).toContain('Dead');
    take(/./);
    goOn();
    expect(heading()).toBe('You died.The rising was crushed.');
    expect(screen.queryByText('The years after')).toBeNull();
    expect(screen.getByText('Act IV')).toBeTruthy();
  });
});

describe('time passing', () => {
  const show = (over: Partial<ResultViewProps>, more = 0, entries = true) =>
    render(
      <ResultView
        result={{
          ...tragedyResult(),
          meanwhile: [
            {
              turn: 9,
              season: 'Winter 752',
              place: '',
              entries: entries ? [{ id: 'we_00001', tag: 'death', tone: 'neutral', text: 'Brigid died.' }] : [],
              more,
            },
          ],
        }}
        season="Winter 750"
        act={5}
        place="Lykos"
        after={{ heading: 'You won a border.', surface: 'rising' }}
        passed={8}
        numberKeys
        onContinue={vi.fn()}
        onMoreNews={vi.fn()}
        {...over}
      />,
    );
  it('the chosen news, the rest counted, or none', () => {
    show({}, 2);
    expect(screen.getByText('Brigid died.')).toBeTruthy();
    expect(screen.getByRole('button', { name: '+2 more in the Chronicle' })).toBeTruthy();
    cleanup();
    show({}, 0, false);
    expect(screen.getByText('No news of anyone you know.')).toBeTruthy();
    cleanup();
    show({ passed: 0 });
    expect(screen.queryByText('Interea')).toBeNull();
  });
});

describe('Mars after the war', () => {
  it('says how it ended, what changed since, and a fight only if there is one', () => {
    const hellas = { id: 'loc_hellas', name: 'Hellas' } as const;
    render(<WarSection war={warOn({ phase: 'peace', fights: [], sincePeace: [hellas] })} changed={new Set()} />);
    expect(text(document.querySelector('.game-war-now'))).toBe('It ended in a truce. The Sons hold 2 of 9.');
    expect(screen.getByText('Changed hands since the peace: Hellas.')).toBeTruthy();
    expect(screen.queryByRole('list', { name: 'Where they are fighting' })).toBeNull();
    expect(screen.queryByText(/At the last battle/)).toBeNull();
    cleanup();
    const fights = [{ location: hellas, kind: 'war', attacker: AUGUSTUS, holder: SONS }] as const;
    render(<WarSection war={warOn({ phase: 'peace', fights: [...fights] })} changed={new Set()} />);
    expect(screen.getByRole('list', { name: 'Where they are fighting' })).toBeTruthy();
    expect(screen.queryByText(/Changed hands since/)).toBeNull();
  });
});

describe('the end screen after the last page', () => {
  it('keeps the heading, adds the closing words and what came of the years', () => {
    const end = lastPage('border', (d) => {
      seized(d, 'fac_augustus', 'loc_lykos');
    });
    play(end);
    expect(heading()).toBe('You won a border.The Sons hold Lykos. The Society keeps the rest.');
    expect(screen.getByText(end.ending?.text.split('\n')[0] ?? '-')).toBeTruthy();
    expect(screen.getByRole('heading', { level: 2, name: 'Ten years later' })).toBeTruthy();
    expect(screen.getByText(CLOSING)).toBeTruthy();
    expect(screen.getByRole('heading', { level: 3, name: 'The years after' })).toBeTruthy();
    expect(row('How long')).toBe('ten years');
    expect(row('Where you lived')).toMatch(/ · you took a post$/);
    expect(row('Who came to the door')).toMatch(/^Cassius.* · it is settled$/);
    expect(row('What was built')).toBe('a school');
    expect(row('Your own people')).toBe('you stayed close');
    expect(row('The one who asked')).toBe('you told it as it was');
    expect(row('The Sons held')).toBe('Lykos (1 of 9)');
    for (const gone of ['Exposure at the end', 'Command at the end', 'Act V'])
      expect(screen.queryByText(gone)).toBeNull();
    expect(bar()).toContain('10 years after the war');
  });

  it('someone who went away lived nowhere on the map, and a knock nobody answered has no name', () => {
    play(
      lastPage('border', (d) => {
        d.flags[HOME_FLAG] = 'away';
        d.flags[DOOR_FLAG] = 'open';
        for (const n of Object.values(d.npcs)) n.tags = n.tags.filter((t) => t !== 'a5-door');
      }),
    );
    expect(row('Where you lived')).toBe('where nobody knew you');
    expect(row('Who came to the door')).toBe('you didn’t open it');
    expect(you()).toContain('gone where nobody knows you');
    expect(screen.getByRole('region', { name: /where you were last$/ })).toBeTruthy();
    expect(bar()).toMatch(/10 years after the war$/);
  });
});
