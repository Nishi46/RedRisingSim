// The game store (ARCHITECTURE.md §10b): the GameState plus UI-only state. A zustand vanilla store, so it is testable
// without React; the UI reads it with useGame(selector) from src/ui/game/GameStoreContext.tsx.
//
// CONTRACT for Phase 4 (tickets 4.2–4.4). The interface is fixed; ticket 4.2 implements createGameStore. Saving,
// loading, autosave and export/import are ticket 4.5 and are not part of this interface yet.
//
// What the screen shows is derived from the state: `result` set → the ResultView; otherwise game.status !== 'playing'
// → the end screen; otherwise `pending` → the card. `screen` is 'title' until a game starts.

import { createStore, type StoreApi } from 'zustand/vanilla';
import {
  advance,
  changedTabs,
  getPending,
  meanwhile,
  newGame,
  resultChanges,
  startGame,
  storySince,
  type Change,
  type ChronFilter,
  type EventRegistry,
  type GameState,
  type MeanwhileGroup,
  type PendingView,
  type PlayerDef,
  type SideTab,
  type WorldContent,
} from '../sim';

/** The result of the last choice, kept until Continue. */
export interface ShownResult {
  /** The card's title and the chosen option's label, as they were shown. */
  title: string;
  chosen: string;
  /** The turn the card was resolved (its season is the eyebrow). */
  turn: number;
  /** The choice's result text and roll texts (CardResult.texts). */
  texts: string[];
  /** The player-story lines written by the choice, and by any seasons that passed. */
  story: string[];
  changes: Change[];
  meanwhile: MeanwhileGroup[];
  /** The ending's text when this choice ended the game; Continue then shows the end screen. */
  endText: string | null;
}

/** When the engine throws: what to show and what reproduces it. */
export interface GameCrash {
  message: string;
  seed: number;
  /** The choices taken so far: `npm run simulate -- --interactive --seed N --choices 1,2,…` (1-based there). */
  choices: number[];
}

export interface GameUiState {
  screen: 'title' | 'game';
  /** null on the title screen. */
  game: GameState | null;
  pending: PendingView | null;
  result: ShownResult | null;
  /** Every choice index taken this game, 0-based, in order: the replay log. */
  choices: number[];
  /** True from a choice until its result is in state: further input is ignored (design: "Pressed"). */
  busy: boolean;
  crash: GameCrash | null;

  tab: SideTab;
  chronFilter: ChronFilter;
  /** Tabs with a change since the last card; a tab is removed when it is opened. */
  changedTabs: SideTab[];
  menuOpen: boolean;
  /** The menu setting: single-key shortcuts on (default) or off. */
  numberKeys: boolean;

  /** Starts a new game and draws the first card. A blank name lets the engine pick one. */
  newGame(input: { seed: number; name?: string }): void;
  /** Takes choice i (0-based) of the pending card. Ignored while busy, or when the choice is disabled. */
  choose(i: number): void;
  /** Leaves the result: shows the next card, or the end screen. */
  continueOn(): void;
  setTab(tab: SideTab): void;
  setChronFilter(filter: ChronFilter): void;
  setMenuOpen(open: boolean): void;
  setNumberKeys(on: boolean): void;
  /** Back to the title screen (the game is dropped; saving is ticket 4.5). */
  toTitle(): void;
}

export type GameStore = StoreApi<GameUiState>;

export interface GameStoreOptions {
  content: WorldContent;
  events: EventRegistry;
  /** Who the player starts as; the name from newGame overrides its name. */
  player: PlayerDef;
}

const errorMessage = (e: unknown): string => (e instanceof Error ? e.message : String(e));

/** The UI state of a fresh game, or of the title screen; numberKeys is a setting and survives both. */
const FRESH = {
  pending: null,
  result: null,
  choices: [],
  busy: false,
  crash: null,
  tab: 'world',
  chronFilter: 'yours',
  changedTabs: [],
  menuOpen: false,
} as const satisfies Partial<GameUiState>;

export function createGameStore(options: GameStoreOptions): GameStore {
  const { content, events, player } = options;
  return createStore<GameUiState>()((set, get) => ({
    screen: 'title',
    game: null,
    ...FRESH,
    choices: [],
    changedTabs: [],
    numberKeys: true,

    newGame({ seed, name }) {
      try {
        const trimmed = name?.trim() ?? '';
        const def = trimmed === '' ? player : { ...player, name: trimmed };
        const game = startGame(newGame({ seed, content, player: def }), events);
        set({ ...FRESH, choices: [], changedTabs: [], screen: 'game', game, pending: getPending(game, events) });
      } catch (e) {
        set({ crash: { message: errorMessage(e), seed, choices: [] } });
      }
    },

    choose(i) {
      const { busy, game, pending, result, choices } = get();
      if (busy || game === null || pending === null || result !== null) return;
      const option = pending.choices[i];
      if (!option?.enabled) return;
      set({ busy: true });
      try {
        const next = advance(game, { choice: i }, events);
        const shown: ShownResult = {
          title: pending.title,
          chosen: option.label,
          turn: next.lastResult?.turn ?? game.turn,
          texts: next.lastResult?.texts ?? [],
          story: storySince(game, next),
          changes: resultChanges(game, next),
          meanwhile: meanwhile(game, next),
          endText: next.status === 'playing' ? null : (next.lastResult?.endText ?? null),
        };
        set({
          game: next,
          pending: null,
          result: shown,
          choices: [...choices, i],
          changedTabs: changedTabs(game, next),
          busy: false,
        });
      } catch (e) {
        // The choice that crashed is part of the repro, though it never made it into the game.
        set({ busy: false, crash: { message: errorMessage(e), seed: game.seed, choices: [...choices, i] } });
      }
    },

    continueOn() {
      const { game, choices } = get();
      if (game === null) return;
      try {
        set({ result: null, pending: getPending(game, events) });
      } catch (e) {
        set({ crash: { message: errorMessage(e), seed: game.seed, choices } });
      }
    },

    setTab(tab) {
      set((s) => ({ tab, changedTabs: s.changedTabs.filter((t) => t !== tab) }));
    },
    setChronFilter(chronFilter) {
      set({ chronFilter });
    },
    setMenuOpen(menuOpen) {
      set({ menuOpen });
    },
    setNumberKeys(numberKeys) {
      set({ numberKeys });
    },
    toTitle() {
      set({ ...FRESH, choices: [], changedTabs: [], screen: 'title', game: null });
    },
  }));
}
