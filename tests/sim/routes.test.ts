// Trade routes (ARCHITECTURE.md §7.1, ticket 8.2): He-3 ships along the lanes, detours and cuts lose a share, places
// on the way take tolls, and a house can blockade a rival's road.

import { describe, expect, it } from 'vitest';
import { advanceWorld } from '../../src/sim';
import { emit } from '../../src/sim/chronicle';
import {
  BLOCKADE_RELATION_COST,
  BLOCKADE_SEASONS,
  BLOCKADE_SOVEREIGN_COST,
  ROUTE_DETOUR_LOSS,
  ROUTE_SMUGGLE_SHARE,
  ROUTE_TOLL_SHARE,
} from '../../src/sim/constants';
import type { EventId, FacId, GameState, Lane, LocId, WorldEvent } from '../../src/sim/types';
import { economyTick } from '../../src/sim/world/economy';
import { executeOption, scoreOptions } from '../../src/sim/world/factionAI';
import { getFaction, getLocation, relation } from '../../src/sim/world/helpers';
import { normaliseLanes } from '../../src/sim/world/lanes';
import { planRoute } from '../../src/sim/world/routes';
import { fixtureState, runSystem } from '../fixtures/world';

const lane = (a: string, b: string): Lane => ({ a: a as LocId, b: b as LocId, kind: 'surface' });
/** Lykos reaches Phobos two ways: via Luna (the Sovereign's, the usual way: lower id) or via Olympia (Bellona's). */
const RING = [
  lane('loc_lykos', 'loc_luna'),
  lane('loc_luna', 'loc_phobos'),
  lane('loc_lykos', 'loc_olympia'),
  lane('loc_olympia', 'loc_phobos'),
];
/** Lykos reaches Phobos only through Olympia. */
const LINE = [lane('loc_lykos', 'loc_olympia'), lane('loc_olympia', 'loc_phobos')];

const withLanes = (lanes: Lane[], mutate?: (d: GameState) => void): GameState =>
  fixtureState((d) => {
    d.world.lanes = normaliseLanes(lanes);
    mutate?.(d);
  });
const run = (s: GameState): GameState => runSystem(s, economyTick);
const of = (s: GameState, type: WorldEvent['type']): WorldEvent[] => s.chronicle.filter((e) => e.type === type);
const wealth = (s: GameState, id: FacId): number => getFaction(s.world, id).wealth;

/** Augustus and Bellona at war over Lykos, with the war_declared that started it. */
function war(d: GameState): EventId {
  const origin = emit(d, {
    type: 'war_declared',
    text: 'House Bellona declared war on House Augustus.',
    refs: ['fac_bellona', 'fac_augustus', 'loc_lykos'],
  });
  d.world.conflicts.push({
    id: 'cfl_0_fac_bellona',
    kind: 'war',
    attacker: 'fac_bellona',
    defender: 'fac_augustus',
    target: 'loc_lykos',
    startedTurn: 0,
    defenderLossStreak: 0,
    origin,
  });
  return origin;
}

// Fixture Lykos makes 80 a season (100 × (1 − 40/200)).
const PRODUCED = 80;

describe('routes and shipping', () => {
  it('a world without lanes ships as before and keeps no routes', () => {
    const s = run(fixtureState());
    expect(s.world.routes).toBeUndefined();
    expect(s.world.ledger).toEqual({ quota: 100, produced: PRODUCED, shipped: PRODUCED, shortfall: 20 });
  });

  it('ships the usual way; the place it passes through takes a toll out of the mine holder’s part', () => {
    const s0 = withLanes(RING);
    const s = run(s0);
    expect(s.world.routes?.loc_lykos).toEqual({
      path: ['loc_lykos', 'loc_luna', 'loc_phobos'],
      status: 'open',
      since: 0,
      blocked: [],
    });
    const toll = PRODUCED * ROUTE_TOLL_SHARE;
    expect(s.world.ledger).toMatchObject({ shipped: PRODUCED, lostOnRoute: 0, tolls: toll });
    // Compared with the same world without lanes: Augustus pays the toll, the Sovereign (holding Luna) gets it.
    const plain = run(fixtureState());
    expect(wealth(s, 'fac_augustus')).toBeCloseTo(wealth(plain, 'fac_augustus') - toll);
    expect(wealth(s, 'fac_sovereign')).toBeCloseTo(wealth(plain, 'fac_sovereign') + toll);
  });

  it('goes the long way round a blocked place and loses a share, quietly', () => {
    const s = run(
      withLanes(RING, (d) => {
        d.world.conflicts.push({
          id: 'cfl_0_fac_sons',
          kind: 'revolt',
          attacker: 'fac_sons',
          defender: 'fac_sovereign',
          target: 'loc_luna',
          startedTurn: 0,
          defenderLossStreak: 0,
          origin: emit(d, { type: 'revolt', text: 'Luna rose.', refs: ['loc_luna', 'fac_sons'] }),
        });
      }),
    );
    expect(s.world.routes?.loc_lykos).toMatchObject({
      path: ['loc_lykos', 'loc_olympia', 'loc_phobos'],
      status: 'detour',
      blocked: ['loc_luna'],
    });
    const arrived = PRODUCED * (1 - ROUTE_DETOUR_LOSS);
    expect(s.world.ledger).toMatchObject({ shipped: arrived, lostOnRoute: PRODUCED - arrived });
    expect(of(s, 'route_cut')).toEqual([]);
  });

  it('with no way round, the route is cut: a smuggled share gets through and route_cut cites the war', () => {
    let origin: EventId | undefined;
    const s = run(
      withLanes(LINE, (d) => {
        origin = war(d);
      }),
    );
    expect(s.world.routes?.loc_lykos).toMatchObject({ status: 'cut', blocked: ['loc_olympia'], since: 0 });
    expect(s.world.ledger.shipped).toBeCloseTo(PRODUCED * ROUTE_SMUGGLE_SHARE);
    const [cut] = of(s, 'route_cut');
    expect(cut?.causes).toContain(origin);
    expect(cut?.refs).toEqual(expect.arrayContaining(['loc_lykos', 'loc_olympia', 'fac_augustus', 'fac_bellona']));
    expect(s.world.routes?.loc_lykos?.cutEvent).toBe(cut?.id);
    // A cut route pays no tolls.
    expect(s.world.ledger.tolls).toBe(0);
    // Still cut next season: no second route_cut.
    expect(of(run({ ...s, turn: 1 }), 'route_cut')).toHaveLength(1);
  });

  it('a place the Sons hold is closed; the cut cites how they took it', () => {
    let taken: EventId | undefined;
    const s = run(
      withLanes(LINE, (d) => {
        getLocation(d.world, 'loc_olympia').controller = 'fac_sons';
        taken = emit(d, {
          type: 'control_change',
          text: 'The Sons of Ares took Olympia.',
          refs: ['fac_sons', 'fac_bellona', 'loc_olympia'],
        });
      }),
    );
    expect(s.world.routes?.loc_lykos?.status).toBe('cut');
    expect(of(s, 'route_cut')[0]?.causes).toContain(taken);
  });

  it('route_restored when the way opens again, citing the cut', () => {
    const cut = run(withLanes(LINE, war));
    const cutId = cut.world.routes?.loc_lykos?.cutEvent;
    const s = run({ ...cut, turn: 1, world: { ...cut.world, conflicts: [] } });
    expect(s.world.routes?.loc_lykos).toMatchObject({ status: 'open', since: 1, blocked: [] });
    const [restored] = of(s, 'route_restored');
    expect(restored?.causes).toContain(cutId);
    expect(restored?.refs).toEqual(expect.arrayContaining(['loc_lykos', 'loc_olympia', 'fac_augustus']));
  });

  it('the hub’s disruption still cuts on top of the route', () => {
    const s = run(
      withLanes(RING, (d) => {
        d.world.disruption.loc_phobos = 0.5;
      }),
    );
    expect(s.world.ledger.shipped).toBeCloseTo(PRODUCED * 0.5);
    expect(s.world.ledger.lostOnRoute).toBe(0);
  });
});

describe('blockade', () => {
  // Bellona (relation −80 with Augustus in the fixture) holds Olympia, the only way from Lykos to Phobos.
  const blockadeOf = (s: GameState) =>
    scoreOptions(s, 'fac_bellona').find((o) => o.action === 'blockade' && o.target === 'fac_augustus');

  it('is offered on a rival house’s only road, and not where there is a way round', () => {
    expect(blockadeOf(withLanes(LINE))).toMatchObject({ location: 'loc_olympia', inputs: { relation: -80 } });
    expect(blockadeOf(withLanes(RING))).toBeUndefined();
    expect(blockadeOf(fixtureState())).toBeUndefined();
  });

  it('needs bad blood, and never targets the throne or the Sons', () => {
    const friendly = withLanes(LINE, (d) => {
      d.world.relations.fac_augustus = { ...d.world.relations.fac_augustus, fac_bellona: 0 };
      d.world.relations.fac_bellona = { ...d.world.relations.fac_bellona, fac_augustus: 0 };
    });
    expect(blockadeOf(friendly)).toBeUndefined();
    const throneMine = withLanes(LINE, (d) => {
      getLocation(d.world, 'loc_lykos').controller = 'fac_sovereign';
    });
    expect(scoreOptions(throneMine, 'fac_bellona').some((o) => o.action === 'blockade')).toBe(false);
  });

  it('cuts the route at once, at a relation cost, and holds for BLOCKADE_SEASONS seasons of shipping', () => {
    const s0 = withLanes(LINE);
    const opt = blockadeOf(s0);
    if (!opt) throw new Error('no blockade');
    let event: EventId | null = null;
    const s1 = runSystem(s0, (d) => {
      event = executeOption(d, 'fac_bellona', opt);
    });
    const cut = s1.chronicle.find((e) => e.id === event);
    expect(cut).toMatchObject({ type: 'route_cut', tags: ['blockade'] });
    expect(cut?.refs.slice(0, 3)).toEqual(['fac_bellona', 'fac_augustus', 'loc_olympia']);
    expect(s1.world.routes?.loc_lykos).toMatchObject({ status: 'cut', cutEvent: event });
    expect(s1.world.blockades).toEqual([
      { by: 'fac_bellona', against: 'fac_augustus', at: 'loc_olympia', until: 1 + BLOCKADE_SEASONS, event },
    ]);
    expect(relation(s1.world, 'fac_bellona', 'fac_augustus')).toBe(-80 + BLOCKADE_RELATION_COST);
    expect(relation(s1.world, 'fac_bellona', 'fac_sovereign')).toBe(20 + BLOCKADE_SOVEREIGN_COST);

    // Seasons 1..BLOCKADE_SEASONS ship only the smuggled share; then it lapses and the road reopens.
    let s = s1;
    for (let turn = 1; turn <= BLOCKADE_SEASONS; turn++) {
      s = run({ ...s, turn });
      expect(s.world.ledger.shipped, `turn ${String(turn)}`).toBeLessThan(PRODUCED * ROUTE_SMUGGLE_SHARE + 1e-9);
    }
    expect(of(s, 'route_cut')).toHaveLength(1);
    s = run({ ...s, turn: BLOCKADE_SEASONS + 1 });
    expect(s.world.blockades).toEqual([]);
    expect(s.world.routes?.loc_lykos?.status).toBe('open');
    expect(of(s, 'route_restored')[0]?.causes).toContain(event);
  });

  it('lapses early if the house loses the place', () => {
    const s0 = withLanes(LINE);
    const opt = blockadeOf(s0);
    if (!opt) throw new Error('no blockade');
    const s1 = runSystem(s0, (d) => {
      executeOption(d, 'fac_bellona', opt);
      getLocation(d.world, 'loc_olympia').controller = 'fac_augustus';
      d.turn = 1;
    });
    const s = run(s1);
    expect(s.world.blockades).toEqual([]);
    expect(s.world.routes?.loc_lykos?.status).toBe('open');
  });
});

describe('in the full tick', () => {
  it('route_cut cites the war that cut it, and the shortfall follows', () => {
    let origin: EventId | undefined;
    const s = advanceWorld(
      withLanes(LINE, (d) => {
        origin = war(d);
        getLocation(d.world, 'loc_lykos').unrest = 0;
      }),
    );
    const cut = of(s, 'route_cut')[0];
    expect(cut?.causes).toContain(origin);
    expect(planRoute(s.world, 'loc_lykos')?.status).toBe('cut');
    expect(of(s, 'quota_shortfall')).toHaveLength(1);
  });
});
