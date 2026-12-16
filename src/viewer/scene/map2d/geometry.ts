// The flat map's geometry (viewer.md § "The Worlds, flat fallback"): the 3D scene's layout (layout.ts) drawn as a
// schematic in a fixed viewBox. The Core is on the left, Mars in the centre and largest, the Rim on the right. Places
// keep their latitude and longitude on their world's face, standards their slot in the arc above their world. Pure.

import { BODIES, placeList, standardList } from '../layout';
import { degToRad } from '../projection';
import type { PlaceLayout, Rect, SceneBodyId, SceneLayout, StandardLayout } from '../types';

export const VIEW = { w: 1000, h: 600 } as const;

export interface Point {
  x: number;
  y: number;
}

export interface FlatBody extends Point {
  r: number;
}

export const FLAT_BODIES: Readonly<Record<SceneBodyId, FlatBody>> = {
  sun: { x: 32, y: 400, r: 15 },
  earth: { x: 150, y: 400, r: 42 },
  luna: { x: 226, y: 318, r: 17 },
  mars: { x: 520, y: 385, r: 150 },
  phobos: { x: 742, y: 268, r: 10 },
  saturn: { x: 895, y: 385, r: 38 },
};

/** The line every world sits near, and the break in it that stands for the Belt. */
export const ECLIPTIC_Y = 392;
export const BELT_X = 792;
/** Saturn's ring, an ellipse around its disc. */
export const FLAT_RING = { rx: 68, ry: 13, tilt: -18 } as const;
/** The Lykos cutaway: a wedge from Mars's centre down through the crust, this many degrees either side of south. */
export const WEDGE_HALF_ANGLE = 35;

/** Places on worlds smaller than this can't hold a caption on their disc, so it goes around the disc instead. */
const SMALL_WORLD_R = 20;
/** Viewbox distance between neighbours in a standards' arc: worlds with a tight 3D arc get a tight flat one. */
const ARC_STEP = { wide: 90, tight: 60 } as const;
/** From a world's top edge to the foot of the pole in the middle of its arc. */
const ARC_LIFT = 32;
/** How much lower each step away from the middle stands (times the squared offset in slots). */
const ARC_DROOP = 20;
const FALLBACK_Y = 574;
const FALLBACK_RX = 150;

/** A place on its world's face, seen from the Sun's plane: longitude across, latitude up. */
export function flatPlace(p: PlaceLayout): Point {
  const b = FLAT_BODIES[p.body];
  if (p.fallback) {
    // The 3D fallback ring below Mars, seen edge on.
    const [dx, , dz] = [p.pos[0] - BODIES.mars.pos[0], 0, p.pos[2] - BODIES.mars.pos[2]];
    return { x: b.x + dx * (FALLBACK_RX / 3), y: FALLBACK_Y + dz * 3 };
  }
  const la = degToRad(p.lat);
  return { x: b.x + b.r * Math.cos(la) * Math.sin(degToRad(p.lon)), y: b.y - b.r * Math.sin(la) };
}

/** The foot of a standard's pole. The Sons have no arc slot: they keep their 3D offset from Mars, to its scale. */
export function flatStandard(s: StandardLayout): Point {
  const b = FLAT_BODIES[s.body];
  if (!s.arc) {
    const body = BODIES[s.body];
    const k = b.r / body.r;
    return { x: b.x + (s.pos[0] - body.pos[0]) * k, y: b.y - (s.pos[1] - body.pos[1]) * k };
  }
  const slot = s.arc.index - (s.arc.count - 1) / 2;
  const step = s.arc.spacing < 4 ? ARC_STEP.tight : ARC_STEP.wide;
  return { x: b.x + slot * step, y: b.y - b.r - ARC_LIFT + ARC_DROOP * slot * slot };
}

export interface BannerGeometry {
  /** Banner width and height; it grows with power (24 → 34 px on screen at the default window). */
  w: number;
  h: number;
  /** Centre of the banner, where arcs end and halos sit. */
  centre: Point;
  /** Pole, from its top (the banner's top edge) to its foot. */
  top: Point;
  foot: Point;
  halo: number;
}

export function bannerAt(foot: Point, power: number): BannerGeometry {
  const h = 29 + (Math.min(100, Math.max(0, power)) / 100) * 12;
  const pole = h * 1.5;
  const top = { x: foot.x, y: foot.y - pole };
  return { w: h * 0.86, h, top, foot, centre: { x: foot.x, y: top.y + h / 2 }, halo: h * 0.78 };
}

/** Half a place diamond's diagonal. */
export const DIAMOND = 9;
/** Ring radii around a place and around a banner; the second gold ring sits HALO_STEP outside the first. */
export const PLACE_RING = 15;
export const HALO_STEP = 6;

const box = (c: Point, rx: number, ry = rx): Rect => ({ x: c.x - rx, y: c.y - ry, w: rx * 2, h: ry * 2 });

const union = (a: Rect, b: Rect): Rect => {
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y };
};

export type Halo = 'selected' | 'event' | null;

const haloRadius = (first: number, halo: Halo): number =>
  halo === 'selected' ? first + HALO_STEP : halo === 'event' ? first : 0;

/** Everything drawn for a place: diamond, rings, and the disc of a small world, whose captions go around it. */
export function placeBox(p: PlaceLayout, halo: Halo, inRevolt: boolean): Rect {
  const at = flatPlace(p);
  const own = box(at, Math.max(DIAMOND, inRevolt ? PLACE_RING : 0, haloRadius(PLACE_RING, halo)));
  const body = FLAT_BODIES[p.body];
  return !p.fallback && body.r < SMALL_WORLD_R ? union(own, box(body, body.r)) : own;
}

/** Everything drawn for a standard: banner, pole and rings. */
export function standardBox(b: BannerGeometry, halo: Halo): Rect {
  const cloth = { x: b.foot.x - b.w / 2, y: b.top.y, w: b.w, h: b.foot.y - b.top.y };
  return halo ? union(cloth, box(b.centre, haloRadius(b.halo, halo))) : cloth;
}

export function bodyBox(id: SceneBodyId): Rect {
  const b = FLAT_BODIES[id];
  return id === 'saturn' ? box(b, FLAT_RING.rx, b.r) : box(b, b.r);
}

/** A curve between two points that bows upward, more the further apart they are, and stays inside the viewBox. */
export function arcPath(a: Point, b: Point): string {
  const bow = 24 + Math.hypot(b.x - a.x, b.y - a.y) * 0.45;
  const cy = Math.max(-60, (a.y + b.y) / 2 - bow);
  return `M${num(a.x)} ${num(a.y)} Q${num((a.x + b.x) / 2)} ${num(cy)} ${num(b.x)} ${num(b.y)}`;
}

/** The He-3 lane's first leg: from a mine, out through the crust and up to the docks at Phobos. */
export const liftPath = (mine: Point, hub: Point): string =>
  `M${num(mine.x)} ${num(mine.y)} C${num(mine.x + 110)} ${num(mine.y + 20)} ${num(hub.x - 10)} ${num(hub.y + 110)} ${num(hub.x)} ${num(hub.y)}`;

/** The second leg: Phobos to Luna, high over Mars and its standards. */
export const transitPath = (hub: Point, luna: Point): string =>
  `M${num(hub.x)} ${num(hub.y)} C${num(hub.x - 60)} 0 ${num(luna.x + 130)} 10 ${num(luna.x)} ${num(luna.y)}`;

/** The wedge cut out of Mars, as an SVG path. */
export function wedgePath(): string {
  const { x, y, r } = FLAT_BODIES.mars;
  const a = degToRad(WEDGE_HALF_ANGLE);
  const dx = r * Math.sin(a);
  const dy = r * Math.cos(a);
  return `M${num(x)} ${num(y)} L${num(x + dx)} ${num(y + dy)} A${num(r)} ${num(r)} 0 0 1 ${num(x - dx)} ${num(y + dy)} Z`;
}

export const num = (n: number): string => String(Math.round(n * 10) / 10);

/** How `preserveAspectRatio="xMidYMid meet"` fits the viewBox into a w × h cell. */
export interface Fit {
  k: number;
  ox: number;
  oy: number;
}

export function fitView(w: number, h: number): Fit {
  const k = Math.min(w / VIEW.w, h / VIEW.h);
  return { k, ox: (w - VIEW.w * k) / 2, oy: (h - VIEW.h * k) / 2 };
}

export const toScreen = (r: Rect, f: Fit): Rect => ({
  x: f.ox + r.x * f.k,
  y: f.oy + r.y * f.k,
  w: r.w * f.k,
  h: r.h * f.k,
});

/** Background stars at fixed, evenly scattered points (an additive recurrence, so no randomness is needed). */
export const STARS: readonly (Point & { r: number; o: number })[] = Array.from({ length: 90 }, (_, i) => ({
  x: ((i * 0.7548776662) % 1) * VIEW.w,
  y: ((i * 0.5698402909) % 1) * VIEW.h,
  r: 0.4 + ((i * 0.618) % 1) * 0.6,
  o: 0.2 + ((i * 0.382) % 1) * 0.5,
}));

export const flatPlaces = (layout: SceneLayout) => placeList(layout).map((p) => ({ p, at: flatPlace(p) }));
export const flatStandards = (layout: SceneLayout) =>
  standardList(layout).map((s) => ({ s, banner: bannerAt(flatStandard(s), s.power) }));
