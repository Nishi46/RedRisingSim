// Canon mode (docs/CANON_MODE.md): a world made with newGame({ canon: true }) carries a list of what happens in the
// books, and is pushed toward it in three ways. canonTick (canonTick.ts) gives each beat a chance every season of its window (the
// pull), canonShield keeps the people it still needs from dying early, and canonSteer leans on the houses' choices.
// With state.canon unset nothing here does anything, and its rolls have a stream of their own.

import { actStartedFlag, CANON_LATE, CANON_SHIELD, CANON_STEER } from '../constants';
import type {
  CanonBeat,
  CanonBook,
  EntityId,
  EventId,
  FacId,
  FactionAction,
  GameState,
  InOneGame,
  NpcId,
  WorldEvent,
} from '../types';

export const CANON_TAG = 'canon';
export const tagOf = (beat: CanonBeat): string => `${CANON_TAG}:${beat.id}`;

// ---- Reading how it went ----

/**
 * 'happened': by a push. 'otherwise': the world got there by itself, by CANON_LATE seasons after the window. 'missed':
 * neither, and it is too late. 'waiting': still to come. 'yours': the player's story covers it.
 */
export type CanonStatus = 'happened' | 'otherwise' | 'missed' | 'waiting' | 'yours';

export interface CanonProgress {
  beat: CanonBeat;
  status: CanonStatus;
  /** The events that brought it, in order; empty unless it came. */
  events: EventId[];
}

type Read = Pick<GameState, 'chronicle' | 'turn' | 'player' | 'flags' | 'status' | 'canon'>;

/** Act 3 begins when the player's class leaves the Institute. */
const GRADUATED = actStartedFlag(3);

/**
 * When this beat can come, in turns, both ends included. In a game, one that needs the player's classmates waits for
 * them to graduate; if the story ends before that, it goes back to the books' own dates. InOneGame says what else can
 * move it.
 */
export function windowOf(
  state: Read,
  beat: Pick<CanonBeat, 'from' | 'until' | 'afterClass' | 'inGame'>,
): { from: number; until: number } {
  const one = oneGame(state, beat);
  if (one?.flag !== undefined) return { from: state.turn, until: state.turn };
  if (one?.trails !== undefined) return trailing(state, beat, one.trails);
  if (!state.player || !beat.afterClass) return beat;
  const left = state.flags[GRADUATED];
  if (typeof left === 'number') return { from: left + beat.afterClass[0], until: left + beat.afterClass[1] };
  return state.status === 'playing' ? { from: Infinity, until: Infinity } : beat;
}

/** The window of a beat that trails another, moved along if that one came late. */
function trailing(state: Read, beat: Pick<CanonBeat, 'from' | 'until'>, id: string): { from: number; until: number } {
  const lead = state.canon?.beats.find((b) => b.id === id);
  const came = lead && progressOf(state, lead).events.at(-1);
  const turn = came === undefined ? undefined : state.chronicle.find((e) => e.id === came)?.turn;
  if (!lead || turn === undefined || turn <= lead.until) return beat;
  return { from: turn + 1, until: turn + 1 + beat.until - beat.from };
}

/** Each beat of the book and what became of it. It works on any world, so a free one can be held against the books. */
export function canonProgress(state: Read, book: CanonBook): CanonProgress[] {
  return book.beats.map((beat) => progressOf(state, beat));
}

export function progressOf(state: Read, beat: CanonBeat): CanonProgress {
  const tag = tagOf(beat);
  const pushed = state.chronicle.filter((e) => e.tags.includes(tag));
  if (pushed.length > 0) return { beat, status: 'happened', events: pushed.map((e) => e.id) };
  if (!runsHere(state, beat)) return { beat, status: 'yours', events: [] };
  const { until } = windowOf(state, beat);
  const last = until + CANON_LATE;
  const alike = beat.alike?.map((a) => state.chronicle.find((e) => e.turn <= last && isLike(e, a)));
  if (alike && alike.length > 0 && alike.every((e) => e !== undefined)) {
    return { beat, status: 'otherwise', events: alike.map((e) => e.id) };
  }
  // A beat that can come by itself is given up only when that would be too late as well.
  return { beat, status: state.turn > (beat.alike ? last : until) ? 'missed' : 'waiting', events: [] };
}

const isLike = (e: WorldEvent, a: NonNullable<CanonBeat['alike']>[number]): boolean =>
  e.type === a.type &&
  e.turn >= (a.since ?? 0) &&
  (a.by === undefined || e.refs[0] === a.by) &&
  a.refs.every((r) => e.refs.includes(r));

export const hasCome = (p: CanonProgress): boolean => p.status === 'happened' || p.status === 'otherwise';

// ---- The shield and the steer ----

/** What to multiply a character's chance of dying by, in a battle or of age. Cards and interventions don't ask. */
export function canonShield(state: Read, npc: NpcId): number {
  const until = state.canon?.shields[npc];
  if (until === undefined) return 1;
  if (state.turn <= until) return CANON_SHIELD;
  // A beat that waits for the player's class still needs its people.
  const awaited = state.canon?.beats.some(
    (beat) =>
      beat.afterClass !== undefined &&
      runsHere(state, beat) &&
      state.turn <= windowOf(state, beat).until &&
      [...beat.needs, ...beat.does].some((x) => 'npc' in x && x.npc === npc),
  );
  return awaited ? CANON_SHIELD : 1;
}

/** What to multiply a house's score for a choice by: CANON_STEER if a beat that is due next needs it, else 1. */
export function canonSteer(state: GameState, fac: FacId, action: FactionAction, target: EntityId | null): number {
  if (!state.canon) return 1;
  const leads = state.canon.beats.some(
    (beat) =>
      state.turn >= (beat.steerFrom ?? windowOf(state, beat).from) &&
      state.turn <= windowOf(state, beat).until &&
      beat.steer?.some((s) => s.fac === fac && s.action === action && (!s.target || s.target === target)) &&
      runsHere(state, beat) &&
      !hasCome(progressOf(state, beat)),
  );
  return leads ? CANON_STEER : 1;
}

/** What is different about the beat in the game being played, or null: nothing, or it isn't this player's. */
const oneGame = (state: Pick<GameState, 'player'>, beat: Pick<CanonBeat, 'inGame'>): InOneGame | null =>
  typeof beat.inGame === 'object' && state.player?.npc === beat.inGame.playing ? beat.inGame : null;

export function runsHere(state: Pick<GameState, 'player' | 'flags'>, beat: CanonBeat): boolean {
  if (!state.player || beat.inGame === true) return true;
  const one = oneGame(state, beat);
  return one !== null && (one.flag === undefined || state.flags[one.flag] !== undefined);
}

/** The beat as it goes in this world or game. */
export function asPlayed(state: Pick<GameState, 'player'>, beat: CanonBeat): CanonBeat {
  const one = oneGame(state, beat);
  if (!one) return beat;
  const { chance = beat.chance, needs = beat.needs, does = beat.does, line = beat.line } = one;
  return { ...beat, chance, needs, does, ...(line ? { line } : {}) };
}
