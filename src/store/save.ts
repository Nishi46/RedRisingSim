// Saves (ARCHITECTURE.md §11; game.md § Menu): `{ version, savedAt, state, choices }` as JSON, in localStorage under
// `rrsim.save.<slot>` (three slots plus the autosave), and as a downloadable `.rrsim.json` file. Loading runs the
// migrations from the file's version up to SAVE_VERSION; a file from a newer version is refused, never guessed at.
//

import { actShown, DARROW_NPC, HEIR_NPC, SAVE_VERSION, seasonLabel, type GameState, type NpcId } from '../sim';

export type SlotId = 1 | 2 | 3 | 'auto';
export const SLOTS: readonly SlotId[] = [1, 2, 3, 'auto'];

export interface SaveFile {
  /** = state.version; kept outside the state so a reader can refuse a file before touching the state. */
  version: number;
  /** ISO 8601, UTC. */
  savedAt: string;
  state: GameState;
  /** The replay log (0-based choice indexes), so a loaded game can still show and copy its replay. */
  choices: number[];
}

/** What the menu and the title screen show for a slot, without loading it. */
export interface SlotSummary {
  slot: SlotId;
  /** null when the slot is empty or unreadable. */
  save: {
    /** "Winter 738". */
    season: string;
    name: string;
    /** The NPC the player is (Darrow, the heir), or null for an original Red, as in every save from before there was a choice. */
    npc: NpcId | null;
    /** The world follows the books (docs/CANON_MODE.md). */
    canon: boolean;
    act: number;
    savedAt: string;
    status: GameState['status'];
  } | null;
  /** True when something is stored but it can't be read (damaged or too new). */
  unreadable: boolean;
}

/** Why a save couldn't be read; each has fixed copy in game.md § Menu. */
export type LoadError = { k: 'not-a-save' } | { k: 'too-new'; version: number; supported: number } | { k: 'damaged' };

/** Why saving failed: storage full, or storage unavailable (private mode). */
export type SaveError = { k: 'full' } | { k: 'unavailable' };

/** The bit of localStorage the store needs; tests pass an in-memory one. setItem may throw (quota). */
export interface SaveStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const slotKey = (slot: SlotId): string => `rrsim.save.${String(slot)}`;

/** One step up: from version N to N + 1. Every schema change bumps SAVE_VERSION and adds one, with a test. */
export type Migration = (old: Record<string, unknown>) => Record<string, unknown>;

/** The real table: empty while SAVE_VERSION is the first version anyone saved with. */
export const migrations: Readonly<Record<number, Migration>> = {};

export function serializeSave(file: SaveFile): string {
  return JSON.stringify(file);
}

type LoadResult = { ok: true; file: SaveFile } | { ok: false; error: LoadError };

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isInt = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v);

/** Enough of the state to be sure it is a current-version game: the rest is trusted, as the engine wrote it. */
function isCurrentSave(raw: Record<string, unknown>): boolean {
  const { version, savedAt, state, choices } = raw;
  if (version !== SAVE_VERSION || typeof savedAt !== 'string' || !isRecord(state)) return false;
  if (!Array.isArray(choices) || !choices.every((c) => isInt(c) && c >= 0)) return false;
  return (
    state.version === SAVE_VERSION &&
    isInt(state.seed) &&
    isInt(state.turn) &&
    isInt(state.startYear) &&
    isInt(state.act) &&
    typeof state.status === 'string' &&
    isRecord(state.world) &&
    isRecord(state.npcs) &&
    Array.isArray(state.chronicle) &&
    (state.player === null || isRecord(state.player))
  );
}

/** Parses and migrates a save. Never throws. `table` is the migrations to run; tests pass their own. */
export function parseSave(text: string, table: Readonly<Record<number, Migration>> = migrations): LoadResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: { k: 'not-a-save' } };
  }
  if (!isRecord(raw) || typeof raw.version !== 'number' || !isRecord(raw.state)) {
    return { ok: false, error: { k: 'not-a-save' } };
  }
  const version = raw.version;
  if (version > SAVE_VERSION) return { ok: false, error: { k: 'too-new', version, supported: SAVE_VERSION } };
  if (!Number.isInteger(version) || version < 1) return { ok: false, error: { k: 'damaged' } };
  let current: Record<string, unknown> = raw;
  try {
    for (let v = version; v < SAVE_VERSION; v++) {
      const step = table[v];
      if (step === undefined) return { ok: false, error: { k: 'damaged' } };
      current = step(current);
    }
  } catch {
    return { ok: false, error: { k: 'damaged' } };
  }
  if (!isCurrentSave(current)) return { ok: false, error: { k: 'damaged' } };
  return { ok: true, file: current as unknown as SaveFile };
}

/** "red-rising-seed42-winter738.rrsim.json", with "-darrow" or "-heir" for who was played and "-books" in canon mode. */
export function exportFileName(state: GameState): string {
  const season = seasonLabel(state.turn, state.startYear).toLowerCase().replace(' ', '');
  const npc = state.player?.npc;
  const who = npc === DARROW_NPC ? '-darrow' : npc === HEIR_NPC ? '-heir' : '';
  const books = state.canon ? '-books' : '';
  return `red-rising-seed${String(state.seed)}${who}${books}-${season}.rrsim.json`;
}

export function summarize(slot: SlotId, text: string | null): SlotSummary {
  if (text === null) return { slot, save: null, unreadable: false };
  const parsed = parseSave(text);
  if (!parsed.ok) return { slot, save: null, unreadable: true };
  const { state, savedAt } = parsed.file;
  return {
    slot,
    save: {
      season: seasonLabel(state.turn, state.startYear),
      name: state.player?.name ?? '',
      npc: state.player?.npc ?? null,
      canon: state.canon !== undefined,
      act: actShown(state),
      savedAt,
      status: state.status,
    },
    unreadable: false,
  };
}

/** localStorage when the browser has a usable one; null in node, and when access throws (some private modes). */
export function browserStorage(): SaveStorage | null {
  if (typeof window === 'undefined') return null;
  try {
    const storage = window.localStorage;
    storage.getItem(slotKey('auto'));
    return storage;
  } catch {
    return null;
  }
}

/** Reads a slot; a storage that can't be read reads as empty. */
export function readSlot(storage: SaveStorage | null, slot: SlotId): string | null {
  if (storage === null) return null;
  try {
    return storage.getItem(slotKey(slot));
  } catch {
    return null;
  }
}
