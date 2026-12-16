// Camera flights between stops (viewer.md § Transitions). Pure: the rig samples `at` each frame with its own clock.

import { BODIES } from './layout';
import { add, distance, length, scale, sub } from './projection';
import type { CameraView, Vec3 } from './types';

export const FLIGHT_MS = 1500;
/** Added to the longest flights; a flight this many units long gets all of it. */
export const FLIGHT_EXTRA_MS = 900;
export const FLIGHT_LONG = 120;
/** The path rises by this share of its length at the middle. */
export const FLIGHT_LIFT = 0.18;
/** The camera keeps this many radii from a world's centre, unless its stop is nearer than that. */
const CLEARANCE = 1.25;

export const flightMs = (from: CameraView, to: CameraView): number =>
  FLIGHT_MS + FLIGHT_EXTRA_MS * Math.min(1, distance(from.position, to.position) / FLIGHT_LONG);

/** Ease-in-out cubic. */
export const ease = (t: number): number => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);

const mix = (a: Vec3, b: Vec3, t: number): Vec3 => add(a, scale(sub(b, a), t));

/** Pushes a point out of any world it is inside of or skimming. `keepOf` can allow a nearer pass. */
export function clearOfWorlds(p: Vec3, keepOf: (pos: Vec3, keep: number) => number = (_, keep) => keep): Vec3 {
  let out = p;
  for (const { pos, r } of Object.values(BODIES)) {
    const keep = keepOf(pos, r * CLEARANCE);
    const off = sub(out, pos);
    const d = length(off);
    if (d < keep) out = add(pos, d < 1e-6 ? [0, keep, 0] : scale(off, keep / d));
  }
  return out;
}

/** The camera at `t` (0..1 of the flight's time). At 1 it is exactly the target view. */
export function flightAt(from: CameraView, to: CameraView, t: number): CameraView {
  if (t >= 1) return to;
  const k = ease(Math.max(0, t));
  const lift = Math.sin(Math.PI * k) * FLIGHT_LIFT * distance(from.position, to.position);
  const position = add(mix(from.position, to.position, k), [0, lift, 0]);
  return {
    // A stop may sit nearer than the clearance (a place on the ground), so its own distance is always allowed.
    position: clearOfWorlds(position, (pos, keep) =>
      Math.min(keep, distance(from.position, pos), distance(to.position, pos)),
    ),
    target: mix(from.target, to.target, k),
    orbit: null,
  };
}
