// Dashboard selectors (ticket 2.6). Every series covers the whole history (index = turn), so the UI only has to draw
// the timeline cursor on top.

import { militaryOf, seasonLabel, type FacId, type GameState, type LocId } from '../../sim';
import { COLOR_ORDER, colorTier, type ColorTier } from './inspector';

const sortedKeys = <K extends string>(record: Partial<Record<K, unknown>>): K[] => (Object.keys(record) as K[]).sort();

/** Every id that appears in any state of the history, sorted. */
function unionIds<K extends string>(
  history: readonly GameState[],
  pick: (s: GameState) => Partial<Record<K, unknown>>,
): K[] {
  const ids = new Set<K>();
  for (const s of history) for (const id of Object.keys(pick(s)) as K[]) ids.add(id);
  return [...ids].sort();
}

// ---- factions ----

export type FactionMetric = 'power' | 'wealth' | 'military';

/** One row per season, flat for charting: { turn, label, fac_augustus: 65, fac_bellona: 55, … }. */
export type FactionSeriesRow = { turn: number; label: string } & { [faction: FacId]: number };

/** A faction metric over the whole history. Factions absent from a state are left out of that row. */
export function factionSeries(history: readonly GameState[], metric: FactionMetric): FactionSeriesRow[] {
  return history.map((s) => {
    const row: FactionSeriesRow = { turn: s.turn, label: seasonLabel(s.turn, s.startYear) };
    for (const id of sortedKeys(s.world.factions)) {
      const f = s.world.factions[id];
      if (!f) continue;
      row[id] = metric === 'military' ? militaryOf(s.world, id) : f[metric];
    }
    return row;
  });
}

/** The factions in a history, sorted by id, with their latest names: the legend for factionSeries. */
export function factionLegend(history: readonly GameState[]): { id: FacId; name: string }[] {
  const ids = unionIds(history, (s) => s.world.factions);
  return ids.map((id) => {
    let name: string = id;
    for (const s of history) name = s.world.factions[id]?.name ?? name;
    return { id, name };
  });
}

// ---- unrest ----

export interface Heatmap {
  locations: { id: LocId; name: string }[];
  turns: number[];
  /** values[locationIndex][turnIndex]; 0 where a location is missing from a state. */
  values: number[][];
}

/** Unrest per location per season, locations sorted by id. */
export function unrestHeatmap(history: readonly GameState[]): Heatmap {
  const ids = unionIds(history, (s) => s.world.locations);
  const locations = ids.map((id) => {
    let name: string = id;
    for (const s of history) name = s.world.locations[id]?.name ?? name;
    return { id, name };
  });
  return {
    locations,
    turns: history.map((s) => s.turn),
    values: ids.map((id) => history.map((s) => s.world.locations[id]?.unrest ?? 0)),
  };
}

// ---- He-3 ----

export interface He3Row {
  turn: number;
  label: string;
  produced: number;
  shipped: number;
  quota: number;
  shortfall: number;
  /** He-3 lost to detours and cut roads before the hub (trade routes); 0 where no mine has a route. */
  lostOnRoute: number;
  /** Wealth paid in tolls to the houses the He-3 passed through; 0 where no mine has a route. */
  tolls: number;
}

/** Each season's He-3 ledger (the accounting of the season that produced that state). */
export function he3Series(history: readonly GameState[]): He3Row[] {
  return history.map((s) => ({
    turn: s.turn,
    label: seasonLabel(s.turn, s.startYear),
    produced: s.world.ledger.produced,
    shipped: s.world.ledger.shipped,
    quota: s.world.ledger.quota,
    shortfall: s.world.ledger.shortfall,
    lostOnRoute: s.world.ledger.lostOnRoute ?? 0,
    tolls: s.world.ledger.tolls ?? 0,
  }));
}

// ---- Colors ----

export interface PyramidRow {
  color: (typeof COLOR_ORDER)[number];
  tier: ColorTier;
  /** Thousands of people, summed over every location. */
  population: number;
}

/**
 * Population by Color for all fourteen Colors, highest caste first (Gold … Red, the order of WORLD_BIBLE §3 and the
 * engine's COLORS). Draw it bottom-up for a pyramid with Red at the base. Colors with no one get 0.
 */
export function colorPyramid(state: GameState): PyramidRow[] {
  const locations = sortedKeys(state.world.locations)
    .map((id) => state.world.locations[id])
    .filter((l) => l !== undefined);
  return COLOR_ORDER.map((color) => ({
    color,
    tier: colorTier(color),
    population: locations.reduce((sum, l) => sum + (l.population[color] ?? 0), 0),
  }));
}
