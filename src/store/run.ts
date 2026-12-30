// A saved game as a history the viewer can show: every season, rebuilt by replaying the save's choices from its seed.
// A save holds only its last state, so the replay has to arrive at exactly that state; after a change to the cards or
// the world's rules it may not, and then the run is refused rather than shown wrong.

import {
  asSeen,
  EPILOGUE_ACT,
  knowsAll,
  newGame,
  replayRun,
  type EventRegistry,
  type GameState,
  type PlayerDef,
  type WorldContent,
} from '../sim';
import { parseSave, type LoadError } from './save';

export type RunError = LoadError | { k: 'changed' };
export type RunResult = { ok: true; seasons: GameState[] } | { ok: false; error: RunError };

export interface RunEngine {
  content: WorldContent;
  events: EventRegistry;
  /** Everyone a game can be played as. */
  players: readonly PlayerDef[];
}

/** The parts of two states that a reader of the history would see differ. */
const told = (s: GameState): string => JSON.stringify([s.turn, s.act, s.status, s.world, s.chronicle]);

/** All of the world but what making the peace touches. */
const settledWorld = (w: GameState['world']): string =>
  JSON.stringify({ ...w, rising: undefined, conflicts: undefined, peace: undefined });

/**
 * A war that was finished before Act 5 existed: its last card ended the game, where the same card now makes the peace and
 * goes on. Everything up to that card has to match, and the way it ended.
 */
const endedWithTheWar = (saved: GameState, replayed: GameState): boolean =>
  saved.act === 4 &&
  replayed.act === EPILOGUE_ACT &&
  saved.status === replayed.ending?.status &&
  saved.turn === replayed.turn &&
  JSON.stringify(saved.chronicle) === JSON.stringify(replayed.chronicle.slice(0, saved.chronicle.length)) &&
  settledWorld(saved.world) === settledWorld(replayed.world);

/** Opens a save's text as its seasons. Never throws. */
export function openRun(text: string, { content, events, players }: RunEngine): RunResult {
  const parsed = parseSave(text);
  if (!parsed.ok) return parsed;
  const { state, choices } = parsed.file;
  const { player } = state;
  const def = player && players.find((p) => (p.npc ?? null) === (player.npc ?? null));
  if (!def) return { ok: false, error: { k: 'damaged' } };
  try {
    const start = newGame({
      seed: state.seed,
      content,
      player: { ...def, name: player.name },
      canon: state.canon !== undefined,
    });
    const seasons = replayRun(start, choices, events);
    const last = seasons[seasons.length - 1];
    if (last && endedWithTheWar(state, last)) return { ok: true, seasons: [...seasons.slice(0, -1), state] };
    if (last && told(last) === told(state)) {
      // The viewer knows everything, but an unfinished game mustn't give away what its player has yet to find out.
      const spoils = last.status === 'playing' && !knowsAll(last);
      return { ok: true, seasons: spoils ? seasons.map(asSeen) : seasons };
    }
  } catch {
    // A card the save chose on is gone, or its choice is.
  }
  return { ok: false, error: { k: 'changed' } };
}
