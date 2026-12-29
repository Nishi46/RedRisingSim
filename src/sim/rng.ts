// Seeded randomness (ARCHITECTURE.md §5). Nothing in src/sim may use Math.random: every draw comes from a stream
// derived from (seed, turn, stream name), so adding a roll in one system never shifts another system's numbers.

export type StreamName =
  'worldgen' | 'economy' | 'society' | 'factionAI' | 'war' | 'npcs' | 'events' | 'institute' | 'text' | 'canon';

export interface Rng {
  /** Float in [0, 1). */
  next(): number;
  /** Integer in [min, max], inclusive. */
  int(min: number, max: number): number;
  /** Float in [min, max). */
  range(min: number, max: number): number;
  /** True with probability p. */
  chance(p: number): boolean;
  pick<T>(items: readonly T[]): T;
  /** Weighted choice; items with weight ≤ 0 are never chosen. */
  weighted<T>(items: readonly T[], weight: (item: T) => number): T;
}

/** mulberry32: 32-bit state, fast, good enough for a simulation. */
export function createRng(seed: number): Rng {
  let s = seed >>> 0;
  const next = (): number => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    range: (min, max) => min + next() * (max - min),
    chance: (p) => next() < p,
    pick(items) {
      if (items.length === 0) throw new Error('pick from an empty list');
      return items[Math.floor(next() * items.length)] as (typeof items)[number];
    },
    weighted(items, weight) {
      const weights = items.map((item) => Math.max(0, weight(item)));
      const total = weights.reduce((a, b) => a + b, 0);
      if (total <= 0) throw new Error('weighted choice with no positive weight');
      let roll = next() * total;
      for (let i = 0; i < items.length; i++) {
        roll -= weights[i] ?? 0;
        if (roll < 0) return items[i] as (typeof items)[number];
      }
      return items[items.length - 1] as (typeof items)[number];
    },
  };
}

/** FNV-1a over the key, finished with murmur3's fmix32 so nearby keys spread apart. */
export function hashSeed(seed: number, turn: number, stream: string, subkey = ''): number {
  const key = `${String(seed)}|${String(turn)}|${stream}|${subkey}`;
  let h = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

/** A stream for one system this turn. Pass a subkey (e.g. a conflict id) to give an entity its own stream. */
export function rngFor(state: { seed: number; turn: number }, stream: StreamName, subkey = ''): Rng {
  return createRng(hashSeed(state.seed, state.turn, stream, subkey));
}
