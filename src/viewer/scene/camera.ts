// Where the camera rests at each stop (viewer.md § "The stops", ARCHITECTURE.md §10.4). Pure: no three.js.
//
// Camera conventions (the r3f scene in 2.7 must reproduce these exactly):
// - Scene units are arbitrary and not to scale: Mars has radius 5 and sits at the origin (layout.ts).
// - Right-handed, y up. Longitude 0 on a body faces +z; the System is seen from +z, a little above the ecliptic.
// - A PerspectiveCamera with a vertical fov of FOV_DEG (42°), near NEAR, far FAR, aspect = window width / height,
//   positioned at `position` and calling lookAt(`target`) with up (0, 1, 0): no roll.
// - The canvas fills the window, but only the centre cell is unobstructed, so the optical centre is shifted onto it:
//   camera.setViewOffset(W, H, W / 2 - cellCentreX, H / 2 - cellCentreY, W, H). `target` then lands on the cell's
//   centre, and projection.ts's `project` gives the same pixels as three.js.
// - Standards are sprites with sizeAttenuation: false, centre (0.5, 0) (the foot of the pole), scale.y =
//   standardBaseScale(power) × standardScaleAt(stop) and scale.x = 0.8 × scale.y: a constant size on screen.

import type { FacId } from '../../sim';
import { BODIES, SATURN_RING, latLonDir, spreadStandards, standardList, worldOf } from './layout';
import {
  NEAR,
  add,
  basisFromBack,
  cross,
  dot,
  focalPx,
  normalize,
  scale,
  sphereSpan,
  standardRect,
  standardSizePx,
  sub,
} from './projection';
import type { BodyId, CameraStop, CameraView, SceneLayout, StandardLayout, Vec3, Viewport } from './types';

export { FAR, FOV_DEG, NEAR } from './projection';

/** Cell fraction kept clear around the subject at each fitted stop. Frame leaves room for its labels. */
export const MARGINS = { system: 0.06, world: 0.08, frame: 0.14 } as const;
/** At System and Frame standards show at 60% so a world's houses don't stack. */
export const FAR_STANDARD_SCALE = 0.6;
/** At the System stop, neighbouring standards over one world are spread to at least this many pixels apart. */
export const MIN_STANDARD_GAP_PX = 24;
/** How much one pass may widen Mars's arc only to clear the Sons, who then step west by a whole slot. */
const SONS_NUDGE = 1.05;
/** Orbit at the World stop: from this many radii of the world out to this many times the fitted distance. */
export const ORBIT_MIN_RADII = 1.6;
export const ORBIT_MAX_FACTOR = 1.6;

const SYSTEM_DIR: Vec3 = [0, 0.34, 1];
const FRAME_DIR: Vec3 = [0, 0.38, 1];
const WORLD_DIR: Vec3 = [0.18, 0.3, 1];
const SATURN_DIR: Vec3 = [-0.2, 0.45, 1];
/** The Sun's glow counts as part of its disc when fitting the System. */
const SUN_GLOW = 2;
/** A world is fitted a little larger than its disc (its atmosphere and place rings). */
const WORLD_PAD = 1.08;
/** Room around a place in a Frame, in scene units. */
const FRAME_PLACE_R = 1.5;

export const standardScaleAt = (stop: CameraStop): number =>
  stop.kind === 'system' || stop.kind === 'frame' ? FAR_STANDARD_SCALE : 1;

// ---- Fitting ----

/** Pixels a subject's drawing reaches beyond its anchor point on screen. */
export interface PadPx {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

export type FitSubject = { kind: 'point'; p: Vec3; pad?: PadPx } | { kind: 'sphere'; c: Vec3; r: number };

/** Centre of the subjects' bounding box (spheres count their full extent). */
function centreOf(subjects: readonly FitSubject[]): Vec3 {
  const axis = (i: 0 | 1 | 2): number => {
    let lo = Infinity;
    let hi = -Infinity;
    for (const s of subjects) {
      const [c, r] = s.kind === 'point' ? [s.p[i], 0] : [s.c[i], s.r];
      lo = Math.min(lo, c - r);
      hi = Math.max(hi, c + r);
    }
    return (lo + hi) / 2;
  };
  return [axis(0), axis(1), axis(2)];
}

/**
 * Fit subjects inside the unobstructed cell, seen from direction `dir` (from the target towards the camera), with a
 * margin in cell fractions on every side. The target is the centre of their bounding box; the distance is the
 * smallest that keeps every point (plus its pixel pad) and every sphere's exact silhouette inside, found by bisection.
 * One helper frames the System, each World and multi-world events.
 */
export function fitView(subjects: readonly FitSubject[], dir: Vec3, margin: number, viewport: Viewport): CameraView {
  const target = centreOf(subjects);
  const basis = basisFromBack(dir);
  const f = focalPx(viewport);
  const hw = (viewport.cell.w / 2) * (1 - 2 * margin);
  const hh = (viewport.cell.h / 2) * (1 - 2 * margin);
  const local = subjects.map((s) => {
    const d = sub(s.kind === 'point' ? s.p : s.c, target);
    return { s, x: dot(d, basis.right), y: dot(d, basis.up), z: dot(d, basis.back) };
  });

  const fits = (dist: number): boolean =>
    local.every(({ s, x, y, z }) => {
      const depth = dist - z;
      if (s.kind === 'sphere') {
        const sx = sphereSpan(x, depth, s.r, f);
        const sy = sphereSpan(y, depth, s.r, f);
        return !!sx && !!sy && sx[0] >= -hw && sx[1] <= hw && sy[0] >= -hh && sy[1] <= hh;
      }
      if (depth <= NEAR) return false;
      const pad = s.pad ?? { top: 0, bottom: 0, left: 0, right: 0 };
      const px = (x * f) / depth;
      const py = (y * f) / depth;
      return px - pad.left >= -hw && px + pad.right <= hw && py - pad.bottom >= -hh && py + pad.top <= hh;
    });

  let lo = Math.max(NEAR, ...local.map(({ s, z }) => z + (s.kind === 'sphere' ? s.r : 0) + NEAR));
  let hi = lo * 2 + 1;
  for (let i = 0; i < 60 && !fits(hi); i++) hi *= 2;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (fits(mid)) hi = mid;
    else lo = mid;
  }
  return { position: add(target, scale(basis.back, hi)), target, orbit: null };
}

/** A standard as a fit subject: the foot of its pole, with the banner rising above it at the stop's scale. */
function bannerSubject(s: StandardLayout, stopScale: number, viewport: Viewport): FitSubject {
  const { w, h } = standardSizePx(s.power, stopScale, viewport);
  return { kind: 'point', p: s.pos, pad: { top: h, bottom: 0, left: w / 2, right: w / 2 } };
}

const standardsOf = standardList;

// ---- The System stop: spread each world's standards to a 24 px gap, then fit ----

function fitSystem(layout: SceneLayout, viewport: Viewport): CameraView {
  const k = FAR_STANDARD_SCALE;
  const bodies: FitSubject[] = (['earth', 'luna', 'mars', 'phobos'] as const).map((b) => ({
    kind: 'sphere',
    c: BODIES[b].pos,
    r: BODIES[b].r,
  }));
  return fitView(
    [
      { kind: 'sphere', c: BODIES.sun.pos, r: BODIES.sun.r + SUN_GLOW },
      { kind: 'sphere', c: BODIES.saturn.pos, r: SATURN_RING.outer },
      ...bodies,
      ...standardsOf(layout).map((s) => bannerSubject(s, k, viewport)),
    ],
    SYSTEM_DIR,
    MARGINS.system,
    viewport,
  );
}

/**
 * For each body, the factor its arc must widen by so neighbours, left to right, clear the minimum gap (1 when they
 * already do). The Sons count as Mars's westernmost standard.
 */
function neededSpread(layout: SceneLayout, view: CameraView, viewport: Viewport): Partial<Record<BodyId, number>> {
  const byBody = new Map<BodyId, StandardLayout[]>();
  for (const s of standardsOf(layout)) byBody.set(s.body, [...(byBody.get(s.body) ?? []), s]);
  const out: Partial<Record<BodyId, number>> = {};
  for (const [body, list] of byBody) {
    const sorted = list.sort((a, b) => a.pos[0] - b.pos[0]);
    const rects = sorted.map((s) => standardRect(s.pos, s.power, FAR_STANDARD_SCALE, view, viewport));
    let ratio = 1;
    for (let i = 1; i < rects.length; i++) {
      const a = rects[i - 1];
      const b = rects[i];
      if (!a || !b) continue;
      const centres = b.x + b.w / 2 - (a.x + a.w / 2);
      const wanted = MIN_STANDARD_GAP_PX + (a.w + b.w) / 2;
      if (centres <= 0 || centres >= wanted) continue;
      // Any spread moves the Sons a full step west (spreadStandards), so their own tight gap asks only for a nudge.
      const inArc = sorted[i - 1]?.arc && sorted[i]?.arc;
      ratio = Math.max(ratio, inArc ? wanted / centres : Math.min(SONS_NUDGE, wanted / centres));
    }
    out[body] = ratio;
  }
  return out;
}

/** The System's layout: each world's arc widened until its standards stand at least 24 px apart on screen. */
function systemLayout(layout: SceneLayout, viewport: Viewport): SceneLayout {
  const spread: Partial<Record<BodyId, number>> = {};
  let drawn = layout;
  for (let i = 0; i < 12; i++) {
    const need = neededSpread(drawn, fitSystem(drawn, viewport), viewport);
    const tight = (Object.keys(need) as BodyId[]).filter((b) => (need[b] ?? 1) > 1);
    if (tight.length === 0) break;
    // overshoot a little: widening the arc pulls the camera back, which narrows the gaps again
    for (const b of tight) spread[b] = (spread[b] ?? 1) * (need[b] ?? 1) * 1.03;
    drawn = spreadStandards(layout, spread);
  }
  return drawn;
}

/** The layout as drawn at a stop: the System spreads crowded arcs; every other stop draws the layout as is. */
export function layoutAtStop(stop: CameraStop, layout: SceneLayout, viewport: Viewport): SceneLayout {
  return stop.kind === 'system' ? systemLayout(layout, viewport) : layout;
}

// ---- Place stops ----

/** How much of the window the cell gets, so a Place stop backs off far enough when the panels take room. */
export function cellFraction(viewport: Viewport): number {
  const { cell } = viewport;
  return Math.max(0.3, Math.min(1, Math.min(cell.h / viewport.height, (cell.w / viewport.width) * 1.15)));
}

/** The Lykos cutaway's axes: out through Lykos, east along the surface, and north. */
export function lykosAxes(lat: number, lon: number): { out: Vec3; east: Vec3; north: Vec3 } {
  const out = latLonDir(lat, lon);
  const rad = (lon * Math.PI) / 180;
  const east: Vec3 = [Math.cos(rad), 0, -Math.sin(rad)];
  return { out, east, north: normalize(cross(out, east)) };
}

function placeView(id: `loc_${string}`, layout: SceneLayout, viewport: Viewport): CameraView {
  const p = layout.places[id];
  if (!p) return fitSystem(layout, viewport);
  const b = BODIES[p.body];
  if (id === 'loc_lykos') {
    // A fixed three-quarter view into the wedge peeled out of Mars, the target just inside the crust.
    const k = 1 / cellFraction(viewport);
    const { out, east, north } = lykosAxes(p.lat, p.lon);
    const position = add(add(add(b.pos, scale(out, 15.5 * k)), scale(north, 4.5 * k)), scale(east, -2.5 * k));
    return { position, target: add(b.pos, scale(out, 1.6)), orbit: null };
  }
  const n = p.normal ?? [0, 0, 1];
  const position = add(add(p.pos, scale(n, Math.max(2.2, b.r * 0.75))), [0, b.r * 0.25, 0]);
  return { position, target: p.pos, orbit: null };
}

// ---- viewFor ----

/** Camera position and target for a stop, fitted to its subject inside the viewport's unobstructed cell. */
export function viewFor(stop: CameraStop, layout: SceneLayout, viewport: Viewport): CameraView {
  switch (stop.kind) {
    case 'system':
      return fitSystem(systemLayout(layout, viewport), viewport);
    case 'world': {
      const b = BODIES[stop.body];
      const extra: FitSubject[] =
        stop.body === 'mars'
          ? [{ kind: 'sphere', c: BODIES.phobos.pos, r: 1 }]
          : stop.body === 'saturn'
            ? [{ kind: 'sphere', c: b.pos, r: SATURN_RING.outer }]
            : [];
      const here = standardsOf(layout)
        .filter((s) => worldOf(s.body) === stop.body)
        .map((s) => bannerSubject(s, 1, viewport));
      const view = fitView(
        [{ kind: 'sphere', c: b.pos, r: b.r * WORLD_PAD }, ...extra, ...here],
        stop.body === 'saturn' ? SATURN_DIR : WORLD_DIR,
        MARGINS.world,
        viewport,
      );
      const fitted = Math.hypot(...sub(view.position, view.target));
      return { ...view, orbit: { minDistance: b.r * ORBIT_MIN_RADII, maxDistance: fitted * ORBIT_MAX_FACTOR } };
    }
    case 'place':
      return placeView(stop.id, layout, viewport);
    case 'frame': {
      const subjects = stop.ids.flatMap((id): FitSubject[] => {
        const s = layout.standards[id as FacId];
        if (s) return [bannerSubject(s, FAR_STANDARD_SCALE, viewport)];
        const p = layout.places[id as `loc_${string}`];
        return p ? [{ kind: 'sphere', c: p.pos, r: FRAME_PLACE_R }] : [];
      });
      if (subjects.length === 0) return viewFor({ kind: 'system' }, layout, viewport);
      return fitView(subjects, FRAME_DIR, MARGINS.frame, viewport);
    }
  }
}
