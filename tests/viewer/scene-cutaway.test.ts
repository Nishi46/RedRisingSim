import { describe, expect, it } from 'vitest';
import {
  MINE_DEPTH,
  groundGone,
  inWedge,
  peelTarget,
  sinkOffset,
  stepPeel,
  wedgeFaces,
  wedgeNormals,
} from '../../src/viewer/scene/cutaway';
import { BODIES, latLonDir, placeLayouts } from '../../src/viewer/scene/layout';
import { add, distance, dot, length, scale } from '../../src/viewer/scene/projection';
import { SYSTEM_STOP } from '../../src/viewer/scene/types';

const { pos, r } = BODIES.mars;
const lykos = placeLayouts(['loc_lykos']).loc_lykos?.pos ?? [0, 0, 0];

describe('the Lykos cutaway', () => {
  it('opens at Lykos and nowhere else', () => {
    expect(peelTarget({ kind: 'place', id: 'loc_lykos' })).toBe(1);
    expect(peelTarget({ kind: 'place', id: 'loc_agea' })).toBe(0);
    expect(peelTarget({ kind: 'world', body: 'mars' })).toBe(0);
    expect(peelTarget(SYSTEM_STOP)).toBe(0);
  });

  it('opens slower in flight, closes again, and never overshoots', () => {
    expect(stepPeel(0, 1, 100, true)).toBeLessThan(stepPeel(0, 1, 100, false));
    expect(stepPeel(0.95, 1, 5000, false)).toBe(1);
    expect(stepPeel(0.5, 0, 100, false)).toBeLessThan(0.5);
    expect(stepPeel(0.05, 0, 5000, false)).toBe(0);
  });

  it('removes Lykos’s side of Mars, never the far side, and nothing while shut', () => {
    expect(inWedge(lykos, 1)).toBe(true);
    expect(inWedge(lykos, 0)).toBe(false);
    expect(inWedge(add(pos, scale(latLonDir(24, 182), r)), 1)).toBe(false);
    expect(inWedge(add(pos, scale(latLonDir(0, 90), r)), 1)).toBe(false);
  });

  it('its neighbours inside the wedge lose their ground, at that stop only', () => {
    const at = { kind: 'place', id: 'loc_lykos' } as const;
    const ids = ['loc_agea', 'loc_institute', 'loc_lykos', 'loc_olympia', 'loc_phobos', 'loc_yorkton'] as const;
    const places = Object.values(placeLayouts(ids)).filter((p) => p !== undefined);
    expect(places.filter((p) => groundGone(p, at)).map((p) => p.id)).toEqual([
      'loc_agea',
      'loc_institute',
      'loc_yorkton',
    ]);
    expect(places.some((p) => groundGone(p, { kind: 'world', body: 'mars' }))).toBe(false);
  });

  it('puts each face on the edge of the wedge', () => {
    const [a, b] = wedgeNormals(0.7);
    const [fa, fb] = wedgeFaces(0.7);
    for (const n of [a, b, fa, fb]) expect(length(n)).toBeCloseTo(1, 9);
    expect(dot(a, fa)).toBeCloseTo(0, 9);
    expect(dot(b, fb)).toBeCloseTo(0, 9);
    expect(dot(b, fa)).toBeGreaterThan(0);
  });

  it('sinks the marker to the mine', () => {
    expect(length(sinkOffset(0))).toBe(0);
    expect(distance(add(lykos, sinkOffset(1)), pos)).toBeCloseTo(r * (1 - MINE_DEPTH), 9);
  });
});
