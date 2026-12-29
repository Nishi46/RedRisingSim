// Act 4, beats 1 to 4 (ticket A4.2, docs/ACT4_STORY.md): the bridge from the Strike, the way out of beat 1, and the
// rule that the war never stalls: on any map, with anyone dead and whoever the patron was, each beat has a card on each
// side, and every choice on it plays.

import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { events } from '../../src/content/events';
import {
  act4Opening,
  DC,
  ENDS_STORY_TAG,
  GOLD_END,
  KNIFE_END,
  RISING_END,
  STORY_ENDS,
  TWO_ROADS,
} from '../../src/content/events/act4/opening';
import { BEAT_FROM, SIDE_FLAG, WAR_ENDING_FLAG, type Side } from '../../src/content/events/act4/shared';
import { KNIFE_FLAG } from '../../src/content/events/act3/spine';
import { canonContent, darrow, lykosRed } from '../../src/content/index';
import {
  advance,
  buildRegistry,
  getPending,
  newGame,
  startGame,
  type FacId,
  type GameState,
  type LocId,
  type NpcId,
} from '../../src/sim';
import {
  ACT_STARTED_FLAG,
  ENDING_FLAG,
  PATRON_FLAG,
  RISING_THEATRE,
  TRUST_FLAG,
  UNMASKED_FLAG,
} from '../../src/sim/constants';
import { evaluateCondition } from '../../src/sim/events/conditions';
import { marchTargets } from '../../src/sim/world/rising';
import { card } from '../fixtures/events';

const reg = buildRegistry(events);
/** Beats 1 to 4 and nothing else, so that a stall can't hide behind another card. */
const openingOnly = buildRegistry(act4Opening);

type Mutate = (d: GameState) => void;
const all =
  (...ms: Mutate[]): Mutate =>
  (d) => {
    for (const m of ms) m(d);
  };

const strikeEve = (player: typeof lykosRed): GameState =>
  produce(newGame({ seed: 42, content: canonContent, player }), (d) => {
    d.act = 3;
    d.turn = 40;
    for (let beat = 1; beat <= 6; beat++) d.flags[`a3.beat${String(beat)}`] = true;
    Object.assign(d.flags, {
      [ACT_STARTED_FLAG]: 25,
      [PATRON_FLAG]: 'fac_augustus',
      [TRUST_FLAG]: 2,
    });
    if (!d.player) return;
    d.player.location = 'loc_agea';
    d.player.presentedColor = 'gold';
    Object.assign(d.player, { health: 80, morale: 70, exposure: 40, command: 50 });
  });
const stats =
  (v: number): Mutate =>
  (d) => {
    if (d.player) d.player.stats = { might: v, cunning: v, bearing: v, lore: v };
  };
const pick = (s: GameState, re: RegExp, registry = reg): GameState => {
  const i = getPending(s, registry)?.choices.findIndex((c) => c.enabled && re.test(c.label)) ?? -1;
  expect(i).toBeGreaterThanOrEqual(0);
  return advance(s, { choice: i }, registry);
};
const strike = (re: RegExp, mutate: Mutate = () => undefined, player = lykosRed): GameState =>
  pick(startGame(produce(strikeEve(player), all(stats(20), mutate)), reg), re);

const WON = /^Turn your soldiers/;
const KEPT = /^Keep the power you built/;
const distrusted: Mutate = (d) => {
  d.flags[TRUST_FLAG] = 0;
};

/** Hands the whole theatre out: these to the Sons, the rest to `other`, with nobody fighting. */
const map =
  (sons: readonly LocId[], other: FacId = 'fac_sovereign'): Mutate =>
  (d) => {
    d.world.conflicts = [];
    for (const id of RISING_THEATRE) {
      const l = d.world.locations[id];
      if (l) l.controller = sons.includes(id) ? 'fac_sons' : other;
    }
  };
/** The same, with the Sons already attacking everything they can reach. */
const contested =
  (sons: readonly LocId[]): Mutate =>
  (d) => {
    map(sons)(d);
    for (const id of marchTargets(d.world)) {
      d.world.conflicts.push({
        id: `cfl_t_${id}`,
        kind: 'war',
        attacker: 'fac_sons',
        defender: 'fac_sovereign',
        target: id,
        startedTurn: d.turn,
        defenderLossStreak: 0,
        origin: 'we_00000',
      });
    }
  };
const MAPS: Readonly<Record<string, Mutate>> = {
  'the Sons hold nothing': map([]),
  'only Lykos': map(['loc_lykos']),
  'Lykos and Yorkton': map(['loc_lykos', 'loc_yorkton']),
  'only Phobos': map(['loc_phobos']),
  'everything but Lykos': map(RISING_THEATRE.filter((l) => l !== 'loc_lykos')),
  everything: map(RISING_THEATRE),
  'every target contested': contested(['loc_agea']),
};

const nobody: Mutate = (d) => {
  for (const id of Object.keys(d.npcs) as NpcId[]) {
    const n = d.npcs[id];
    if (n) n.alive = false;
  }
};
/** Everyone knows the secret, so there is nobody left to find it out. */
const allKnow: Mutate = (d) => {
  for (const id of Object.keys(d.npcs) as NpcId[]) {
    const n = d.npcs[id];
    if (n) n.knowsSecret = true;
  }
};
const patron =
  (v: string, fallen = false): Mutate =>
  (d) => {
    d.flags[PATRON_FLAG] = v;
    const f = d.world.factions[v as FacId];
    if (fallen && f) f.alive = false;
  };
const PEOPLE: Readonly<Record<string, Mutate>> = {
  'as they are': () => undefined,
  'everyone dead': nobody,
  'everyone in the know': allKnow,
  'patron fallen': patron('fac_augustus', true),
  'patron the Sons': patron('sons'),
  'patron a fallen throne': patron('fac_sovereign', true),
};

const SEASON = { 1: BEAT_FROM.morning, 2: BEAT_FROM.march, 3: BEAT_FROM.mask, 4: BEAT_FROM.cost } as const;
const BEATS = [1, 2, 3, 4] as const;
const SIDES: readonly Side[] = ['rising', 'gold'];
const risen: Readonly<Record<Side, GameState>> = { rising: strike(WON), gold: strike(KEPT) };

/** A beat's card, drawn now on that side from the opening's own cards alone, after `mutate`. */
function atBeat(side: Side, beat: (typeof BEATS)[number], mutate: Mutate = () => undefined): GameState {
  return startGame(
    produce(risen[side], (d) => {
      d.pending = null;
      d.seasonCards = 0;
      for (const id of Object.keys(d.eventHistory)) Reflect.deleteProperty(d.eventHistory, id);
      for (const b of BEATS) if (b < beat) d.flags[`a4.beat${String(b)}`] = true;
      d.flags[ACT_STARTED_FLAG] = d.turn - SEASON[beat];
      if (d.player) Object.assign(d.player, { health: 90, morale: 90, exposure: d.player.exposure === 0 ? 0 : 30 });
      mutate(d);
    }),
    openingOnly,
  );
}
/** Something to draw after beat 4, whatever the rest of Act 4 has eligible then. */
const withFiller = buildRegistry([...events, card('a4.test.quiet', { act: 4 })]);
const played = (s: GameState, choice: number): GameState => advance(s, { choice }, withFiller);

describe('the bridge from the Strike', () => {
  it.each([WON, /^Open the gates/, /^Broadcast the truth/])('a won Strike goes on: %s', (way) => {
    const s = strike(way);
    expect(s.status).toBe('playing');
    expect(s.act).toBe(4);
    expect(s.flags[ENDING_FLAG]).toBe('rising');
    expect(s.flags[SIDE_FLAG]).toBe('rising');
    expect(s.flags[UNMASKED_FLAG]).toBe(true);
    expect(s.world.rising).toBeDefined();
    expect(s.world.locations.loc_lykos?.controller).toBe('fac_sons');
    expect(s.lastResult?.texts.join(' ')).toMatch(/Lykos has risen/);
  });

  it('power kept goes on too, on the other side, with the secret still a secret', () => {
    const s = strike(KEPT);
    expect(s.status).toBe('playing');
    expect(s.act).toBe(4);
    expect(s.flags[ENDING_FLAG]).toBe('gold');
    expect(s.flags[SIDE_FLAG]).toBe('gold');
    expect(s.flags[UNMASKED_FLAG]).toBeUndefined();
    expect(s.flags[KNIFE_FLAG]).toBeUndefined();
    expect(s.world.locations.loc_lykos?.controller).toBe('fac_sons');
    expect(s.lastResult?.texts.join(' ')).toMatch(/risen without you/);
  });

  it('a knife that missed goes on; one that didn’t, and a failed Strike, still end the game', () => {
    const s = strike(KEPT, distrusted);
    expect(s.status).toBe('playing');
    expect(s.flags[KNIFE_FLAG]).toBe(true);
    expect(s.flags[SIDE_FLAG]).toBe('gold');
    const knifed = strike(KEPT, all(distrusted, stats(0)));
    expect([knifed.status, knifed.flags[ENDING_FLAG], knifed.act]).toEqual(['dead', 'knifed', 3]);
    const fallen = strike(WON, stats(0));
    expect([fallen.status, fallen.flags[ENDING_FLAG], fallen.world.rising]).toEqual(['dead', 'fallen', undefined]);
  });
});

describe('beat 1: the morning after', () => {
  const morning = (s: GameState): GameState => {
    let at = s;
    // A world card may come first, in the Strike's own season.
    while (at.pending && !at.pending.event.startsWith('a4.')) at = advance(at, { choice: 0 }, reg);
    return at;
  };

  it.each([
    ['a won Strike', WON, undefined, 'a4.spine.01_morning_a_magistrate', RISING_END],
    ['power kept', KEPT, undefined, 'a4.spine.01_morning_g2', GOLD_END],
    ['the knife', KEPT, distrusted, 'a4.spine.01_morning_g1_knife', KNIFE_END],
  ] as const)('follows %s the next season, and its last choice is the old ending', (_, way, mutate, id, text) => {
    const struck = strike(way, mutate);
    const s = morning(struck);
    expect(s.pending?.event).toBe(id);
    expect(s.turn).toBe(41);
    const end = pick(s, new RegExp(`^${STORY_ENDS}$`));
    expect(end.status).toBe('won');
    expect(end.lastResult?.endText).toBe(text);
    expect(end.flags[WAR_ENDING_FLAG]).toBeUndefined();
  });

  it('every card of it ends on that choice, tagged for the screen, and only that one ends the game', () => {
    const cards = act4Opening.filter((e) => e.id.startsWith('a4.spine.01_'));
    expect(cards.length).toBeGreaterThanOrEqual(5);
    for (const c of act4Opening) {
      const ends = c.choices.filter((ch) => ch.effects.some((e) => e.k === 'end'));
      if (!cards.includes(c)) expect(ends).toEqual([]);
      else {
        expect(ends).toEqual([c.choices.at(-1)]);
        expect(ends[0]?.label).toBe(STORY_ENDS);
        expect(ends[0]?.tags).toContain(ENDS_STORY_TAG);
      }
    }
  });

  it('on the rising side, playing on takes you to Lykos', () => {
    expect(played(atBeat('rising', 1), 1).player?.location).toBe('loc_lykos');
  });

  it('with the magistrate dead there is his chair; with Lykos lost, the old galleries', () => {
    expect(atBeat('rising', 1, nobody).pending?.event).toBe('a4.spine.01_morning_b_chair');
    expect(atBeat('rising', 1, map([])).pending?.event).toBe('a4.spine.01_morning_z');
  });
});

describe('no beat ever stalls', () => {
  const cases = SIDES.flatMap((side) =>
    BEATS.flatMap((beat) => Object.entries(MAPS).map(([name, m]) => [side, beat, name, m] as const)),
  );
  it.each(cases)('%s, beat %i, %s: a card at once, whoever is left, and every choice plays', (side, beat, _, m) => {
    for (const people of Object.values(PEOPLE)) {
      const s = atBeat(side, beat, all(m, people));
      expect(s.pending?.event).toMatch(new RegExp(`^a4\\.spine\\.0${String(beat)}_`));
      expect(s.turn).toBe(risen[side].turn);
      getPending(s, openingOnly)?.choices.forEach((_, choice) => {
        for (const luck of [0, 20]) {
          let next = played(produce(s, stats(luck)), choice);
          // The other road is the same scene.
          if (next.pending?.event === 'a4.spine.02_march_other') next = played(next, 0);
          if (next.status === 'won') expect(beat).toBe(1);
          else expect(next.flags[`a4.beat${String(beat)}`]).toBe(true);
        }
      });
    }
  });

  it('no required role, place or map on the last card of each beat', () => {
    for (const side of SIDES) {
      for (const beat of BEATS) {
        const last = atBeat(side, beat, all(map([], 'fac_augustus'), nobody)).pending;
        const def = act4Opening.find((e) => e.id === last?.event);
        expect(Object.values(def?.cast ?? {}).every((r) => r.optional === true)).toBe(true);
        expect(def?.place).toBeUndefined();
      }
    }
  });

  it('the other road is offered exactly when the map has one', () => {
    // Every way of sharing nine places out.
    const s = risen.rising;
    for (let bits = 0; bits < 2 ** RISING_THEATRE.length; bits++) {
      const w = produce(s, map(RISING_THEATRE.filter((_, i) => (bits >> i) & 1)));
      expect(evaluateCondition(w, TWO_ROADS, { event: 't', cast: {} })).toBe(marchTargets(w.world).length >= 2);
    }
  });
});

describe('orders reach the map', () => {
  const attacks = (s: GameState, on: LocId | undefined): boolean =>
    s.chronicle.some(
      (e) => e.type === 'war_declared' && e.turn >= risen.rising.turn && e.refs[0] === 'fac_sons' && e.refs[2] === on,
    );

  it('beat 2, rising: a march on the target, by the first road or the other', () => {
    const one = atBeat('rising', 2, map(['loc_lykos']));
    expect(one.pending?.place).toBe('loc_yorkton');
    expect(attacks(played(one, 0), 'loc_yorkton')).toBe(true);
    const two = atBeat('rising', 2, map(['loc_lykos', 'loc_yorkton']));
    const other = pick(two, /other road/);
    expect(other.pending?.place).toBe(marchTargets(two.world)[1]);
    expect(other.pending?.place).toBeDefined();
    expect(attacks(played(other, 0), other.pending?.place)).toBe(true);
  });

  it('beat 2, rising, with nothing held: Lykos can be won back from below, or not', () => {
    const lost = atBeat('rising', 2, map([]));
    const took = (s: GameState): boolean =>
      s.chronicle.some((e) => e.type === 'control_change' && e.tags.includes('event:a4.spine.02_march_y_lost'));
    expect(took(played(produce(lost, stats(20)), 0))).toBe(true);
    expect(took(played(produce(lost, stats(0)), 0))).toBe(false);
  });

  it('beat 2, Gold: a hard hold thickens the garrison, a bad one thins it', () => {
    const s = produce(atBeat('gold', 2, map(['loc_lykos'])), stats(20));
    const orders = (choice: number): number[] =>
      played(s, choice).chronicle.flatMap((e) =>
        e.tags.includes(`event:${s.pending?.event ?? ''}`)
          ? e.deltas.filter((x) => x.entity === 'loc_yorkton' && x.field === 'garrison').map((x) => x.to - x.from)
          : [],
      );
    expect(orders(0)[0]).toBeGreaterThan(0);
    expect(orders(2)[0]).toBeLessThan(0);
    expect(orders(3)).toEqual([]);
  });

  it('beat 4: firing marches and marks your second; the gas falls on Lykos and marks your rival', () => {
    const withTag =
      (t: string): Mutate =>
      (d) => {
        d.npcs.npc_loran?.tags.push(t);
      };
    const memories = (s: GameState): string[] => (s.npcs.npc_loran?.memories ?? []).map((m) => m.kind);
    const city = atBeat('rising', 4, all(map(['loc_lykos']), withTag('a4-second')));
    expect(city.pending?.event).toBe('a4.spine.04_cost_a_second');
    const fired = played(city, 0);
    expect(attacks(fired, 'loc_yorkton')).toBe(true);
    expect(memories(fired)).toContain('witnessed');
    const gas = atBeat('gold', 4, all(map(['loc_lykos']), withTag('a4-rival')));
    expect(gas.pending?.event).toBe('a4.spine.04_gas_a_lykos');
    const signed = played(gas, 0);
    expect(memories(signed)).toContain('wronged');
    expect(signed.flags[TRUST_FLAG]).toBe(1);
    expect(memories(played(gas, 3))).toContain('saved');
  });
});

describe('the people of the war', () => {
  const tagged = (s: GameState, t: string): NpcId[] =>
    (Object.keys(s.npcs) as NpcId[]).filter((id) => s.npcs[id]?.tags.includes(t));

  it.each(SIDES)('%s: beat 2 names a second and beat 3 a rival', (side) => {
    expect(tagged(played(atBeat(side, 2), 0), 'a4-second')).toHaveLength(1);
    expect(tagged(played(atBeat(side, 3), 0), 'a4-rival')).toHaveLength(1);
  });

  it('no fighter of the Sons is an officer’s right hand', () => {
    const s = atBeat('gold', 2, (d) => {
      d.npcs.npc_harmony?.tags.push('a3-lieutenant');
    });
    expect(s.pending?.cast.second).not.toBe('npc_harmony');
  });

  it('the rising never touches exposure; every Gold beat can lower it', () => {
    const cards = (side: string): typeof act4Opening =>
      act4Opening.filter((e) => JSON.stringify(e.conditions ?? []).includes(`"v":"${side}"`));
    expect(cards('rising').some((e) => JSON.stringify(e.choices).includes('"exposure"'))).toBe(false);
    for (const e of cards('gold')) expect(JSON.stringify(e.choices)).toMatch(/"field":"exposure","d":-/);
  });

  it('Darrow plays the same beats', () => {
    expect(getPending(strike(WON, undefined, darrow), reg)).not.toBeNull();
  });
});

describe('the cards', () => {
  it('are Act 4 spine cards, once each, with fair odds', () => {
    expect(act4Opening.every((e) => e.act === 4 && e.kind === 'spine' && e.unique === true)).toBe(true);
    for (const dc of Object.values(DC)) expect(dc >= 10 && dc <= 15).toBe(true);
  });
});
