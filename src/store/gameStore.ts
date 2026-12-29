// The game store (ARCHITECTURE.md §10b): the GameState plus UI-only state. A zustand vanilla store, so it is testable
// without React; the UI reads it with useGame(selector) from src/ui/game/GameStoreContext.tsx.
//
// The interface is the contract for Phase 4 (tickets 4.2–4.5). Saves go through `storage` (localStorage in the
// browser); the 'auto' slot is written after every new game and every choice, and a failed write never stops play.
//
// What the screen shows is derived from the state: `result` set → the ResultView; otherwise game.status !== 'playing'
// → the end screen; otherwise `pending` → the card. `screen` is 'title' until a game starts.

import { createStore, type StoreApi } from 'zustand/vanilla';
import {
  browserStorage,
  exportFileName,
  parseSave,
  readSlot,
  serializeSave,
  slotKey,
  SLOTS,
  summarize,
  type LoadError,
  type SaveError,
  type SaveFile,
  type SaveStorage,
  type SlotId,
  type SlotSummary,
} from './save';
import {
  advance,
  changedTabs,
  cardView,
  EPILOGUE_ACT,
  meanwhile,
  newGame,
  playerView,
  resultChanges,
  startGame,
  storySince,
  type Change,
  type CardView,
  type ChronFilter,
  type EventRegistry,
  type GameState,
  type MeanwhileGroup,
  type NpcId,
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
  /** This card opened Act 4's war (the Strike): its result is still Act 3's, and the war shows from the next card. */
  opensWar?: boolean;
  /** This card settled Act 4's war: its result is still Act 4's, and the years after start with the next card. */
  settlesWar?: boolean;
}

/** When the engine throws: what to show and what reproduces it. */
export interface GameCrash {
  message: string;
  seed: number;
  /** The choices taken so far: `npm run simulate -- --interactive --seed N --choices 1,2,…` (1-based there). */
  choices: number[];
  /** Who was played: an NPC (Darrow, the heir), or null for an original Red. The replay needs it. */
  npc: NpcId | null;
  /** Set when the world follows the books; the replay needs that too. */
  canon?: true;
}

/** What the new-game form decides. */
export interface NewGameChoice {
  seed: number;
  name?: string;
  npc?: NpcId | null;
  /** Make the world follow the books (docs/CANON_MODE.md). */
  canon?: boolean;
}

export interface GameUiState {
  screen: 'title' | 'game';
  /** Who a new game can be played as, the default first: an NPC (Darrow, the heir), or null for an original Red. */
  playable: readonly (NpcId | null)[];
  /** Whether a new game can follow the books: the content has some. */
  books: boolean;
  /** null on the title screen. */
  game: GameState | null;
  pending: CardView | null;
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

  /**
   * Starts a new game and draws the first card, as `npc` (left out: the default player). A blank name lets the engine
   * pick one; Darrow keeps his own name.
   */
  newGame(input: NewGameChoice): void;
  /** Takes choice i (0-based) of the pending card. Ignored while busy, or when the choice is disabled. */
  choose(i: number): void;
  /** Leaves the result: shows the next card, or the end screen. */
  continueOn(): void;
  setTab(tab: SideTab): void;
  setChronFilter(filter: ChronFilter): void;
  setMenuOpen(open: boolean): void;
  setNumberKeys(on: boolean): void;
  /** Back to the title screen. The game was autosaved after its last choice. */
  toTitle(): void;

  // ---- Saves (ticket 4.5; game.md § Menu, § Title screen). ----
  /** The three slots and the autosave, refreshed after every save, load and import. */
  slots: SlotSummary[];
  /** The last failed save, shown under Save in the menu; cleared by the next success or by closing the menu. */
  saveError: SaveError | null;
  /** The last failed load or import, shown inline where it was tried; cleared likewise. */
  loadError: LoadError | null;
  /** The autosave's status for the top bar: 'saved' with its turn, or 'failed'. null before the first. */
  autosave: { k: 'saved'; turn: number } | { k: 'failed' } | null;
  /** Saves the game to a slot. Returns false (and sets saveError) on failure. */
  save(slot: 1 | 2 | 3): boolean;
  /** Loads a slot (or the autosave) and shows its card or ending. Returns false (and sets loadError) on failure. */
  load(slot: SlotId): boolean;
  /** Loads a save file's text (from the file picker). Returns false (and sets loadError) on failure. */
  importSave(text: string): boolean;
  /** The current game as a file to download; null on the title screen. */
  exportSave(): { fileName: string; text: string } | null;
  /** Re-reads the slots from storage (the title screen calls it on mount). */
  refreshSlots(): void;
  clearErrors(): void;
  /** The slot that holds exactly the game on screen, or null: how the viewer can open it. */
  slotOfGame: () => SlotId | null;
}

export type GameStore = StoreApi<GameUiState>;

export interface GameStoreOptions {
  content: WorldContent;
  events: EventRegistry;
  /** Who the player starts as by default; the name from newGame overrides its name. */
  player: PlayerDef;
  /** Who else a new game can be played as. */
  others?: readonly PlayerDef[];
  /** Where saves live; defaults to window.localStorage when there is one, else saving reports 'unavailable'. */
  storage?: SaveStorage;
  /** The clock for savedAt; tests pass a fixed one. */
  now?: () => Date;
}

const npcOf = (def: PlayerDef): NpcId | null => def.npc ?? null;

const errorMessage = (e: unknown): string => (e instanceof Error ? e.message : String(e));

const crashOf = (e: unknown, game: GameState, choices: number[]): GameCrash => ({
  message: errorMessage(e),
  seed: game.seed,
  choices,
  npc: game.player?.npc ?? null,
  ...(game.canon ? { canon: true } : {}),
});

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
  const players: readonly PlayerDef[] = [player, ...(options.others ?? [])];
  const storage = options.storage ?? browserStorage();
  const now = options.now ?? (() => new Date());

  const readSlots = (): SlotSummary[] => SLOTS.map((slot) => summarize(slot, readSlot(storage, slot)));
  const fileOf = (game: GameState, choices: number[]): SaveFile => ({
    version: game.version,
    savedAt: now().toISOString(),
    state: game,
    choices,
  });

  /** Writes the game to a slot; returns the error instead of throwing. */
  const write = (slot: SlotId, game: GameState, choices: number[]): SaveError | null => {
    if (storage === null) return { k: 'unavailable' };
    try {
      storage.setItem(slotKey(slot), serializeSave(fileOf(game, choices)));
      return null;
    } catch {
      // setItem throws on quota (QuotaExceededError); Export is the way out, as the error copy says.
      return { k: 'full' };
    }
  };

  return createStore<GameUiState>()((set, get) => {
    /** The autosave after a new game or a choice: its status goes to the top bar, and play goes on regardless. */
    const autosave = (game: GameState, choices: number[]): void => {
      const error = write('auto', game, choices);
      set({ autosave: error === null ? { k: 'saved', turn: game.turn } : { k: 'failed' }, slots: readSlots() });
    };

    /** Shows a save's text: its card, or its ending when the game is over. On failure the current game stays. */
    const open = (text: string | null): boolean => {
      const parsed = text === null ? null : parseSave(text);
      if (parsed === null || !parsed.ok) {
        set({ loadError: parsed?.error ?? { k: 'not-a-save' }, slots: readSlots() });
        return false;
      }
      const { state: game, choices } = parsed.file;
      let pending: CardView | null;
      try {
        pending = cardView(game, events);
      } catch {
        // The file parsed but the engine can't show it (its card isn't in the content, say).
        set({ loadError: { k: 'damaged' }, slots: readSlots() });
        return false;
      }
      set({
        ...FRESH,
        changedTabs: [],
        screen: 'game',
        game,
        choices: [...choices],
        pending,
        saveError: null,
        loadError: null,
        slots: readSlots(),
      });
      return true;
    };

    return {
      screen: 'title',
      playable: players.map(npcOf),
      books: content.canon !== undefined,
      game: null,
      ...FRESH,
      choices: [],
      changedTabs: [],
      numberKeys: true,

      slots: readSlots(),
      saveError: null,
      loadError: null,
      autosave: null,
      save(slot) {
        const { game, choices } = get();
        if (game === null) return false;
        const error = write(slot, game, choices);
        set({ saveError: error, slots: readSlots() });
        return error === null;
      },
      load(slot) {
        return open(readSlot(storage, slot));
      },
      importSave(text) {
        return open(text);
      },
      exportSave() {
        const { game, choices } = get();
        if (game === null) return null;
        return { fileName: exportFileName(game), text: serializeSave(fileOf(game, choices)) };
      },
      refreshSlots() {
        set({ slots: readSlots() });
      },
      clearErrors() {
        set({ saveError: null, loadError: null });
      },

      slotOfGame: () => {
        const { game, choices } = get();
        if (game === null) return null;
        const same = (slot: SlotId): boolean => {
          const parsed = parseSave(readSlot(storage, slot) ?? '');
          if (!parsed.ok) return false;
          const { file } = parsed;
          return (
            file.state.seed === game.seed &&
            file.state.player?.name === game.player?.name &&
            (file.state.player?.npc ?? null) === (game.player?.npc ?? null) &&
            (file.state.canon === undefined) === (game.canon === undefined) &&
            file.choices.join() === choices.join()
          );
        };
        return SLOTS.find(same) ?? null;
      },

      newGame({ seed, name, npc = npcOf(player), canon = false }) {
        try {
          const chosen = players.find((p) => npcOf(p) === npc);
          if (!chosen) throw new Error(`Nobody to play as ${npc ?? 'an original Red'}`);
          const trimmed = name?.trim() ?? '';
          // Darrow's name is his own; the heir's house is made for this game, so they can be called anything.
          const fixed = chosen.npc !== undefined && chosen.household === undefined;
          const def = trimmed === '' || fixed ? chosen : { ...chosen, name: trimmed };
          const game = startGame(newGame({ seed, content, player: def, canon }), events);
          set({
            ...FRESH,
            choices: [],
            changedTabs: [],
            screen: 'game',
            game,
            pending: cardView(game, events),
            saveError: null,
            loadError: null,
          });
          autosave(game, []);
        } catch (e) {
          set({ crash: { message: errorMessage(e), seed, choices: [], npc, ...(canon ? { canon } : {}) } });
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
            ...(playerView(game).side === null && playerView(next).side !== null ? { opensWar: true } : {}),
            ...(game.act !== EPILOGUE_ACT && next.act === EPILOGUE_ACT ? { settlesWar: true } : {}),
          };
          set({
            game: next,
            pending: null,
            result: shown,
            choices: [...choices, i],
            changedTabs: changedTabs(game, next),
            busy: false,
          });
          autosave(next, [...choices, i]);
        } catch (e) {
          // The choice that crashed is part of the repro, though it never made it into the game.
          set({ busy: false, crash: crashOf(e, game, [...choices, i]) });
        }
      },

      continueOn() {
        const { game, choices } = get();
        if (game === null) return;
        try {
          set({ result: null, pending: cardView(game, events) });
        } catch (e) {
          set({ crash: crashOf(e, game, choices) });
        }
      },

      setTab(tab) {
        set((s) => ({ tab, changedTabs: s.changedTabs.filter((t) => t !== tab) }));
      },
      setChronFilter(chronFilter) {
        set({ chronFilter });
      },
      setMenuOpen(menuOpen) {
        set(menuOpen ? { menuOpen } : { menuOpen, saveError: null, loadError: null });
      },
      setNumberKeys(numberKeys) {
        set({ numberKeys });
      },
      toTitle() {
        set({ ...FRESH, choices: [], changedTabs: [], screen: 'title', game: null });
      },
    };
  });
}
