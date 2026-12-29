import { SIDE_FLAG, TRUST_FLAG, TRUST_MAX, TURNED_FLAG, WAR_ENDING_FLAG } from '../../../sim/constants';
import type { CastRole, Condition, Effect, FacRef } from '../../../sim/events/dsl';
import type { FlagValue } from '../../../sim/types';

// What every Act 4 file shares (docs/ACT4_STORY.md): the flags, when each beat can come, and small builders.
//
// Flags: a4.beat1..a4.beat7 (each beat sets its own when it is played), SIDE_FLAG ('rising' or 'gold', set by the
// Strike), TURNED_FLAG (changed sides at beat 5), WAR_ENDING_FLAG (the outcome read at beat 7, set before the `end`).
// ENDING_FLAG (a3.ending) keeps what the Strike set. NPC tags: 'a4-second' (the player's second in this war),
// 'a4-rival' (who commands against them).

export { SIDE_FLAG, TURNED_FLAG, WAR_ENDING_FLAG };
export type Side = 'rising' | 'gold';

/** The first season since Act 4 began that each beat can come (actTurn: 0 is the Strike's own season). */
export const BEAT_FROM = { morning: 0, march: 2, mask: 4, cost: 6, offer: 8, known: 10, field: 12 } as const;

export const flag = (f: string): Condition => ({ k: 'flag', flag: f });
export const notFlag = (f: string): Condition => ({ k: 'not', c: flag(f) });
export const flagIs = (f: string, v: FlagValue): Condition => ({ k: 'flag', flag: f, op: '==', v });
export const set = (f: string, v: FlagValue = true): Effect => ({ k: 'flag', flag: f, v });
export const fromSeason = (v: number): Condition => ({ k: 'actTurn', op: '>=', v });
export const onSide = (s: Side): Condition => flagIs(SIDE_FLAG, s);
/** A beat's gate: the one before it is done, this one isn't, and its season has come. */
export const gate = (prev: string, done: string, from: number): Condition[] => [
  flag(prev),
  notFlag(done),
  fromSeason(from),
];

export const morale = (d: number): Effect => ({ k: 'player', field: 'morale', d });
export const health = (d: number): Effect => ({ k: 'player', field: 'health', d });
export const exposure = (d: number): Effect => ({ k: 'player', field: 'exposure', d });
/** Act 4's command is the army: gains and losses are as written (Act 3 scaled its gains). */
export const command = (d: number): Effect => ({ k: 'player', field: 'command', d });
export const opinion = (role: string, d: number): Effect => ({ k: 'opinion', role, d });
export const tag = (role: string, t: string): Effect => ({ k: 'npcTag', role, tag: t });
export const force = (fac: FacRef, field: 'reserve' | 'power' | 'wealth', d: number): Effect => ({
  k: 'force',
  fac,
  field,
  d,
});
export const story = (text: string, scope: 'world' | 'player' = 'player'): Effect => ({ k: 'chronicle', text, scope });
export const optional = (r: CastRole): CastRole => ({ ...r, optional: true });
/** A step on the Sons' trust ladder, kept in 0..TRUST_MAX. */
export const trust = (d: 1 | -1): Effect => ({ k: 'bump', flag: TRUST_FLAG, d, min: 0, max: TRUST_MAX });
