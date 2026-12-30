// Repeatable randomness for scenery: the same place looks the same every time.

import { MathUtils } from 'three';

/** mulberry32: numbers from 0 to 1. */
export function rng(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const hash = (x: number, y: number): number => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const ease = (t: number): number => t * t * (3 - 2 * t);

/** Smooth noise, 0 to 1. */
export function noise(x: number, y: number): number {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [u, v] = [ease(x - i), ease(y - j)];
  return MathUtils.lerp(
    MathUtils.lerp(hash(i, j), hash(i + 1, j), u),
    MathUtils.lerp(hash(i, j + 1), hash(i + 1, j + 1), u),
    v,
  );
}

/** Noise on top of finer noise: rock, clouds, groves. About 0 to 1. */
export function fbm(x: number, y: number, octaves = 5): number {
  let sum = 0;
  for (let i = 0, a = 0.5; i < octaves; i++, a *= 0.5) {
    sum += a * noise(x, y);
    x = x * 2.03 + 11;
    y = y * 2.03 + 7;
  }
  return sum;
}
