// The short names written on the Worlds view: banners, labels and the breadcrumb.

import type { FacId } from '../../sim';
import type { WorldId } from './types';

/** House Raa rules the Rim: its banner name differs from the world's, so the two labels can't be confused. */
const SHORT_NAMES: Readonly<Partial<Record<FacId, string>>> = { fac_rim: 'Raa' };

/** "House Augustus" → "Augustus", "The Sovereign (House Lune)" → "Sovereign". */
export const shortHouse = (id: FacId, name: string): string =>
  SHORT_NAMES[id] ?? name.replace(/ \(.*\)$/, '').replace(/^(House|The) /, '');

/** "Luna / Hyperion" → "Hyperion": the world already carries the first name. */
export const shortPlace = (name: string): string => name.split(' / ').at(-1) ?? name;

export const WORLD_NAMES: Readonly<Record<WorldId, { name: string; sub: string | null }>> = {
  earth: { name: 'The Core', sub: 'Earth' },
  luna: { name: 'Luna', sub: null },
  mars: { name: 'Mars', sub: null },
  saturn: { name: 'The Rim', sub: 'Moon Lords · Saturn' },
};
