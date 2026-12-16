import { describe, expect, it } from 'vitest';
import { emit } from '../../src/sim/chronicle';
import {
  K_ATROCITY,
  K_QUOTA,
  K_RESENT,
  K_SUPPRESS,
  RIOT_UNREST,
  OPPRESSION_DRIFT,
  OPPRESSION_POLICY,
  RESENT_FLOOR_RATIO,
  SONS_POWER_DIVISOR,
} from '../../src/sim/constants';
import { SONS_POWER_DRIFT } from '../../src/sim/constants';
import { atrocitiesThisTurn, quotaPressure, societyTick } from '../../src/sim/world/society';
import type { GameState } from '../../src/sim/types';
import { fixtureState, runSystem } from '../fixtures/world';

const loc = (s: GameState, id: `loc_${string}`) => {
  const l = s.world.locations[id];
  if (!l) throw new Error(id);
  return l;
};
const eventsOf = (s: GameState, type: string) => s.chronicle.filter((e) => e.type === type);

describe('quotaPressure', () => {
  it('is shortfall ÷ quota at mining locations and 0 elsewhere', () => {
    const s = fixtureState((d) => {
      d.world.ledger = { quota: 100, produced: 80, shipped: 80, shortfall: 20 };
    });
    expect(quotaPressure(s.world, loc(s, 'loc_lykos'))).toBeCloseTo(0.2);
    expect(quotaPressure(s.world, loc(s, 'loc_phobos'))).toBe(0);
  });

  it('is 0 when the quota is 0', () => {
    const s = fixtureState((d) => {
      d.world.ledger = { quota: 0, produced: 0, shipped: 0, shortfall: 0 };
    });
    expect(quotaPressure(s.world, loc(s, 'loc_lykos'))).toBe(0);
  });
});

describe('unrest, resentment and oppression', () => {
  it('applies the §7.2 formulas to a hand-checked location', () => {
    const s = runSystem(
      fixtureState((d) => {
        d.world.ledger = { quota: 100, produced: 80, shipped: 80, shortfall: 20 };
      }),
      societyTick,
    );
    const l = loc(s, 'loc_lykos');
    expect(l.unrest).toBeCloseTo(40 + K_QUOTA * 0.2 - K_SUPPRESS * 60);
    expect(l.resentment).toBeCloseTo(55 + K_RESENT * (60 - 55));
    // cunning Augustus rules more mildly than 60
    expect(l.oppression).toBeCloseTo(60 + OPPRESSION_DRIFT * (OPPRESSION_POLICY.cunning - 60));
  });

  it('a crackdown this turn raises unrest by K_ATROCITY', () => {
    const base = fixtureState((d) => {
      d.turn = 3;
    });
    const withCrackdown = fixtureState((d) => {
      d.turn = 3;
      emit(d, { type: 'crackdown', text: 'Crackdown in Lykos', refs: ['loc_lykos', 'fac_augustus'] });
    });
    expect(atrocitiesThisTurn(withCrackdown, 'loc_lykos')).toBe(1);
    const a = loc(runSystem(base, societyTick), 'loc_lykos').unrest;
    const b = loc(runSystem(withCrackdown, societyTick), 'loc_lykos').unrest;
    expect(b - a).toBeCloseTo(K_ATROCITY);
  });

  it('ignores crackdowns from earlier turns and at other locations', () => {
    const s = fixtureState((d) => {
      d.turn = 2;
      emit(d, { type: 'crackdown', text: 'old', refs: ['loc_lykos'] });
      d.turn = 3;
      emit(d, { type: 'crackdown', text: 'elsewhere', refs: ['loc_phobos'] });
    });
    expect(atrocitiesThisTurn(s, 'loc_lykos')).toBe(0);
    expect(atrocitiesThisTurn(s, 'loc_phobos')).toBe(1);
  });

  it('oppression suppresses unrest but grows resentment', () => {
    const s = runSystem(
      fixtureState((d) => {
        const l = loc(d, 'loc_olympia');
        l.unrest = 50;
        l.oppression = 80;
        l.resentment = 10;
      }),
      societyTick,
    );
    const l = loc(s, 'loc_olympia');
    expect(l.unrest).toBeCloseTo(50 - K_SUPPRESS * 80);
    expect(l.resentment).toBeCloseTo(10 + K_RESENT * (80 - 10));
  });

  it('resentment heals slowly under light oppression', () => {
    const s = runSystem(
      fixtureState((d) => {
        const l = loc(d, 'loc_phobos');
        l.oppression = 10;
        l.resentment = 20;
      }),
      societyTick,
    );
    expect(loc(s, 'loc_phobos').resentment).toBeCloseTo(20 - K_RESENT * (20 - 10));
  });

  it('the resentment floor holds: unrest cannot fall below resentment × 0.5', () => {
    let s = fixtureState((d) => {
      const l = loc(d, 'loc_olympia');
      l.unrest = 40;
      l.oppression = 100;
      l.resentment = 70;
    });
    for (let i = 0; i < 30; i++) {
      s = runSystem(s, societyTick);
      const l = loc(s, 'loc_olympia');
      expect(l.unrest).toBeGreaterThanOrEqual(l.resentment * RESENT_FLOOR_RATIO - 1e-9);
    }
  });

  it('oppression drifts toward the controller policy', () => {
    const s = runSystem(
      fixtureState((d) => {
        loc(d, 'loc_olympia').oppression = 0;
      }),
      societyTick,
    );
    expect(loc(s, 'loc_olympia').oppression).toBeCloseTo(OPPRESSION_DRIFT * OPPRESSION_POLICY.martial);
  });

  it('oppression does not drift where the rebellion rules', () => {
    const s = runSystem(
      fixtureState((d) => {
        const l = loc(d, 'loc_phobos');
        l.controller = 'fac_sons';
        l.oppression = 5;
      }),
      societyTick,
    );
    expect(loc(s, 'loc_phobos').oppression).toBe(5);
  });

  it('keeps every meter within 0..100 at the extremes', () => {
    const s = runSystem(
      fixtureState((d) => {
        d.world.ledger = { quota: 100, produced: 0, shipped: 0, shortfall: 100 };
        for (let i = 0; i < 20; i++) emit(d, { type: 'crackdown', text: 'x', refs: ['loc_lykos'] });
        const l = loc(d, 'loc_lykos');
        l.unrest = 100;
        l.resentment = 100;
        l.oppression = 100;
        const p = loc(d, 'loc_phobos');
        p.unrest = 0;
        p.resentment = 0;
        p.oppression = 0;
      }),
      societyTick,
    );
    for (const l of Object.values(s.world.locations)) {
      for (const v of [l.unrest, l.oppression, l.resentment]) {
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(100);
        expect(Number.isNaN(v)).toBe(false);
      }
    }
  });
});

describe('riots', () => {
  const crossing = (unrest: number) =>
    fixtureState((d) => {
      d.world.ledger = { quota: 100, produced: 60, shipped: 60, shortfall: 40 };
      emit(d, { type: 'quota_shortfall', text: 'short', refs: ['fac_sovereign', 'loc_lykos'] });
      loc(d, 'loc_lykos').unrest = unrest;
    });

  it('fires when unrest crosses above RIOT_UNREST, naming the shortfall', () => {
    // 62 + K_QUOTA × 0.4 − K_SUPPRESS × 60 = 66.2 with the tuned constants: just over the line.
    const start = RIOT_UNREST - K_QUOTA * 0.4 + K_SUPPRESS * 60 + 1;
    const s = runSystem(crossing(start), societyTick);
    const riots = eventsOf(s, 'riot');
    expect(riots).toHaveLength(1);
    const riot = riots[0];
    expect(riot?.refs).toEqual(expect.arrayContaining(['loc_lykos', 'fac_augustus']));
    expect(riot?.causes).toContain(s.chronicle[0]?.id);
    expect(riot?.deltas).toEqual([
      { entity: 'loc_lykos', field: 'unrest', from: start, to: loc(s, 'loc_lykos').unrest },
    ]);
    expect(riot?.text).toContain('Lykos');
  });

  it('fires only on the crossing, not every season above the line', () => {
    let s = runSystem(crossing(RIOT_UNREST - K_QUOTA * 0.4 + K_SUPPRESS * 60 + 1), societyTick);
    s = runSystem(
      { ...s, turn: s.turn + 1 },
      societyTick, // still above 65, no new riot
    );
    expect(loc(s, 'loc_lykos').unrest).toBeGreaterThan(65);
    expect(eventsOf(s, 'riot')).toHaveLength(1);
  });

  it('does not fire when already above the line', () => {
    const s = runSystem(crossing(70), societyTick);
    expect(eventsOf(s, 'riot')).toHaveLength(0);
  });
});

describe('revolts', () => {
  // Three crackdowns (one last season, two this one) and a 60% shortfall push Lykos from 65 over both thresholds:
  // 65 + K_QUOTA×0.6 + 2×K_ATROCITY − K_SUPPRESS×60 > 80 (a riot crossing and a revolt). Cells 13 > 15 × 0.8 = 12.
  const ripe = () =>
    fixtureState((d) => {
      d.turn = 4;
      emit(d, { type: 'crackdown', text: 'first', refs: ['loc_lykos', 'fac_augustus'] });
      d.turn = 5;
      d.world.ledger = { quota: 100, produced: 40, shipped: 40, shortfall: 60 };
      emit(d, { type: 'quota_shortfall', text: 'short', refs: ['fac_sovereign', 'loc_lykos'] });
      emit(d, { type: 'crackdown', text: 'second', refs: ['loc_lykos', 'fac_augustus'] });
      emit(d, { type: 'crackdown', text: 'third', refs: ['loc_lykos', 'fac_augustus'] });
      loc(d, 'loc_lykos').unrest = 65;
      d.world.sonsCells.loc_lykos = 13;
    });

  it('starts exactly one Sons-vs-controller conflict, with the revolt event as origin', () => {
    const s = runSystem(ripe(), societyTick);
    const revolts = eventsOf(s, 'revolt');
    expect(revolts).toHaveLength(1);
    expect(s.world.conflicts).toEqual([
      {
        id: 'cfl_5_loc_lykos',
        kind: 'revolt',
        attacker: 'fac_sons',
        defender: 'fac_augustus',
        target: 'loc_lykos',
        startedTurn: 5,
        defenderLossStreak: 0,
        origin: revolts[0]?.id,
      },
    ]);
    expect(revolts[0]?.refs).toEqual(expect.arrayContaining(['loc_lykos', 'fac_augustus', 'fac_sons']));
  });

  it('names every recent crackdown, the shortfall and the riot as causes', () => {
    const s = runSystem(ripe(), societyTick);
    const [first, shortfall, second] = s.chronicle;
    const riot = eventsOf(s, 'riot')[0];
    const revolt = eventsOf(s, 'revolt')[0];
    expect(revolt?.causes).toEqual(expect.arrayContaining([first?.id, second?.id, shortfall?.id, riot?.id]));
    // the riot comes first in the chronicle
    expect(riot && revolt && riot.id < revolt.id).toBe(true);
  });

  it('does not duplicate the conflict next season', () => {
    let s = runSystem(ripe(), societyTick);
    s = runSystem({ ...s, turn: s.turn + 1 }, societyTick);
    expect(loc(s, 'loc_lykos').unrest).toBeGreaterThan(80);
    expect(s.world.conflicts).toHaveLength(1);
    expect(eventsOf(s, 'revolt')).toHaveLength(1);
  });

  it('needs enough cells to beat the garrison ratio', () => {
    const s = runSystem(ripe(), (d) => {
      d.world.sonsCells.loc_lykos = 12; // not > 12
      societyTick(d);
    });
    expect(s.world.conflicts).toHaveLength(0);
    expect(eventsOf(s, 'revolt')).toHaveLength(0);
  });

  it('needs unrest above REVOLT_UNREST', () => {
    const s = runSystem(ripe(), (d) => {
      loc(d, 'loc_lykos').unrest = 40; // this season's shortfall and crackdowns still leave it short of the bar
      societyTick(d);
    });
    expect(eventsOf(s, 'revolt')).toHaveLength(0);
  });

  it('never fires when the Sons are dead', () => {
    const s = runSystem(ripe(), (d) => {
      const sons = d.world.factions.fac_sons;
      if (sons) sons.alive = false;
      societyTick(d);
    });
    expect(s.world.conflicts).toHaveLength(0);
  });
});

describe('Sons of Ares power', () => {
  it(`drifts ${String(SONS_POWER_DRIFT * 100)}% toward lowColor-weighted resentment ÷ SONS_POWER_DIVISOR`, () => {
    const start = fixtureState();
    const s = runSystem(start, societyTick);
    // lowColor share: Lykos 900/905 red, the others are all brown (share 1).
    let total = 0;
    for (const l of Object.values(s.world.locations)) {
      const pop = Object.values(l.population).reduce((a, b) => a + b, 0);
      const low = (l.population.red ?? 0) + (l.population.brown ?? 0);
      total += (l.resentment * low) / pop;
    }
    const target = Math.min(100, total / SONS_POWER_DIVISOR);
    expect(s.world.factions.fac_sons?.power).toBeCloseTo(5 + SONS_POWER_DRIFT * (target - 5));
    expect(s.world.factions.fac_sons?.power).toBeGreaterThan(5);
  });

  it('falls when resentment is gone', () => {
    const s = runSystem(
      fixtureState((d) => {
        for (const l of Object.values(d.world.locations)) {
          l.resentment = 0;
          l.oppression = 0;
        }
        const sons = d.world.factions.fac_sons;
        if (sons) sons.power = 50;
      }),
      societyTick,
    );
    expect(s.world.factions.fac_sons?.power).toBeCloseTo(50 * (1 - SONS_POWER_DRIFT));
  });
});

describe('determinism', () => {
  it('same input gives the same output', () => {
    const make = () =>
      fixtureState((d) => {
        d.world.ledger = { quota: 100, produced: 50, shipped: 50, shortfall: 50 };
        emit(d, { type: 'crackdown', text: 'x', refs: ['loc_lykos'] });
        d.world.sonsCells.loc_lykos = 20;
      });
    let a = make();
    let b = make();
    for (let i = 0; i < 10; i++) {
      a = runSystem({ ...a, turn: a.turn + 1 }, societyTick);
      b = runSystem({ ...b, turn: b.turn + 1 }, societyTick);
    }
    expect(a).toEqual(b);
  });
});
