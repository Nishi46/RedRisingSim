// Display formatting shared by the panels. Pure, so it is tested without a DOM.

import { seasonLabel } from '../sim';

const NUMERALS: readonly (readonly [number, string])[] = [
  [1000, 'M'],
  [900, 'CM'],
  [500, 'D'],
  [400, 'CD'],
  [100, 'C'],
  [90, 'XC'],
  [50, 'L'],
  [40, 'XL'],
  [10, 'X'],
  [9, 'IX'],
  [5, 'V'],
  [4, 'IV'],
  [1, 'I'],
];

/** 768 → "DCCLXVIII": the year as the Society would carve it (tokens.md § Typography). */
export function romanNumeral(n: number): string {
  if (!Number.isInteger(n) || n < 1) throw new RangeError(`No Roman numeral for ${String(n)}`);
  let rest = n;
  let out = '';
  for (const [value, glyphs] of NUMERALS) {
    while (rest >= value) {
      out += glyphs;
      rest -= value;
    }
  }
  return out;
}

export interface SeasonReadout {
  /** "Summer 768 PCE" */
  season: string;
  /** "DCCLXVIII" */
  roman: string;
  /** "season 125 / 200" */
  position: string;
}

/** The timeline's readout for a turn. */
export function seasonReadout(turn: number, startYear: number, maxSeasons: number): SeasonReadout {
  const label = seasonLabel(turn, startYear);
  const year = Number(label.split(' ')[1]);
  return {
    season: `${label} PCE`,
    roman: romanNumeral(year),
    position: `season ${String(turn)} / ${String(maxSeasons)}`,
  };
}
