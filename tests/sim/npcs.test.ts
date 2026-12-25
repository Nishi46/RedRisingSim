import { describe, expect, it } from 'vitest';
import { produce } from 'immer';
import { emit } from '../../src/sim/chronicle';
import {
  DEATH_AGE_START,
  DEATH_CHANCE_PER_YEAR,
  ELDER_AGE,
  PARENT_AGE_MAX,
  PARENT_AGE_MIN,
  SEASONS_PER_YEAR,
  DISPUTE_BASE_CHANCE,
  DISPUTE_MAX_CHANCE,
  DISPUTE_MIN_AMBITION,
  DISPUTE_POWER_LOSS,
  DISPUTE_RESERVE_LOSS,
  DISPUTE_SEASONS,
  INSTITUTE_LOCATION,
  REGENCY_POWER_LOSS,
  REGENT_REFUSE_MAX,
  SUCCESSION_MIN_AGE,
} from '../../src/sim/constants';
import type { GameState, NpcId, Trait } from '../../src/sim/types';
import { getFaction, getNpc, sortedIds } from '../../src/sim/world/helpers';
import {
  annualDeathChance,
  claimantFor,
  disputeChance,
  npcsTick,
  pickSuccessor,
  regentRefuseChance,
  temperamentFromTraits,
} from '../../src/sim/world/npcs';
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
    s.npcs.npc_aaron = { ...getNpc(s, 'npc_adrius'), id: 'npc_aaron', name: 'Aaron au Augustus' };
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

describe('bloodline', () => {
  it("the dead lord's kin come before a more ambitious outsider", () => {
    const s = baseState();
    getNpc(s, 'npc_nero').alive = false;
    getNpc(s, 'npc_adrius').ambition = 10;
    s.npcs.npc_quintus = {
      ...getNpc(s, 'npc_adrius'),
      id: 'npc_quintus',
      name: 'Quintus au Votum',
      age: 40,
      ambition: 100,
    };
    expect(pickSuccessor(s, 'fac_augustus')?.id).toBe('npc_adrius');
  });

  it('the eldest adult of the blood inherits, whatever their ambition', () => {
    const s = baseState();
    getNpc(s, 'npc_nero').alive = false;
    s.npcs.npc_lucan = { ...getNpc(s, 'npc_adrius'), id: 'npc_lucan', name: 'Lucan au Augustus', age: 30, ambition: 5 };
    expect(pickSuccessor(s, 'fac_augustus')?.id).toBe('npc_lucan');
  });

  it("the head's children's generation comes before an older sibling", () => {
    const s = baseState();
    getNpc(s, 'npc_nero').alive = false;
    const nero = getNpc(s, 'npc_nero').age;
    s.npcs.npc_gaius = {
      ...getNpc(s, 'npc_adrius'),
      id: 'npc_gaius',
      name: 'Gaius au Augustus',
      age: nero - PARENT_AGE_MIN + 1,
    };
    expect(pickSuccessor(s, 'fac_augustus')?.id).toBe('npc_adrius');
    getNpc(s, 'npc_adrius').alive = false;
    expect(pickSuccessor(s, 'fac_augustus')?.id).toBe('npc_gaius');
  });

  it('with no adult of the blood, the most ambitious member takes the seat', () => {
    const s = baseState();
    getNpc(s, 'npc_nero').alive = false;
    getNpc(s, 'npc_adrius').age = SUCCESSION_MIN_AGE - 1;
    s.npcs.npc_quintus = {
      ...getNpc(s, 'npc_nero'),
      id: 'npc_quintus',
      name: 'Quintus au Votum',
      alive: true,
      age: 40,
      ambition: 30,
    };
    s.npcs.npc_marcia = {
      ...getNpc(s, 'npc_nero'),
      id: 'npc_marcia',
      name: 'Marcia au Falthe',
      alive: true,
      age: 40,
      ambition: 60,
    };
    expect(pickSuccessor(s, 'fac_augustus')?.id).toBe('npc_marcia');
  });

  it("a succession by an outsider says the line didn't hold", () => {
    const state = young((d) => {
      d.turn = 1;
      getNpc(d, 'npc_nero').alive = false;
      getNpc(d, 'npc_adrius').alive = false; // no child of the blood either, or a regent would hold the seat
      d.npcs.npc_marcia = {
        ...getNpc(d, 'npc_nero'),
        id: 'npc_marcia',
        name: 'Marcia au Falthe',
        alive: true,
        age: 30,
        ambition: 20,
      };
    });
    const ev = eventsOf(runSystem(state, npcsTick), 'succession')[0];
    expect(ev?.tags).toContain('outsider');
    const kin = eventsOf(
      runSystem(
        young((d) => {
          d.turn = 1;
          getNpc(d, 'npc_nero').alive = false;
        }),
        npcsTick,
      ),
      'succession',
    )[0];
    expect(kin?.tags).not.toContain('outsider');
  });
});

describe('disputed succession', () => {
  /** Nero dead, Adrius (kin, ambition `heirAmbition`) the heir, and Marcia au Falthe an outsider claimant. */
  const contested = (turn: number, heirAmbition = 20, claimantAmbition = 100): GameState =>
    young((d) => {
      d.turn = turn;
      getNpc(d, 'npc_nero').alive = false;
      getNpc(d, 'npc_adrius').ambition = heirAmbition;
      d.npcs.npc_marcia = {
        ...getNpc(d, 'npc_nero'),
        id: 'npc_marcia',
        name: 'Marcia au Falthe',
        alive: true,
        age: 30,
        ambition: claimantAmbition,
      };
    });

  /** Turns 1..60 whose succession is (or isn't) disputed. */
  const turnsWhere = (disputed: boolean, make: (turn: number) => GameState = contested): number[] =>
    Array.from({ length: 60 }, (_, i) => i + 1).filter(
      (turn) => eventsOf(runSystem(make(turn), npcsTick), 'succession_disputed').length > 0 === disputed,
    );

  it('the claimant is the most ambitious other adult, and only above DISPUTE_MIN_AMBITION', () => {
    const s = contested(1);
    const heir = getNpc(s, 'npc_adrius');
    expect(claimantFor(s, 'fac_augustus', heir)?.id).toBe('npc_marcia');
    const weak = contested(1, 20, DISPUTE_MIN_AMBITION - 1);
    expect(claimantFor(weak, 'fac_augustus', getNpc(weak, 'npc_adrius'))).toBeNull();
  });

  it('the chance grows with how far the claimant out-reaches the heir, within limits', () => {
    const heir = { ambition: 40 };
    expect(disputeChance(heir, { ambition: 70 })).toBeCloseTo(DISPUTE_BASE_CHANCE + 0.3);
    expect(disputeChance(heir, { ambition: 100 })).toBeLessThanOrEqual(DISPUTE_MAX_CHANCE);
    expect(disputeChance({ ambition: 100 }, { ambition: 70 })).toBe(0);
  });

  it('a disputed succession costs the house power and reserve, and cites the succession', () => {
    const turn = turnsWhere(true)[0];
    expect(turn).toBeDefined();
    const before = contested(turn ?? 1);
    const after = runSystem(before, npcsTick);
    const succ = eventsOf(after, 'succession')[0];
    const ev = eventsOf(after, 'succession_disputed')[0];
    expect(ev?.causes).toEqual([succ?.id]);
    expect(ev?.refs).toEqual(expect.arrayContaining(['fac_augustus', 'npc_adrius', 'npc_marcia']));
    expect(ev?.text).toMatch(/Marcia au Falthe.*Adrius au Augustus/);
    const f0 = getFaction(before.world, 'fac_augustus');
    const f1 = getFaction(after.world, 'fac_augustus');
    expect(f1.leader).toBe('npc_adrius');
    expect(f1.power).toBeCloseTo(Math.max(0, f0.power - DISPUTE_POWER_LOSS));
    expect(f1.reserve).toBeCloseTo(f0.reserve * (1 - DISPUTE_RESERVE_LOSS));
    expect(f1.dispute).toEqual({ claimant: 'npc_marcia', since: turn, event: ev?.id });
  });

  it('a heir who out-reaches every rival is never disputed, nor is the rebellion', () => {
    expect(turnsWhere(true, (turn) => contested(turn, 100, 90))).toEqual([]);
    const sons = (turn: number): GameState =>
      young((d) => {
        d.turn = turn;
        getNpc(d, 'npc_fitchner').alive = false;
        getNpc(d, 'npc_darrow').faction = 'fac_sons';
        getNpc(d, 'npc_darrow').ambition = 10;
        d.npcs.npc_bran = { ...getNpc(d, 'npc_darrow'), id: 'npc_bran', name: 'Bran', ambition: 100, age: 20 };
      });
    expect(turnsWhere(true, sons)).toEqual([]);
  });

  it(`after DISPUTE_SEASONS it ends: the claimant usurps the seat, or is driven out`, () => {
    const outcomes = new Set<string>();
    for (const turn of turnsWhere(true)) {
      let s = runSystem(contested(turn), npcsTick);
      const disputed = eventsOf(s, 'succession_disputed')[0];
      s = { ...s, turn: s.turn + 1 };
      s = runSeasons(s, DISPUTE_SEASONS);
      const ended = eventsOf(s, 'dispute_ended');
      expect(ended).toHaveLength(1);
      expect(ended[0]?.turn).toBe(turn + DISPUTE_SEASONS);
      expect(ended[0]?.causes).toEqual([disputed?.id]);
      const f = getFaction(s.world, 'fac_augustus');
      expect(f.dispute).toBeUndefined();
      if (ended[0]?.tags.includes('usurped')) {
        expect(f.leader).toBe('npc_marcia');
        expect(getNpc(s, 'npc_adrius').faction).toBeNull();
        outcomes.add('usurped');
      } else {
        expect(ended[0]?.tags).toContain('held');
        expect(f.leader).toBe('npc_adrius');
        expect(getNpc(s, 'npc_marcia').faction).toBeNull();
        outcomes.add('held');
      }
    }
    expect([...outcomes].sort()).toEqual(['held', 'usurped']);
  });

  it('if the heir dies mid-dispute, the claimant takes the seat', () => {
    const turn = turnsWhere(true)[0] ?? 1;
    let s = runSystem(contested(turn), npcsTick);
    const disputed = eventsOf(s, 'succession_disputed')[0];
    s = produce(s, (d) => {
      d.turn += 1;
      getNpc(d, 'npc_adrius').alive = false;
      emit(d, { type: 'npc_death', text: 'Adrius fell.', refs: ['npc_adrius', 'fac_augustus'] });
    });
    const death = s.chronicle.at(-1);
    s = runSystem(s, npcsTick);
    const f = getFaction(s.world, 'fac_augustus');
    expect(f.leader).toBe('npc_marcia');
    expect(f.dispute).toBeUndefined();
    const succ = eventsOf(s, 'succession').at(-1);
    expect(succ?.tags).toContain('claimant');
    expect(succ?.causes).toEqual(expect.arrayContaining([death?.id, disputed?.id]));
  });

  it('if the claimant dies, the heir holds', () => {
    const turn = turnsWhere(true)[0] ?? 1;
    let s = runSystem(contested(turn), npcsTick);
    s = produce(s, (d) => {
      d.turn += 1;
      getNpc(d, 'npc_marcia').alive = false;
      emit(d, { type: 'npc_death', text: 'Marcia fell.', refs: ['npc_marcia', 'fac_augustus'] });
    });
    const death = s.chronicle.at(-1);
    s = runSystem(s, npcsTick);
    const ended = eventsOf(s, 'dispute_ended')[0];
    expect(ended?.tags).toContain('held');
    expect(ended?.causes).toContain(death?.id);
    expect(getFaction(s.world, 'fac_augustus').dispute).toBeUndefined();
  });
});

describe('regency', () => {
  const kin = (d: GameState, id: NpcId, name: string, over: Partial<GameState['npcs'][NpcId]>) => {
    d.npcs[id] = { ...getNpc(d, 'npc_nero'), id, name, alive: true, age: 40, ambition: 50, loyalty: 50, ...over };
  };
  /** Nero dead and Adrius, his blood, a child of `age`; Marcia au Falthe is the house's only adult Gold. */
  const orphaned = (age = 10, marcia: Partial<GameState['npcs'][NpcId]> = {}, turn = 1): GameState =>
    young((d) => {
      d.turn = turn;
      getNpc(d, 'npc_nero').alive = false;
      getNpc(d, 'npc_adrius').age = age;
      kin(d, 'npc_marcia', 'Marcia au Falthe', marcia);
    });
  /** The same with no adult of the house at all, and `spare` Golds of the throne besides its head. */
  const childOnly = (spare: number): GameState =>
    young((d) => {
      d.turn = 1;
      getNpc(d, 'npc_nero').alive = false;
      getNpc(d, 'npc_adrius').age = 10;
      const throne = Object.values(d.world.factions).find((f) => f.kind === 'throne');
      if (!throne) throw new Error('no throne in the fixture');
      for (const n of Object.values(d.npcs)) if (n.faction === throne.id && n.id !== throne.leader) n.faction = null;
      for (let i = 0; i < spare; i++)
        kin(d, `npc_spare${String(i)}`, `Spare${String(i)} au Lune`, { faction: throne.id, loyalty: 40 + i });
    });
  const house = (s: GameState) => getFaction(s.world, 'fac_augustus');
  const ofAge = (s: GameState, turn: number): GameState =>
    produce(s, (d) => {
      d.turn = turn;
      getNpc(d, 'npc_adrius').age = SUCCESSION_MIN_AGE;
    });

  it('an adult of the house holds the seat for a child of the blood, at a cost in power', () => {
    const before = orphaned();
    const s = runSystem(before, npcsTick);
    const ev = eventsOf(s, 'regency')[0];
    expect(house(s)).toMatchObject({ alive: true, leader: 'npc_marcia' });
    expect(house(s).regency).toEqual({ heir: 'npc_adrius', since: 1, event: ev?.id });
    expect(house(s).power).toBe(house(before).power - REGENCY_POWER_LOSS);
    expect(ev?.refs).toEqual(expect.arrayContaining(['fac_augustus', 'npc_nero', 'npc_marcia', 'npc_adrius']));
    expect(eventsOf(s, 'succession')).toEqual([]);
    expect(eventsOf(s, 'succession_disputed')).toEqual([]);
  });

  it('cites the death that left the seat to a child', () => {
    const s = produce(orphaned(), (d) => {
      emit(d, { type: 'npc_death', text: 'Nero died.', refs: ['npc_nero', 'fac_augustus'], causes: [] });
    });
    const after = runSystem(s, npcsTick);
    expect(eventsOf(after, 'regency')[0]?.causes).toEqual([eventsOf(after, 'npc_death')[0]?.id]);
  });

  it('with no adult in the house, the throne sends its most loyal Gold, and the house does not fall', () => {
    const s = runSystem(childOnly(2), npcsTick);
    expect(house(s)).toMatchObject({ alive: true, leader: 'npc_spare1' });
    expect(getNpc(s, 'npc_spare1')).toMatchObject({
      faction: 'fac_augustus',
      location: getNpc(s, 'npc_adrius').location,
    });
    expect(eventsOf(s, 'regency')[0]?.tags).toContain('guardian');
  });

  it('no one sends their last heir: with nobody to spare, the house falls', () => {
    const s = runSystem(childOnly(1), npcsTick);
    expect(house(s).alive).toBe(false);
    expect(house(s).regency).toBeUndefined();
    expect(eventsOf(s, 'house_fall')[0]?.tags).toContain('no-heir');
  });

  it('when the throne can spare no one, a house that can sends the guardian', () => {
    const s = runSystem(
      produce(childOnly(1), (d) => {
        kin(d, 'npc_lent', 'Lent au Bellona', { faction: 'fac_bellona', loyalty: 100 });
        kin(d, 'npc_kept', 'Kept au Bellona', { faction: 'fac_bellona', loyalty: 10 });
      }),
      npcsTick,
    );
    expect(house(s)).toMatchObject({ alive: true, leader: 'npc_lent' });
    expect(eventsOf(s, 'regency')[0]?.refs).toContain('fac_bellona');
  });

  it('a student at the Institute is never sent', () => {
    const s = runSystem(
      produce(childOnly(2), (d) => {
        getNpc(d, 'npc_spare1').location = INSTITUTE_LOCATION;
      }),
      npcsTick,
    );
    expect(house(s).leader).toBe('npc_spare0');
  });

  it('a loyal regent yields the day the heir comes of age', () => {
    const first = runSystem(orphaned(10, { ambition: 0, loyalty: 100 }), npcsTick);
    expect(
      house(
        runSystem(
          produce(first, (d) => void (d.turn = 2)),
          npcsTick,
        ),
      ).regency,
    ).toBeDefined();
    const s = runSystem(ofAge(first, 9), npcsTick);
    const ev = eventsOf(s, 'succession')[0];
    expect(house(s).leader).toBe('npc_adrius');
    expect(house(s).regency).toBeUndefined();
    expect(ev?.tags).toContain('of-age');
    expect(ev?.causes).toEqual([eventsOf(s, 'regency')[0]?.id]);
    expect(getNpc(s, 'npc_marcia').faction).toBe('fac_augustus');
  });

  it('the chance to refuse grows with ambition and shrinks with loyalty', () => {
    expect(regentRefuseChance({ ambition: 0, loyalty: 100 })).toBe(0);
    expect(regentRefuseChance({ ambition: 80, loyalty: 40 })).toBeGreaterThan(
      regentRefuseChance({ ambition: 60, loyalty: 40 }),
    );
    expect(regentRefuseChance({ ambition: 100, loyalty: 0 })).toBe(REGENT_REFUSE_MAX);
  });

  it('a regent who refuses is disputed by the heir, who wins the seat back or is driven out', () => {
    const seen = new Set<string>();
    for (let turn = 9; turn < 49; turn++) {
      const first = runSystem(orphaned(10, { ambition: 100, loyalty: 0 }), npcsTick);
      const refused = runSystem(ofAge(first, turn), npcsTick);
      const disputed = eventsOf(refused, 'succession_disputed')[0];
      if (!disputed) continue;
      expect(disputed.causes).toEqual([eventsOf(refused, 'regency')[0]?.id]);
      expect(house(refused).leader).toBe('npc_marcia');
      expect(house(refused).regency).toBeUndefined();
      expect(house(refused).dispute).toMatchObject({ claimant: 'npc_adrius', rightful: true });
      const s = runSystem(ofAge(refused, turn + DISPUTE_SEASONS), npcsTick);
      const ended = eventsOf(s, 'dispute_ended')[0];
      expect(house(s).dispute).toBeUndefined();
      const won = house(s).leader === 'npc_adrius';
      seen.add(won ? 'reclaimed' : 'kept');
      expect(ended?.tags).toEqual([won ? 'reclaimed' : 'kept']);
      expect(getNpc(s, won ? 'npc_marcia' : 'npc_adrius').faction).toBeNull();
      if (won) expect(eventsOf(s, 'succession')[0]?.causes).toEqual([ended?.id]);
    }
    expect(seen).toEqual(new Set(['reclaimed', 'kept']));
  });

  it('if the regent dies, another takes their place for the same heir', () => {
    const first = runSystem(orphaned(), npcsTick);
    const s = runSystem(
      produce(first, (d) => {
        d.turn = 3;
        getNpc(d, 'npc_marcia').alive = false;
        kin(d, 'npc_quintus', 'Quintus au Votum', {});
      }),
      npcsTick,
    );
    expect(house(s)).toMatchObject({ leader: 'npc_quintus', regency: { heir: 'npc_adrius', since: 3 } });
    expect(eventsOf(s, 'regency')[1]?.causes).toContain(eventsOf(s, 'regency')[0]?.id);
  });

  it('if the heir dies, the next child of the blood follows; with none, the regent keeps the seat', () => {
    const first = runSystem(orphaned(), npcsTick);
    const dead = (more?: (d: GameState) => void) =>
      runSystem(
        produce(first, (d) => {
          d.turn = 3;
          getNpc(d, 'npc_adrius').alive = false;
          more?.(d);
        }),
        npcsTick,
      );
    const next = dead((d) => {
      kin(d, 'npc_livia', 'Livia au Augustus', { age: 6 });
    });
    expect(house(next)).toMatchObject({ leader: 'npc_marcia', regency: { heir: 'npc_livia' } });
    const none = dead();
    expect(house(none)).toMatchObject({ leader: 'npc_marcia' });
    expect(house(none).regency).toBeUndefined();
    expect(eventsOf(none, 'regency_ended')[0]?.causes).toContain(eventsOf(none, 'regency')[0]?.id);
  });

  it('an adult of the blood still comes before a child, and the rebellion has no regents', () => {
    const s = produce(orphaned(), (d) => {
      kin(d, 'npc_gaius', 'Gaius au Augustus', { ambition: 1 });
    });
    expect(house(runSystem(s, npcsTick)).leader).toBe('npc_gaius');
    expect(eventsOf(runSystem(s, npcsTick), 'regency')).toEqual([]);
  });
});
