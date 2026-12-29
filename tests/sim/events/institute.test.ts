// The Institute cohort (ticket 5.2, docs/ACT2_STORY.md): 'enrol' gathers the 542nd class on Olympus, 'sort' places the
// whole class in houses, deterministic per seed, and casting can then say "a housemate" or "another house's leader".

import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { canonContent, lykosRed } from '../../../src/content';
import {
  ARES_STARTING_OPINION,
  CANON_INSTITUTE_HOUSE,
  COHORT_TAG,
  HOUSE_FLAG,
  HOUSE_LEADER_TAG,
  HOUSE_PROCTOR_TAG,
  HOUSEMATE_TAG,
  INSTITUTE_HOUSES,
  INSTITUTE_LOCATION,
  INSTITUTE_TAG_PREFIX,
  MIN_HOUSEMATES,
  PROCTOR_AGE,
  DARROW_NPC,
  PROCTOR_TAG,
  SORT_FIXED_HOUSES,
} from '../../../src/sim/constants';
import { castCandidates, castEvent } from '../../../src/sim/events/cast';
import type { Effect, EventContext } from '../../../src/sim/events/dsl';
import { applyEffects, newResolution } from '../../../src/sim/events/effects';
import { drawnInstituteHouse, houseOf } from '../../../src/sim/events/institute';
import type { GameState, Npc } from '../../../src/sim/types';
import { newGame } from '../../../src/sim/worldgen';

const ctx: EventContext = { event: 'a2.test.sorting', cast: {} };

function apply(state: GameState, effects: readonly Effect[]): GameState {
  return produce(state, (d) => {
    applyEffects(d, effects, ctx, newResolution());
  });
}

const game = (seed: number, mutate?: (d: GameState) => void): GameState => {
  const s = newGame({ seed, content: canonContent, player: lykosRed });
  return mutate ? produce(s, mutate) : s;
};

const enrolled = (seed: number, mutate?: (d: GameState) => void): GameState =>
  apply(game(seed, mutate), [{ k: 'enrol' }]);

const sorted = (seed: number, house: 'mars' | 'minerva' | 'drawn', mutate?: (d: GameState) => void): GameState =>
  apply(enrolled(seed, mutate), [{ k: 'sort', house }]);

const cohort = (s: GameState): Npc[] =>
  Object.values(s.npcs)
    .filter((n) => n.tags.includes(COHORT_TAG))
    .sort((a, b) => a.id.localeCompare(b.id));

const generated = (s: GameState): Npc[] => cohort(s).filter((n) => !(n.id in CANON_INSTITUTE_HOUSE));

const housesOf = (s: GameState): Record<string, string | null> =>
  Object.fromEntries(cohort(s).map((n) => [n.id, houseOf(n)]));

const npc = (s: GameState, id: string): Npc => {
  const n = s.npcs[id as keyof typeof s.npcs];
  if (!n) throw new Error(`no ${id}`);
  return n;
};

describe('enrol', () => {
  it('moves the player and every living class member to the Institute', () => {
    const s = enrolled(42);
    expect(s.player?.location).toBe(INSTITUTE_LOCATION);
    expect(cohort(s).length).toBeGreaterThanOrEqual(22);
    for (const n of cohort(s)) expect(n.location).toBe(INSTITUTE_LOCATION);
  });

  it('leaves the dead where they fell', () => {
    const s = enrolled(42, (d) => {
      npc(d, 'npc_cassius').alive = false;
    });
    expect(npc(s, 'npc_cassius').location).toBe('loc_olympia');
  });

  it('tells Ares the secret, at ARES_STARTING_OPINION', () => {
    const fitchner = npc(enrolled(42), 'npc_fitchner');
    expect(fitchner.knowsSecret).toBe(true);
    expect(fitchner.opinionOfPlayer).toBe(ARES_STARTING_OPINION);
  });

  it('leaves a dead Ares alone', () => {
    const s = enrolled(42, (d) => {
      npc(d, 'npc_fitchner').alive = false;
    });
    expect(npc(s, 'npc_fitchner').knowsSecret).toBe(false);
  });

  it('writes one chronicle line naming the place and the class', () => {
    const before = game(42);
    const s = apply(before, [{ k: 'enrol' }]);
    const lines = s.chronicle.slice(before.chronicle.length);
    expect(lines).toHaveLength(1);
    expect(lines[0]?.text).toContain('542nd class');
    expect(lines[0]?.refs).toContain(INSTITUTE_LOCATION);
    expect(lines[0]?.refs).toContain('npc_cassius');
    expect(lines[0]?.tags).toContain('event:a2.test.sorting');
  });

  it('is idempotent: a second enrol changes nothing and writes nothing', () => {
    const once = enrolled(42);
    const twice = produce(once, (d) => {
      npc(d, 'npc_fitchner').opinionOfPlayer = 30;
    });
    expect(apply(twice, [{ k: 'enrol' }])).toEqual(twice);
  });
});

describe('drawnInstituteHouse', () => {
  it('is one of the twelve, never Mars or Minerva, the same for a seed whatever the season', () => {
    for (const seed of [1, 2, 3, 7, 42, 99]) {
      const h = drawnInstituteHouse(game(seed));
      expect(INSTITUTE_HOUSES).toContain(h);
      expect(SORT_FIXED_HOUSES).not.toContain(h);
      expect(
        drawnInstituteHouse(
          game(seed, (d) => {
            d.turn = 13;
          }),
        ),
      ).toBe(h);
    }
  });

  it('varies between seeds', () => {
    const houses = new Set([1, 2, 3, 4, 5, 6, 7, 8, 42, 99].map((seed) => drawnInstituteHouse(game(seed))));
    expect(houses.size).toBeGreaterThan(1);
  });
});

describe('sort', () => {
  it('places canon students in their canon houses', () => {
    for (const house of ['mars', 'minerva', 'drawn'] as const) {
      const s = sorted(42, house);
      // Darrow is only ever in the heir's class (mask.test.ts).
      for (const [id, canon] of Object.entries(CANON_INSTITUTE_HOUSE))
        expect(houseOf(npc(s, id)), id).toBe(id === DARROW_NPC ? null : canon);
    }
  });

  it('sorts every living class member into exactly one of the twelve houses', () => {
    const s = sorted(42, 'drawn');
    for (const n of cohort(s)) {
      const tags = n.tags.filter((t) => t.startsWith(INSTITUTE_TAG_PREFIX));
      expect(tags).toHaveLength(1);
      expect(INSTITUTE_HOUSES).toContain(houseOf(n));
    }
  });

  it('is deterministic per seed, whatever the season, and differs between seeds for generated students', () => {
    const a = sorted(42, 'drawn');
    expect(housesOf(sorted(42, 'drawn'))).toEqual(housesOf(a));
    expect(
      housesOf(
        sorted(42, 'drawn', (d) => {
          d.turn = 14;
        }),
      ),
    ).toEqual(housesOf(a));
    const others = [1, 2, 3].map((seed) => generated(sorted(seed, 'mars')).map(houseOf).join());
    expect(new Set([generated(sorted(42, 'mars')).map(houseOf).join(), ...others]).size).toBeGreaterThan(1);
  });

  it('sets the house flag', () => {
    expect(sorted(42, 'mars').flags[HOUSE_FLAG]).toBe('mars');
    expect(sorted(42, 'minerva').flags[HOUSE_FLAG]).toBe('minerva');
    const s = sorted(42, 'drawn');
    expect(s.flags[HOUSE_FLAG]).toBe(drawnInstituteHouse(s));
  });

  it.each([1, 2, 3, 7, 42, 99])('seed %i: the player has at least MIN_HOUSEMATES living housemates', (seed) => {
    for (const house of ['mars', 'minerva', 'drawn'] as const) {
      const s = sorted(seed, house);
      const own = s.flags[HOUSE_FLAG] as string;
      const mates = cohort(s).filter((n) => n.alive && n.tags.includes(HOUSEMATE_TAG));
      expect(mates.length).toBeGreaterThanOrEqual(MIN_HOUSEMATES);
      for (const n of cohort(s)) expect(n.tags.includes(HOUSEMATE_TAG)).toBe(n.alive && houseOf(n) === own);
    }
  });

  it('still fills the house when canon housemates are dead', () => {
    const s = sorted(42, 'minerva', (d) => {
      npc(d, 'npc_virginia').alive = false;
      npc(d, 'npc_pax').alive = false;
    });
    const mates = cohort(s).filter((n) => n.alive && n.tags.includes(HOUSEMATE_TAG));
    expect(mates.length).toBeGreaterThanOrEqual(MIN_HOUSEMATES);
    expect(houseOf(npc(s, 'npc_pax'))).toBeNull();
  });

  it('in Mars, makes Fitchner the house Proctor and creates nobody', () => {
    const before = enrolled(42);
    const s = apply(before, [{ k: 'sort', house: 'mars' }]);
    expect(npc(s, 'npc_fitchner').tags).toEqual(expect.arrayContaining([HOUSE_PROCTOR_TAG, 'inst-mars']));
    expect(Object.keys(s.npcs)).toHaveLength(Object.keys(before.npcs).length);
  });

  it('in another house, creates that house a Gold Proctor, the same for a seed', () => {
    const before = enrolled(42);
    const s = apply(before, [{ k: 'sort', house: 'minerva' }]);
    const added = Object.values(s.npcs).filter((n) => !(n.id in before.npcs));
    expect(added).toHaveLength(1);
    const proctor = added[0] as Npc;
    expect(proctor.color).toBe('gold');
    expect(proctor.alive).toBe(true);
    expect(proctor.location).toBe(INSTITUTE_LOCATION);
    expect(proctor.age).toBeGreaterThanOrEqual(PROCTOR_AGE[0]);
    expect(proctor.age).toBeLessThanOrEqual(PROCTOR_AGE[1]);
    expect(proctor.tags).toEqual(expect.arrayContaining([PROCTOR_TAG, HOUSE_PROCTOR_TAG, 'inst-minerva']));
    expect(proctor.name).toMatch(/ au /);
    expect(Object.values(before.npcs).map((n) => n.name)).not.toContain(proctor.name);
    expect(npc(s, 'npc_fitchner').tags).not.toContain(HOUSE_PROCTOR_TAG);
    expect(npc(s, 'npc_fitchner').tags).toContain('inst-mars');
    expect(apply(before, [{ k: 'sort', house: 'minerva' }]).npcs).toEqual(s.npcs);
  });

  it('in Mars with Fitchner dead, creates a Proctor for Mars', () => {
    const s = sorted(42, 'mars', (d) => {
      npc(d, 'npc_fitchner').alive = false;
    });
    expect(Object.values(s.npcs).filter((n) => n.alive && n.tags.includes(HOUSE_PROCTOR_TAG))).toHaveLength(1);
  });

  it('names each house its leader: its most ambitious living student', () => {
    const s = sorted(42, 'mars');
    expect(npc(s, 'npc_adrius').tags).toContain(HOUSE_LEADER_TAG);
    expect(npc(s, 'npc_antonia').tags).toContain(HOUSE_LEADER_TAG);
    const leaders = cohort(s).filter((n) => n.tags.includes(HOUSE_LEADER_TAG));
    expect(new Set(leaders.map(houseOf)).size).toBe(leaders.length);
  });

  it('writes a player-scope line naming the house', () => {
    const before = enrolled(42);
    const s = apply(before, [{ k: 'sort', house: 'mars' }]);
    const lines = s.chronicle.slice(before.chronicle.length);
    expect(lines).toHaveLength(1);
    expect(lines[0]?.scope).toBe('player');
    expect(lines[0]?.text).toBe(`${s.player?.name ?? ''} was sorted into House Mars.`);
  });

  it('happens once: a second sort changes nothing', () => {
    const s = sorted(42, 'mars');
    expect(apply(s, [{ k: 'sort', house: 'minerva' }])).toEqual(s);
  });
});

describe('casting the class', () => {
  it('casts a housemate by tag, and another house’s leader with notTags', () => {
    const s = sorted(42, 'mars');
    const mates = castCandidates(s, { tags: [HOUSEMATE_TAG] });
    expect(mates).toContain('npc_cassius');
    const rivals = castCandidates(s, { tags: [HOUSE_LEADER_TAG], notTags: [HOUSEMATE_TAG] });
    expect(rivals).toContain('npc_adrius');
    expect(rivals).not.toContain('npc_antonia');
    const cast = castEvent(s, {
      id: 'a2.test.cast',
      cast: { mate: { tags: [HOUSEMATE_TAG] }, rival: { tags: [HOUSE_LEADER_TAG], notTags: ['inst-mars'] } },
    });
    expect(houseOf(npc(s, cast?.mate ?? ''))).toBe('mars');
    expect(houseOf(npc(s, cast?.rival ?? ''))).not.toBe('mars');
  });
});
