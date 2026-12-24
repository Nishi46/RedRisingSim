import { describe, expect, it } from 'vitest';
import { militaryOf, type GameState } from '../../src/sim';
import { COLORS } from '../../src/sim/types';
import { colorPyramid, factionLegend, factionSeries, he3Series, unrestHeatmap } from '../../src/viewer/selectors';
import { getFaction, getLocation } from '../../src/sim/world/helpers';
import { fixtureState } from '../fixtures/world';
import { canonHistory, lastOf } from './selectors-fixtures';

const fixtureHistory = (): GameState[] => [
  fixtureState(),
  fixtureState((d) => {
    d.turn = 1;
    getFaction(d.world, 'fac_augustus').power = 70;
    getLocation(d.world, 'loc_lykos').unrest = 55;
    d.world.ledger = { quota: 100, produced: 90, shipped: 80, shortfall: 20 };
  }),
];

describe('factionSeries', () => {
  it("has one row per state with every faction's value", () => {
    const rows = factionSeries(fixtureHistory(), 'power');
    expect(rows).toHaveLength(2);
    expect(rows[1]).toMatchObject({ turn: 1, label: 'Summer 737', fac_augustus: 70, fac_sons: 5 });
    expect(factionSeries(fixtureHistory(), 'military')[0]?.fac_augustus).toBe(55);
    expect(factionSeries(fixtureHistory(), 'wealth')[0]?.fac_bellona).toBe(220);
  });

  it('covers the full canon history', () => {
    const h = canonHistory();
    for (const metric of ['power', 'wealth', 'military'] as const)
      expect(factionSeries(h, metric)).toHaveLength(h.length);
    const end = lastOf(h);
    expect(factionSeries(h, 'military').at(-1)?.fac_bellona).toBe(militaryOf(end.world, 'fac_bellona'));
    expect(factionSeries([], 'power')).toEqual([]);
  });

  it('has a legend with faction names in id order', () => {
    expect(factionLegend(fixtureHistory())).toEqual([
      { id: 'fac_augustus', name: 'House Augustus' },
      { id: 'fac_bellona', name: 'House Bellona' },
      { id: 'fac_sons', name: 'The Sons of Ares' },
      { id: 'fac_sovereign', name: 'The Sovereign' },
    ]);
    expect(factionLegend([])).toEqual([]);
  });
});

describe('unrestHeatmap', () => {
  it('is location × turn', () => {
    const m = unrestHeatmap(fixtureHistory());
    expect(m.locations.map((l) => l.id)).toEqual(['loc_luna', 'loc_lykos', 'loc_olympia', 'loc_phobos']);
    expect(m.turns).toEqual([0, 1]);
    expect(m.values[1]).toEqual([40, 55]);
    expect(m.locations[1]?.name).toBe('Lykos');
  });

  it('covers the full canon history', () => {
    const h = canonHistory();
    const m = unrestHeatmap(h);
    expect(m.turns).toHaveLength(h.length);
    for (const row of m.values) expect(row).toHaveLength(h.length);
    expect(m.locations).toHaveLength(Object.keys(lastOf(h).world.locations).length);
    expect(unrestHeatmap([])).toEqual({ locations: [], turns: [], values: [] });
  });
});

describe('he3Series', () => {
  it("reads each state's ledger", () => {
    expect(he3Series(fixtureHistory())[1]).toEqual({
      turn: 1,
      label: 'Summer 737',
      produced: 90,
      shipped: 80,
      quota: 100,
      shortfall: 20,
      lostOnRoute: 0,
      tolls: 0,
    });
    const h = canonHistory();
    expect(he3Series(h)).toHaveLength(h.length);
    expect(he3Series(h).at(-1)?.shipped).toBe(lastOf(h).world.ledger.shipped);
  });
});

describe('he3Series on the roads', () => {
  it('reads He-3 lost on the road and the tolls paid, 0 where no mine has a route', () => {
    const h = [
      ...fixtureHistory(),
      fixtureState((d) => {
        d.turn = 2;
        d.world.ledger = { quota: 100, produced: 90, shipped: 60, shortfall: 40, lostOnRoute: 18, tolls: 4.5 };
      }),
    ];
    expect(he3Series(h).map((r) => [r.lostOnRoute, r.tolls])).toEqual([
      [0, 0],
      [0, 0],
      [18, 4.5],
    ]);
  });
});

describe('colorPyramid', () => {
  it('covers all 14 Colors in caste order, summing location populations', () => {
    const rows = colorPyramid(fixtureState());
    expect(rows.map((r) => r.color)).toEqual([...COLORS]);
    expect(rows.find((r) => r.color === 'red')?.population).toBe(900);
    expect(rows.find((r) => r.color === 'gold')?.population).toBe(0);
    expect(rows.find((r) => r.color === 'red')?.tier).toBe('low');
  });

  it('matches the canon state total', () => {
    const end = lastOf(canonHistory());
    const total = Object.values(end.world.locations).reduce(
      (sum, l) => sum + Object.values(l.population).reduce((a: number, b) => a + b, 0),
      0,
    );
    const rows = colorPyramid(end);
    expect(rows).toHaveLength(14);
    expect(rows.reduce((a, r) => a + r.population, 0)).toBeCloseTo(total, 6);
  });
});
