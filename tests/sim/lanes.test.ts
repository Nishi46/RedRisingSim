// The lanes between places (Phase 6): the shared map for war campaigns and trade routes.

import { describe, expect, it } from 'vitest';
import { canonContent } from '../../src/content';
import { newGame } from '../../src/sim';
import type { Lane, LocId } from '../../src/sim/types';
import { lanesOf, neighbours, normaliseLanes, shortestPath } from '../../src/sim/world/lanes';

const L = (a: string, b: string, kind: Lane['kind'] = 'surface'): Lane => ({ a: a as LocId, b: b as LocId, kind });
const world = {
  lanes: normaliseLanes([L('loc_c', 'loc_b'), L('loc_a', 'loc_b'), L('loc_b', 'loc_d'), L('loc_d', 'loc_c')]),
};

describe('lanes', () => {
  it('normalise: a < b, sorted, duplicates and loops dropped', () => {
    expect(normaliseLanes([L('loc_b', 'loc_a'), L('loc_a', 'loc_b', 'orbit'), L('loc_c', 'loc_c')])).toEqual([
      L('loc_a', 'loc_b', 'orbit'),
    ]);
  });

  it('neighbours are sorted; a save without lanes has none', () => {
    expect(neighbours(world, 'loc_b')).toEqual(['loc_a', 'loc_c', 'loc_d']);
    expect(lanesOf({})).toEqual([]);
    expect(neighbours({}, 'loc_b')).toEqual([]);
  });

  it('shortestPath: fewest lanes, ties to the lower ids, respecting blocked places', () => {
    expect(shortestPath(world, 'loc_a', 'loc_d')).toEqual(['loc_a', 'loc_b', 'loc_d']);
    expect(shortestPath(world, 'loc_a', 'loc_a')).toEqual(['loc_a']);
    const noB = (l: LocId) => l !== 'loc_b';
    expect(shortestPath(world, 'loc_a', 'loc_d', noB)).toBeNull();
    expect(shortestPath(world, 'loc_c', 'loc_d', noB)).toEqual(['loc_c', 'loc_d']);
  });

  it('the canon world: every place is reachable from Phobos, the shipping hub', () => {
    const w = newGame({ seed: 42, content: canonContent }).world;
    expect(lanesOf(w).length).toBeGreaterThan(0);
    for (const id of Object.keys(w.locations) as LocId[]) {
      expect(shortestPath(w, 'loc_phobos', id), id).not.toBeNull();
    }
    expect(shortestPath(w, 'loc_lykos', 'loc_phobos')?.at(0)).toBe('loc_lykos');
  });
});
