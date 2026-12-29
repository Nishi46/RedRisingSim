// Small pure helpers shared by every world system. Iteration helpers return ids in sorted order so results never
// depend on object insertion order (ARCHITECTURE.md §5).

import { SEASON_NAMES, SEASONS_PER_YEAR } from '../constants';
import type { FacId, Faction, GameState, LocId, Location, Npc, NpcId, World } from '../types';

export const clamp = (v: number, min: number, max: number): number => Math.min(max, Math.max(min, v));
export const clampMeter = (v: number): number => clamp(v, 0, 100);
export const clampRelation = (v: number): number => clamp(v, -100, 100);

export function sortedIds<K extends string>(record: Partial<Record<K, unknown>>): K[] {
  return (Object.keys(record) as K[]).sort();
}

export function getFaction(world: World, id: FacId): Faction {
  const f = world.factions[id];
  if (!f) throw new Error(`Unknown faction ${id}`);
  return f;
}

export function getLocation(world: World, id: LocId): Location {
  const l = world.locations[id];
  if (!l) throw new Error(`Unknown location ${id}`);
  return l;
}

export function getNpc(state: Pick<GameState, 'npcs'>, id: NpcId): Npc {
  const n = state.npcs[id];
  if (!n) throw new Error(`Unknown NPC ${id}`);
  return n;
}

/** Living factions, sorted by id. */
export function livingFactions(world: World): Faction[] {
  return sortedIds(world.factions)
    .map((id) => getFaction(world, id))
    .filter((f) => f.alive);
}

/** Locations a faction controls, sorted by id. */
export function controlledLocations(world: World, faction: FacId): Location[] {
  return sortedIds(world.locations)
    .map((id) => getLocation(world, id))
    .filter((l) => l.controller === faction);
}

/** Total military: reserve plus the garrisons of every location the faction controls. */
export function militaryOf(world: World, faction: FacId): number {
  const f = getFaction(world, faction);
  return f.reserve + controlledLocations(world, faction).reduce((sum, l) => sum + l.garrison, 0);
}

export function relation(world: World, a: FacId, b: FacId): number {
  if (a === b) return 100;
  return world.relations[a]?.[b] ?? 0;
}

/** Sets a relation on both sides, clamped to -100..100. */
export function setRelation(world: World, a: FacId, b: FacId, value: number): void {
  if (a === b) return;
  const v = clampRelation(value);
  (world.relations[a] ??= {})[b] = v;
  (world.relations[b] ??= {})[a] = v;
}

export function adjustRelation(world: World, a: FacId, b: FacId, delta: number): void {
  setRelation(world, a, b, relation(world, a, b) + delta);
}

export function isAtWar(world: World, a: FacId, b: FacId): boolean {
  return world.conflicts.some(
    (c) => c.kind === 'war' && ((c.attacker === a && c.defender === b) || (c.attacker === b && c.defender === a)),
  );
}

/** Is this the NPC the player is playing? The world doesn't run them. */
export const isPlayed = (state: Pick<GameState, 'player'>, id: NpcId): boolean => state.player?.npc === id;

/** Named NPCs alive at a location, sorted by id, without the one the player is playing. */
export function npcsAt(state: Pick<GameState, 'npcs' | 'player'>, location: LocId): Npc[] {
  return sortedIds(state.npcs)
    .map((id) => getNpc(state, id))
    .filter((n) => n.alive && n.location === location && !isPlayed(state, n.id));
}

/** "The Sons of Ares" → "the Sons of Ares", for a name in the middle of a sentence. */
export const midSentence = (name: string): string => name.replace(/^The /, 'the ');

export function totalPopulation(location: Location): number {
  return Object.values(location.population).reduce((sum: number, n) => sum + n, 0);
}

export function seasonOf(turn: number): number {
  return ((turn % SEASONS_PER_YEAR) + SEASONS_PER_YEAR) % SEASONS_PER_YEAR;
}

export function yearOf(turn: number, startYear: number): number {
  return startYear + Math.floor(turn / SEASONS_PER_YEAR);
}

/** "Summer 739" */
export function seasonLabel(turn: number, startYear: number): string {
  return `${SEASON_NAMES[seasonOf(turn) as 0 | 1 | 2 | 3]} ${String(yearOf(turn, startYear))}`;
}
