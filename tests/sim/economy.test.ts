import { describe, expect, it } from 'vitest';
import { emit } from '../../src/sim/chronicle';
import {
  BASE_INCOME_PER_POWER,
  DESERTION_RATE,
  K_CRACKDOWN,
  MERCANTILE_INCOME_MULT,
  QUOTA_GROWTH,
  QUOTA_PATIENCE,
  QUOTA_RELIEF,
  QUOTA_TOLERANCE,
  SOVEREIGN_TITHE,
  UPKEEP_PER_MILITARY,
} from '../../src/sim/constants';
import { economyTick, locationOutput } from '../../src/sim/world/economy';
import { getFaction, getLocation } from '../../src/sim/world/helpers';
import type { FacId, Faction, GameState, LocId, Location, WorldEvent } from '../../src/sim/types';
import { fixtureState, runSystem } from '../fixtures/world';

const L = (s: GameState, id: LocId): Location => getLocation(s.world, id);
const F = (s: GameState, id: FacId): Faction => getFaction(s.world, id);
const run = (state: GameState): GameState => runSystem(state, economyTick);
const eventsOf = (state: GameState, type: WorldEvent['type']): WorldEvent[] =>
  state.chronicle.filter((e) => e.type === type);

// Fixture military (reserve + garrisons): Sovereign 40+10+50, Augustus 40+15, Bellona 45+30, Sons 6.
const upkeep = (military: number): number => military * UPKEEP_PER_MILITARY;
const baseIncome = (power: number): number => power * BASE_INCOME_PER_POWER;

describe('production and shipping', () => {
  it('scales output by unrest: Lykos at unrest 40 makes 80 of its 100', () => {
    expect(locationOutput({ he3Output: 100, unrest: 40 })).toBe(80);
    expect(locationOutput({ he3Output: 100, unrest: 0 })).toBe(100);
    expect(locationOutput({ he3Output: 100, unrest: 100 })).toBe(50);
    expect(locationOutput({ he3Output: 0, unrest: 10 })).toBe(0);
  });

  it('records the season ledger', () => {
    const next = run(fixtureState());
    expect(next.world.ledger).toEqual({ quota: 100, produced: 80, shipped: 80, shortfall: 20 });
  });

  it('cuts shipping by the disruption at Phobos', () => {
    const next = run(
      fixtureState((d) => {
        d.world.disruption.loc_phobos = 0.5;
      }),
    );
    expect(next.world.ledger).toEqual({ quota: 100, produced: 80, shipped: 40, shortfall: 60 });
  });

  it('ignores disruption elsewhere and has no shortfall when the quota is met', () => {
    const next = run(
      fixtureState((d) => {
        d.world.disruption.loc_lykos = 0.9;
        L(d, 'loc_lykos').unrest = 0;
      }),
    );
    expect(next.world.ledger).toEqual({ quota: 100, produced: 100, shipped: 100, shortfall: 0 });
    expect(eventsOf(next, 'quota_shortfall')).toEqual([]);
    expect(eventsOf(next, 'crackdown')).toEqual([]);
    expect(L(next, 'loc_lykos').oppression).toBe(60);
  });
});

describe('income and upkeep', () => {
  const before = fixtureState();
  const after = run(before);
  const wealth = (s: GameState, id: keyof GameState['world']['factions']): number =>
    s.world.factions[id]?.wealth ?? NaN;

  it('pays the tithe to the Sovereign and the rest to the producing controller, plus base income, minus upkeep', () => {
    expect(wealth(after, 'fac_sovereign')).toBeCloseTo(500 + 80 * SOVEREIGN_TITHE + baseIncome(75) - upkeep(100));
    expect(wealth(after, 'fac_augustus')).toBeCloseTo(300 + 56 + baseIncome(65) - upkeep(55));
    expect(wealth(after, 'fac_bellona')).toBeCloseTo(220 + baseIncome(55) - upkeep(75));
  });

  it('gives the rebellion no base income but charges it upkeep', () => {
    expect(wealth(after, 'fac_sons')).toBeCloseTo(30 - upkeep(6));
  });

  it('multiplies base income for mercantile houses', () => {
    const next = run(
      fixtureState((d) => {
        F(d, 'fac_bellona').temperament = 'mercantile';
      }),
    );
    expect(wealth(next, 'fac_bellona')).toBeCloseTo(220 + baseIncome(55) * MERCANTILE_INCOME_MULT - upkeep(75));
  });

  it('splits controller income by what each location produced', () => {
    const next = run(
      fixtureState((d) => {
        L(d, 'loc_olympia').he3Output = 100;
        L(d, 'loc_olympia').unrest = 0; // produces 100; Lykos 80; total 180
      }),
    );
    expect(wealth(next, 'fac_augustus')).toBeCloseTo(300 + 180 * 0.7 * (80 / 180) + baseIncome(65) - upkeep(55));
    expect(wealth(next, 'fac_bellona')).toBeCloseTo(220 + 180 * 0.7 * (100 / 180) + baseIncome(55) - upkeep(75));
  });

  it('sends the whole value to controllers when the Sovereign is dead', () => {
    const next = run(
      fixtureState((d) => {
        F(d, 'fac_sovereign').alive = false;
      }),
    );
    expect(wealth(next, 'fac_augustus')).toBeCloseTo(300 + 80 + baseIncome(65) - upkeep(55));
    expect(wealth(next, 'fac_sovereign')).toBe(500);
  });

  it('a broke faction drops to 0 wealth and loses part of its reserve to desertion', () => {
    const next = run(
      fixtureState((d) => {
        F(d, 'fac_sons').wealth = 0;
        F(d, 'fac_bellona').wealth = 0;
      }),
    );
    expect(wealth(next, 'fac_sons')).toBe(0);
    expect(F(next, 'fac_sons').reserve).toBeCloseTo(6 * (1 - DESERTION_RATE));
    // Bellona earns 27.5 but owes 30: broke.
    expect(wealth(next, 'fac_bellona')).toBe(0);
    expect(F(next, 'fac_bellona').reserve).toBeCloseTo(45 * (1 - DESERTION_RATE));
    // A solvent faction keeps its reserve.
    expect(F(next, 'fac_augustus').reserve).toBe(40);
  });

  it('leaves dead factions alone', () => {
    const next = run(
      fixtureState((d) => {
        F(d, 'fac_bellona').alive = false;
      }),
    );
    expect(F(next, 'fac_bellona')).toMatchObject({ wealth: 220, reserve: 45 });
  });
});

describe('quota shortfall and crackdown', () => {
  it('raises oppression at each mining location by shortfall × K_CRACKDOWN', () => {
    const next = run(fixtureState());
    expect(L(next, 'loc_lykos').oppression).toBeCloseTo(60 + 20 * K_CRACKDOWN);
    expect(L(next, 'loc_phobos').oppression).toBe(40);
  });

  it('emits a shortfall then a crackdown caused by it, with refs and deltas', () => {
    const next = run(fixtureState());
    const [shortfall] = eventsOf(next, 'quota_shortfall');
    const [crackdown] = eventsOf(next, 'crackdown');
    expect(shortfall).toBeDefined();
    expect(crackdown).toBeDefined();
    expect(shortfall?.refs).toEqual(expect.arrayContaining(['fac_sovereign', 'loc_lykos', 'fac_augustus']));
    expect(shortfall?.causes).toEqual([]);
    expect(shortfall?.text).toContain('20');
    expect(crackdown?.refs).toEqual(expect.arrayContaining(['loc_lykos', 'fac_augustus']));
    expect(crackdown?.causes).toEqual([shortfall?.id]);
    expect(crackdown?.deltas).toEqual([
      { entity: 'loc_lykos', field: 'oppression', from: 60, to: 60 + 20 * K_CRACKDOWN },
    ]);
    expect(crackdown?.text).toContain('Lykos');
    expect(next.causeIndex.loc_lykos?.crackdown?.id).toBe(crackdown?.id);
  });

  it('lets a near miss pass without reprisal, and without a raise', () => {
    const near = (shortBy: number) =>
      run(
        fixtureState((d) => {
          d.turn = 4;
          d.world.quota = 80 / (1 - shortBy); // Lykos ships 80
        }),
      );
    const spared = near(QUOTA_TOLERANCE * 0.9);
    expect(spared.world.ledger.shortfall).toBeGreaterThan(0);
    expect(spared.chronicle).toEqual([]);
    expect(L(spared, 'loc_lykos').oppression).toBe(60);
    expect(eventsOf(near(QUOTA_TOLERANCE * 1.5), 'crackdown')).toHaveLength(1);
  });

  it('clamps oppression to 100', () => {
    const next = run(
      fixtureState((d) => {
        L(d, 'loc_lykos').oppression = 98;
        d.world.quota = 1000;
      }),
    );
    expect(L(next, 'loc_lykos').oppression).toBe(100);
  });

  it('names the sabotage at Phobos as a cause of the shortfall', () => {
    const state = fixtureState((d) => {
      const sabotage = emit(d, {
        type: 'sabotage',
        text: 'The Sons of Ares sabotaged the docks at Phobos.',
        refs: ['fac_sons', 'loc_phobos'],
      });
      d.world.disruption.loc_phobos = 0.5;
      d.turn = 1;
      emit(d, { type: 'riot', text: 'Lykos rioted.', refs: ['loc_lykos'], causes: [sabotage] });
    });
    const next = run(state);
    const [shortfall] = eventsOf(next, 'quota_shortfall');
    expect(shortfall?.causes).toEqual(expect.arrayContaining(['we_00001', 'we_00002']));
    expect(next.world.ledger.shortfall).toBe(60);
  });

  it('skips shortfall, crackdown and quota growth when the Sovereign is dead', () => {
    const next = run(
      fixtureState((d) => {
        F(d, 'fac_sovereign').alive = false;
        d.turn = 4;
      }),
    );
    expect(next.chronicle).toEqual([]);
    expect(next.world.quota).toBe(100);
    expect(next.world.ledger.shortfall).toBe(20);
  });
});

describe('quota growth', () => {
  // Lykos at unrest 0 produces exactly the opening quota of 100, so the quota is met.
  const met = (turn: number): GameState =>
    run(
      fixtureState((d) => {
        d.turn = turn;
        getLocation(d.world, 'loc_lykos').unrest = 0;
      }),
    );

  it('raises the quota on a year turn when it was met, after the shortfall check', () => {
    expect(met(0).world.quota).toBe(100);
    expect(met(3).world.quota).toBe(100);
    const t4 = met(4);
    expect(t4.world.quota).toBeCloseTo(100 * (1 + QUOTA_GROWTH));
    // This season was judged against the old quota.
    expect(t4.world.ledger).toMatchObject({ quota: 100, shortfall: 0 });
    const [raised] = eventsOf(t4, 'quota_raised');
    expect(raised?.refs).toEqual(['fac_sovereign']);
    expect(raised?.deltas).toEqual([
      { entity: 'fac_sovereign', field: 'quota', from: 100, to: 100 * (1 + QUOTA_GROWTH) },
    ]);
    expect(met(8).world.quota).toBeCloseTo(100 * (1 + QUOTA_GROWTH));
  });

  it('holds the quota in a year it fell short: no runaway demand', () => {
    const t4 = run(
      fixtureState((d) => {
        d.turn = 4;
      }),
    );
    expect(t4.world.ledger.shortfall).toBeGreaterThan(0);
    expect(t4.world.quota).toBe(100);
    expect(eventsOf(t4, 'quota_raised')).toEqual([]);
  });

  it('gives way after QUOTA_PATIENCE yearly misses in a row, citing the shortfall', () => {
    let s = fixtureState();
    const lowered = () => eventsOf(s, 'quota_lowered');
    for (let year = 1; year <= QUOTA_PATIENCE; year++) {
      expect(lowered()).toEqual([]);
      s = run({ ...s, turn: year * 4 });
    }
    const to = 100 * (1 - QUOTA_RELIEF);
    expect(s.world.quota).toBeCloseTo(to);
    expect(s.world.yearsShort).toBe(0);
    expect(lowered()[0]?.deltas).toEqual([{ entity: 'fac_sovereign', field: 'quota', from: 100, to }]);
    expect(lowered()[0]?.causes).toEqual([eventsOf(s, 'quota_shortfall').at(-1)?.id]);
  });

  it('a met year resets her patience, and only yearly reckonings count', () => {
    const midYear = run({ ...fixtureState(), turn: 5 });
    expect(midYear.world.yearsShort).toBe(0);
    const good = run(
      fixtureState((d) => {
        d.turn = 8;
        d.world.yearsShort = QUOTA_PATIENCE - 1;
        L(d, 'loc_lykos').unrest = 0;
      }),
    );
    expect(good.world.yearsShort).toBe(0);
    expect(eventsOf(good, 'quota_lowered')).toEqual([]);
  });

  it('names the last quota raise as a cause of a later shortfall', () => {
    const t4 = met(4);
    const raised = eventsOf(t4, 'quota_raised')[0]?.id;
    const t5 = run({
      ...t4,
      turn: 5,
      world: { ...t4.world, disruption: { loc_phobos: 0.5 } },
    });
    const shortfall = eventsOf(t5, 'quota_shortfall').find((e) => e.turn === 5);
    expect(shortfall?.causes).toContain(raised);
  });
});

describe('disruption decay', () => {
  it('halves disruption after shipping and drops tiny values', () => {
    const next = run(
      fixtureState((d) => {
        d.world.disruption.loc_phobos = 0.5;
        d.world.disruption.loc_lykos = 0.015;
      }),
    );
    expect(next.world.disruption).toEqual({ loc_phobos: 0.25 });
  });
});

describe('ranges and determinism', () => {
  it('keeps every number finite and non-negative over many seasons', () => {
    let state = fixtureState((d) => {
      d.world.disruption.loc_phobos = 1;
    });
    for (let t = 0; t < 40; t++) state = run({ ...state, turn: t });
    for (const f of Object.values(state.world.factions)) {
      expect(Number.isFinite(f.wealth) && f.wealth >= 0).toBe(true);
      expect(Number.isFinite(f.reserve) && f.reserve >= 0).toBe(true);
    }
    for (const l of Object.values(state.world.locations)) {
      expect(l.oppression).toBeGreaterThanOrEqual(0);
      expect(l.oppression).toBeLessThanOrEqual(100);
    }
    expect(Number.isFinite(state.world.quota)).toBe(true);
  });

  it('is deterministic', () => {
    const a = run(
      fixtureState((d) => {
        d.turn = 4;
      }),
    );
    const b = run(
      fixtureState((d) => {
        d.turn = 4;
      }),
    );
    expect(a).toEqual(b);
  });
});
