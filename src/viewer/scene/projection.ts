// Plain vector math and a perspective projection that matches the r3f camera exactly (conventions in camera.ts).
// No three.js here: the camera fit, the label placer, the tests and the 2D fallback all use these.

import type { CameraView, Rect, Vec3, Viewport } from './types';

/** Vertical field of view of the scene camera, in degrees. */
export const FOV_DEG = 42;
export const NEAR = 0.05;
export const FAR = 2000;
/** The world's up axis; the camera never rolls. */
export const UP: Vec3 = [0, 1, 0];

export const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const length = (a: Vec3): number => Math.hypot(a[0], a[1], a[2]);
export const distance = (a: Vec3, b: Vec3): number => length(sub(a, b));
export function normalize(a: Vec3): Vec3 {
  const l = length(a);
  return l === 0 ? [0, 0, 0] : scale(a, 1 / l);
}
export const degToRad = (d: number): number => (d * Math.PI) / 180;

/** Rotation about x, then the result about y: three.js Euler order 'XYZ' applied to a point is Rx · Ry · p. */
export function rotateXY(p: Vec3, ax: number, ay: number): Vec3 {
  const [x, y, z] = p;
  const x1 = x * Math.cos(ay) + z * Math.sin(ay);
  const z1 = -x * Math.sin(ay) + z * Math.cos(ay);
  return [x1, y * Math.cos(ax) - z1 * Math.sin(ax), y * Math.sin(ax) + z1 * Math.cos(ax)];
}

/** Camera axes as three.js `lookAt` builds them: right, up, and back (from the target towards the camera). */
export interface Basis {
  right: Vec3;
  up: Vec3;
  back: Vec3;
}

/** The basis for a camera looking along -back. Straight down or up, right falls back to +x. */
export function basisFromBack(back: Vec3): Basis {
  const z = normalize(back);
  const r = cross(UP, z);
  const right: Vec3 = length(r) < 1e-9 ? [1, 0, 0] : normalize(r);
  return { right, up: cross(z, right), back: z };
}

export const cameraBasis = (view: CameraView): Basis => basisFromBack(sub(view.position, view.target));

/** Focal length in pixels: a unit at depth d spans focalPx / d pixels. */
export const focalPx = (viewport: Viewport): number => viewport.height / 2 / Math.tan(degToRad(FOV_DEG / 2));

/** The optical centre is shifted onto the centre of the cell (three.js setViewOffset). */
export const cellCentre = (viewport: Viewport): { x: number; y: number } => ({
  x: viewport.cell.x + viewport.cell.w / 2,
  y: viewport.cell.y + viewport.cell.h / 2,
});

/** A point in camera space: x right, y up, depth forward (positive in front of the camera). */
export function toCamera(p: Vec3, view: CameraView, basis = cameraBasis(view)): Vec3 {
  const d = sub(p, view.position);
  return [dot(d, basis.right), dot(d, basis.up), -dot(d, basis.back)];
}

export interface ScreenPoint {
  x: number;
  y: number;
  /** Distance in front of the camera along its axis; ≤ 0 means behind it. */
  depth: number;
}

export function project(p: Vec3, view: CameraView, viewport: Viewport): ScreenPoint {
  const [x, y, depth] = toCamera(p, view);
  const f = focalPx(viewport);
  const c = cellCentre(viewport);
  return { x: c.x + (x * f) / depth, y: c.y - (y * f) / depth, depth };
}

/**
 * Exact on-screen extent of a sphere's silhouette along one screen axis: tangent planes through the camera.
 * `a` is the camera-space coordinate on that axis, `z` the depth. Null when the sphere wraps the camera or past 90°.
 */
export function sphereSpan(a: number, z: number, r: number, f: number): [number, number] | null {
  const rho = Math.hypot(a, z);
  if (rho <= r) return null;
  const theta = Math.atan2(a, z);
  const alpha = Math.asin(r / rho);
  if (theta - alpha <= -Math.PI / 2 || theta + alpha >= Math.PI / 2) return null;
  return [f * Math.tan(theta - alpha), f * Math.tan(theta + alpha)];
}

/** The screen box around a sphere's projected disc, or null if it isn't wholly in front of the camera. */
export function projectSphere(c: Vec3, r: number, view: CameraView, viewport: Viewport): Rect | null {
  const [x, y, z] = toCamera(c, view);
  const f = focalPx(viewport);
  const sx = sphereSpan(x, z, r, f);
  const sy = sphereSpan(y, z, r, f);
  if (!sx || !sy) return null;
  const o = cellCentre(viewport);
  return { x: o.x + sx[0], y: o.y - sy[1], w: sx[1] - sx[0], h: sy[1] - sy[0] };
}

/** Pixels per scene unit at a given depth. */
export const pxPerUnit = (depth: number, viewport: Viewport): number => focalPx(viewport) / depth;

// ---- Standards: constant size on screen, growing with power (the r3f sprite uses sizeAttenuation: false). ----

/** Sprite height in clip-space units at full size: 0.05 at power 0 up to 0.085 at power 100. */
export function standardBaseScale(power: number): number {
  return 0.05 + (Math.min(100, Math.max(0, power)) / 100) * 0.035;
}
/** Banner width over height. */
export const BANNER_ASPECT = 0.8;

/** The banner's size in pixels at a stop scale (0.6 at System and Frame, 1 at World and Place). */
export function standardSizePx(power: number, stopScale: number, viewport: Viewport): { w: number; h: number } {
  const h = standardBaseScale(power) * stopScale * focalPx(viewport);
  return { w: h * BANNER_ASPECT, h };
}

/** The banner's screen rect: it rises from the foot of its pole, centred on it. */
export function standardRect(pole: Vec3, power: number, stopScale: number, view: CameraView, viewport: Viewport): Rect {
  const p = project(pole, view, viewport);
  const { w, h } = standardSizePx(power, stopScale, viewport);
  return { x: p.x - w / 2, y: p.y - h, w, h };
}
