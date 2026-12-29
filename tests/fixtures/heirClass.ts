// The heir's game with Darrow in the class, played with the real cards and the real book. Act 1 is played as it is; the
// heir's own beats of the later acts are stood in for by the flags they set, so the shared pool and his cards run.

import { produce } from 'immer';
import { canonContent, heir } from '../../src/content';
import { events } from '../../src/content/events';
import {
  advance,
  buildRegistry,
  getPending,
  newGame,
  startGame,
  type FlagValue,
  type GameState,
  type PendingView,
} from '../../src/sim';
import { actStartedFlag, ACT_STARTED_FLAG } from '../../src/sim/constants';
import type { Effect } from '../../src/sim/events/dsl';
import { applyEffects, newResolution } from '../../src/sim/events/effects';

export const fullReg = buildRegistry(events);
/** The turn the heir's Act 1 ends, and the class gathers (docs/GOLD_STORY.md). */
const GATHERS = 11;

export type OnStep = (before: GameState | null, after: GameState) => void;
export type Pick = (view: PendingView) => number;

/** Deterministic, and different from seed to seed. */
export function anyChoice(seed: number): Pick {
  let r = seed * 7919 + 1;
  return (view) => {
    const open = view.choices.flatMap((c, i) => (c.enabled ? [i] : []));
    r = (r * 1103515245 + 12345) % 2147483648;
    return open[r % open.length] ?? 0;
  };
}

export const apply = (state: GameState, effects: readonly Effect[]): GameState =>
  produce(state, (d) => {
    applyEffects(d, effects, { event: 'h.test', cast: {} }, newResolution());
  });

/** Healthy, unsuspected and playing: these tests are about him, not about how the heir's luck runs. */
export const steady = (state: GameState): GameState =>
  produce(state, (d) => {
    if (d.player) Object.assign(d.player, { health: 80, morale: 80, exposure: 0 });
  });

/** Plays until the turn, or the end. */
export function playTo(start: GameState, turn: number, pick: Pick, onStep?: OnStep): GameState {
  let s = start;
  while (s.status === 'playing' && s.turn < turn) {
    const view = getPending(s, fullReg);
    if (!view) throw new Error('no card waiting');
    const next = advance(s, { choice: pick(view) }, fullReg);
    onStep?.(s, next);
    s = next.status === 'playing' ? steady(next) : next;
  }
  return s;
}

/** Act 1, played out; null when the heir didn't live to go to the Institute. */
export function throughAct1(seed: number, canon = true, pick = anyChoice(seed), onStep?: OnStep): GameState | null {
  const start = startGame(newGame({ seed, content: canonContent, player: heir, canon }), fullReg);
  onStep?.(null, start);
  const s = playTo(start, GATHERS + 1, pick, onStep);
  const arrived = s.status === 'won' || s.status === 'playing';
  return arrived ? { ...s, status: 'playing', pending: null } : null;
}

/** The next act begins, its opening beats done. */
export function beginAct(state: GameState, act: 2 | 3 | 4, flags: Record<string, FlagValue> = {}): GameState {
  const s = produce(state, (d) => {
    d.act = act;
    d.pending = null;
    d.status = 'playing';
    d.flags[ACT_STARTED_FLAG] = d.turn;
    d.flags[actStartedFlag(act)] = d.turn;
    d.flags[`a${String(act)}.beat1`] = true;
    Object.assign(d.flags, flags);
  });
  return steady(act === 2 ? apply(s, [{ k: 'enrol' }, { k: 'sort', house: 'mars' }]) : s);
}

/** The class gathers; the first card of the year is waiting. */
export const gather = (state: GameState): GameState =>
  startGame(beginAct(state, 2, { 'a2.beat2': true, 'a2.beat3': true, 'a2.beat4': true }), fullReg);
