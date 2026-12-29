// Canon mode (docs/CANON_MODE.md): a world made with newGame({ canon: true }) carries a list of what happens in the
// books, and is pushed toward it in three ways. canonTick (canonTick.ts) gives each beat a chance every season of its window (the
// pull), canonShield keeps the people it still needs from dying early, and canonSteer leans on the houses' choices.
// With state.canon unset nothing here does anything, and its rolls have a stream of their own.

import { CANON_LATE, CANON_SHIELD, CANON_STEER } from '../constants';
import type {
  CanonBeat,
  CanonBook,
  EntityId,
  EventId,
  FacId,
  FactionAction,
  GameState,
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

type Read = Pick<GameState, 'chronicle' | 'turn' | 'player'>;

/** Each beat of the book and what became of it. It works on any world, so a free one can be held against the books. */
export function canonProgress(state: Read, book: CanonBook): CanonProgress[] {
  return book.beats.map((beat) => progressOf(state, beat));
}

export function progressOf(state: Read, beat: CanonBeat): CanonProgress {
  const tag = tagOf(beat);
  const pushed = state.chronicle.filter((e) => e.tags.includes(tag));
  if (pushed.length > 0) return { beat, status: 'happened', events: pushed.map((e) => e.id) };
  if (state.player && !beat.inGame) return { beat, status: 'yours', events: [] };
  const last = beat.until + CANON_LATE;
  const alike = beat.alike?.map((a) => state.chronicle.find((e) => e.turn <= last && isLike(e, a)));
  if (alike && alike.length > 0 && alike.every((e) => e !== undefined)) {
    return { beat, status: 'otherwise', events: alike.map((e) => e.id) };
  }
  // A beat that can come by itself is given up only when that would be too late as well.
  return { beat, status: state.turn > (beat.alike ? last : beat.until) ? 'missed' : 'waiting', events: [] };
}

const isLike = (e: WorldEvent, a: NonNullable<CanonBeat['alike']>[number]): boolean =>
  e.type === a.type &&
  e.turn >= (a.since ?? 0) &&
  (a.by === undefined || e.refs[0] === a.by) &&
  a.refs.every((r) => e.refs.includes(r));

export const hasCome = (p: CanonProgress): boolean => p.status === 'happened' || p.status === 'otherwise';

// ---- The shield and the steer ----

/** What to multiply a character's chance of dying by, in a battle or of age. Cards and interventions don't ask. */
export function canonShield(state: Pick<GameState, 'canon' | 'turn'>, npc: NpcId): number {
  const until = state.canon?.shields[npc];
  return until !== undefined && state.turn <= until ? CANON_SHIELD : 1;
}

/** What to multiply a house's score for a choice by: CANON_STEER if a beat that is due next needs it, else 1. */
export function canonSteer(state: GameState, fac: FacId, action: FactionAction, target: EntityId | null): number {
  if (!state.canon) return 1;
  const leads = state.canon.beats.some(
    (beat) =>
      state.turn >= (beat.steerFrom ?? beat.from) &&
      state.turn <= beat.until &&
      beat.steer?.some((s) => s.fac === fac && s.action === action && (!s.target || s.target === target)) &&
      runsHere(state, beat) &&
      !hasCome(progressOf(state, beat)),
  );
  return leads ? CANON_STEER : 1;
}

export const runsHere = (state: Pick<GameState, 'player'>, beat: CanonBeat): boolean =>
  !state.player || beat.inGame === true;
