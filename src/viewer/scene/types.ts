// Types for the Worlds view (ARCHITECTURE.md §10.4). Plain data, no three.js: the store and the panels use these too.

import type { FacId, LocId } from '../../sim';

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

// ---- Scene geometry (ticket 2.6). Conventions are documented at the top of camera.ts. ----

/** A point or direction in scene units: y up, right-handed. */
export type Vec3 = readonly [number, number, number];

/** The bodies that have a World stop, from the Sun outward. Phobos is seen from the Mars stop. */
export type WorldId = Exclude<BodyId, 'phobos'>;
export const WORLDS: readonly WorldId[] = ['earth', 'luna', 'mars', 'saturn'];

/** The Sun is drawn but has no stop. */
export type SceneBodyId = BodyId | 'sun';

/** Screen pixels, from the window's top left corner. */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The window in CSS pixels, and the unobstructed centre cell between the panels (where the scene is drawn). */
export interface Viewport {
  width: number;
  height: number;
  cell: Rect;
}

export interface BodyLayout {
  pos: Vec3;
  r: number;
}

export interface PlaceLayout {
  id: LocId;
  body: BodyId;
  /** Degrees; 0 for a place on the fallback ring. */
  lat: number;
  lon: number;
  pos: Vec3;
  /** Outward unit normal, for hiding labels past the limb; null on the fallback ring (always faces out). */
  normal: Vec3 | null;
  /** Sub-line under the place's name at the World stop, e.g. "beneath the crust". */
  sub: string | null;
  /** True when the place had no coordinates and sits on the fallback ring below Mars. */
  fallback: boolean;
}

/** Where a standard stands in its world's arc: index left to right, of count, at the given spacing (scene units). */
export interface ArcSlot {
  index: number;
  count: number;
  spacing: number;
}

export interface StandardLayout {
  id: FacId;
  /** The body the standard hangs over; its World stop is worldOf(body). */
  body: BodyId;
  /** The place it is tethered to as its seat, or null for a landless house (and the Sons). */
  seat: LocId | null;
  /** The foot of the pole; the banner rises from here, a constant size on screen. */
  pos: Vec3;
  /** 0..100: the banner grows with power. */
  power: number;
  alive: boolean;
  /** Null for the Sons, who stand off Mars's western limb instead of in an arc. */
  arc: ArcSlot | null;
}

/** View data: where everything stands. Stable across seasons except for what changed (seats, power, falls). */
export interface SceneLayout {
  bodies: Record<SceneBodyId, BodyLayout>;
  places: Partial<Record<LocId, PlaceLayout>>;
  standards: Partial<Record<FacId, StandardLayout>>;
}

/** Orbit limits at the World stop: drag rotates, scroll zooms between these distances from the target. */
export interface OrbitLimits {
  minDistance: number;
  maxDistance: number;
}

export interface CameraView {
  position: Vec3;
  target: Vec3;
  /** Only the World stop orbits. */
  orbit: OrbitLimits | null;
}
