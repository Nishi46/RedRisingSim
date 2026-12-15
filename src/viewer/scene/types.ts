// Types for the Worlds view (ARCHITECTURE.md §10.4). Plain data, no three.js: the store and the panels use these too.

import type { LocId } from '../../sim';

/** The bodies the camera can visit. Phobos is a station seen from the Mars stop; its place is loc_phobos. */
export type BodyId = 'earth' | 'luna' | 'mars' | 'phobos' | 'saturn';

/** Camera stops, not free flight: you always know where you are, and Esc always backs out. */
export type CameraStop =
  | { kind: 'system' }
  | { kind: 'world'; body: BodyId }
  | { kind: 'place'; id: LocId }
  | { kind: 'frame'; ids: readonly string[]; label: string };

/** What the Lenses rail can switch on and off, in the order the rail lists them. */
export const LENSES = ['standards', 'places', 'wars', 'he3', 'relations'] as const;
export type Lens = (typeof LENSES)[number];

export const LENS_LABELS: Record<Lens, string> = {
  standards: 'House standards',
  places: 'Places',
  wars: 'Wars and revolts',
  he3: 'He-3 lanes',
  relations: 'Relations of the selection',
};

export const SYSTEM_STOP: CameraStop = { kind: 'system' };
