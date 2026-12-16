import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { emit } from '../../src/sim/chronicle';
import {
  REVOLT_EXHAUSTION,
  GARRISON_FLOOR,
  REINFORCE_PER_SEASON,
  BATTLE_DISRUPTION,
  BATTLE_POPULATION_LOSS,
  BATTLE_UNREST,
  LOSER_LOSS_RATE,
  REVOLT_MILITIA,
  SUCCESSION_MIN_AGE,
  WAR_WEARINESS,
  WINNER_LOSS_RATE,
} from '../../src/sim/constants';
import { getFaction, getLocation, getNpc, relation } from '../../src/sim/world/helpers';
import type { Conflict, ConflictId, FacId, GameState, LocId, NpcId, WorldEvent } from '../../src/sim/types';
import { PEACE_RELATION_GAIN } from '../../src/sim/constants';
import { battleStrength, warTick } from '../../src/sim/world/war';
import { fixtureState, runSystem } from '../fixtures/world';

interface WarSetup {
  id?: ConflictId;
  kind?: Conflict['kind'];
  attacker?: FacId;
  defender?: FacId;
  target?: LocId;
  startedTurn?: number;
  defenderLossStreak?: number;
}

/** Pushes a conflict and its origin event (war_declared or revolt) onto the draft. */
function addConflict(d: GameState, s: WarSetup = {}): Conflict {
  const kind = s.kind ?? 'war';
  const attacker = s.attacker ?? (kind === 'revolt' ? 'fac_sons' : 'fac_bellona');
  const defender = s.defender ?? 'fac_augustus';
  const target = s.target ?? 'loc_lykos';
  const origin = emit(d, {
    type: kind === 'war' ? 'war_declared' : 'revolt',
    text: 'origin',
    refs: [attacker, defender, target],
  });
  const conflict: Conflict = {
    id: s.id ?? 'cfl_001',
    kind,
    attacker,
    defender,
    target,
    startedTurn: s.startedTurn ?? d.turn,
    defenderLossStreak: s.defenderLossStreak ?? 0,
    origin,
  };
  d.world.conflicts.push(conflict);
  return conflict;
}

const fac = (s: GameState, id: FacId) => getFaction(s.world, id);
const loc = (s: GameState, id: LocId) => getLocation(s.world, id);

const ofType = (state: GameState, type: WorldEvent['type']): WorldEvent[] =>
  state.chronicle.filter((e) => e.type === type);

const only = (state: GameState, type: WorldEvent['type']): WorldEvent => {
  const events = ofType(state, type);
  expect(events).toHaveLength(1);
  const e = events[0];
  if (!e) throw new Error(`no ${type}`);
  return e;
};

const nextTurn = (state: GameState): GameState =>
  produce(state, (d) => {
    d.turn += 1;
  });

/** Bellona overwhelms Augustus at Lykos: attacker wins every roll. */
const overwhelming = (mutate?: (d: GameState) => void): GameState =>
  fixtureState((d) => {
    fac(d, 'fac_bellona').reserve = 1000;
    fac(d, 'fac_augustus').reserve = 0;
    loc(d, 'loc_lykos').garrison = 10;
    mutate?.(d);
  });

describe('battleStrength', () => {
  it('scales the committed force by temperament bonus and roll', () => {
    expect(battleStrength(100, 'martial', 1)).toBeCloseTo(120);
    expect(battleStrength(100, 'mercantile', 0.8)).toBeCloseTo(72);
    expect(battleStrength(0, 'martial', 1.2)).toBe(0);
  });
});

describe('warTick: battles', () => {
  it('a stronger attacker wins more often across many seeds', () => {
    const winsFor = (attackerReserve: number): number => {
      let wins = 0;
      for (let seed = 1; seed <= 200; seed++) {
        const state = fixtureState((d) => {
          d.seed = seed;
          fac(d, 'fac_bellona').reserve = attackerReserve;
          addConflict(d);
        });
        const after = runSystem(state, warTick);
        if (only(after, 'battle').tags.includes('attacker_won')) wins++;
      }
      return wins;
    };
    const weak = winsFor(50);
    const strong = winsFor(70);
    expect(strong).toBeGreaterThan(weak);
    expect(weak).toBeGreaterThan(0);
    expect(strong).toBeLessThan(200);
  });

  it('applies loser and winner losses as fractions of the committed force', () => {
    const state = overwhelming((d) => addConflict(d));
    const after = runSystem(state, warTick);
    // attacker committed 500, defender committed garrison 10 + 0.5 × 0
    expect(fac(after, 'fac_bellona').reserve).toBeCloseTo(1000 - 500 * WINNER_LOSS_RATE);
    expect(loc(after, 'loc_lykos').garrison).toBeCloseTo(10 - 10 * LOSER_LOSS_RATE);
    const battle = only(after, 'battle');
    expect(battle.tags).toContain('attacker_won');
    expect(battle.deltas).toEqual(
      expect.arrayContaining([
        { entity: 'fac_bellona', field: 'reserve', from: 1000, to: 1000 - 500 * WINNER_LOSS_RATE },
        { entity: 'loc_lykos', field: 'garrison', from: 10, to: 10 - 10 * LOSER_LOSS_RATE },
      ]),
    );
  });

  it('takes defender losses from the garrison first, then the reserve', () => {
    const state = overwhelming((d) => {
      loc(d, 'loc_lykos').garrison = 1;
      fac(d, 'fac_augustus').reserve = 100;
      addConflict(d);
    });
    const after = runSystem(state, warTick);
    const loss = (1 + 50) * LOSER_LOSS_RATE; // 7.65
    expect(loc(after, 'loc_lykos').garrison).toBe(0);
    expect(fac(after, 'fac_augustus').reserve).toBeCloseTo(100 - (loss - 1));
  });

  it('never drops forces below 0 and never produces NaN', () => {
    const state = fixtureState((d) => {
      fac(d, 'fac_bellona').reserve = 0;
      fac(d, 'fac_augustus').reserve = 0;
      loc(d, 'loc_lykos').garrison = 0;
      addConflict(d);
    });
    const after = runSystem(state, warTick);
    expect(fac(after, 'fac_bellona').reserve).toBe(0);
    expect(fac(after, 'fac_augustus').reserve).toBe(0);
    expect(loc(after, 'loc_lykos').garrison).toBe(0);
    for (const e of after.chronicle) for (const delta of e.deltas) expect(Number.isNaN(delta.to)).toBe(false);
  });

  it('emits a battle naming both factions and the target, caused by the origin and the previous battle', () => {
    const state = overwhelming((d) => {
      d.turn = 8; // Spring 739
      addConflict(d);
    });
    const first = runSystem(state, warTick);
    const battle1 = only(first, 'battle');
    const origin = first.world.conflicts[0]?.origin ?? 'missing';
    expect(battle1.refs).toEqual(expect.arrayContaining(['fac_bellona', 'fac_augustus', 'loc_lykos']));
    expect(battle1.causes).toEqual([origin]);
    expect(battle1.turn).toBe(8);
    expect(battle1.text).toContain('House Bellona');
    expect(battle1.text).toContain('Lykos');

    const second = runSystem(nextTurn(first), warTick);
    const battle2 = ofType(second, 'battle')[1];
    expect(battle2?.causes).toEqual(expect.arrayContaining([origin, battle1.id]));
  });

  it('raises unrest, thins every Color and disrupts shipping at the target', () => {
    const state = overwhelming((d) => {
      d.world.disruption.loc_lykos = 0.95;
      addConflict(d);
    });
    const after = runSystem(state, warTick);
    const lykos = loc(after, 'loc_lykos');
    expect(lykos.unrest).toBe(40 + BATTLE_UNREST);
    expect(lykos.population.red).toBeCloseTo(900 * (1 - BATTLE_POPULATION_LOSS));
    expect(lykos.population.gray).toBeCloseTo(5 * (1 - BATTLE_POPULATION_LOSS));
    expect(after.world.disruption.loc_lykos).toBe(1);
  });

  it('a battle at Phobos (the shipping hub) adds disruption there', () => {
    const state = fixtureState((d) => {
      addConflict(d, { attacker: 'fac_bellona', defender: 'fac_sovereign', target: 'loc_phobos' });
    });
    const after = runSystem(state, warTick);
    expect(after.world.disruption.loc_phobos).toBeCloseTo(BATTLE_DISRUPTION);
  });

  it('kills some named NPCs at the target, each npc_death caused by the battle', () => {
    const state = overwhelming((d) => {
      for (let i = 0; i < 200; i++) {
        const id: NpcId = `npc_gray${String(i).padStart(3, '0')}`;
        d.npcs[id] = { ...getNpc(d, 'npc_darrow'), id, name: `Gray ${String(i)}`, faction: 'fac_augustus' };
      }
      addConflict(d);
    });
    const after = runSystem(state, warTick);
    const battle = only(after, 'battle');
    const deaths = ofType(after, 'npc_death');
    expect(deaths.length).toBeGreaterThan(0);
    expect(deaths.length).toBeLessThan(40);
    for (const death of deaths) {
      expect(death.causes).toEqual([battle.id]);
      const npcId = death.refs.find((r) => r.startsWith('npc_')) as NpcId;
      expect(after.npcs[npcId]?.alive).toBe(false);
      expect(after.npcs[npcId]?.location).toBe('loc_lykos');
    }
    // NPCs elsewhere are untouched
    expect(after.npcs.npc_tiberius?.alive).toBe(true);
  });
});

describe('warTick: children', () => {
  it('never die in the fighting', () => {
    const state = overwhelming((d) => {
      for (let i = 0; i < 200; i++) {
        const id: NpcId = `npc_child${String(i).padStart(3, '0')}`;
        d.npcs[id] = { ...getNpc(d, 'npc_darrow'), id, age: SUCCESSION_MIN_AGE - 1 };
      }
      addConflict(d);
    });
    const dead = Object.values(runSystem(state, warTick).npcs).filter((n) => !n.alive && n.id.startsWith('npc_child'));
    expect(dead).toEqual([]);
  });
});

describe('warTick: capture', () => {
  it('three straight defender losses hand the target to the attacker and end the conflict', () => {
    let state = overwhelming((d) => {
      fac(d, 'fac_augustus').reserve = 20; // keeps Augustus from falling
      addConflict(d);
    });
    state = runSystem(state, warTick);
    expect(state.world.conflicts[0]?.defenderLossStreak).toBe(1);
    state = runSystem(nextTurn(state), warTick);
    expect(state.world.conflicts[0]?.defenderLossStreak).toBe(2);
    const reserveBefore = fac(state, 'fac_bellona').reserve;
    state = runSystem(nextTurn(state), warTick);

    expect(state.world.conflicts).toHaveLength(0);
    expect(loc(state, 'loc_lykos').controller).toBe('fac_bellona');
    const battles = ofType(state, 'battle');
    const deciding = battles[battles.length - 1];
    const committed = reserveBefore * 0.5;
    const survivors = committed * (1 - WINNER_LOSS_RATE);
    expect(loc(state, 'loc_lykos').garrison).toBeCloseTo(survivors);
    expect(fac(state, 'fac_bellona').reserve).toBeCloseTo(reserveBefore - committed * WINNER_LOSS_RATE - survivors);

    const change = only(state, 'control_change');
    expect(change.causes).toEqual(expect.arrayContaining([deciding?.id, ofType(state, 'war_declared')[0]?.id]));
    expect(change.refs).toEqual(expect.arrayContaining(['fac_bellona', 'fac_augustus', 'loc_lykos']));
    expect(state.chronicle.some((e) => e.type === 'house_fall')).toBe(false);
  });

  it('a defender win resets the loss streak', () => {
    const state = fixtureState((d) => {
      fac(d, 'fac_bellona').reserve = 2;
      fac(d, 'fac_augustus').reserve = 500;
      addConflict(d, { defenderLossStreak: 2 });
    });
    const after = runSystem(state, warTick);
    expect(only(after, 'battle').tags).toContain('defender_won');
    expect(after.world.conflicts[0]?.defenderLossStreak).toBe(0);
    expect(loc(after, 'loc_lykos').controller).toBe('fac_augustus');
  });

  it('a revolt fights with Sons cells and gives the location to the Sons', () => {
    const state = fixtureState((d) => {
      d.world.sonsCells.loc_lykos = 1000;
      fac(d, 'fac_augustus').reserve = 20;
      addConflict(d, { kind: 'revolt', defenderLossStreak: 2 });
    });
    const sonsReserve = fac(state, 'fac_sons').reserve;
    const after = runSystem(state, warTick);
    const survivors = 1000 * (1 - WINNER_LOSS_RATE);
    expect(loc(after, 'loc_lykos').controller).toBe('fac_sons');
    expect(loc(after, 'loc_lykos').garrison).toBeCloseTo(survivors + REVOLT_MILITIA);
    expect(after.world.sonsCells.loc_lykos ?? 0).toBeCloseTo(0);
    expect(fac(after, 'fac_sons').reserve).toBe(sonsReserve);
    expect(after.world.conflicts).toHaveLength(0);
    const change = only(after, 'control_change');
    expect(change.causes).toEqual(expect.arrayContaining([only(after, 'revolt').id, only(after, 'battle').id]));
  });

  it('a failed revolt loses cells, not the Sons reserve', () => {
    const state = fixtureState((d) => {
      d.world.sonsCells.loc_lykos = 3;
      loc(d, 'loc_lykos').garrison = 100;
      addConflict(d, { kind: 'revolt' });
    });
    const after = runSystem(state, warTick);
    expect(only(after, 'battle').tags).toContain('defender_won');
    expect(after.world.sonsCells.loc_lykos).toBeCloseTo(3 * (1 - LOSER_LOSS_RATE));
    expect(fac(after, 'fac_sons').reserve).toBe(fac(state, 'fac_sons').reserve);
  });
});

describe('warTick: revolt defence', () => {
  // Augustus' reserve of 200 would crush 30 cells if it came; Lykos' own garrison of 15 would not.
  const rising = (mutate: (d: GameState) => void = () => undefined) =>
    fixtureState((d) => {
      d.world.sonsCells.loc_lykos = 30;
      fac(d, 'fac_augustus').reserve = 200;
      addConflict(d, { kind: 'revolt' });
      mutate(d);
    });
  const sonsWins = (state: GameState) =>
    Array.from({ length: 40 }, (_, seed) => runSystem({ ...state, seed }, warTick)).filter((s) =>
      s.chronicle.some((e) => e.type === 'battle' && e.refs.includes('fac_sons') && e.tags.includes('attacker_won')),
    ).length;

  it('a house at peace sends its reserve to relieve the garrison', () => {
    expect(sonsWins(rising())).toBe(0);
  });

  it('a house at war elsewhere defends with the garrison alone', () => {
    const distracted = rising((d) => {
      addConflict(d, {
        id: 'cfl_war',
        kind: 'war',
        attacker: 'fac_augustus',
        defender: 'fac_sovereign',
        target: 'loc_phobos',
      });
    });
    expect(sonsWins(distracted)).toBeGreaterThan(30);
    const s = runSystem(distracted, warTick);
    const battle = s.chronicle.find((e) => e.type === 'battle' && e.refs.includes('fac_sons'));
    expect(battle?.tags).toContain('defender_distracted');
    // The distraction is part of why the rising went as it did.
    expect(battle?.causes).toContain(only(distracted, 'war_declared').id);
  });
});

describe('warTick: reinforcement', () => {
  it('tops a thin garrison back up toward GARRISON_FLOOR from the reserve, REINFORCE_PER_SEASON at a time', () => {
    const s = runSystem(
      fixtureState((d) => {
        loc(d, 'loc_lykos').garrison = 0;
        fac(d, 'fac_augustus').reserve = 100;
      }),
      warTick,
    );
    expect(loc(s, 'loc_lykos').garrison).toBe(REINFORCE_PER_SEASON);
    expect(fac(s, 'fac_augustus').reserve).toBe(100 - REINFORCE_PER_SEASON);
  });

  it('never sends more than the reserve holds, nor past the floor', () => {
    const s = runSystem(
      fixtureState((d) => {
        loc(d, 'loc_lykos').garrison = GARRISON_FLOOR - 1;
        fac(d, 'fac_augustus').reserve = 100;
        loc(d, 'loc_olympia').garrison = 0;
        fac(d, 'fac_bellona').reserve = 2;
      }),
      warTick,
    );
    expect(loc(s, 'loc_lykos').garrison).toBe(GARRISON_FLOOR);
    expect(loc(s, 'loc_olympia').garrison).toBe(2);
    expect(fac(s, 'fac_bellona').reserve).toBe(0);
  });

  it('does not reinforce a location under attack, nor the Sons', () => {
    const s = runSystem(
      fixtureState((d) => {
        loc(d, 'loc_lykos').garrison = 0;
        fac(d, 'fac_augustus').reserve = 0.0001;
        addConflict(d, { kind: 'revolt' });
        loc(d, 'loc_olympia').controller = 'fac_sons';
        loc(d, 'loc_olympia').garrison = 0;
        fac(d, 'fac_sons').reserve = 100;
      }),
      warTick,
    );
    expect(loc(s, 'loc_olympia').garrison).toBe(0);
    expect(fac(s, 'fac_sons').reserve).toBe(100);
  });
});

describe('warTick: endings', () => {
  it('a landless, weak house falls, caused by its control_change and battle', () => {
    const state = overwhelming((d) => {
      addConflict(d, { defenderLossStreak: 2 });
      addConflict(d, {
        id: 'cfl_002',
        attacker: 'fac_augustus',
        defender: 'fac_sovereign',
        target: 'loc_phobos',
      });
    });
    const after = runSystem(state, warTick);
    expect(fac(after, 'fac_augustus').alive).toBe(false);
    const fall = only(after, 'house_fall');
    expect(fall.refs).toContain('fac_augustus');
    expect(fall.causes).toEqual(
      expect.arrayContaining([only(after, 'control_change').id, ofType(after, 'battle').at(-1)?.id]),
    );
    expect(after.world.conflicts.some((c) => c.attacker === 'fac_augustus' || c.defender === 'fac_augustus')).toBe(
      false,
    );
  });

  it('the throne and the Sons never fall this way', () => {
    const state = fixtureState((d) => {
      loc(d, 'loc_phobos').controller = 'fac_bellona';
      loc(d, 'loc_luna').controller = 'fac_bellona';
      fac(d, 'fac_sovereign').reserve = 0;
      fac(d, 'fac_sons').reserve = 0;
    });
    const after = runSystem(state, warTick);
    expect(fac(after, 'fac_sovereign').alive).toBe(true);
    expect(fac(after, 'fac_sons').alive).toBe(true);
    expect(after.chronicle).toHaveLength(0);
  });

  it('a war older than WAR_WEARINESS seasons without capture ends in peace', () => {
    const setup = (turn: number): GameState =>
      fixtureState((d) => {
        fac(d, 'fac_bellona').reserve = 2;
        fac(d, 'fac_augustus').reserve = 500;
        addConflict(d, { startedTurn: 0 });
        d.turn = turn;
      });
    const stillFighting = runSystem(setup(WAR_WEARINESS), warTick);
    expect(stillFighting.world.conflicts).toHaveLength(1);
    expect(ofType(stillFighting, 'peace')).toHaveLength(0);

    const after = runSystem(setup(WAR_WEARINESS + 1), warTick);
    expect(after.world.conflicts).toHaveLength(0);
    const peace = only(after, 'peace');
    expect(peace.causes).toEqual([only(after, 'war_declared').id]);
    expect(relation(after.world, 'fac_bellona', 'fac_augustus')).toBe(-80 + PEACE_RELATION_GAIN);
  });

  it('a rising that burns itself out leaves the town exhausted: unrest falls, cells scatter, resentment stays', () => {
    const state = fixtureState((d) => {
      d.turn = WAR_WEARINESS + 1;
      d.world.sonsCells.loc_lykos = 2;
      loc(d, 'loc_lykos').garrison = 100;
      loc(d, 'loc_lykos').unrest = 95;
      loc(d, 'loc_lykos').resentment = 90;
      addConflict(d, { kind: 'revolt', startedTurn: 0 });
    });
    const after = runSystem(state, warTick);
    expect(after.world.conflicts).toHaveLength(0);
    const unrestAfterBattle = Math.min(100, 95 + BATTLE_UNREST);
    expect(loc(after, 'loc_lykos').unrest).toBeCloseTo(unrestAfterBattle - REVOLT_EXHAUSTION);
    expect(after.world.sonsCells.loc_lykos).toBe(0);
    expect(loc(after, 'loc_lykos').resentment).toBe(90);
    const peace = only(after, 'peace');
    expect(peace.deltas).toEqual(
      expect.arrayContaining([
        { entity: 'loc_lykos', field: 'unrest', from: unrestAfterBattle, to: unrestAfterBattle - REVOLT_EXHAUSTION },
      ]),
    );
  });

  it('ends a conflict quietly when a side is dead', () => {
    const state = fixtureState((d) => {
      addConflict(d);
      fac(d, 'fac_bellona').alive = false;
    });
    const after = runSystem(state, warTick);
    expect(after.world.conflicts).toHaveLength(0);
    expect(after.chronicle).toHaveLength(1); // just the origin
  });

  it('ends a conflict in peace when the defender no longer holds the target', () => {
    const state = fixtureState((d) => {
      addConflict(d);
      loc(d, 'loc_lykos').controller = 'fac_sovereign';
    });
    const after = runSystem(state, warTick);
    expect(after.world.conflicts).toHaveLength(0);
    expect(ofType(after, 'battle')).toHaveLength(0);
    expect(only(after, 'peace').causes).toEqual([only(after, 'war_declared').id]);
  });
});

describe('warTick: determinism', () => {
  it('same input gives the same output', () => {
    const state = fixtureState((d) => {
      d.seed = 42;
      addConflict(d);
      addConflict(d, { id: 'cfl_002', kind: 'revolt', target: 'loc_lykos' });
      addConflict(d, { id: 'cfl_003', attacker: 'fac_augustus', defender: 'fac_sovereign', target: 'loc_phobos' });
    });
    expect(runSystem(state, warTick)).toEqual(runSystem(state, warTick));
  });
});
