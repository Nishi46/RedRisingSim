// @vitest-environment jsdom
// The connected game screen, over a fake store filled by hand. The selectors are mocked: the screen only shows what
// they give it.
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createStore } from 'zustand/vanilla';
import type { GameState } from '../../../src/sim';
import type { GameStore, GameUiState } from '../../../src/store/gameStore';
import { GameScreen } from '../../../src/ui/game/GameScreen';
import { GameStoreProvider } from '../../../src/ui/game/GameStoreContext';
import { baseGameState } from '../../fixtures/game';
import { saboteur, tragedyResult } from './views';

// The menu names the export file; save.ts is another half of ticket 4.5.
vi.mock('../../../src/store/save', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../src/store/save')>()),
  exportFileName: () => 'red-rising-seed42-winter738.rrsim.json',
}));

vi.mock('../../../src/sim', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../../src/sim')>();
  const views = await import('./views');
  return { ...real, playerView: () => views.doran() };
});

/** Winter 738: turn 7 from Spring 737. */
const gameAt = (over: Partial<GameState> = {}): GameState => ({ ...baseGameState(), turn: 7, ...over });

const spies = {
  choose: vi.fn<(i: number) => void>(),
  continueOn: vi.fn<() => void>(),
};

function fakeStore(over: Partial<GameUiState> = {}): GameStore {
  spies.choose.mockReset();
  spies.continueOn.mockReset();
  return createStore<GameUiState>()((set) => ({
    screen: 'game',
    game: gameAt(),
    pending: saboteur(),
    result: null,
    choices: [],
    busy: false,
    crash: null,
    playable: [null],
    books: false,
    tab: 'world',
    chronFilter: 'yours',
    changedTabs: [],
    menuOpen: false,
    numberKeys: true,
    slots: [],
    saveError: null,
    loadError: null,
    autosave: null,
    save: () => true,
    load: () => true,
    importSave: () => true,
    exportSave: () => null,
    refreshSlots: () => undefined,
    slotOfGame: () => null,
    clearErrors: () => undefined,
    newGame: vi.fn(),
    choose: (i: number) => {
      spies.choose(i);
      set((s) => ({ choices: [...s.choices, i], result: tragedyResult() }));
    },
    continueOn: () => {
      spies.continueOn();
      set({ result: null });
    },
    setTab: (tab) => {
      set((s) => ({ tab, changedTabs: s.changedTabs.filter((t) => t !== tab) }));
    },
    setChronFilter: (chronFilter) => {
      set({ chronFilter });
    },
    setMenuOpen: (menuOpen) => {
      set({ menuOpen });
    },
    setNumberKeys: (numberKeys) => {
      set({ numberKeys });
    },
    toTitle: vi.fn(),
    ...over,
  }));
}

const Side = () => (
  <div role="tablist" aria-label="Side">
    <button type="button" role="tab" aria-selected="true">
      World
    </button>
  </div>
);

const setup = (over: Partial<GameUiState> = {}) => {
  const store = fakeStore(over);
  render(
    <GameStoreProvider store={store}>
      <GameScreen side={<Side />} />
    </GameStoreProvider>,
  );
  return store;
};
const key = (k: string, init: KeyboardEventInit = {}) =>
  fireEvent.keyDown(document.activeElement ?? document.body, { key: k, ...init });
/** The 150 ms press (no media queries in jsdom: motion is on). */
const pressDone = () => {
  act(() => {
    vi.advanceTimersByTime(150);
  });
};

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  Reflect.deleteProperty(window, 'matchMedia');
});

describe('the game screen', () => {
  it('shows the season, you, and the card, with focus on its title', () => {
    setup();
    expect(screen.getByTestId('game-season').textContent).toBe('Winter 738 PCE · Act I · Lykos');
    expect(within(screen.getByRole('complementary', { name: 'You' })).getByText('Doran of Lykos')).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'A saboteur for the quota' }));
    expect(screen.getByRole('tablist', { name: 'Side' })).toBeTruthy();
  });

  it('3 chooses; the result replaces the card, takes focus and puts delta chips on You', () => {
    setup();
    key('3');
    pressDone();
    expect(spies.choose).toHaveBeenCalledExactlyOnceWith(2);
    expect(screen.getByRole('region', { name: 'A saboteur for the quota' })).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'A saboteur for the quota' }));
    expect(screen.getByLabelText('Morale down 10')).toBeTruthy();
  });

  it('Enter continues from the result, but not from a side tab or the Menu button', () => {
    setup({ result: tragedyResult() });
    screen.getByRole('tab', { name: 'World' }).focus();
    key('Enter');
    screen.getByRole('button', { name: 'Menu' }).focus();
    key('Enter');
    expect(spies.continueOn).not.toHaveBeenCalled();
    screen.getByRole('heading', { name: 'A saboteur for the quota' }).focus();
    key('Enter');
    expect(spies.continueOn).toHaveBeenCalledOnce();
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'A saboteur for the quota' }));
    expect(screen.getByRole('article', { name: 'A saboteur for the quota' })).toBeTruthy();
  });

  it('Esc opens the menu and closes it, returning focus to the Menu button; keys do nothing meanwhile', () => {
    setup();
    key('Escape');
    expect(screen.getByRole('dialog', { name: 'Menu' })).toBeTruthy();
    key('3');
    pressDone();
    expect(spies.choose).not.toHaveBeenCalled();
    key('Escape');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Menu' }));
  });

  it("the menu's setting turns the number keys off", () => {
    const store = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Menu' }));
    fireEvent.click(screen.getByRole('checkbox', { name: /Number keys/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(store.getState().numberKeys).toBe(false);
    screen.getByRole('heading', { name: 'A saboteur for the quota' }).focus();
    key('3');
    pressDone();
    expect(spies.choose).not.toHaveBeenCalled();
    expect(screen.queryByText('Press 1–4 to choose')).toBeNull();
  });

  it("the bottom bar's Chronicle opens that tab in the side sheet", () => {
    const store = setup({ changedTabs: ['chronicle'] });
    expect(screen.getByRole('button', { name: 'Tabs (changed)' })).toBeTruthy();
    fireEvent.click(
      within(screen.getByRole('navigation', { name: 'Screens' })).getByRole('button', { name: 'Chronicle' }),
    );
    expect(store.getState().tab).toBe('chronicle');
    expect(screen.getByRole('complementary', { name: 'Where you stand' }).hasAttribute('data-open')).toBe(true);
  });

  it('"+N more in the Chronicle" opens the Chronicle filtered to here', () => {
    const r = tragedyResult();
    const store = setup({ result: { ...r, meanwhile: r.meanwhile.map((g) => ({ ...g, more: 2 })) } });
    fireEvent.click(screen.getByRole('button', { name: '+2 more in the Chronicle' }));
    expect(store.getState().tab).toBe('chronicle');
    expect(store.getState().chronFilter).toBe('here');
  });

  it('shows the ending once the game is over', () => {
    setup({
      pending: null,
      game: gameAt({
        status: 'dead',
        lastResult: { event: 'x', choice: 1, turn: 7, texts: [], endText: 'The Grays reach you.' },
      }),
    });
    expect(screen.getByRole('heading', { name: 'You died.' })).toBeTruthy();
    expect(screen.getByText('The Grays reach you.')).toBeTruthy();
  });

  it('a crash shows the banner and locks the choices', () => {
    setup({ crash: { message: 'boom', seed: 42, choices: [0], npc: null } });
    expect(screen.getByRole('alert').textContent).toContain('The game crashed at Winter 738 (seed 42).');
    expect(screen.getByRole('button', { name: 'Stand still and watch' }).getAttribute('aria-disabled')).toBe('true');
    key('4');
    pressDone();
    expect(spies.choose).not.toHaveBeenCalled();
  });

  it('shows the loading card before the first card', () => {
    setup({ pending: null });
    expect(screen.getByRole('article', { name: 'Loading the first card' })).toBeTruthy();
  });
});

describe('the drawer under 1280 px', () => {
  beforeEach(() => {
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: (query: string) => ({
        matches: query === 'not all and (min-width: 80rem)',
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }),
    });
  });

  it('Tabs opens the side as a dialog with focus inside; Esc closes it and returns focus to Tabs', () => {
    setup();
    fireEvent.click(screen.getByRole('button', { name: 'Tabs' }));
    const drawer = screen.getByRole('dialog', { name: 'Where you stand' });
    expect(drawer.contains(document.activeElement)).toBe(true);
    key('Escape');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Tabs' }));
  });
});
