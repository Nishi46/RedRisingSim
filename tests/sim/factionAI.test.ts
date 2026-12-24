import { describe, expect, it } from 'vitest';
import { emit } from '../../src/sim/chronicle';
import {
  ATTACK_MILITARY_RATIO,
  CLAIM_RELATION_MAX,
  GARRISON_FLOOR,
  GRANT_RELATION_GAIN,
  REPEAT_PENALTY,
  REVEAL_POWER_MIN,
  ALLY_RELATION_GAIN,
  ARBITRATE_RELATION_GAIN,
  CRACKDOWN_OPPRESSION,
  CRACKDOWN_UNREST_MIN,
  CRACKDOWN_UNREST,
  INVEST_SPEND,
  KNIGHTS_CELL_DAMAGE,
  LIE_RESENTMENT,
  LIE_SONS_POWER,
  MILITARY_PER_WEALTH,
  MARCH_RESERVE_MIN,
  PETITION_POWER_GAIN,
  PETITION_RELATION_GAIN,
  PUNISH_POWER_LOSS,
  PUNISH_RELATION,
  PUNISH_WEALTH_LOSS,
  RAISE_QUOTA_FACTOR,
  RECRUIT_DIVISOR,
  SABOTAGE_DISRUPTION,
  SCHEME_FAIL_RELATION,
  SCHEME_POWER_DAMAGE,
  SONS_NETWORK_PULL,
  SHIPPING_HUB,
  SONS_RIOT_UNREST,
} from '../../src/sim/constants';
import type { FactionAction, FacId, GameState } from '../../src/sim/types';
import { relation, setRelation } from '../../src/sim/world/helpers';
import {
  driftRelations,
  executeOption,
  factionAITick,
  scoreOptions,
  type FactionOption,
} from '../../src/sim/world/factionAI';
import { fixtureState, runSystem } from '../fixtures/world';

function option(state: GameState, faction: FacId, action: FactionAction, target?: string): FactionOption {
  const found = scoreOptions(state, faction).find(
    (o) => o.action === action && (target === undefined || o.target === target),
  );
  if (!found) throw new Error(`no ${action} option for ${faction}`);
  return found;
}

const hasOption = (state: GameState, faction: FacId, action: FactionAction, target?: string): boolean =>
  scoreOptions(state, faction).some((o) => o.action === action && (target === undefined || o.target === target));

function execute(state: GameState, faction: FacId, opt: FactionOption): { state: GameState; event: string | null } {
  let event: string | null = null;
  const next = runSystem(state, (d) => {
    event = executeOption(d, faction, opt);
  });
  return { state: next, event };
}

const lastEvent = (state: GameState) => state.chronicle[state.chronicle.length - 1];

describe('claims', () => {
  /** Augustus holds Olympia, Bellona's birthright; the two are on cool terms and Bellona is the weaker. */
  const lostSeat = (mutate?: (d: GameState) => void) =>
    fixtureState((d) => {
      const olympia = d.world.locations.loc_olympia;
      if (olympia) olympia.controller = 'fac_augustus';
      setRelation(d.world, 'fac_augustus', 'fac_bellona', CLAIM_RELATION_MAX);
      const bellona = d.world.factions.fac_bellona;
      if (bellona) bellona.reserve = 60; // against 85
      mutate?.(d);
    });

  it('a house marches on its lost birthright at odds and grudges it would not fight over otherwise', () => {
    const opt = option(lostSeat(), 'fac_bellona', 'attack', 'fac_augustus');
    expect(opt).toMatchObject({ location: 'loc_olympia', inputs: { birthright: 1 } });
    expect(opt.inputs['militaryRatio']).toBeLessThan(ATTACK_MILITARY_RATIO);
    const noClaim = lostSeat((d) => {
      const olympia = d.world.locations.loc_olympia;
      if (olympia) olympia.homeOf = 'fac_augustus';
    });
    expect(hasOption(noClaim, 'fac_bellona', 'attack', 'fac_augustus')).toBe(false);
  });

  it('but not against a friend, nor when hopelessly outmatched', () => {
    const friend = lostSeat((d) => {
      setRelation(d.world, 'fac_augustus', 'fac_bellona', 10);
    });
    expect(hasOption(friend, 'fac_bellona', 'attack', 'fac_augustus')).toBe(false);
    const broken = lostSeat((d) => {
      const bellona = d.world.factions.fac_bellona;
      if (bellona) bellona.reserve = 5;
    });
    expect(hasOption(broken, 'fac_bellona', 'attack', 'fac_augustus')).toBe(false);
  });

  it('never with an empty reserve: garrisons hold ground, they do not march', () => {
    const garrisoned = lostSeat((d) => {
      const bellona = d.world.factions.fac_bellona;
      const phobos = d.world.locations.loc_phobos;
      if (bellona) bellona.reserve = MARCH_RESERVE_MIN - 1;
      if (phobos) Object.assign(phobos, { controller: 'fac_bellona', garrison: 200 });
    });
    expect(hasOption(garrisoned, 'fac_bellona', 'attack', 'fac_augustus')).toBe(false);
  });

  it('land the Sons have seized is a target however old the quarrel', () => {
    const state = fixtureState((d) => {
      const lykos = d.world.locations.loc_lykos;
      if (lykos) Object.assign(lykos, { controller: 'fac_sons', garrison: 3 });
      setRelation(d.world, 'fac_augustus', 'fac_sons', 0);
    });
    expect(option(state, 'fac_augustus', 'attack', 'fac_sons').location).toBe('loc_lykos');
  });
});

describe('driftRelations', () => {
  it('moves every relation RELATION_DRIFT toward 0, symmetrically', () => {
    const state = runSystem(
      fixtureState((d) => {
        d.world.relations.fac_sovereign = { ...d.world.relations.fac_sovereign, fac_augustus: 0 };
        d.world.relations.fac_augustus = { ...d.world.relations.fac_augustus, fac_sovereign: 0 };
      }),
      (d) => {
        driftRelations(d.world);
      },
    );
    const w = state.world;
    expect(relation(w, 'fac_augustus', 'fac_bellona')).toBe(-79);
    expect(relation(w, 'fac_bellona', 'fac_augustus')).toBe(-79);
    expect(relation(w, 'fac_sovereign', 'fac_bellona')).toBe(19);
    expect(relation(w, 'fac_sovereign', 'fac_augustus')).toBe(0);
  });
});

describe('scoreOptions', () => {
  it('an action chosen last season scores REPEAT_PENALTY lower this season (fatigue)', () => {
    const fresh = fixtureState((d) => {
      d.turn = 5;
    });
    const tired = fixtureState((d) => {
      d.turn = 5;
      d.world.decisions.fac_bellona = {
        turn: 4,
        chosen: { action: 'invest', target: null, utility: 1 },
        alternatives: [],
        inputs: {},
        event: null,
      };
    });
    const a = option(fresh, 'fac_bellona', 'invest');
    const b = option(tired, 'fac_bellona', 'invest');
    expect(b.utility).toBeCloseTo(a.utility * (1 - REPEAT_PENALTY));
    expect(b.inputs.repeated).toBe(1);
    // Only last season counts, and only the same action.
    const stale = fixtureState((d) => {
      d.turn = 6;
      d.world.decisions.fac_bellona = tired.world.decisions.fac_bellona;
    });
    expect(option(stale, 'fac_bellona', 'invest').inputs.repeated).toBeUndefined();
    expect(option(tired, 'fac_bellona', 'idle').inputs.repeated).toBeUndefined();
  });

  it('always offers idle, sorted highest first, and is deterministic', () => {
    const state = fixtureState();
    const a = scoreOptions(state, 'fac_bellona');
    expect(a.some((o) => o.action === 'idle')).toBe(true);
    for (let i = 1; i < a.length; i++) expect((a[i - 1]?.utility ?? 0) >= (a[i]?.utility ?? 0)).toBe(true);
    expect(scoreOptions(state, 'fac_bellona')).toEqual(a);
  });

  it('applies temperament weights: martial attacks more than mercantile over many seeds', () => {
    let martial = 0;
    let mercantile = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const m = fixtureState((d) => {
        d.seed = seed;
      });
      const c = fixtureState((d) => {
        d.seed = seed;
        (d.world.factions.fac_bellona as { temperament: string }).temperament = 'mercantile';
      });
      if (scoreOptions(m, 'fac_bellona')[0]?.action === 'attack') martial++;
      if (scoreOptions(c, 'fac_bellona')[0]?.action === 'attack') mercantile++;
    }
    expect(martial).toBeGreaterThan(0);
    expect(martial).toBeGreaterThan(mercantile);
  });

  it('returns nothing for a dead faction or one whose leader is dead', () => {
    const deadLeader = fixtureState((d) => {
      (d.npcs.npc_tiberius as { alive: boolean }).alive = false;
    });
    expect(scoreOptions(deadLeader, 'fac_bellona')).toEqual([]);
    const dead = fixtureState((d) => {
      (d.world.factions.fac_bellona as { alive: boolean }).alive = false;
    });
    expect(scoreOptions(dead, 'fac_bellona')).toEqual([]);
  });

  it('never targets a dead faction', () => {
    const state = fixtureState((d) => {
      (d.world.factions.fac_augustus as { alive: boolean }).alive = false;
    });
    for (const f of ['fac_sovereign', 'fac_bellona'] as const) {
      for (const o of scoreOptions(state, f)) {
        expect(o.target).not.toBe('fac_augustus');
        expect(o.other).not.toBe('fac_augustus');
      }
    }
  });
});

describe('house actions', () => {
  it('invest turns INVEST_SPEND of wealth into reserve', () => {
    const state = fixtureState();
    const { state: next, event } = execute(state, 'fac_bellona', option(state, 'fac_bellona', 'invest'));
    const spent = 220 * INVEST_SPEND;
    expect(next.world.factions.fac_bellona?.wealth).toBeCloseTo(220 - spent);
    expect(next.world.factions.fac_bellona?.reserve).toBeCloseTo(45 + spent * MILITARY_PER_WEALTH);
    expect(lastEvent(next)).toMatchObject({ id: event, type: 'invest' });
  });

  it('invest utility rises with wealth relative to military', () => {
    const poor = fixtureState((d) => {
      (d.world.factions.fac_bellona as { wealth: number }).wealth = 50;
    });
    expect(option(poor, 'fac_bellona', 'invest').base).toBeLessThan(
      option(fixtureState(), 'fac_bellona', 'invest').base,
    );
  });

  it('ally needs relation > ALLY_RELATION_MIN, scores higher with a shared enemy, and raises the relation', () => {
    const state = fixtureState();
    expect(hasOption(state, 'fac_bellona', 'ally', 'fac_augustus')).toBe(false);
    expect(hasOption(state, 'fac_bellona', 'ally', 'fac_sons')).toBe(false);
    const plain = option(state, 'fac_bellona', 'ally', 'fac_sovereign');
    const shared = fixtureState((d) => {
      d.world.relations.fac_sovereign = { ...d.world.relations.fac_sovereign, fac_augustus: -70 };
      d.world.relations.fac_augustus = { ...d.world.relations.fac_augustus, fac_sovereign: -70 };
    });
    const withEnemy = option(shared, 'fac_bellona', 'ally', 'fac_sovereign');
    expect(withEnemy.base).toBeGreaterThan(plain.base);
    expect(withEnemy.inputs.sharedEnemy).toBe(1);

    const { state: next } = execute(state, 'fac_bellona', plain);
    expect(relation(next.world, 'fac_bellona', 'fac_sovereign')).toBe(20 + ALLY_RELATION_GAIN);
    expect(relation(next.world, 'fac_sovereign', 'fac_bellona')).toBe(20 + ALLY_RELATION_GAIN);
    expect(lastEvent(next)?.type).toBe('alliance');
  });

  it('scheme targets only stronger rivals; success hurts power, failure hurts the relation', () => {
    const base = fixtureState();
    expect(hasOption(base, 'fac_augustus', 'scheme', 'fac_bellona')).toBe(false);
    expect(hasOption(base, 'fac_bellona', 'scheme', 'fac_augustus')).toBe(true);

    const outcomes = new Set<string>();
    for (let seed = 1; seed <= 40; seed++) {
      const state = fixtureState((d) => {
        d.seed = seed;
        emit(d, { type: 'battle', text: 'earlier battle', refs: ['fac_bellona', 'fac_augustus', 'loc_lykos'] });
      });
      const { state: next } = execute(state, 'fac_bellona', option(state, 'fac_bellona', 'scheme', 'fac_augustus'));
      const ev = lastEvent(next);
      outcomes.add(ev?.type ?? '');
      expect(ev?.causes).toContain('we_00001');
      if (ev?.type === 'scheme') {
        expect(next.world.factions.fac_augustus?.power).toBe(65 - SCHEME_POWER_DAMAGE);
        expect(relation(next.world, 'fac_bellona', 'fac_augustus')).toBe(-80);
      } else {
        expect(ev?.type).toBe('scheme_exposed');
        expect(next.world.factions.fac_augustus?.power).toBe(65);
        expect(relation(next.world, 'fac_bellona', 'fac_augustus')).toBe(-80 + SCHEME_FAIL_RELATION);
      }
    }
    expect(outcomes).toEqual(new Set(['scheme', 'scheme_exposed']));
  });

  it('attack is offered only at relation <= -50 and military ratio >= 1.2, and not twice', () => {
    expect(hasOption(fixtureState(), 'fac_bellona', 'attack', 'fac_augustus')).toBe(true);
    const friendly = fixtureState((d) => {
      d.world.relations.fac_bellona = { ...d.world.relations.fac_bellona, fac_augustus: -49 };
      d.world.relations.fac_augustus = { ...d.world.relations.fac_augustus, fac_bellona: -49 };
    });
    expect(hasOption(friendly, 'fac_bellona', 'attack', 'fac_augustus')).toBe(false);
    const weak = fixtureState((d) => {
      (d.world.factions.fac_augustus as { reserve: number }).reserve = 60;
    });
    expect(hasOption(weak, 'fac_bellona', 'attack', 'fac_augustus')).toBe(false);
    expect(hasOption(fixtureState(), 'fac_augustus', 'attack', 'fac_bellona')).toBe(false);

    const state = fixtureState((d) => {
      d.turn = 3;
      emit(d, { type: 'scheme_exposed', text: 'plot', refs: ['fac_augustus', 'fac_bellona'] });
    });
    const { state: next, event } = execute(state, 'fac_bellona', option(state, 'fac_bellona', 'attack'));
    expect(next.world.conflicts).toEqual([
      {
        id: 'cfl_3_fac_bellona',
        kind: 'war',
        attacker: 'fac_bellona',
        defender: 'fac_augustus',
        target: 'loc_lykos',
        startedTurn: 3,
        defenderLossStreak: 0,
        origin: event,
      },
    ]);
    expect(lastEvent(next)).toMatchObject({ type: 'war_declared', causes: ['we_00001'] });
    expect(lastEvent(next)?.refs).toEqual(expect.arrayContaining(['fac_bellona', 'fac_augustus', 'loc_lykos']));
    expect(hasOption(next, 'fac_bellona', 'attack', 'fac_augustus')).toBe(false);
  });

  it('a house can march to retake land the Sons of Ares hold, but never schemes or allies with them', () => {
    const state = fixtureState((d) => {
      const olympia = d.world.locations.loc_olympia;
      if (olympia) olympia.controller = 'fac_sons';
    });
    const opt = option(state, 'fac_augustus', 'attack', 'fac_sons');
    expect(opt.location).toBe('loc_olympia');
    expect(hasOption(state, 'fac_augustus', 'scheme', 'fac_sons')).toBe(false);
    expect(hasOption(state, 'fac_augustus', 'ally', 'fac_sons')).toBe(false);
    // Landless Sons offer nothing to march on.
    expect(hasOption(fixtureState(), 'fac_augustus', 'attack', 'fac_sons')).toBe(false);
  });

  it('attack targets the weakest garrison the defender controls', () => {
    const state = fixtureState((d) => {
      (d.world.locations.loc_phobos as { controller: FacId }).controller = 'fac_augustus';
      (d.world.locations.loc_phobos as { garrison: number }).garrison = 2;
    });
    expect(option(state, 'fac_bellona', 'attack', 'fac_augustus').location).toBe('loc_phobos');
  });

  it('attack utility rises when a strong ally is already at war with the target', () => {
    const base = fixtureState();
    const withAlly = fixtureState((d) => {
      d.world.relations.fac_sovereign = { ...d.world.relations.fac_sovereign, fac_bellona: 70 };
      d.world.relations.fac_bellona = { ...d.world.relations.fac_bellona, fac_sovereign: 70 };
      d.world.conflicts.push({
        id: 'cfl_0_fac_sovereign',
        kind: 'war',
        attacker: 'fac_sovereign',
        defender: 'fac_augustus',
        target: 'loc_lykos',
        startedTurn: 0,
        defenderLossStreak: 0,
        origin: 'we_00001',
      });
    });
    const opt = option(withAlly, 'fac_bellona', 'attack', 'fac_augustus');
    expect(opt.base).toBeGreaterThan(option(base, 'fac_bellona', 'attack', 'fac_augustus').base);
    expect(opt.inputs.allyAtWar).toBe(1);
    const { state: next } = execute(withAlly, 'fac_bellona', opt);
    expect(lastEvent(next)?.causes).toContain('we_00001');
  });

  it('petition needs a friendly Sovereign, and the Sovereign never petitions', () => {
    expect(hasOption(fixtureState(), 'fac_augustus', 'petition')).toBe(false);
    expect(hasOption(fixtureState(), 'fac_sovereign', 'petition')).toBe(false);
    const state = fixtureState();
    const { state: next } = execute(state, 'fac_bellona', option(state, 'fac_bellona', 'petition'));
    expect(next.world.factions.fac_bellona?.power).toBe(55 + PETITION_POWER_GAIN);
    expect(relation(next.world, 'fac_bellona', 'fac_sovereign')).toBe(20 + PETITION_RELATION_GAIN);
    expect(lastEvent(next)?.type).toBe('petition');
  });

  it('crackdown hits a controlled location with unrest >= CRACKDOWN_UNREST_MIN and cites this season’s shortfall', () => {
    expect(hasOption(fixtureState(), 'fac_augustus', 'crackdown')).toBe(false);
    const state = fixtureState((d) => {
      d.turn = 2;
      (d.world.locations.loc_lykos as { unrest: number }).unrest = CRACKDOWN_UNREST_MIN;
      emit(d, { type: 'quota_shortfall', text: 'short', refs: ['loc_lykos', 'fac_sovereign'] });
    });
    const opt = option(state, 'fac_augustus', 'crackdown');
    expect(opt.location).toBe('loc_lykos');
    const { state: next } = execute(state, 'fac_augustus', opt);
    const lykos = next.world.locations.loc_lykos;
    expect(lykos?.oppression).toBe(60 + CRACKDOWN_OPPRESSION);
    expect(lykos?.unrest).toBe(CRACKDOWN_UNREST_MIN + CRACKDOWN_UNREST);
    expect(lykos?.resentment).toBe(55); // it follows oppression later (§7.2)
    expect(lastEvent(next)).toMatchObject({ type: 'crackdown', causes: ['we_00001'] });
    expect(lastEvent(next)?.refs).toEqual(expect.arrayContaining(['loc_lykos', 'fac_augustus']));
  });

  it('crackdown clamps meters to 0..100', () => {
    const state = fixtureState((d) => {
      const l = d.world.locations.loc_lykos as { unrest: number; oppression: number };
      l.unrest = 100;
      l.oppression = 98;
    });
    const { state: next } = execute(state, 'fac_augustus', option(state, 'fac_augustus', 'crackdown'));
    expect(next.world.locations.loc_lykos).toMatchObject({ oppression: 100, unrest: 90 });
  });
});

describe('the Sovereign', () => {
  it('raiseQuota only without a shortfall and when wealth is low', () => {
    expect(hasOption(fixtureState(), 'fac_sovereign', 'raiseQuota')).toBe(false);
    const poor = fixtureState((d) => {
      (d.world.factions.fac_sovereign as { wealth: number }).wealth = 50;
    });
    expect(hasOption(poor, 'fac_sovereign', 'raiseQuota')).toBe(true);
    const short = fixtureState((d) => {
      (d.world.factions.fac_sovereign as { wealth: number }).wealth = 50;
      d.world.ledger.shortfall = 10;
    });
    expect(hasOption(short, 'fac_sovereign', 'raiseQuota')).toBe(false);
    const { state: next } = execute(poor, 'fac_sovereign', option(poor, 'fac_sovereign', 'raiseQuota'));
    expect(next.world.quota).toBeCloseTo(100 * (1 + RAISE_QUOTA_FACTOR));
    expect(lastEvent(next)?.type).toBe('quota_raised');
  });

  it('arbitrates between feuding houses, citing their quarrel', () => {
    const state = fixtureState((d) => {
      emit(d, { type: 'scheme_exposed', text: 'plot', refs: ['fac_augustus', 'fac_bellona'] });
    });
    const opt = option(state, 'fac_sovereign', 'arbitrate');
    expect([opt.target, opt.other].sort()).toEqual(['fac_augustus', 'fac_bellona']);
    const { state: next } = execute(state, 'fac_sovereign', opt);
    expect(relation(next.world, 'fac_augustus', 'fac_bellona')).toBe(-80 + ARBITRATE_RELATION_GAIN);
    expect(lastEvent(next)).toMatchObject({ type: 'arbitration', causes: ['we_00001'] });
  });

  it('punishes an over-mighty house, citing its war', () => {
    const state = fixtureState((d) => {
      emit(d, { type: 'war_declared', text: 'war', refs: ['fac_augustus', 'fac_bellona', 'loc_olympia'] });
    });
    const opt = option(state, 'fac_sovereign', 'punishHouse');
    expect(opt.target).toBe('fac_augustus');
    expect(hasOption(state, 'fac_sovereign', 'punishHouse', 'fac_bellona')).toBe(false);
    const { state: next } = execute(state, 'fac_sovereign', opt);
    expect(next.world.factions.fac_augustus?.power).toBe(65 - PUNISH_POWER_LOSS);
    expect(next.world.factions.fac_augustus?.wealth).toBeCloseTo(300 * (1 - PUNISH_WEALTH_LOSS));
    expect(relation(next.world, 'fac_sovereign', 'fac_augustus')).toBe(-15 + PUNISH_RELATION);
    expect(lastEvent(next)).toMatchObject({ type: 'house_punished', causes: ['we_00001'] });
  });

  it('sends knights where the Sons have the most cells', () => {
    const state = fixtureState((d) => {
      d.world.sonsCells = { loc_lykos: 3, loc_olympia: 8 };
      emit(d, { type: 'recruit', text: 'recruit', refs: ['fac_sons', 'loc_olympia'] });
    });
    const opt = option(state, 'fac_sovereign', 'sendKnights');
    expect(opt.location).toBe('loc_olympia');
    const { state: next } = execute(state, 'fac_sovereign', opt);
    expect(next.world.sonsCells.loc_olympia).toBeCloseTo(8 * (1 - KNIGHTS_CELL_DAMAGE));
    expect(next.world.sonsCells.loc_lykos).toBe(3);
    expect(lastEvent(next)).toMatchObject({ type: 'knights_sent', causes: ['we_00001'] });
  });

  it('gives land that is not hers by birthright to the landless house she favours most', () => {
    const state = fixtureState((d) => {
      const olympia = d.world.locations.loc_olympia;
      if (olympia) Object.assign(olympia, { controller: 'fac_sovereign', garrison: 12 });
      emit(d, { type: 'control_change', text: 'Olympia fell', refs: ['fac_sovereign', 'fac_bellona', 'loc_olympia'] });
    });
    const opt = option(state, 'fac_sovereign', 'grantLand');
    expect(opt).toMatchObject({ target: 'fac_bellona', location: 'loc_olympia', inputs: { birthright: 1 } });
    const { state: next } = execute(state, 'fac_sovereign', opt);
    const w = next.world;
    expect(w.locations.loc_olympia).toMatchObject({ controller: 'fac_bellona', garrison: GARRISON_FLOOR });
    expect(w.factions.fac_bellona?.reserve).toBe(45 - GARRISON_FLOOR);
    expect(w.factions.fac_sovereign?.reserve).toBe(40 + 12);
    expect(relation(w, 'fac_sovereign', 'fac_bellona')).toBe(20 + GRANT_RELATION_GAIN);
    expect(lastEvent(next)).toMatchObject({ type: 'control_change', tags: ['grant'], causes: ['we_00001'] });
    expect(lastEvent(next)?.text).toBe('The Sovereign restored Olympia to House Bellona.');
  });

  it('grants nothing to a house she dislikes, to one with land, or from her own birthright', () => {
    const olympiaTo = (mutate: (d: GameState) => void) =>
      fixtureState((d) => {
        const olympia = d.world.locations.loc_olympia;
        if (olympia) olympia.controller = 'fac_sovereign';
        mutate(d);
      });
    const none = (s: GameState) => hasOption(s, 'fac_sovereign', 'grantLand');
    expect(none(fixtureState())).toBe(false); // everyone has land
    expect(
      none(
        olympiaTo((d) => {
          setRelation(d.world, 'fac_sovereign', 'fac_bellona', -1);
        }),
      ),
    ).toBe(false);
    expect(
      none(
        olympiaTo((d) => {
          const olympia = d.world.locations.loc_olympia;
          if (olympia) olympia.homeOf = 'fac_sovereign';
        }),
      ),
    ).toBe(false);
  });

  it('houses never get Sovereign-only actions', () => {
    const actions = scoreOptions(fixtureState(), 'fac_augustus').map((o) => o.action);
    for (const a of [
      'raiseQuota',
      'arbitrate',
      'punishHouse',
      'sendKnights',
      'grantLand',
      'recruit',
      'reveal',
    ] as const) {
      expect(actions).not.toContain(a);
    }
  });
});

describe('the Sons of Ares', () => {
  it('only recruit, sabotage, riot, reveal or idle', () => {
    const state = fixtureState((d) => {
      (d.world.factions.fac_sons as { power: number }).power = REVEAL_POWER_MIN;
    });
    const actions = new Set(scoreOptions(state, 'fac_sons').map((o) => o.action));
    for (const a of actions) expect(['recruit', 'sabotage', 'riot', 'reveal', 'idle']).toContain(a);
  });

  it('recruit adds resentment / RECRUIT_DIVISOR cells at the most resentful location, citing a crackdown', () => {
    const state = fixtureState((d) => {
      emit(d, { type: 'crackdown', text: 'crackdown', refs: ['loc_lykos', 'fac_augustus'] });
    });
    const opt = option(state, 'fac_sons', 'recruit');
    expect(opt.location).toBe('loc_lykos');
    const { state: next } = execute(state, 'fac_sons', opt);
    expect(next.world.sonsCells.loc_lykos).toBeCloseTo(3 + 55 / RECRUIT_DIVISOR);
    expect(lastEvent(next)).toMatchObject({ type: 'recruit', causes: ['we_00001'] });
  });

  it('on a tie, the Sons recruit and riot where they already have cells, not at the first id', () => {
    const state = fixtureState((d) => {
      for (const id of ['loc_lykos', 'loc_luna'] as const) {
        const l = d.world.locations[id];
        if (l) {
          l.resentment = 100;
          l.unrest = 100;
        }
      }
      d.world.sonsCells.loc_luna = 0;
      d.world.sonsCells.loc_lykos = 2;
    });
    expect(option(state, 'fac_sons', 'recruit').location).toBe('loc_lykos');
    expect(option(state, 'fac_sons', 'riot').location).toBe('loc_lykos');
  });

  it('the Sons build on their network: each cell counts as SONS_NETWORK_PULL more resentment', () => {
    const at = (lykosResentment: number) =>
      fixtureState((d) => {
        const lykos = d.world.locations.loc_lykos;
        const luna = d.world.locations.loc_luna;
        if (lykos && luna) {
          lykos.resentment = lykosResentment;
          luna.resentment = 70;
        }
        d.world.sonsCells.loc_lykos = 2;
        d.world.sonsCells.loc_luna = 0;
      });
    expect(option(at(70 - 2 * SONS_NETWORK_PULL + 1), 'fac_sons', 'recruit').location).toBe('loc_lykos');
    expect(option(at(70 - 2 * SONS_NETWORK_PULL - 1), 'fac_sons', 'recruit').location).toBe('loc_luna');
  });

  it('sabotage raises disruption at the shipping hub, capped at 1', () => {
    const state = fixtureState((d) => {
      d.world.disruption[SHIPPING_HUB] = 0.9;
    });
    const { state: next } = execute(state, 'fac_sons', option(state, 'fac_sons', 'sabotage'));
    expect(next.world.disruption[SHIPPING_HUB]).toBe(1);
    const fresh = fixtureState();
    const { state: after } = execute(fresh, 'fac_sons', option(fresh, 'fac_sons', 'sabotage'));
    expect(after.world.disruption[SHIPPING_HUB]).toBeCloseTo(SABOTAGE_DISRUPTION);
    expect(lastEvent(after)?.refs).toContain(SHIPPING_HUB);
  });

  it('riot raises unrest where it is highest', () => {
    const state = fixtureState();
    const opt = option(state, 'fac_sons', 'riot');
    expect(opt.location).toBe('loc_lykos');
    const { state: next } = execute(state, 'fac_sons', opt);
    expect(next.world.locations.loc_lykos?.unrest).toBe(40 + SONS_RIOT_UNREST);
    expect(lastEvent(next)?.type).toBe('riot');
  });

  it('reveal needs power >= REVEAL_POWER_MIN, happens once, and hits every mining location', () => {
    const weak = fixtureState((d) => {
      (d.world.factions.fac_sons as { power: number }).power = REVEAL_POWER_MIN - 1;
    });
    expect(hasOption(weak, 'fac_sons', 'reveal')).toBe(false);
    const state = fixtureState((d) => {
      (d.world.factions.fac_sons as { power: number }).power = REVEAL_POWER_MIN;
      emit(d, { type: 'recruit', text: 'recruit', refs: ['fac_sons', 'loc_lykos'] });
    });
    const opt = option(state, 'fac_sons', 'reveal');
    const { state: next } = execute(state, 'fac_sons', opt);
    expect(next.world.lieRevealed).toBe(true);
    expect(next.world.locations.loc_lykos?.resentment).toBe(55 + LIE_RESENTMENT);
    expect(next.world.locations.loc_olympia?.resentment).toBe(20);
    expect(next.world.factions.fac_sons?.power).toBe(REVEAL_POWER_MIN + LIE_SONS_POWER);
    expect(lastEvent(next)).toMatchObject({ type: 'lie_revealed', causes: ['we_00001'] });
    expect(lastEvent(next)?.refs).toEqual(
      expect.arrayContaining(['fac_sons', 'fac_sovereign', 'fac_augustus', 'fac_bellona', 'loc_lykos']),
    );
    expect(hasOption(next, 'fac_sons', 'reveal')).toBe(false);
  });

  it('never ally, attack, scheme or petition', () => {
    const actions = scoreOptions(fixtureState(), 'fac_sons').map((o) => o.action);
    for (const a of ['ally', 'attack', 'scheme', 'petition', 'invest', 'crackdown'] as const) {
      expect(actions).not.toContain(a);
    }
  });
});

describe('factionAITick', () => {
  it('records each acting faction’s decision with alternatives and inputs', () => {
    const state = runSystem(fixtureState(), factionAITick);
    for (const id of ['fac_sovereign', 'fac_augustus', 'fac_bellona', 'fac_sons'] as const) {
      const d = state.world.decisions[id];
      expect(d).toBeDefined();
      if (!d) continue;
      expect(d.turn).toBe(0);
      expect(d.alternatives.length).toBeLessThanOrEqual(3);
      expect(d.alternatives.length).toBeGreaterThan(0);
      let prev = d.chosen.utility;
      for (const alt of d.alternatives) {
        expect(alt.utility).toBeLessThanOrEqual(prev);
        prev = alt.utility;
      }
      expect(Object.keys(d.chosen)).toEqual(['action', 'target', 'utility']);
      if (d.chosen.action !== 'idle') {
        expect(d.event).not.toBeNull();
        expect(Object.keys(d.inputs).length).toBeGreaterThan(0);
        expect(state.chronicle.some((e) => e.id === d.event)).toBe(true);
      }
    }
  });

  it('a faction whose leader is dead does not act', () => {
    const state = runSystem(
      fixtureState((d) => {
        (d.npcs.npc_tiberius as { alive: boolean }).alive = false;
      }),
      factionAITick,
    );
    expect(state.world.decisions.fac_bellona).toBeUndefined();
    expect(state.chronicle.every((e) => e.refs[0] !== 'fac_bellona')).toBe(true);
  });

  it('keeps relations symmetric and in range, meters in range, no NaN, over many seasons', () => {
    let state = fixtureState((d) => {
      (d.world.factions.fac_sons as { power: number }).power = REVEAL_POWER_MIN;
    });
    for (let t = 0; t < 60; t++) {
      state = runSystem(state, (d) => {
        factionAITick(d);
        d.turn += 1;
      });
      const w = state.world;
      for (const a of Object.keys(w.relations) as FacId[]) {
        for (const b of Object.keys(w.relations[a] ?? {}) as FacId[]) {
          const v = relation(w, a, b);
          expect(v).toBe(relation(w, b, a));
          expect(v).toBeGreaterThanOrEqual(-100);
          expect(v).toBeLessThanOrEqual(100);
        }
      }
      for (const f of Object.values(w.factions)) {
        expect(f.power).toBeGreaterThanOrEqual(0);
        expect(f.power).toBeLessThanOrEqual(100);
        expect(Number.isFinite(f.wealth) && f.wealth >= 0).toBe(true);
        expect(Number.isFinite(f.reserve) && f.reserve >= 0).toBe(true);
      }
      for (const l of Object.values(w.locations)) {
        for (const m of [l.unrest, l.oppression, l.resentment]) {
          expect(m).toBeGreaterThanOrEqual(0);
          expect(m).toBeLessThanOrEqual(100);
        }
      }
    }
    // The Lie is told at most once.
    expect(state.chronicle.filter((e) => e.type === 'lie_revealed').length).toBeLessThanOrEqual(1);
  });

  it('every war_declared has a conflict pointing back at it', () => {
    let state = fixtureState();
    for (let t = 0; t < 20; t++) {
      state = runSystem(state, (d) => {
        factionAITick(d);
        d.turn += 1;
      });
    }
    for (const e of state.chronicle.filter((ev) => ev.type === 'war_declared')) {
      expect(state.world.conflicts.some((c) => c.origin === e.id)).toBe(true);
    }
  });

  it('is deterministic', () => {
    const run = () => {
      let s = fixtureState();
      for (let t = 0; t < 10; t++) {
        s = runSystem(s, (d) => {
          factionAITick(d);
          d.turn += 1;
        });
      }
      return s;
    };
    expect(run()).toEqual(run());
  });
});

describe('a disputed succession', () => {
  it('leaves the house with no action while the dispute lasts', () => {
    const state = fixtureState((d) => {
      const f = d.world.factions.fac_augustus;
      if (f) f.dispute = { claimant: 'npc_adrius', since: 0, event: 'we_00001' };
    });
    expect(scoreOptions(state, 'fac_augustus')).toEqual([]);
    expect(scoreOptions(state, 'fac_bellona').length).toBeGreaterThan(0);
  });
});
