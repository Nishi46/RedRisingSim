// The colours of the places. The interface's colours are design tokens; these are paint, and only scenes use them.
// Banners follow tokens.md: a house's border tells its temperament, the Sons' is torn and red.

import type { Temperament } from '../../sim';

export const PAINT = {
  gold: 0xd4af37,
  he3: 0x6fc3e8,
  lamp: 0xffb46a,
  ember: 0xff5a26,
  shipLight: 0xffd9a0,
} as const;

export interface BannerPaint {
  ground: string;
  line: string;
  torn: boolean;
}

const HOUSES: Record<Temperament, BannerPaint> = {
  martial: { ground: '#3a1210', line: '#ee6a5f', torn: false },
  mercantile: { ground: '#1b2027', line: '#b8c0cc', torn: false },
  pious: { ground: '#2a2620', line: '#f2efe6', torn: false },
  cunning: { ground: '#2b1a3f', line: '#9a6ad6', torn: false },
};
const SONS: BannerPaint = { ground: '#8f1d14', line: '#e5402f', torn: true };

export const bannerPaint = (temperament: Temperament | null): BannerPaint => (temperament ? HOUSES[temperament] : SONS);
