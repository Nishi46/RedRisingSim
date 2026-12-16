import { describe, expect, it } from 'vitest';
import { emit } from '../../src/sim/chronicle';
import {
  DEATH_AGE_START,
  DEATH_CHANCE_PER_YEAR,
  ELDER_AGE,
  PARENT_AGE_MAX,
  PARENT_AGE_MIN,
  SEASONS_PER_YEAR,
  SUCCESSION_MIN_AGE,
} from '../../src/sim/constants';
import type { GameState, NpcId, Trait } from '../../src/sim/types';
import { getFaction, getNpc, sortedIds } from '../../src/sim/world/helpers';
import { annualDeathChance, npcsTick, pickSuccessor, temperamentFromTraits } from '../../src/sim/world/npcs';
import { baseState, fixtureState, runSystem } from '../fixtures/world';

/** Runs npcsTick for `seasons` turns starting at the state's turn, advancing the turn after each. */
function runSeasons(state: GameState, seasons: number): GameState {
  let s = state;
  for (let i = 0; i < seasons; i++) {
    s = runSystem(s, npcsTick);
    s = { ...s, turn: s.turn + 1 };
  }
  return s;
}

const deadIds = (s: GameState): NpcId[] =>
  (Object.keys(s.npcs) as NpcId[]).filter((id) => s.npcs[id]?.alive === false).sort();

const eventsOf = (s: GameState, type: string) => s.chronicle.filter((e) => e.type === type);

/** A fresh fixture with every NPC set young, so nobody dies of age unless a test says so. */
const young = (mutate?: (d: GameState) => void): GameState =>
  fixtureState((d) => {
    for (const id of sortedIds(d.npcs)) {
      const n = getNpc(d, id);
      n.age = Math.min(n.age, 30);
    }
    getNpc(d, 'npc_adrius').age = 16;
    getNpc(d, 'npc_darrow').age = 16;
    mutate?.(d);
  });

describe('annualDeathChance', () => {
  it('is 0 up to DEATH_AGE_START and rises linearly after', () => {
    expect(annualDeathChance(30)).toBe(0);
    expect(annualDeathChance(DEATH_AGE_START)).toBe(0);
    expect(annualDeathChance(DEATH_AGE_START + 10)).toBeCloseTo(10 * DEATH_CHANCE_PER_YEAR);
    expect(annualDeathChance(101)).toBeCloseTo((101 - DEATH_AGE_START) * DEATH_CHANCE_PER_YEAR);
  });
});

describe('aging', () => {
  it('does not age anyone on non-year turns', () => {
    for (const turn of [1, 2, 3, 5]) {
      const before = young((d) => {
        d.turn = turn;
      });
      const after = runSystem(before, npcsTick);
      expect(after.npcs).toEqual(before.npcs);
    }
  });

  it('does not age anyone on turn 0', () => {
    const before = young();
    expect(runSystem(before, npcsTick).npcs).toEqual(before.npcs);
  });

  it('ages every living NPC by one year on turns 4 and 8', () => {
    for (const turn of [4, 8]) {
      const before = young((d) => {
        d.turn = turn;
      });
      const after = runSystem(before, npcsTick);
      for (const id of Object.keys(before.npcs) as NpcId[]) {
        expect(after.npcs[id]?.age).toBe((before.npcs[id]?.age ?? 0) + 1);
      }
    }
  });

  it('does not age dead NPCs', () => {
    const before = young((d) => {
      d.turn = 4;
      getNpc(d, 'npc_darrow').alive = false;
    });
    expect(runSystem(before, npcsTick).npcs.npc_darrow?.age).toBe(16);
  });
});

describe('natural death', () => {
  it('never kills anyone below 50, over many years', () => {
    const end = runSeasons(young(), 4 * 19); // a 30-year-old reaches 49
    expect(deadIds(end)).toEqual([]);
    expect(eventsOf(end, 'npc_death')).toEqual([]);
  });

  it('kills very old NPCs eventually, with an npc_death event naming them and their faction', () => {
    const start = young((d) => {
      getNpc(d, 'npc_tiberius').age = 101;
    });
    const end = runSeasons(start, 4 * 40);
    expect(end.npcs.npc_tiberius?.alive).toBe(false);
    const death = eventsOf(end, 'npc_death').find((e) => e.refs.includes('npc_tiberius'));
    expect(death).toBeDefined();
    expect(death?.refs).toContain('fac_bellona');
    expect(death?.text).toMatch(/Tiberius au Bellona.*died of old age at \d+\./);
    expect((death?.turn ?? 1) % 4).toBe(0); // only on year turns
  });

  it('kills an NPC whose chance reaches 1 on the next year turn', () => {
    const state = young((d) => {
      d.turn = 4;
      getNpc(d, 'npc_darrow').age = DEATH_AGE_START + Math.ceil(1 / DEATH_CHANCE_PER_YEAR);
    });
    const after = runSystem(state, npcsTick);
    expect(after.npcs.npc_darrow?.alive).toBe(false);
    const death = eventsOf(after, 'npc_death')[0];
    expect(death?.refs).toEqual(['npc_darrow']); // factionless
    expect(death?.text).toMatch(/^Darrow died of old age/);
  });

  it('kills nobody on non-year turns, however old', () => {
    const state = young((d) => {
      d.turn = 3;
      getNpc(d, 'npc_darrow').age = 500;
    });
    expect(runSystem(state, npcsTick).npcs.npc_darrow?.alive).toBe(true);
  });
});

describe('births', () => {
  const born = (s: GameState) => Object.values(s.npcs).filter((n) => n.tags.includes('born'));
  /** Bellona has lost three of its four founders; one parent of age is left. Nobody else is missing. */
  const shrunken = (mutate?: (d: GameState) => void) =>
    young((d) => {
      d.turn = SEASONS_PER_YEAR;
      for (const n of [1, 2, 3]) {
        const id: NpcId = `npc_lost_${String(n)}`;
        d.npcs[id] = { ...getNpc(d, 'npc_tiberius'), id, name: `Lost ${String(n)} au Bellona`, alive: false };
      }
      mutate?.(d);
    });

  it('a line as big as it started has no children', () => {
    expect(born(runSeasons(young(), 10 * SEASONS_PER_YEAR))).toEqual([]);
  });

  it('a shrunken line has children until it is back to size, with their parent’s family, Color and home', () => {
    const s = runSeasons(shrunken(), 30 * SEASONS_PER_YEAR);
    const children = born(s);
    expect(children).toHaveLength(3);
    for (const c of children) {
      expect(c).toMatchObject({ color: 'gold', faction: 'fac_bellona', location: 'loc_olympia', alive: true });
      expect(c.name).toMatch(/ au Bellona$/);
    }
    expect(new Set(children.map((c) => c.name)).size).toBe(3);
    const births = eventsOf(s, 'birth');
    expect(births).toHaveLength(3);
    expect(births[0]?.refs).toEqual([children[0]?.id, 'npc_tiberius', 'fac_bellona']);
    expect(births[0]?.text).toContain('was born to Tiberius au Bellona of House Bellona');
  });

  it('a line of elders has heirs before its last founders die', () => {
    const s = runSeasons(
      shrunken((d) => {
        for (const id of sortedIds(d.npcs)) if (id.startsWith('npc_lost')) Reflect.deleteProperty(d.npcs, id);
        getNpc(d, 'npc_tiberius').age = ELDER_AGE;
      }),
      SEASONS_PER_YEAR * (PARENT_AGE_MAX - ELDER_AGE),
    );
    expect(born(s).map((n) => n.faction)).toEqual(['fac_bellona']);
  });

  it('needs a living parent of age, in a faction that still stands', () => {
    const years = (mutate: (d: GameState) => void) => born(runSeasons(shrunken(mutate), 5 * SEASONS_PER_YEAR));
    expect(years((d) => (getNpc(d, 'npc_tiberius').age = PARENT_AGE_MAX + 1))).toEqual([]);
    expect(years((d) => (getNpc(d, 'npc_tiberius').age = PARENT_AGE_MIN - 10))).toEqual([]);
    expect(years((d) => (getFaction(d.world, 'fac_bellona').alive = false))).toEqual([]);
  });

  it('a town’s Reds have children too, which the chronicle does not report; the Institute’s students do not', () => {
    const s = runSeasons(
      young((d) => {
        for (const color of ['red', 'gold'] as const) {
          const person = { ...getNpc(d, 'npc_darrow'), color, age: 30 };
          d.npcs[`npc_a_${color}`] = { ...person, id: `npc_a_${color}`, name: `A ${color}` };
          d.npcs[`npc_b_${color}`] = { ...person, id: `npc_b_${color}`, name: `B ${color}`, alive: false };
        }
      }),
      30 * SEASONS_PER_YEAR,
    );
    expect(born(s).map((n) => n.color)).toEqual(['red']);
    expect(eventsOf(s, 'birth')).toEqual([]);
  });
});

describe('pickSuccessor', () => {
  it('picks the highest-ambition living adult of the faction; 16 counts', () => {
    const s = baseState();
    getNpc(s, 'npc_nero').alive = false;
    expect(pickSuccessor(s, 'fac_augustus')?.id).toBe('npc_adrius');
  });

  it('skips members younger than SUCCESSION_MIN_AGE', () => {
    const s = baseState();
    getNpc(s, 'npc_nero').alive = false;
    getNpc(s, 'npc_adrius').age = SUCCESSION_MIN_AGE - 1;
    expect(pickSuccessor(s, 'fac_augustus')).toBeNull();
    s.npcs.npc_quintus = {
      ...getNpc(s, 'npc_nero'),
      id: 'npc_quintus',
      name: 'Quintus',
      alive: true,
      age: 30,
      ambition: 10,
    };
    expect(pickSuccessor(s, 'fac_augustus')?.id).toBe('npc_quintus');
  });

  it('breaks ambition ties by id', () => {
    const s = baseState();
    getNpc(s, 'npc_nero').alive = false;
    s.npcs.npc_aaron = { ...getNpc(s, 'npc_adrius'), id: 'npc_aaron', name: 'Aaron' };
    expect(pickSuccessor(s, 'fac_augustus')?.id).toBe('npc_aaron');
  });

  it('a house or the throne takes only a Gold heir', () => {
    const s = baseState();
    getNpc(s, 'npc_nero').alive = false;
    getNpc(s, 'npc_adrius').alive = false;
    s.npcs.npc_gray = {
      ...getNpc(s, 'npc_adrius'),
      id: 'npc_gray',
      name: 'Sten ti Okafor',
      color: 'gray',
      alive: true,
    };
    expect(pickSuccessor(s, 'fac_augustus')).toBeNull();
    getNpc(s, 'npc_octavia').alive = false;
    getNpc(s, 'npc_gray').faction = 'fac_sovereign';
    expect(pickSuccessor(s, 'fac_sovereign')).toBeNull();
  });

  it('the rebellion takes an heir of any Color', () => {
    const s = baseState();
    getNpc(s, 'npc_fitchner').alive = false;
    expect(getNpc(s, 'npc_darrow').color).toBe('red');
    getNpc(s, 'npc_darrow').faction = 'fac_sons';
    expect(pickSuccessor(s, 'fac_sons')?.id).toBe('npc_darrow');
  });

  it('ignores dead NPCs and other factions', () => {
    const s = baseState();
    getNpc(s, 'npc_nero').alive = false;
    getNpc(s, 'npc_adrius').alive = false;
    expect(pickSuccessor(s, 'fac_augustus')).toBeNull();
  });
});

describe('succession', () => {
  it('replaces a dead leader on any season and cites the death as a cause', () => {
    const state = young((d) => {
      d.turn = 2;
      getNpc(d, 'npc_nero').alive = false;
      emit(d, { type: 'npc_death', text: 'Nero fell at Lykos.', refs: ['npc_nero', 'fac_augustus'] });
    });
    const after = runSystem(state, npcsTick);
    expect(after.world.factions.fac_augustus?.leader).toBe('npc_adrius');
    const ev = eventsOf(after, 'succession')[0];
    expect(ev?.refs).toEqual(expect.arrayContaining(['fac_augustus', 'npc_nero', 'npc_adrius']));
    expect(ev?.causes).toEqual(['we_00001']);
    expect(ev?.text).toMatch(/Adrius au Augustus.*House Augustus/);
  });

  it('chains death → succession in the same tick', () => {
    const state = young((d) => {
      d.turn = 4;
      getNpc(d, 'npc_nero').age = 400;
    });
    const after = runSystem(state, npcsTick);
    const death = eventsOf(after, 'npc_death')[0];
    const succ = eventsOf(after, 'succession')[0];
    expect(death?.refs).toContain('npc_nero');
    expect(succ?.causes).toEqual([death?.id]);
    expect(after.world.factions.fac_augustus?.leader).toBe('npc_adrius');
  });

  it('replaces a missing leader, with no cause', () => {
    const state = young((d) => {
      d.turn = 1;
      getFaction(d.world, 'fac_augustus').leader = 'npc_ghost';
    });
    const after = runSystem(state, npcsTick);
    expect(after.world.factions.fac_augustus?.leader).toBe('npc_adrius');
    expect(eventsOf(after, 'succession')[0]?.causes).toEqual([]);
  });

  it('leaves living leaders and dead factions alone', () => {
    const state = young((d) => {
      d.turn = 1;
      getFaction(d.world, 'fac_bellona').alive = false;
      getNpc(d, 'npc_tiberius').alive = false;
    });
    const after = runSystem(state, npcsTick);
    expect(after.chronicle).toEqual([]);
    expect(after.world.factions).toEqual(state.world.factions);
  });

  it('a house with no eligible successor falls, citing the death', () => {
    const state = young((d) => {
      d.turn = 1;
      getNpc(d, 'npc_tiberius').alive = false;
      emit(d, { type: 'npc_death', text: 'Tiberius died.', refs: ['npc_tiberius', 'fac_bellona'] });
    });
    const after = runSystem(state, npcsTick);
    expect(after.world.factions.fac_bellona?.alive).toBe(false);
    const fall = eventsOf(after, 'house_fall')[0];
    expect(fall?.refs).toEqual(expect.arrayContaining(['fac_bellona', 'npc_tiberius']));
    expect(fall?.causes).toEqual(['we_00001']);
    expect(fall?.text).toMatch(/House Bellona/);
  });

  it('the rebellion and the throne never fall for want of an heir', () => {
    const state = young((d) => {
      d.turn = 1;
      getNpc(d, 'npc_fitchner').alive = false;
      getNpc(d, 'npc_octavia').alive = false;
    });
    const after = runSystem(state, npcsTick);
    expect(after.world.factions.fac_sons).toEqual(state.world.factions.fac_sons);
    expect(after.world.factions.fac_sovereign).toEqual(state.world.factions.fac_sovereign);
    expect(eventsOf(after, 'house_fall')).toEqual([]);
  });
});

describe('temperamentFromTraits', () => {
  it('maps traits to temperaments; first matching trait wins; none → null', () => {
    expect(temperamentFromTraits(['cruel'])).toBe('martial');
    expect(temperamentFromTraits(['kind', 'greedy'])).toBe('mercantile');
    expect(temperamentFromTraits(['devout'])).toBe('pious');
    expect(temperamentFromTraits(['sociopathic', 'cruel'])).toBe('cunning');
    expect(temperamentFromTraits(['kind', 'gentle'])).toBeNull();
    expect(temperamentFromTraits([])).toBeNull();
  });
});

describe('temperament shift on succession', () => {
  const succeed = (seed: number, traits: Trait[]): GameState =>
    runSystem(
      young((d) => {
        d.seed = seed;
        d.turn = 1;
        getNpc(d, 'npc_nero').alive = false;
        getNpc(d, 'npc_adrius').traits = traits;
      }),
      npcsTick,
    );

  it('sometimes shifts toward the new leader’s traits, deterministically per seed', () => {
    const seeds = Array.from({ length: 200 }, (_, i) => i + 1);
    const results = seeds.map((seed) => succeed(seed, ['cruel']));
    const shifted = results.filter((s) => s.world.factions.fac_augustus?.temperament !== 'cunning');
    expect(shifted.length).toBeGreaterThan(30);
    expect(shifted.length).toBeLessThan(90);
    for (const s of shifted) {
      expect(s.world.factions.fac_augustus?.temperament).toBe('martial');
      const ev = eventsOf(s, 'succession')[0];
      expect(ev?.tags).toContain('temperament:martial');
      expect(ev?.text).toMatch(/the house turns martial/);
    }
    for (const s of results.filter((r) => !shifted.includes(r))) {
      expect(eventsOf(s, 'succession')[0]?.tags).toEqual([]);
    }
    // same seed, same outcome
    for (const seed of seeds.slice(0, 20)) {
      expect(succeed(seed, ['cruel'])).toEqual(succeed(seed, ['cruel']));
    }
  });

  it('never shifts when no trait suggests a temperament, or the suggestion matches', () => {
    for (let seed = 1; seed <= 100; seed++) {
      expect(succeed(seed, ['kind']).world.factions.fac_augustus?.temperament).toBe('cunning');
      expect(succeed(seed, ['clever']).world.factions.fac_augustus?.temperament).toBe('cunning');
    }
  });
});

describe('determinism', () => {
  const elderly = (extra: boolean): GameState =>
    fixtureState((d) => {
      getNpc(d, 'npc_octavia').age = 85;
      getNpc(d, 'npc_nero').age = 80;
      getNpc(d, 'npc_tiberius').age = 90;
      getNpc(d, 'npc_fitchner').age = 70;
      if (extra) {
        d.npcs.npc_aaa = { ...getNpc(d, 'npc_darrow'), id: 'npc_aaa', name: 'Extra', age: 95 };
      }
    });

  it('same state → same result', () => {
    expect(runSeasons(elderly(false), 80)).toEqual(runSeasons(elderly(false), 80));
  });

  it('adding an unrelated NPC does not change who dies or when', () => {
    const a = runSeasons(elderly(false), 80);
    const b = runSeasons(elderly(true), 80);
    const deaths = (s: GameState) =>
      eventsOf(s, 'npc_death')
        .filter((e) => !e.refs.includes('npc_aaa'))
        .map((e) => [e.turn, e.refs[0]]);
    expect(deaths(b)).toEqual(deaths(a));
    expect(deaths(a).length).toBeGreaterThan(0);
  });
});
