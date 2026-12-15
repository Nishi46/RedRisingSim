import { describe, expect, it } from 'vitest';
import {
  adjustRelation,
  clampMeter,
  controlledLocations,
  militaryOf,
  relation,
  seasonLabel,
  setRelation,
  sortedIds,
} from '../../src/sim/world/helpers';
import { fixtureState } from '../fixtures/world';

describe('world helpers', () => {
  it('militaryOf adds the reserve to the garrisons the faction controls', () => {
    const { world } = fixtureState();
    expect(militaryOf(world, 'fac_sovereign')).toBe(40 + 10 + 50);
    expect(militaryOf(world, 'fac_sons')).toBe(6);
  });

  it('controlledLocations is sorted by id', () => {
    expect(controlledLocations(fixtureState().world, 'fac_sovereign').map((l) => l.id)).toEqual([
      'loc_luna',
      'loc_phobos',
    ]);
  });

  it('relations are symmetric and clamped', () => {
    const state = fixtureState((d) => {
      setRelation(d.world, 'fac_augustus', 'fac_bellona', -150);
      adjustRelation(d.world, 'fac_sovereign', 'fac_bellona', 10);
    });
    expect(relation(state.world, 'fac_bellona', 'fac_augustus')).toBe(-100);
    expect(relation(state.world, 'fac_augustus', 'fac_bellona')).toBe(-100);
    expect(relation(state.world, 'fac_bellona', 'fac_sovereign')).toBe(30);
    expect(relation(state.world, 'fac_sons', 'fac_sons')).toBe(100);
  });

  it('clampMeter keeps 0..100 and sortedIds sorts', () => {
    expect([clampMeter(-5), clampMeter(50), clampMeter(130)]).toEqual([0, 50, 100]);
    expect(sortedIds({ b: 1, a: 2 })).toEqual(['a', 'b']);
  });

  it('seasonLabel names the season and year', () => {
    expect(seasonLabel(0, 737)).toBe('Spring 737');
    expect(seasonLabel(5, 737)).toBe('Summer 738');
  });
});
