// A house's line takes its standard's border style (tokens.md § House standards), so the chart and the map agree and
// colour is never the only signal: martial solid, mercantile dashed, pious double, cunning dotted. A rebellion is drawn
// in --sons whatever its temperament, as its torn standard is.

import type { Faction } from '../../../sim';

export interface LineStyle {
  stroke: string;
  dash?: string;
  /** Pious: a double rule, drawn as a wide line with a dark core. */
  double?: boolean;
}

const BY_TEMPERAMENT: Record<Faction['temperament'], LineStyle> = {
  martial: { stroke: 'var(--color-war)' },
  mercantile: { stroke: 'var(--color-c-silver)', dash: '6 3' },
  pious: { stroke: 'var(--color-c-white)', double: true },
  cunning: { stroke: 'var(--color-c-violet)', dash: '2 3' },
};

export function houseStyle(faction: Pick<Faction, 'kind' | 'temperament'> | undefined): LineStyle {
  if (!faction) return { stroke: 'var(--color-neutral)' };
  if (faction.kind === 'rebellion') return { stroke: 'var(--color-sons)', dash: '10 2 3 2' };
  return BY_TEMPERAMENT[faction.temperament];
}

/** "House Augustus" → "Augustus"; "The Sons of Ares" → "Sons of Ares": short enough to label a line's end. */
export const shortName = (name: string): string => name.replace(/^(House|The) /, '');
