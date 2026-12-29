// @vitest-environment jsdom
// The connected side tabs (ticket 4.4; game.md § Side tabs, § Accessibility): an ARIA tablist with roving tabindex,
// arrow keys, change dots, and each tab wired to the game store. The selectors are stubbed with the fixtures' views,
// and the store is a hand-made zustand store, so this runs without the engine.
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createStore } from 'zustand/vanilla';
import type { ChronFilter, GameState, SideTab } from '../../../../src/sim';
import type { GameStore, GameUiState } from '../../../../src/store/gameStore';
import { GameStoreProvider } from '../../../../src/ui/game/GameStoreContext';
import { SideTabs } from '../../../../src/ui/game/side/SideTabs';
import { chronicle, people } from './fixtures';

vi.mock('../../../../src/sim', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../../../src/sim')>();
  const f = await import('./fixtures');
  return {
    ...real,
    visibleWorld: () => f.lykosWorld,
    warView: () => null,
    housesView: () => f.houses,
    peopleView: () => f.people,
    playerView: () => ({ act: 1, affiliation: 'Clan Omicron' }),
    chronicleView: (_s: unknown, filter: ChronFilter) =>
      filter === 'here' ? [] : filter === 'yours' ? f.chronicle.slice(1) : f.chronicle,
  };
});

afterEach(cleanup);

const fakeGame = { startYear: 737 } as GameState;

function makeStore(init: Partial<GameUiState> = {}): GameStore {
  const noop = () => undefined;
  return createStore<GameUiState>()((set) => ({
    screen: 'game',
    game: fakeGame,
    pending: null,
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
    newGame: noop,
    choose: noop,
    continueOn: noop,
    setTab: (tab: SideTab) => {
      set((s) => ({ tab, changedTabs: s.changedTabs.filter((t) => t !== tab) }));
    },
    setChronFilter: (chronFilter: ChronFilter) => {
      set({ chronFilter });
    },
    setMenuOpen: noop,
    setNumberKeys: noop,
    toTitle: noop,
    ...init,
  }));
}

const setup = (init: Partial<GameUiState> = {}) => {
  const store = makeStore(init);
  render(
    <GameStoreProvider store={store}>
      <SideTabs />
    </GameStoreProvider>,
  );
  return store;
};

const tabs = () => within(screen.getByRole('tablist', { name: 'Where you stand' })).getAllByRole('tab');

describe('SideTabs', () => {
  it('shows four tabs with one in the tab order (roving tabindex)', () => {
    setup();
    expect(tabs().map((t) => t.textContent)).toEqual(['World', 'Houses', 'People', 'Chronicle']);
    expect(tabs().map((t) => t.tabIndex)).toEqual([0, -1, -1, -1]);
    expect(tabs()[0]?.getAttribute('aria-selected')).toBe('true');
    const panel = screen.getByRole('tabpanel');
    expect(panel.getAttribute('aria-labelledby')).toBe(tabs()[0]?.id);
    expect(panel.textContent).toContain('Lykos · you are here');
  });

  it('moves with the arrow keys, wrapping, and Home/End', () => {
    const store = setup();
    const list = screen.getByRole('tablist');
    fireEvent.keyDown(list, { key: 'ArrowRight' });
    expect(store.getState().tab).toBe('houses');
    expect(document.activeElement).toBe(screen.getByRole('tab', { name: 'Houses' }));
    expect(tabs().map((t) => t.tabIndex)).toEqual([-1, 0, -1, -1]);
    fireEvent.keyDown(list, { key: 'ArrowLeft' });
    fireEvent.keyDown(list, { key: 'ArrowLeft' });
    expect(store.getState().tab).toBe('chronicle');
    fireEvent.keyDown(list, { key: 'Home' });
    expect(store.getState().tab).toBe('world');
    fireEvent.keyDown(list, { key: 'End' });
    expect(store.getState().tab).toBe('chronicle');
    expect(document.activeElement).toBe(screen.getByRole('tab', { name: 'Chronicle' }));
  });

  it('marks changed tabs with a dot and "(changed)", cleared when opened', () => {
    const store = setup({ changedTabs: ['people', 'chronicle'] });
    expect(screen.getByRole('tab', { name: 'People (changed)' })).toBeTruthy();
    expect(screen.getByTestId('dot-chronicle')).toBeTruthy();
    expect(screen.queryByTestId('dot-houses')).toBeNull();
    fireEvent.click(screen.getByRole('tab', { name: 'People (changed)' }));
    expect(store.getState().tab).toBe('people');
    expect(store.getState().changedTabs).toEqual(['chronicle']);
    expect(screen.getByRole('tab', { name: 'People' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.queryByTestId('dot-people')).toBeNull();
    expect(screen.getByRole('tabpanel').textContent).toContain('Sorcha');
  });

  it('shows no dot on the open tab', () => {
    setup({ changedTabs: ['world'] });
    expect(screen.queryByTestId('dot-world')).toBeNull();
    expect(screen.getByRole('tab', { name: 'World' })).toBeTruthy();
  });

  it('wires every tab to its selectors', () => {
    setup({ tab: 'houses' });
    const panel = () => screen.getByRole('tabpanel');
    expect(panel().textContent).toContain('House Bellona');
    fireEvent.click(screen.getByRole('tab', { name: 'People' }));
    expect(panel().textContent).toContain('Clan Omicron');
    expect(within(panel()).getAllByRole('listitem')).toHaveLength(people.length);
  });

  it('wires the Chronicle filter to the store, labelled with where you are', () => {
    const store = setup({ tab: 'chronicle' });
    expect(screen.getByRole('button', { name: 'Your story' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('tabpanel').textContent).toContain('You worked the double shift.');
    expect(screen.getByRole('tabpanel').textContent).not.toContain('He-3 quota fell short');
    fireEvent.click(screen.getByRole('button', { name: 'Lykos' }));
    expect(store.getState().chronFilter).toBe('here');
    expect(screen.getByText('Nothing here yet. Try Everywhere.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Everywhere' }));
    expect(screen.getAllByRole('heading').map((h) => h.textContent)).toEqual(chronicle.map((s) => s.season));
  });

  it('renders nothing without a game', () => {
    setup({ game: null, screen: 'title' });
    expect(screen.queryByRole('tablist')).toBeNull();
  });
});
