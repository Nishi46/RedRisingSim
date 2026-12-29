// Act 4's rising (ARCHITECTURE.md §7.4, ticket A4.1): while world.rising is set the Sons of Ares are an army that holds
// land, raises fighters on it and marches along the lanes of Mars. This file starts it, reads the map for it, and
// changes the map; the ordinary systems (society, faction AI, war) call it. With world.rising unset nothing here runs.

import { emit, findCause, findCauses } from '../chronicle';
import {
  COMMAND_PIVOT,
  COMMAND_SWAY,
  COMMIT_FRACTION,
  LOW_COLORS,
  MARCH_RESERVE_MIN,
  RISING_FREED_KEYS,
  RISING_FREED_OTHERS,
  RISING_GARRISON,
  RISING_HOME,
  RISING_LEVY_BASE,
  RISING_LEVY_MAX,
  RISING_LEVY_PER_THOUSAND,
  RISING_MARCHES_MAX,
  RISING_MARCH_ODDS,
  RISING_RESERVE,
  RISING_THEATRE,
  SIDE_FLAG,
} from '../constants';
import type { RisingOutcome } from '../events/dsl';
import type { Conflict, Delta, EventId, FacId, GameState, LocId, Location, World } from '../types';
import { getFaction, getLocation, midSentence } from './helpers';
import { neighbours } from './lanes';

export { RISING_THEATRE };

const SONS: FacId = 'fac_sons';

export const inTheatre = (loc: LocId): boolean => RISING_THEATRE.includes(loc);

/** Theatre places this world has, sorted by id. */
const theatre = (world: World): Location[] => [...RISING_THEATRE].sort().flatMap((id) => world.locations[id] ?? []);

const byGarrison = (a: Location, b: Location): number =>
  a.garrison - b.garrison || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

const isContested = (world: World, loc: LocId): boolean => world.conflicts.some((c) => c.target === loc);

// ---- Reading the map ----

/** Theatre places the Sons don't hold, one lane from one they do: weakest garrison first, ties by id. */
export function marchTargets(world: World): LocId[] {
  return theatre(world)
    .filter((l) => l.controller !== SONS && marchesFrom(world, l.id) !== null)
    .sort(byGarrison)
    .map((l) => l.id);
}

/** The held theatre place a march on `target` sets out from (the first by id), or null if none is one lane away. */
function marchesFrom(world: World, target: LocId): LocId | null {
  return neighbours(world, target).find((n) => inTheatre(n) && world.locations[n]?.controller === SONS) ?? null;
}

/** Theatre places held by others that the Sons are attacking now, then the rest of marchTargets, each in its order. */
export function threatenedPlaces(world: World): LocId[] {
  const attacked = theatre(world)
    .filter((l) => l.controller !== SONS && world.conflicts.some((c) => c.target === l.id && c.attacker === SONS))
    .sort(byGarrison)
    .map((l) => l.id);
  return [...attacked, ...marchTargets(world).filter((id) => !attacked.includes(id))];
}

/** Theatre places the Sons hold, most in danger first: under attack, then the thinnest garrison, ties by id. */
export function heldPlaces(world: World): LocId[] {
  return theatre(world)
    .filter((l) => l.controller === SONS)
    .sort((a, b) => Number(isContested(world, b.id)) - Number(isContested(world, a.id)) || byGarrison(a, b))
    .map((l) => l.id);
}

/** How the war stands on the map; null when there is no rising. */
export function risingOutcome(world: World): RisingOutcome | null {
  if (!world.rising) return null;
  const held = heldPlaces(world);
  if (held.length === 0) return 'crushed';
  const keys = RISING_FREED_KEYS.every((k) => held.includes(k));
  return keys && held.length >= RISING_FREED_KEYS.length + RISING_FREED_OTHERS ? 'freed' : 'truce';
}

/** A war (not a revolt) with the Sons on either side while the rising is on. */
export function isRisingWar(world: World, conflict: Conflict): boolean {
  return (
    world.rising !== undefined && conflict.kind === 'war' && (conflict.attacker === SONS || conflict.defender === SONS)
  );
}

/**
 * How much better or worse `by` fights this war for having the player on its side: by their command, and only in the
 * war of the rising while the story is on. The Golds of every house fight as one here, as the player commands for them.
 */
export function commandSway(state: GameState, conflict: Conflict, by: FacId): number {
  const side = state.flags[SIDE_FLAG];
  if (!state.player || state.status !== 'playing' || side === undefined) return 1;
  if (!isRisingWar(state.world, conflict) || (by === SONS) !== (side === 'rising')) return 1;
  return 1 + (COMMAND_SWAY * ((state.player.command ?? 0) - COMMAND_PIVOT)) / 100;
}

/** Whether `by` is already attacking `against` in a war. */
export function isMarchingOn(world: World, by: FacId, against: FacId): boolean {
  return world.conflicts.some((c) => c.kind === 'war' && c.attacker === by && c.defender === against);
}

/**
 * Where the Sons would march by themselves: the uncontested march target with the best odds (what they would commit ÷
 * the garrison and the relief its holder would send; ties in marchTargets order). Null with no rising, too small an
 * army, enough wars under way already, or no target worth the odds.
 */
export function marchChoice(world: World): { target: LocId; odds: number } | null {
  const sons = world.factions[SONS];
  if (!world.rising || !sons?.alive || sons.reserve < MARCH_RESERVE_MIN) return null;
  const marches = world.conflicts.filter((c) => c.kind === 'war' && c.attacker === SONS).length;
  if (marches >= RISING_MARCHES_MAX) return null;
  let best: { target: LocId; odds: number } | null = null;
  for (const target of marchTargets(world)) {
    if (isContested(world, target)) continue;
    const l = getLocation(world, target);
    const relief = world.factions[l.controller]?.reserve ?? 0;
    const odds = (COMMIT_FRACTION * sons.reserve) / Math.max(1, l.garrison + COMMIT_FRACTION * relief);
    if (odds >= RISING_MARCH_ODDS && (!best || odds > best.odds)) best = { target, odds };
  }
  return best;
}

// ---- Changing it ----

/** Puts a place in new hands at once, with this garrison, and ends the fighting over it. Null if already held. */
export function takePlace(
  draft: GameState,
  loc: LocId,
  by: FacId,
  garrison: number,
  causes: readonly EventId[],
  tags: readonly string[] = [],
): EventId | null {
  const world = draft.world;
  const place = world.locations[loc];
  const taker = world.factions[by];
  if (!place || !taker?.alive || place.controller === by) return null;
  const from = getFaction(world, place.controller);
  const garrisonBefore = place.garrison;
  place.controller = by;
  place.garrison = Math.max(0, garrison);
  const fights = world.conflicts.filter((c) => c.target === loc);
  const id = emit(draft, {
    type: 'control_change',
    text: `${taker.name} took ${place.name} from ${midSentence(from.name)}.`,
    refs: [by, from.id, loc],
    causes: [...causes, ...fights.map((c) => c.origin)],
    deltas: [{ entity: loc, field: 'garrison', from: garrisonBefore, to: place.garrison }],
    tags: [...tags],
  });
  // The taker's own attack has got what it came for, as a capture does; anyone else's has lost its enemy.
  for (const c of fights) {
    if (c.attacker === by) continue;
    emit(draft, {
      type: 'peace',
      text: `The fighting over ${place.name} ended, for ${midSentence(from.name)} no longer held it.`,
      refs: [c.attacker, c.defender, loc],
      causes: [id, c.origin],
    });
  }
  world.conflicts = world.conflicts.filter((c) => c.target !== loc);
  return id;
}

/**
 * Begins the rising: the Sons get their first army, and Lykos if they don't hold it. If they do, any siege of it goes
 * on, but has to win its battles again against the new garrison. Returns the event that began it (Rising.origin).
 */
export function startRising(
  draft: GameState,
  causes: readonly EventId[],
  tags: readonly string[] = [],
): EventId | null {
  const world = draft.world;
  const sons = world.factions[SONS];
  const home = world.locations[RISING_HOME];
  if (world.rising || world.peace || !sons?.alive || !home) return null;
  const allTags = [...new Set(['rising', ...tags])];

  const deltas: Delta[] = [{ entity: SONS, field: 'reserve', from: sons.reserve, to: sons.reserve + RISING_RESERVE }];
  sons.reserve += RISING_RESERVE;
  if (home.controller === SONS) {
    const garrison = Math.max(home.garrison, RISING_GARRISON);
    deltas.push({ entity: home.id, field: 'garrison', from: home.garrison, to: garrison });
    home.garrison = garrison;
    for (const c of world.conflicts) if (c.target === home.id) c.defenderLossStreak = 0;
  }
  const origin = emit(draft, {
    type: 'revolt',
    text: `${home.name} rose under ${midSentence(sons.name)}, and this time the rising had an army.`,
    refs: [home.id, SONS, ...(home.controller === SONS ? [] : [home.controller])],
    causes:
      causes.length > 0
        ? [...causes]
        : findCauses(draft, home.id, ['revolt', 'control_change', 'battle', 'riot', 'crackdown', 'recruit']),
    deltas,
    tags: allTags,
  });
  world.rising = { since: draft.turn, origin };
  takePlace(draft, home.id, SONS, RISING_GARRISON, [origin], allTags);
  return origin;
}

/**
 * The war for Mars is over: every war there stops, the Sons' army stands down, and whoever holds a place keeps it. Does
 * nothing the second time. Canon mode's rising, in a world with no player, never comes here.
 */
export function makePeace(draft: GameState, causes: readonly EventId[], tags: readonly string[] = []): EventId | null {
  const world = draft.world;
  if (world.peace) return null;
  const fought = findCause(draft, SONS, 'battle') ?? findCause(draft, SONS, 'control_change');
  const own = fought ?? world.rising?.origin;
  const id = emit(draft, {
    type: 'peace',
    text: 'The guns stopped on Mars, and each side kept what it held.',
    refs: [SONS, ...theatre(world).map((l) => l.id)],
    causes: [...causes, ...(own ? [own] : [])],
    tags: [...new Set(['rising', ...tags])],
  });
  world.conflicts = world.conflicts.filter((c) => !inTheatre(c.target));
  delete world.rising;
  world.peace = id;
  return id;
}

/**
 * The Sons march on a place one lane from their land: an ordinary war, fought by the war system. Its cause, besides
 * those given, is how they came to hold the place they set out from, or the rising itself.
 */
export function openMarch(
  draft: GameState,
  target: LocId,
  causes: readonly EventId[],
  tags: readonly string[] = [],
): EventId | null {
  const world = draft.world;
  const sons = world.factions[SONS];
  if (!world.rising || !sons?.alive) return null;
  if (!marchTargets(world).includes(target) || isContested(world, target)) return null;
  const place = getLocation(world, target);
  const holder = getFaction(world, place.controller);
  const from = marchesFrom(world, target);
  if (!holder.alive || !from) return null;
  const origin = emit(draft, {
    type: 'war_declared',
    text: `${sons.name} marched from ${getLocation(world, from).name} on ${midSentence(holder.name)} at ${place.name}.`,
    refs: [SONS, holder.id, target, from],
    causes: [...causes, findCause(draft, from, 'control_change') ?? world.rising.origin],
    tags: [...new Set(['rising', ...tags])],
  });
  world.conflicts.push({
    id: `cfl_${String(draft.turn)}_${SONS}_${target}`,
    kind: 'war',
    attacker: SONS,
    defender: holder.id,
    target,
    startedTurn: draft.turn,
    defenderLossStreak: 0,
    origin,
  });
  return origin;
}

/** Fighters a place raises for the rising in a season. */
export function levyOf(location: Location): number {
  const low = LOW_COLORS.reduce((sum, c) => sum + (location.population[c] ?? 0), 0);
  return Math.min(low, RISING_LEVY_MAX, RISING_LEVY_BASE + RISING_LEVY_PER_THOUSAND * low);
}

/**
 * Each theatre place the Sons hold sends its fighters to their reserve, except while it is under attack itself. Like a house's income and reinforcements, this writes no chronicle line.
 */
export function levyFighters(draft: GameState): void {
  const world = draft.world;
  const sons = world.factions[SONS];
  if (!world.rising || !sons?.alive) return;
  for (const id of heldPlaces(world)) {
    if (!isContested(world, id)) sons.reserve += levyOf(getLocation(world, id));
  }
}
