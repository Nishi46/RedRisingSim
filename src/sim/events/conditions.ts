// Event conditions (ARCHITECTURE.md §8): pure checks of the state against a card's conditions, choice requirements and
// weight modifiers. An unknown faction or location, or an unbound optional role, makes a condition false rather than
// throwing, so content can name things that may not exist in every run.

import { ACT_STARTED_FLAG, HAPPENED_WITHIN } from '../constants';
import type { EventId, FlagValue, GameState, LocId, Player } from '../types';
import { militaryOf } from '../world/helpers';
import { risingOutcome } from '../world/rising';
import { atWar, placesHeld } from './command';
import type { Condition, EventContext, LocRef, Op, WorldFact } from './dsl';
import { remembersAny } from './memory';

/** The player, or a clear error: events only run in game mode. */
export function requirePlayer(state: Pick<GameState, 'player'>, what: string): Player {
  if (!state.player) throw new Error(`event ${what} needs a player, but there is no player (world-only mode)`);
  return state.player;
}

/** Resolves 'here' to the player's location and 'place' to the card's (EventContext.place), or null when it has none. */
export function resolveLoc(
  state: Pick<GameState, 'player'>,
  loc: LocRef,
  place: LocId | undefined,
  what: string,
): LocId | null {
  if (loc === 'place') return place ?? null;
  return loc === 'here' ? requirePlayer(state, what).location : loc;
}

/** == and != compare any two values strictly; ordering ops need two numbers and are false otherwise. */
export function compare(a: FlagValue, op: Op, b: FlagValue): boolean {
  if (op === '==') return a === b;
  if (op === '!=') return a !== b;
  if (typeof a !== 'number' || typeof b !== 'number') return false;
  switch (op) {
    case '<':
      return a < b;
    case '<=':
      return a <= b;
    case '>':
      return a > b;
    case '>=':
      return a >= b;
  }
}

export function evaluateCondition(state: GameState, c: Condition, ctx: EventContext): boolean {
  switch (c.k) {
    case 'stat':
      return compare(requirePlayer(state, "condition 'stat'").stats[c.stat], c.op, c.v);
    case 'player':
      return compare(requirePlayer(state, "condition 'player'")[c.field] ?? 0, c.op, c.v);
    case 'flag': {
      const value = state.flags[c.flag];
      if (c.op === undefined) return value !== undefined;
      // An unset flag equals nothing, so only != holds.
      if (value === undefined || c.v === undefined) return c.op === '!=' && value !== c.v;
      return compare(value, c.op, c.v);
    }
    case 'loc': {
      const id = resolveLoc(state, c.loc, ctx.place, "condition 'loc' here");
      const location = id === null ? undefined : state.world.locations[id];
      return location ? compare(location[c.field], c.op, c.v) : false;
    }
    case 'faction': {
      const faction = state.world.factions[c.fac];
      if (!faction) return false;
      const value = c.field === 'military' ? militaryOf(state.world, c.fac) : faction[c.field];
      return compare(value, c.op, c.v);
    }
    case 'rep':
      return compare(requirePlayer(state, "condition 'rep'").reputation[c.fac] ?? 0, c.op, c.v);
    case 'world':
      return worldFact(state, c.field) === c.v;
    case 'turn':
      return compare(state.turn, c.op, c.v);
    case 'actTurn':
      return compare(seasonsIntoAct(state), c.op, c.v);
    case 'playing':
      return (requirePlayer(state, "condition 'playing'").npc ?? null) === c.npc;
    case 'born':
      return requirePlayer(state, "condition 'born'").trueColor === c.color;
    case 'happened':
      return findHappened(state, c, ctx.place) !== null;
    case 'cast': {
      const id = ctx.cast[c.role];
      const npc = id === undefined ? undefined : state.npcs[id];
      if (!npc) return false;
      const value = c.field === 'opinion' ? npc.opinionOfPlayer : npc[c.field];
      return compare(value, c.op, c.v);
    }
    case 'remembers': {
      const id = ctx.cast[c.role];
      const npc = id === undefined ? undefined : state.npcs[id];
      return npc !== undefined && remembersAny(npc, c.kinds);
    }
    case 'atWar':
      return atWar(state, c.fac);
    case 'holds':
      return compare(placesHeld(state, c.fac, c.among), c.op, c.v);
    case 'outcome':
      return risingOutcome(state.world) === c.is;
    case 'all':
      return c.of.every((sub) => evaluateCondition(state, sub, ctx));
    case 'any':
      return c.of.some((sub) => evaluateCondition(state, sub, ctx));
    case 'not':
      return !evaluateCondition(state, c.c, ctx);
  }
}

/** Seasons since the current act began: turn minus the ACT_STARTED_FLAG ('setAct' sets it), or the turn in Act 1. */
export function seasonsIntoAct(state: Pick<GameState, 'turn' | 'flags'>): number {
  const started = state.flags[ACT_STARTED_FLAG];
  return state.turn - (typeof started === 'number' ? started : 0);
}

/**
 * The latest chronicle event that satisfies a `happened` condition, or null: a card can cite it as a cause. `place` is
 * the card's, for `at: 'place'`.
 */
export function findHappened(
  state: GameState,
  c: Extract<Condition, { k: 'happened' }>,
  place?: LocId,
): EventId | null {
  const since = state.turn - (c.within ?? HAPPENED_WITHIN);
  const at = c.at === undefined ? null : resolveLoc(state, c.at, place, "condition 'happened'");
  if (c.at !== undefined && at === null) return null;
  for (let i = state.chronicle.length - 1; i >= 0; i--) {
    const e = state.chronicle[i];
    if (!e || e.turn < since) break;
    if (e.type !== c.type || (at !== null && !e.refs.includes(at))) continue;
    if (c.who !== undefined && !e.refs.includes(c.who)) continue;
    if (c.tag === undefined || e.tags.includes(c.tag)) return e.id;
  }
  return null;
}

function worldFact(state: GameState, field: WorldFact): boolean {
  switch (field) {
    case 'atWar':
      return state.world.conflicts.some((cf) => cf.kind === 'war');
    case 'revoltActive': {
      const here = requirePlayer(state, "condition 'world.revoltActive'").location;
      return state.world.conflicts.some((cf) => cf.kind === 'revolt' && cf.target === here);
    }
    case 'quotaShortfall':
      return state.world.ledger.shortfall > 0;
    case 'lieRevealed':
      return state.world.lieRevealed;
  }
}

/** True when every condition passes; no conditions pass. */
export function evaluateAll(state: GameState, cs: readonly Condition[] | undefined, ctx: EventContext): boolean {
  return (cs ?? []).every((c) => evaluateCondition(state, c, ctx));
}
