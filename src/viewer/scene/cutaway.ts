// The Lykos cutaway's geometry (viewer.md § "Signature moment"): a wedge of Mars opens around Lykos and its marker
// sinks to the mine. Pure; three/Cutaway.tsx draws it. "Peel" is how open the wedge is, 0..1.

import { lykosAxes } from './camera';
import { ease } from './flight';
import { BODIES, PLACE_COORDS } from './layout';
import { add, degToRad, dot, scale, sub } from './projection';
import type { CameraStop, PlaceLayout, Vec3 } from './types';

export const CUTAWAY_PLACE = 'loc_lykos';
/** Fully open, each cut face stands this far from Lykos's own meridian. */
const HALF_ANGLE = degToRad(42);
/** How far down the mine is, in radii of Mars. */
export const MINE_DEPTH = 0.34;
/** Opening takes this long while the camera is still flying, so it finishes just after it lands. */
const OPEN_IN_FLIGHT_MS = 2400;
const MOVE_MS = 1000;

const { lat, lon } = PLACE_COORDS[CUTAWAY_PLACE] ?? { lat: 0, lon: 0 };
export const AXES = lykosAxes(lat, lon);

export const peelTarget = (stop: CameraStop): 0 | 1 => (stop.kind === 'place' && stop.id === CUTAWAY_PLACE ? 1 : 0);

/** Moves the peel towards its target at a steady pace; `wedgeAngle` eases it. */
export function stepPeel(peel: number, target: 0 | 1, dtMs: number, inFlight: boolean): number {
  const step = dtMs / (target === 1 && inFlight ? OPEN_IN_FLIGHT_MS : MOVE_MS);
  return target === 1 ? Math.min(1, peel + step) : Math.max(0, peel - step);
}

/** The angle of each cut face from Lykos's meridian, in radians. */
export const wedgeAngle = (peel: number): number => HALF_ANGLE * ease(peel);

/** The inward normals of the two cut faces: a point is inside the wedge when it is on the positive side of both. */
export function wedgeNormals(angle: number): [Vec3, Vec3] {
  const out = scale(AXES.out, Math.sin(angle));
  const east = scale(AXES.east, Math.cos(angle));
  return [add(out, east), sub(out, east)];
}

/** The direction each cut face runs from Mars's axis to its surface. */
export function wedgeFaces(angle: number): [Vec3, Vec3] {
  const out = scale(AXES.out, Math.cos(angle));
  const east = scale(AXES.east, Math.sin(angle));
  return [sub(out, east), add(out, east)];
}

/** Whether the open wedge has removed this point of Mars. */
export function inWedge(p: Vec3, peel: number): boolean {
  if (peel <= 0) return false;
  const d = sub(p, BODIES.mars.pos);
  return wedgeNormals(wedgeAngle(peel)).every((n) => dot(d, n) > 1e-9);
}

/** Whether a place has lost its ground at this stop: at Lykos, its neighbours inside the wedge would hang in the air. */
export const groundGone = (p: Pick<PlaceLayout, 'id' | 'body' | 'pos'>, stop: CameraStop): boolean =>
  p.id !== CUTAWAY_PLACE && p.body === 'mars' && inWedge(p.pos, peelTarget(stop));

/** How far Lykos's marker has sunk from where it stands on the surface. */
export const sinkOffset = (peel: number): Vec3 => scale(AXES.out, -MINE_DEPTH * BODIES.mars.r * ease(peel));
