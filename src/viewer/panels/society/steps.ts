// The Society pyramid's numbers: each Color's share of the population and the width of its translucent fill, on a
// log scale by default because Red dwarfs Gold. Pure, so it is testable without a DOM.

import type { Color, GameState, LocId } from '../../../sim';
import { colorPyramid, nameOf, type ColorTier, type PyramidRow } from '../../selectors';

export type PyramidScale = 'log' | 'linear';

export const TIER_LABEL: Record<ColorTier, string> = { high: 'highColors', mid: 'midColors', low: 'lowColors' };
export const TIERS: readonly ColorTier[] = ['high', 'mid', 'low'];

export interface PyramidStep extends PyramidRow {
  /** 0..1 of the whole population. */
  share: number;
  /** 0..1: the fill's width, relative to the largest Color. */
  fill: number;
}

export function pyramidSteps(state: GameState, scale: PyramidScale): PyramidStep[] {
  const rows = colorPyramid(state);
  const total = rows.reduce((s, r) => s + r.population, 0);
  const max = Math.max(0, ...rows.map((r) => r.population));
  const measure = (n: number) => (scale === 'log' ? Math.log10(1 + n) : n);
  return rows.map((r) => ({
    ...r,
    share: total > 0 ? r.population / total : 0,
    fill: max > 0 ? measure(r.population) / measure(max) : 0,
  }));
}

/** 0.004 → "0.4%", 0.5 → "50%". */
export function formatShare(share: number): string {
  const pct = share * 100;
  return `${pct < 1 ? pct.toFixed(1) : String(Math.round(pct))}%`;
}

export const colorLabel = (color: Color): string => color.charAt(0).toUpperCase() + color.slice(1);

/** Dark pips (Obsidian, Brown, Red) get a --ring outline so they never vanish on glass (viewer.md § Accessibility). */
export const RINGED: ReadonlySet<Color> = new Set<Color>(['brown', 'obsidian', 'red']);

/**
 * Where a Color lives at this state: thousands per place, largest first. The selectors give this only as formatted
 * inspector text, so it is read here from the state's locations.
 */
export function colorHomes(state: GameState, color: Color): { id: LocId; name: string; population: number }[] {
  return (Object.keys(state.world.locations) as LocId[])
    .sort()
    .map((id) => ({ id, name: nameOf(state, id), population: state.world.locations[id]?.population[color] ?? 0 }))
    .filter((h) => h.population > 0)
    .sort((a, b) => b.population - a.population);
}
