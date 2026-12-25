// Event selection (ARCHITECTURE.md §8): which card comes next. Priority: a chain from the last choice (handled by
// advance), then the first eligible spine card in id order, then a world reaction (WORLD_EVENT_CHANCE), then a weighted
// ambient card. Every roll uses the 'events' stream keyed by the card slot, so the two cards of a season roll apart.

import { EVENT_WEIGHT, WORLD_EVENT_CHANCE } from '../constants';
import { rngFor } from '../rng';
import type { EventId, GameState, NpcId, PendingEvent } from '../types';
import { castEvent } from './cast';
import { evaluateAll, evaluateCondition, findHappened } from './conditions';
import type { EventDef, EventKind } from './dsl';
import { regencyRole, seatingOf } from './heads';
import type { EventRegistry } from './registry';

/** The card is open to be drawn on its own terms: act, unique, cooldown. Conditions and cast aren't checked here. */
function openByHistory(state: GameState, def: EventDef): boolean {
  if (def.act !== 'any' && def.act !== state.act) return false;
  const record = state.eventHistory[def.id];
  if (!record) return true;
  if (def.unique === true && record.count > 0) return false;
  return state.turn - record.lastFired >= (def.cooldown ?? 0);
}

/** Casts the card and checks its conditions against that cast: the cast, or null if either fails. */
export function castAndCheck(state: GameState, def: EventDef): Record<string, NpcId> | null {
  const cast = castEvent(state, def);
  if (cast === null) return null;
  return evaluateAll(state, def.conditions, { event: def.id, cast }) ? cast : null;
}

/** The cast the card would be drawn with now, or null when it isn't eligible. */
export function eligibleCast(state: GameState, def: EventDef): Record<string, NpcId> | null {
  return openByHistory(state, def) ? castAndCheck(state, def) : null;
}

export function eligible(state: GameState, def: EventDef): boolean {
  return eligibleCast(state, def) !== null;
}

/** The card's draw weight: its weight (EVENT_WEIGHT by default) times every weightMod whose condition holds. */
export function weightOf(state: GameState, def: EventDef, cast: Readonly<Record<string, NpcId>>): number {
  let w = def.weight ?? EVENT_WEIGHT;
  for (const mod of def.weightMods ?? []) {
    if (evaluateCondition(state, mod.when, { event: def.id, cast })) w *= mod.mul;
  }
  return w;
}

/**
 * The chronicle events a card responds to: those its top-level `happened` conditions matched, and those that seated the
 * people its `newHead` roles cast, or began the regency of its `regency` roles.
 */
export function causesOf(state: GameState, def: EventDef, cast: Readonly<Record<string, NpcId>>): EventId[] {
  const out: EventId[] = [];
  for (const c of def.conditions ?? []) {
    if (c.k !== 'happened') continue;
    const id = findHappened(state, c);
    if (id !== null && !out.includes(id)) out.push(id);
  }
  for (const role of Object.keys(def.cast ?? {}).sort()) {
    const npc = cast[role];
    if (!npc) continue;
    const { newHead, regency } = def.cast?.[role] ?? {};
    const seated = newHead ? seatingOf(state, npc, newHead) : null;
    const held = regency ? (regencyRole(state, regency)?.event ?? null) : null;
    for (const id of [seated, held]) if (id !== null && !out.includes(id)) out.push(id);
  }
  return out;
}

export function pendingFor(state: GameState, def: EventDef, cast: Record<string, NpcId>): PendingEvent {
  return { event: def.id, cast, turn: state.turn, causes: causesOf(state, def, cast) };
}

interface Candidate {
  def: EventDef;
  cast: Record<string, NpcId>;
}

/** Eligible cards of one kind, in sorted id order, each with its cast. `skip` filters out cards first. */
export function eligibleOfKind(
  state: GameState,
  events: EventRegistry,
  kind: EventKind,
  skip: (def: EventDef) => boolean = () => false,
): Candidate[] {
  const out: Candidate[] = [];
  for (const id of Object.keys(events).sort()) {
    const def = events[id];
    // A triggered card (the confrontation) is only ever shown by its trigger (exposure.ts), never drawn.
    if (def?.kind !== kind || def.trigger !== undefined || skip(def)) continue;
    const cast = eligibleCast(state, def);
    if (cast !== null) out.push({ def, cast });
  }
  return out;
}

/** A weighted pick among the candidates with a positive weight, or null if there are none. */
export function pickWeighted(state: GameState, pool: readonly Candidate[], subkey: string): Candidate | null {
  const weighted = pool
    .map((c) => ({ c, w: weightOf(state, c.def, c.cast) }))
    .filter((x) => Number.isFinite(x.w) && x.w > 0);
  if (weighted.length === 0) return null;
  return rngFor(state, 'events', subkey).weighted(weighted, (x) => x.w).c;
}

/**
 * The next card for this slot of the season (1 = first), or null if no card is eligible. A world card is drawn with
 * WORLD_EVENT_CHANCE when one is eligible; when no ambient card is, an eligible world card is drawn regardless.
 */
export function drawCard(state: GameState, events: EventRegistry, slot: number): PendingEvent | null {
  const spine = eligibleOfKind(state, events, 'spine')[0];
  if (spine) return pendingFor(state, spine.def, spine.cast);

  const world = eligibleOfKind(state, events, 'world');
  const tryWorld = (): PendingEvent | null => {
    const pick = pickWeighted(state, world, `world:${String(slot)}`);
    return pick ? pendingFor(state, pick.def, pick.cast) : null;
  };
  if (world.length > 0 && rngFor(state, 'events', `worldChance:${String(slot)}`).chance(WORLD_EVENT_CHANCE)) {
    const card = tryWorld();
    if (card) return card;
  }
  const ambient = pickWeighted(state, eligibleOfKind(state, events, 'ambient'), `ambient:${String(slot)}`);
  if (ambient) return pendingFor(state, ambient.def, ambient.cast);
  return tryWorld();
}
