import { describe, expect, it } from 'vitest';
import { emit } from '../../src/sim/chronicle';
import {
  CAMPAIGN_MAX_STEPS,
  CAMPAIGN_MILITARY_RATIO,
  CAMPAIGN_RESERVE_MIN,
  SUPPLY_FLOOR,
  SUPPLY_PENALTY_PER_LANE,
  WAR_WEARINESS,
} from '../../src/sim/constants';
import type { Conflict, FacId, GameState, Lane, LocId, Location, WorldEvent } from '../../src/sim/types';
import { getFaction, getLocation, militaryOf } from '../../src/sim/world/helpers';
import { scoreOptions } from '../../src/sim/world/factionAI';
import { supplyFactor, supplyLanes } from '../../src/sim/world/supply';
import { warTick } from '../../src/sim/world/war';
import { fixtureState, runSystem } from '../fixtures/world';

// Campaigns and supply (ARCHITECTURE.md §7.4, ticket 8.1). The fixture world has no lanes, so every test here lays its
// own: Olympia (Bellona) — Lykos (Augustus) — Yorkton and Agea (Augustus), unless a test says otherwise.

const fac = (s: GameState, id: FacId) => getFaction(s.world, id);
const loc = (s: GameState, id: LocId) => getLocation(s.world, id);
const ofType = (s: GameState, type: WorldEvent['type']): WorldEvent[] => s.chronicle.filter((e) => e.type === type);

function addPlace(d: GameState, id: LocId, name: string, controller: FacId, garrison: number): void {
  const lykos = getLocation(d.world, 'loc_lykos');
  const place: Location = { ...lykos, id, name, controller, garrison, homeOf: controller, population: { red: 100 } };
  d.world.locations[id] = place;
}

const lane = (a: LocId, b: LocId): Lane => ({ a, b, kind: 'surface' });

/** Augustus holds Lykos, Yorkton (garrison 6) and Agea (garrison 4), all one lane from Lykos; Bellona sits next door. */
function marchWorld(mutate?: (d: GameState) => void): GameState {
  return fixtureState((d) => {
    addPlace(d, 'loc_yorkton', 'Yorkton', 'fac_augustus', 6);
    addPlace(d, 'loc_agea', 'Agea', 'fac_augustus', 4);
    d.world.lanes = [lane('loc_lykos', 'loc_olympia'), lane('loc_agea', 'loc_lykos'), lane('loc_lykos', 'loc_yorkton')];
    fac(d, 'fac_bellona').reserve = 1000;
    fac(d, 'fac_augustus').reserve = 20;
    loc(d, 'loc_lykos').garrison = 1;
    mutate?.(d);
  });
}

/** A war one battle from taking its target: the next attacker win captures it. */
function onTheBrink(d: GameState, extra: Partial<Conflict> = {}): Conflict {
  const origin = emit(d, { type: 'war_declared', text: 'origin', refs: ['fac_bellona', 'fac_augustus', 'loc_lykos'] });
  const conflict: Conflict = {
    id: 'cfl_001',
    kind: 'war',
    attacker: 'fac_bellona',
    defender: 'fac_augustus',
    target: 'loc_lykos',
    startedTurn: d.turn,
    defenderLossStreak: 2,
    origin,
    ...extra,
  };
  d.world.conflicts.push(conflict);
  return conflict;
}

describe('campaigns: marching on', () => {
  it('a war that takes its target marches on to the weakest defender place one lane away, same conflict', () => {
    const after = runSystem(
      marchWorld((d) => onTheBrink(d)),
      warTick,
    );
    expect(loc(after, 'loc_lykos').controller).toBe('fac_bellona');
    expect(after.world.conflicts).toHaveLength(1);
    const c = after.world.conflicts[0];
    expect(c).toMatchObject({ id: 'cfl_001', target: 'loc_agea', defenderLossStreak: 0 });
    expect(c?.campaign?.taken).toEqual(['loc_lykos']);

    const change = ofType(after, 'control_change')[0];
    const [advance] = ofType(after, 'campaign_advance');
    expect(advance?.causes).toContain(change?.id);
    expect(advance?.refs).toEqual(expect.arrayContaining(['fac_bellona', 'fac_augustus', 'loc_lykos', 'loc_agea']));
    expect(advance?.text).toContain('Agea');
    expect(c?.campaign?.advance).toBe(advance?.id);
    expect(ofType(after, 'peace')).toHaveLength(0);
  });

  it('ties between equally weak places go to the lower id', () => {
    const after = runSystem(
      marchWorld((d) => {
        loc(d, 'loc_yorkton').garrison = 4;
        onTheBrink(d);
      }),
      warTick,
    );
    expect(after.world.conflicts[0]?.target).toBe('loc_agea');
  });

  it('skips a place another conflict is already fighting over', () => {
    const after = runSystem(
      marchWorld((d) => {
        onTheBrink(d);
        const origin = emit(d, { type: 'revolt', text: 'rising', refs: ['fac_sons', 'fac_augustus', 'loc_agea'] });
        d.world.conflicts.push({
          id: 'cfl_002',
          kind: 'revolt',
          attacker: 'fac_sons',
          defender: 'fac_augustus',
          target: 'loc_agea',
          startedTurn: d.turn,
          defenderLossStreak: 0,
          origin,
        });
      }),
      warTick,
    );
    expect(after.world.conflicts.find((c) => c.id === 'cfl_001')?.target).toBe('loc_yorkton');
  });

  it('the next battle at the new target cites the campaign_advance', () => {
    let state = runSystem(
      marchWorld((d) => onTheBrink(d)),
      warTick,
    );
    const [advance] = ofType(state, 'campaign_advance');
    state = runSystem(state, (d) => {
      d.turn += 1;
    });
    state = runSystem(state, warTick);
    const battle = ofType(state, 'battle').at(-1);
    expect(battle?.refs).toContain('loc_agea');
    expect(battle?.causes).toContain(advance?.id);
  });

  it('records each place taken, and stops after CAMPAIGN_MAX_STEPS advances', () => {
    const taken = Array.from({ length: CAMPAIGN_MAX_STEPS }, (_, i) => `loc_old${String(i)}` as LocId);
    const after = runSystem(
      marchWorld((d) => onTheBrink(d, { campaign: { taken, since: d.turn, advance: 'we_00000' } })),
      warTick,
    );
    expect(loc(after, 'loc_lykos').controller).toBe('fac_bellona');
    expect(after.world.conflicts).toHaveLength(0);
    expect(ofType(after, 'campaign_advance')).toHaveLength(0);
  });

  it('one step short of the cap still marches, and the list grows', () => {
    const taken = Array.from({ length: CAMPAIGN_MAX_STEPS - 1 }, (_, i) => `loc_old${String(i)}` as LocId);
    const after = runSystem(
      marchWorld((d) => onTheBrink(d, { campaign: { taken, since: d.turn, advance: 'we_00000' } })),
      warTick,
    );
    expect(after.world.conflicts[0]?.campaign?.taken).toEqual([...taken, 'loc_lykos']);
  });
});

describe('campaigns: when the war ends instead', () => {
  it('a spent attacker (reserve below CAMPAIGN_RESERVE_MIN after the capture) goes home', () => {
    // Half the reserve marches and stays as the new garrison, so the reserve left is half of what it was.
    const after = runSystem(
      marchWorld((d) => {
        fac(d, 'fac_bellona').reserve = 2 * CAMPAIGN_RESERVE_MIN - 2;
        onTheBrink(d);
      }),
      warTick,
    );
    expect(loc(after, 'loc_lykos').controller).toBe('fac_bellona');
    expect(fac(after, 'fac_bellona').reserve).toBeLessThan(CAMPAIGN_RESERVE_MIN);
    expect(after.world.conflicts).toHaveLength(0);
    expect(ofType(after, 'campaign_advance')).toHaveLength(0);
  });

  it('an attacker no longer CAMPAIGN_MILITARY_RATIO stronger than the defender goes home', () => {
    // Yorkton's great garrison doesn't defend Lykos, but it counts in Augustus's military.
    const after = runSystem(
      marchWorld((d) => {
        loc(d, 'loc_yorkton').garrison = 2000;
        onTheBrink(d);
      }),
      warTick,
    );
    expect(loc(after, 'loc_lykos').controller).toBe('fac_bellona');
    expect(militaryOf(after.world, 'fac_bellona') / militaryOf(after.world, 'fac_augustus')).toBeLessThan(
      CAMPAIGN_MILITARY_RATIO,
    );
    expect(after.world.conflicts).toHaveLength(0);
    expect(ofType(after, 'campaign_advance')).toHaveLength(0);
  });

  it('no defender land one lane away: the war ends', () => {
    const after = runSystem(
      marchWorld((d) => {
        d.world.lanes = [lane('loc_lykos', 'loc_olympia')];
        onTheBrink(d);
      }),
      warTick,
    );
    expect(loc(after, 'loc_lykos').controller).toBe('fac_bellona');
    expect(after.world.conflicts).toHaveLength(0);
    expect(ofType(after, 'campaign_advance')).toHaveLength(0);
  });

  it('a world with no lanes never campaigns (saves from before Phase 6)', () => {
    const after = runSystem(
      marchWorld((d) => {
        delete d.world.lanes;
        onTheBrink(d);
      }),
      warTick,
    );
    expect(after.world.conflicts).toHaveLength(0);
  });

  it('revolts never campaign', () => {
    const after = runSystem(
      marchWorld((d) => {
        d.world.sonsCells.loc_lykos = 500;
        const origin = emit(d, { type: 'revolt', text: 'rising', refs: ['fac_sons', 'fac_augustus', 'loc_lykos'] });
        d.world.conflicts.push({
          id: 'cfl_r',
          kind: 'revolt',
          attacker: 'fac_sons',
          defender: 'fac_augustus',
          target: 'loc_lykos',
          startedTurn: d.turn,
          defenderLossStreak: 2,
          origin,
        });
      }),
      warTick,
    );
    expect(loc(after, 'loc_lykos').controller).toBe('fac_sons');
    expect(after.world.conflicts).toHaveLength(0);
    expect(ofType(after, 'campaign_advance')).toHaveLength(0);
  });

  it('war weariness counts from the last advance, not the declaration', () => {
    const marching = (since: number): GameState =>
      marchWorld((d) => {
        d.turn = WAR_WEARINESS + 4;
        fac(d, 'fac_bellona').reserve = 0; // no battle can be won, so only weariness can end it
        loc(d, 'loc_lykos').garrison = 100;
        onTheBrink(d, {
          startedTurn: 0,
          defenderLossStreak: 0,
          campaign: { taken: ['loc_x'], since, advance: 'we_x' },
        });
      });
    const fresh = runSystem(marching(WAR_WEARINESS), warTick);
    expect(fresh.world.conflicts).toHaveLength(1);
    const tired = runSystem(marching(0), warTick);
    expect(tired.world.conflicts).toHaveLength(0);
    expect(ofType(tired, 'peace')).toHaveLength(1);
  });
});

describe('supply', () => {
  const far = (mutate?: (d: GameState) => void): GameState =>
    fixtureState((d) => {
      // Olympia (Bellona) — Agea — Yorkton — Lykos (Augustus): three lanes.
      addPlace(d, 'loc_yorkton', 'Yorkton', 'fac_sovereign', 10);
      addPlace(d, 'loc_agea', 'Agea', 'fac_sovereign', 10);
      d.world.lanes = [
        lane('loc_agea', 'loc_olympia'),
        lane('loc_agea', 'loc_yorkton'),
        lane('loc_lykos', 'loc_yorkton'),
      ];
      mutate?.(d);
    });

  it('counts lanes from the nearest place the faction holds', () => {
    const s = far();
    expect(supplyLanes(s.world, 'fac_bellona', 'loc_lykos')).toBe(3);
    expect(supplyLanes(s.world, 'fac_bellona', 'loc_agea')).toBe(1);
    expect(supplyLanes(s.world, 'fac_bellona', 'loc_olympia')).toBe(0);
    expect(supplyLanes(s.world, 'fac_sovereign', 'loc_lykos')).toBe(1);
  });

  it('no penalty within one lane; a penalty per extra lane; floored', () => {
    const s = far();
    expect(supplyFactor(s.world, 'fac_bellona', 'loc_agea')).toBe(1);
    expect(supplyFactor(s.world, 'fac_bellona', 'loc_lykos')).toBeCloseTo(
      Math.max(SUPPLY_FLOOR, 1 - 2 * SUPPLY_PENALTY_PER_LANE),
    );
    const long = far((d) => {
      d.world.lanes = [
        ...(d.world.lanes ?? []),
        ...Array.from({ length: 20 }, (_, i) => lane(`loc_r${String(i)}`, `loc_r${String(i + 1)}`)),
        lane('loc_lykos', 'loc_r0'),
      ];
      addPlace(d, 'loc_r20', 'Rim', 'fac_augustus', 1);
    });
    expect(supplyFactor(long.world, 'fac_bellona', 'loc_r20')).toBe(SUPPLY_FLOOR);
  });

  it('unreachable targets fight at the floor; landless attackers and worlds without lanes have no penalty', () => {
    const cut = far((d) => {
      d.world.lanes = [lane('loc_agea', 'loc_olympia')];
    });
    expect(supplyFactor(cut.world, 'fac_bellona', 'loc_lykos')).toBe(SUPPLY_FLOOR);
    const landless = far((d) => {
      loc(d, 'loc_olympia').controller = 'fac_sovereign';
    });
    expect(supplyFactor(landless.world, 'fac_bellona', 'loc_lykos')).toBe(1);
    expect(supplyFactor(fixtureState().world, 'fac_bellona', 'loc_lykos')).toBe(1);
  });

  it('a far war is won less often than a near one, and its battles say so', () => {
    const wins = (lanes: boolean): number => {
      let n = 0;
      for (let seed = 1; seed <= 200; seed++) {
        const s = far((d) => {
          d.seed = seed;
          if (!lanes) delete d.world.lanes;
          fac(d, 'fac_bellona').reserve = 60;
          onTheBrink(d, { defenderLossStreak: 0 });
        });
        const battle = ofType(runSystem(s, warTick), 'battle')[0];
        if (battle?.tags.includes('attacker_won')) n++;
        if (lanes) expect(battle?.tags).toContain('overstretched');
        else expect(battle?.tags).not.toContain('overstretched');
      }
      return n;
    };
    expect(wins(true)).toBeLessThan(wins(false));
  });
});

describe('faction AI: nearer targets first', () => {
  it('marches on the nearest reachable place before a weaker far one', () => {
    const s = fixtureState((d) => {
      // Augustus holds Lykos (one lane from Olympia) and a weaker Yorkton three lanes off.
      addPlace(d, 'loc_agea', 'Agea', 'fac_sovereign', 10);
      addPlace(d, 'loc_ladder', 'Ladder', 'fac_sovereign', 10);
      addPlace(d, 'loc_yorkton', 'Yorkton', 'fac_augustus', 1);
      loc(d, 'loc_lykos').garrison = 8;
      d.world.lanes = [
        lane('loc_lykos', 'loc_olympia'),
        lane('loc_agea', 'loc_olympia'),
        lane('loc_agea', 'loc_ladder'),
        lane('loc_ladder', 'loc_yorkton'),
      ];
    });
    const attack = scoreOptions(s, 'fac_bellona').find((o) => o.action === 'attack' && o.target === 'fac_augustus');
    expect(attack?.location).toBe('loc_lykos');
  });

  it('within one lane, the weakest garrison still wins (and so with no lanes at all)', () => {
    const s = fixtureState((d) => {
      addPlace(d, 'loc_yorkton', 'Yorkton', 'fac_augustus', 1);
      loc(d, 'loc_lykos').garrison = 8;
      d.world.lanes = [lane('loc_lykos', 'loc_olympia'), lane('loc_olympia', 'loc_yorkton')];
    });
    const pick = (state: GameState) =>
      scoreOptions(state, 'fac_bellona').find((o) => o.action === 'attack' && o.target === 'fac_augustus')?.location;
    expect(pick(s)).toBe('loc_yorkton');
    expect(
      pick(
        runSystem(s, (d) => {
          delete d.world.lanes;
        }),
      ),
    ).toBe('loc_yorkton');
  });
});
