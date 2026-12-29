// A game store filled by hand for the save screens' tests: every action is a vi.fn, and the ones that change what the
// screen shows (setMenuOpen, toTitle, clearErrors) really change it. Override any field or action per test.

import { vi, type Mock } from 'vitest';
import { createStore } from 'zustand/vanilla';
import type { GameState, NpcId } from '../../../src/sim';
import type { GameStore, GameUiState } from '../../../src/store/gameStore';
import type { SlotSummary } from '../../../src/store/save';
import { baseGameState } from '../../fixtures/game';

/** Winter 738: turn 7 from Spring 737. */
export const gameAt = (over: Partial<GameState> = {}): GameState => ({ ...baseGameState(), turn: 7, ...over });

/** A fixed "now": 22 Dec 2026, 15:00 local time. */
export const NOW = new Date(2026, 11, 22, 15, 0);
const at = (day: number, h: number, m: number) => new Date(2026, 11, day, h, m).toISOString();

export const saved = (
  slot: SlotSummary['slot'],
  season: string,
  when = at(22, 14, 2),
  who: { name: string; npc: NpcId | null } = { name: 'Doran of Lykos', npc: null },
  canon = false,
): SlotSummary => ({
  slot,
  save: { season, ...who, canon, act: 1, savedAt: when, status: 'playing' },
  unreadable: false,
});
export const empty = (slot: SlotSummary['slot']): SlotSummary => ({ slot, save: null, unreadable: false });

/** Slot 1 from yesterday, slot 2 from today, slot 3 empty, the autosave at 14:31. */
export const someSlots = (): SlotSummary[] => [
  saved(1, 'Autumn 737', at(21, 21, 40)),
  saved(2, 'Spring 738'),
  empty(3),
  saved('auto', 'Winter 738', at(22, 14, 31)),
];
export const noSlots = (): SlotSummary[] => [empty(1), empty(2), empty(3), empty('auto')];

export function fakeStore(over: Partial<GameUiState> = {}): GameStore {
  return createStore<GameUiState>()((set) => ({
    screen: 'game',
    playable: [null, 'npc_darrow', 'npc_heir'],
    books: true,
    game: gameAt(),
    pending: null,
    result: null,
    choices: [],
    busy: false,
    crash: null,
    tab: 'world',
    chronFilter: 'yours',
    changedTabs: [],
    menuOpen: false,
    numberKeys: true,
    slots: noSlots(),
    saveError: null,
    loadError: null,
    autosave: null,
    save: vi.fn(() => true),
    load: vi.fn(() => true),
    importSave: vi.fn(() => true),
    exportSave: vi.fn(() => ({ fileName: 'red-rising-seed42-winter738.rrsim.json', text: '{"version":1}' })),
    refreshSlots: vi.fn(),
    slotOfGame: () => null,
    clearErrors: vi.fn(() => {
      set({ saveError: null, loadError: null });
    }),
    newGame: vi.fn(),
    choose: vi.fn(),
    continueOn: vi.fn(),
    setTab: (tab) => {
      set({ tab });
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
    toTitle: vi.fn(() => {
      set({ screen: 'title', game: null, pending: null, result: null, menuOpen: false });
    }),
    ...over,
  }));
}

/** The vi.fn behind one of the store's actions. */
export const spyOf = (store: GameStore, k: keyof GameUiState): Mock => Reflect.get(store.getState(), k) as Mock;
