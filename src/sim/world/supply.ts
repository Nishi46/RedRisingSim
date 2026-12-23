// Supply (ARCHITECTURE.md §7.4, Phase 6, ticket 8.1): how far an army fights from its own land, along the lanes.
// War weakens a far attacker by it, and faction AI marches on nearer places first.

import { SUPPLY_FLOOR, SUPPLY_PENALTY_PER_LANE } from '../constants';
import type { FacId, LocId, World } from '../types';
import { controlledLocations } from './helpers';
import { lanesOf, shortestPath } from './lanes';

/**
 * Lanes from the nearest place `faction` holds to `loc`: 0 when it holds `loc`, is landless, or the world has no lanes
 * (no supply line to speak of); Infinity when no lane path reaches it.
 */
export function supplyLanes(world: World, faction: FacId, loc: LocId): number {
  const held = controlledLocations(world, faction);
  if (held.length === 0 || lanesOf(world).length === 0) return 0;
  let best = Infinity;
  for (const from of held) {
    const path = shortestPath(world, from.id, loc);
    if (path) best = Math.min(best, path.length - 1);
  }
  return best;
}

/** The share of its strength an army keeps so far from home: 1 within one lane, less per extra lane, floored. */
export function supplyFactor(world: World, faction: FacId, loc: LocId): number {
  const extra = Math.max(0, supplyLanes(world, faction, loc) - 1);
  return Math.max(SUPPLY_FLOOR, 1 - SUPPLY_PENALTY_PER_LANE * extra);
}
