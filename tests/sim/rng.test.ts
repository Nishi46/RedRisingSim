import { describe, expect, it } from 'vitest';
import { createRng, hashSeed, rngFor } from '../../src/sim/rng';

const draw = (n: number, rng: { next(): number }) => Array.from({ length: n }, () => rng.next());

describe('createRng', () => {
  it('gives the same sequence for the same seed', () => {
    expect(draw(20, createRng(42))).toEqual(draw(20, createRng(42)));
  });

  it('gives different sequences for different seeds', () => {
    expect(draw(5, createRng(42))).not.toEqual(draw(5, createRng(43)));
  });

  it('returns floats in [0, 1) with a sane mean', () => {
    const xs = draw(10_000, createRng(7));
    expect(xs.every((x) => x >= 0 && x < 1)).toBe(true);
    const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
    expect(mean).toBeGreaterThan(0.48);
    expect(mean).toBeLessThan(0.52);
  });

  it('int(min, max) is inclusive and covers the whole range', () => {
    const rng = createRng(1);
    const seen = new Set(Array.from({ length: 2_000 }, () => rng.int(3, 6)));
    expect([...seen].sort()).toEqual([3, 4, 5, 6]);
  });

  it('range(min, max) stays within [min, max)', () => {
    const rng = createRng(2);
    const xs = Array.from({ length: 1_000 }, () => rng.range(0.85, 1.15));
    expect(xs.every((x) => x >= 0.85 && x < 1.15)).toBe(true);
  });

  it('chance(p) respects the edges and roughly matches p', () => {
    const rng = createRng(3);
    expect(Array.from({ length: 100 }, () => rng.chance(0)).some(Boolean)).toBe(false);
    expect(Array.from({ length: 100 }, () => rng.chance(1)).every(Boolean)).toBe(true);
    const hits = Array.from({ length: 10_000 }, () => rng.chance(0.3)).filter(Boolean).length;
    expect(hits).toBeGreaterThan(2_800);
    expect(hits).toBeLessThan(3_200);
  });

  it('pick and weighted choose are deterministic and in bounds', () => {
    const items = ['a', 'b', 'c'] as const;
    expect(createRng(9).pick(items)).toBe(createRng(9).pick(items));
    const rng = createRng(4);
    const counts = { a: 0, b: 0, c: 0 };
    for (let i = 0; i < 3_000; i++) counts[rng.weighted(items, (x) => (x === 'c' ? 0 : 1))]++;
    expect(counts.c).toBe(0);
    expect(counts.a).toBeGreaterThan(1_300);
  });

  it('pick and weighted reject empty input', () => {
    expect(() => createRng(1).pick([])).toThrow();
    expect(() => createRng(1).weighted(['a'], () => 0)).toThrow();
  });
});

describe('hashSeed', () => {
  it('is stable and sensitive to every part', () => {
    expect(hashSeed(42, 3, 'war')).toBe(hashSeed(42, 3, 'war'));
    const variants = [hashSeed(42, 3, 'war'), hashSeed(43, 3, 'war'), hashSeed(42, 4, 'war'), hashSeed(42, 3, 'npcs')];
    expect(new Set(variants).size).toBe(variants.length);
    expect(hashSeed(42, 3, 'war', 'cfl_1')).not.toBe(hashSeed(42, 3, 'war', 'cfl_2'));
  });

  it('returns an unsigned 32-bit integer', () => {
    const h = hashSeed(-5, 0, 'economy');
    expect(Number.isInteger(h) && h >= 0 && h < 2 ** 32).toBe(true);
  });
});

describe('rngFor', () => {
  const state = { seed: 42, turn: 10 };

  it('derives the same stream for the same seed, turn and name', () => {
    expect(draw(10, rngFor(state, 'war'))).toEqual(draw(10, rngFor(state, 'war')));
  });

  it('keeps streams independent: drawing from one never shifts another', () => {
    const economyAlone = draw(10, rngFor(state, 'economy'));
    draw(1_000, rngFor(state, 'war'));
    expect(draw(10, rngFor(state, 'economy'))).toEqual(economyAlone);
    expect(economyAlone).not.toEqual(draw(10, rngFor(state, 'war')));
  });

  it('changes every turn', () => {
    expect(draw(5, rngFor(state, 'npcs'))).not.toEqual(draw(5, rngFor({ ...state, turn: 11 }, 'npcs')));
  });
});
