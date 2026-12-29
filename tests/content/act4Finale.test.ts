// Act 4, beats 5 to 7, the endings and the confrontation (ticket A4.3, docs/ACT4_STORY.md). Beats 1-4 are forced: a new
// game is put into Act 4 with the rising on, the map is set by hand, and the flags of the beats before are set. The rule
// that matters most is that the act never stalls, so it is tested over maps the war could never leave behind.

import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { canonContent, darrow, lykosRed } from '../../src/content';
import { events } from '../../src/content/events';
import { act4Finale, ALL_IN_COMMAND, BARGAIN_FLAG, READ_FROM, TURNED_REP } from '../../src/content/events/act4/finale';
import { BEAT_FROM, SIDE_FLAG, TURNED_FLAG, WAR_ENDING_FLAG, type Side } from '../../src/content/events/act4/shared';
import { act5Events } from '../../src/content/events/act5';
import { darrowAct4 } from '../../src/content/events/darrow/act4';
import { forPlayer } from '../../src/content/events/playing';
import { advance, buildRegistry, getPending, lintEvents, lintWorldOf, newGame, startGame } from '../../src/sim';
import {
  ACT_STARTED_FLAG,
  EPILOGUE_ACT,
  FATE_FLAG,
  CONFRONT_EXPOSURE,
  CONFRONT_RESET,
  KEEPER_SAFE_OPINION,
  PATRON_FLAG,
  RISING_FREED_KEYS,
  RISING_THEATRE,
  ROLL_DIE_SIDES,
  TRUST_FLAG,
  UNMASKED_FLAG,
} from '../../src/sim/constants';
import type { EventDef } from '../../src/sim/events/dsl';
import { applyEffects, newResolution } from '../../src/sim/events/effects';
import type { FacId, GameState, LocId, NpcId, PlayerDef, StatKey } from '../../src/sim/types';
import { marchTargets, risingOutcome } from '../../src/sim/world/rising';

const reg = buildRegistry(events);
/** Only this file's cards, Darrow's and the beats of the years after, so a beat's card is the only thing that can come. */
const spine = buildRegistry([
  ...act4Finale,
  ...forPlayer('npc_darrow', darrowAct4),
  ...act5Events.filter((d) => d.kind === 'spine'),
]);
type Edit = (d: GameState) => void;

const SONS: FacId = 'fac_sons';
const FREED: readonly LocId[] = [...RISING_FREED_KEYS, 'loc_lykos', 'loc_yorkton'];
const HOUSES: readonly FacId[] = ['fac_augustus', 'fac_bellona', 'fac_julii', 'fac_telemanus'];

/** The Sons hold exactly these places of the theatre; the throne has the rest of what was theirs. */
const held =
  (...places: LocId[]): Edit =>
  (d) => {
    for (const id of RISING_THEATRE) {
      const l = d.world.locations[id];
      if (!l) continue;
      if (places.includes(id)) l.controller = SONS;
      else if (l.controller === SONS) l.controller = 'fac_sovereign';
    }
    d.world.conflicts = [];
  };

/** A game in Act 4 on this side, with beats 1 to `beat - 1` played and `beat`'s season come. */
function atBeat(beat: number, side: Side, map: Edit = held('loc_lykos'), edit?: Edit, player: PlayerDef = lykosRed) {
  const season = [0, 0, 2, 4, 6, BEAT_FROM.offer, BEAT_FROM.known, BEAT_FROM.field, READ_FROM][beat] ?? 0;
  return produce(newGame({ seed: 42, content: canonContent, player }), (d) => {
    applyEffects(
      d,
      [{ k: 'carve', presentAs: 'gold' }, { k: 'setAct', act: 4 }, { k: 'rising' }],
      { event: 'test.setup', cast: {} },
      newResolution(),
    );
    d.turn = 40;
    d.flags[ACT_STARTED_FLAG] = d.turn - season;
    d.flags[SIDE_FLAG] = side;
    d.flags[PATRON_FLAG] = 'fac_augustus';
    d.flags[TRUST_FLAG] = 2;
    if (side === 'rising') d.flags[UNMASKED_FLAG] = true;
    for (let i = 1; i < beat; i++) d.flags[`a4.beat${String(i)}`] = true;
    if (d.player) d.player.command = 50;
    map(d);
    edit?.(d);
  });
}

const both =
  (...edits: Edit[]): Edit =>
  (d) => {
    for (const e of edits) e(d);
  };
const stat =
  (key: StatKey, passes: boolean): Edit =>
  (d) => {
    if (d.player) d.player.stats[key] = passes ? 10 + ROLL_DIE_SIDES * 2 : -ROLL_DIE_SIDES;
  };
const killTagged =
  (...tags: string[]): Edit =>
  (d) => {
    for (const n of Object.values(d.npcs)) if (tags.some((t) => n.tags.includes(t))) n.alive = false;
  };
const killAll: Edit = (d) => {
  for (const n of Object.values(d.npcs)) n.alive = false;
};
const housesFallen: Edit = (d) => {
  for (const id of HOUSES) {
    const f = d.world.factions[id];
    if (f) f.alive = false;
    for (const l of Object.values(d.world.locations)) if (l.controller === id) l.controller = 'fac_sovereign';
  }
  d.world.conflicts = d.world.conflicts.filter((c) => !HOUSES.includes(c.attacker) && !HOUSES.includes(c.defender));
};
const tagged = (s: GameState, tag: string): NpcId => {
  const n = Object.values(s.npcs).find((x) => x.alive && x.tags.includes(tag));
  if (!n) throw new Error(`nobody is tagged ${tag}`);
  return n.id;
};

const open = (s: GameState): GameState => startGame(s, spine);
const cardOf = (s: GameState): string | undefined => open(s).pending?.event;
/** Plays the enabled choice whose label matches; the state after it, with its result. */
function choose(s: GameState, label: RegExp): GameState {
  const view = getPending(s, spine);
  const i = view?.choices.findIndex((c) => c.enabled && label.test(c.label)) ?? -1;
  expect(i, `${view?.event ?? 'no card'}: ${String(label)}`).toBeGreaterThanOrEqual(0);
  return advance(s, { choice: i }, spine);
}

const theatre = [...RISING_THEATRE];
const MAPS: Record<string, Edit> = {
  'only Lykos': held('loc_lykos'),
  nothing: held(),
  everything: held(...theatre),
  'all but one': held(...theatre.slice(1)),
  freed: held(...FREED),
  'only Phobos': held('loc_phobos'),
  'Lykos, under siege': both(held('loc_lykos'), (d) => {
    d.world.conflicts.push({
      id: 'cfl_1_test',
      kind: 'war',
      attacker: 'fac_sovereign',
      defender: SONS,
      target: 'loc_lykos',
      startedTurn: d.turn,
      defenderLossStreak: 1,
      origin: d.world.rising?.origin ?? 'we_00000',
    });
  }),
  'every neighbour already attacked': both(held('loc_lykos'), (d) => {
    for (const target of marchTargets(d.world)) {
      d.world.conflicts.push({
        id: `cfl_1_test_${target}`,
        kind: 'war',
        attacker: SONS,
        defender: d.world.locations[target]?.controller ?? 'fac_sovereign',
        target,
        startedTurn: d.turn,
        defenderLossStreak: 0,
        origin: d.world.rising?.origin ?? 'we_00000',
      });
    }
  }),
  'nothing held, but a march still under way': both(held(), (d) => {
    d.world.conflicts.push({
      id: 'cfl_1_test',
      kind: 'war',
      attacker: SONS,
      defender: d.world.locations.loc_yorkton?.controller ?? 'fac_sovereign',
      target: 'loc_yorkton',
      startedTurn: d.turn,
      defenderLossStreak: 0,
      origin: d.world.rising?.origin ?? 'we_00000',
    });
  }),
  'no lanes': both(held('loc_lykos'), (d) => {
    d.world.lanes = [];
  }),
  'every house fallen': both(held('loc_lykos'), housesFallen),
  'no rising at all': both(held(), (d) => {
    delete d.world.rising;
  }),
  'the Sons gone': both(held(), (d) => {
    const f = d.world.factions.fac_sons;
    if (f) f.alive = false;
    delete d.world.rising;
  }),
};
const PEOPLE: Record<string, Edit> = {
  'everyone alive': () => undefined,
  'everyone dead': killAll,
  'served the Sons': (d) => {
    d.flags[PATRON_FLAG] = 'sons';
  },
  'the patron fallen': both(housesFallen),
};
const SIDES: readonly Side[] = ['rising', 'gold'];

describe('Act 4, beats 5 to 7: the act never stalls', () => {
  const cases = SIDES.flatMap((side) => Object.keys(MAPS).map((map) => [side, map] as const));

  it.each(cases)('%s, %s: every beat has a card at once, whoever is dead', (side, map) => {
    for (const player of [lykosRed, darrow]) {
      for (const [who, people] of Object.entries(PEOPLE)) {
        for (const beat of [5, 6, 7, 8]) {
          const s = atBeat(beat, side, MAPS[map], people, player);
          const card = open(s);
          expect(card.turn, `beat ${String(beat)}, ${who}`).toBe(s.turn);
          const no = beat === 8 ? '08' : `0${String(beat)}`;
          expect(card.pending?.event, who).toMatch(new RegExp(`^a4\\.(spine|darrow)\\.${no}_`));
        }
      }
    }
  });

  it.each(cases)('%s, %s: every choice that can be taken leads on to the last page', (side, map) => {
    for (const people of [PEOPLE['everyone alive'], PEOPLE['everyone dead']]) {
      const start = open(atBeat(5, side, MAPS[map], people));
      const walk = (s: GameState, first: number): void => {
        let at = s;
        for (let n = 0; at.status === 'playing'; n++) {
          if (n > 24) throw new Error(`no ending after ${at.pending?.event ?? '?'}`);
          const on = getPending(at, spine)?.choices.flatMap((c, i) => (c.enabled ? [i] : [])) ?? [];
          at = advance(at, { choice: on[(first + n) % on.length] ?? 0 }, spine);
        }
        const read = at.act === EPILOGUE_ACT;
        expect(at.flags[WAR_ENDING_FLAG] !== undefined).toBe(read);
        expect(at.flags[FATE_FLAG] !== undefined).toBe(read);
      };
      for (const first of [0, 1, 2, 3]) walk(start, first);
    }
  });

  it('chains to a card about what the Sons hold, from every map that offers the choice', () => {
    let chained = 0;
    for (const side of SIDES) {
      for (const map of Object.values(MAPS)) {
        const s = open(atBeat(7, side, map));
        for (const [i, c] of (getPending(s, spine)?.choices ?? []).entries()) {
          if (!c.enabled || !/^(Go no farther|Leave )/.test(c.label)) continue;
          const next = advance(s, { choice: i }, spine);
          expect(next.pending?.event).toMatch(/07_field_(hold|strike)$/);
          expect(next.pending?.place).toBeDefined();
          expect(next.turn).toBe(s.turn);
          expect(choose(next, /./).flags['a4.beat7']).toBe(true);
          chained++;
        }
      }
    }
    expect(chained).toBeGreaterThan(4);
  });
});

describe('beat 5, the offer', () => {
  it('rising: a house at war comes before one at peace, and one that has fallen never comes', () => {
    const peace = atBeat(5, 'rising');
    expect(cardOf(peace)).toBe('a4.spine.05_offer_f_telemanus');
    const war = produce(peace, (d) => {
      d.world.conflicts.push({
        id: 'cfl_1_test',
        kind: 'war',
        attacker: 'fac_augustus',
        defender: SONS,
        target: 'loc_lykos',
        startedTurn: d.turn,
        defenderLossStreak: 0,
        origin: 'we_00000',
      });
    });
    expect(cardOf(war)).toBe('a4.spine.05_offer_c_augustus_at_war');
    expect(cardOf(atBeat(5, 'rising', both(held('loc_lykos'), housesFallen)))).toBe('a4.spine.05_offer_z_legion');
  });

  it.each([
    ['fac_julii', 'g_julii'],
    ['fac_augustus', 'h_augustus'],
    ['fac_bellona', 'i_bellona'],
  ])('rising: %s offers when no house before it is left', (house, key) => {
    const s = atBeat(5, 'rising', both(held('loc_lykos'), housesFallen), (d) => {
      const f = d.world.factions[house as FacId];
      if (f) f.alive = true;
    });
    expect(cardOf(s)).toBe(`a4.spine.05_offer_${key}`);
  });

  it('rising: shaking hands moves soldiers on the map, ends the war with that house, and costs trust', () => {
    const s = open(atBeat(5, 'rising'));
    const next = produce(s, (d) => d);
    const after = choose(next, /^Shake hands on it$/);
    expect(after.flags[BARGAIN_FLAG]).toBe('struck');
    expect(after.flags[TRUST_FLAG]).toBe(1);
    const lines = after.chronicle.filter((e) => e.tags.includes('event:a4.spine.05_offer_f_telemanus'));
    expect(lines.some((e) => e.refs.includes('fac_telemanus') && e.deltas.some((x) => x.field === 'reserve'))).toBe(
      true,
    );
    expect(lines.some((e) => e.refs.includes(SONS) && e.deltas.some((x) => x.field === 'reserve'))).toBe(true);
  });

  it('rising, holding nothing: Lykos can be won back', () => {
    const s = open(atBeat(5, 'rising', held(), stat('might', true)));
    expect(s.pending?.event).toBe('a4.spine.05_offer_a_nothing_left');
    const after = choose(s, /^Send him away, and go back into Lykos/);
    expect(after.chronicle.some((e) => e.type === 'control_change' && e.refs.includes('loc_lykos'))).toBe(true);
    expect(after.flags['a4.beat5']).toBe(true);
  });

  it('only the Gold side can change sides, and only here', () => {
    const turning = [...act4Finale, ...darrowAct4].filter((d) =>
      JSON.stringify(d.choices).includes(`"${TURNED_FLAG}"`),
    );
    expect(turning.length).toBeGreaterThan(0);
    for (const d of turning) {
      expect(d.id).toMatch(/\.05_offer_/);
      expect(JSON.stringify(d.conditions)).toContain('"v":"gold"');
    }
  });

  it.each([
    ['with the company', /^Go over tonight/],
    ['alone', /^Go over alone/],
  ])('gold: going over %s tells the secret, costs the patron and moves to the rising side for good', (_, label) => {
    const before = open(atBeat(5, 'gold', held('loc_lykos'), stat('bearing', true)));
    expect(before.pending?.event).toBe('a4.spine.05_offer_g1_dancer');
    const s = choose(before, label);
    expect(s.flags[SIDE_FLAG]).toBe('rising');
    expect(s.flags[TURNED_FLAG]).toBe(true);
    expect(s.flags[UNMASKED_FLAG]).toBe(true);
    expect(s.flags[TRUST_FLAG]).toBe(3);
    expect(s.player?.exposure).toBe(0);
    expect(s.player?.reputation.fac_augustus).toBe((before.player?.reputation.fac_augustus ?? 0) + TURNED_REP);
    expect(s.player?.command).toBeLessThan(before.player?.command ?? 0);
    expect(s.pending?.event).toMatch(/^a4\.spine\.06_known_[a-y]_/);
  });

  it('gold: with Dancer dead a note asks, and saying no keeps the side and costs trust and morale', () => {
    const before = open(atBeat(5, 'gold', held('loc_lykos'), killTagged('sons-leader')));
    expect(before.pending?.event).toBe('a4.spine.05_offer_gz_note');
    const s = choose(before, /^Burn the note/);
    expect(s.flags[SIDE_FLAG]).toBe('gold');
    expect(s.flags[TRUST_FLAG]).toBe(1);
    expect(s.player?.morale).toBeLessThan(before.player?.morale ?? 0);
  });
});

describe('beat 6, the one you knew', () => {
  const FRIEND: NpcId = 'npc_roque';
  const friendly: Edit = (d) => {
    d.npcs[FRIEND]?.tags.push('a3-friend');
  };

  it('rising: the friend, then Mustang, then a classmate, then a stranger', () => {
    const s = open(atBeat(6, 'rising', undefined, friendly));
    expect(s.pending?.event).toBe('a4.spine.06_known_a_court_friend');
    expect(s.pending?.cast.friend).toBe(FRIEND);
    expect(cardOf(atBeat(6, 'rising'))).toBe('a4.spine.06_known_c_mustang');
    expect(cardOf(atBeat(6, 'rising', undefined, killTagged('mustang')))).toBe('a4.spine.06_known_d_classmate');
    expect(cardOf(atBeat(6, 'rising', undefined, killTagged('542nd-class')))).toBe('a4.spine.06_known_y_stranger');
  });

  it('rising: a friend who is secretly a Red or a Son does not lead a Gold army', () => {
    const s = atBeat(6, 'rising', undefined, (d) => {
      d.npcs.npc_sevro?.tags.push('a3-friend');
    });
    expect(cardOf(s)).toBe('a4.spine.06_known_c_mustang');
  });

  it('rising: whoever marched beside you in beat 2 is not across the field', () => {
    const s = atBeat(6, 'rising', undefined, (d) => {
      friendly(d);
      d.npcs[FRIEND]?.tags.push('a4-second');
    });
    expect(cardOf(s)).toBe('a4.spine.06_known_c_mustang');
  });

  it('rising: a friend from the Institute years comes after one from court', () => {
    const s = atBeat(6, 'rising', undefined, (d) => {
      d.npcs[FRIEND]?.tags.push('a2-friend');
    });
    expect(cardOf(s)).toBe('a4.spine.06_known_b_friend');
  });

  it('rising: a debt can be called in only if there is one', () => {
    const claim = (s: GameState) => getPending(s, spine)?.choices.find((c) => c.label.includes('what you are owed'));
    expect(claim(open(atBeat(6, 'rising', undefined, friendly)))?.enabled).toBe(false);
    const owed = atBeat(6, 'rising', undefined, (d) => {
      friendly(d);
      const n = d.npcs[FRIEND];
      if (n) n.memories = [{ kind: 'owed', turn: 3, event: 'a2.test', note: 'you did them a kindness' }];
    });
    expect(claim(open(owed))?.enabled).toBe(true);
    expect(getPending(open(owed), spine)?.text).toContain('owes you something');
  });

  it('gold: the beloved, the brother, the mother, then the clan, for either player', () => {
    const order = (player: PlayerDef, clan: string): void => {
      const dead: string[] = player === darrow ? ['wife', 'beloved'] : [];
      const next = (...t: string[]) => open(atBeat(6, 'gold', undefined, killTagged(...dead, ...t), player));
      if (player !== darrow) expect(next().pending?.event).toBe('a4.spine.06_known_g1_beloved');
      expect(next('beloved').pending?.event).toBe('a4.spine.06_known_g2_brother');
      expect(next('beloved', 'sibling').pending?.event).toBe('a4.spine.06_known_g3_mother');
      const last = next('beloved', 'sibling', 'parent');
      expect(last.pending?.event).toBe('a4.spine.06_known_gz_clan');
      expect(getPending(last, spine)?.text).toContain(clan);
    };
    order(lykosRed, 'Omicron');
    order(darrow, 'Lambda');
  });

  it('gold: the order kills them, and walking down can save them', () => {
    const s = open(atBeat(6, 'gold', undefined, stat('bearing', true)));
    const kin = tagged(s, 'beloved');
    expect(choose(s, /^Give the order/).npcs[kin]?.alive).toBe(false);
    const saved = choose(s, /^Walk down/);
    expect(saved.npcs[kin]?.memories?.map((m) => m.kind)).toContain('saved');
  });
});

describe('beat 7, the last field', () => {
  it('is read only after the world has fought over the order', () => {
    for (const side of SIDES) {
      const ordered = open(atBeat(7, side));
      expect(ordered.pending?.event).toMatch(/07_field/);
      const s = choose(ordered, /^Send /);
      expect(s.pending?.event).toMatch(/^a4\.spine\.08_read/);
      expect(s.turn - ordered.turn).toBeGreaterThanOrEqual(READ_FROM - BEAT_FROM.field);
    }
  });

  it('an order that comes late is still read a season afterwards at the soonest', () => {
    const late = open(
      atBeat(7, 'rising', undefined, (d) => {
        d.flags[ACT_STARTED_FLAG] = d.turn - READ_FROM - 5;
      }),
    );
    const s = choose(late, /^Send /);
    expect(s.pending?.event).toMatch(/08_read/);
    expect(s.turn).toBeGreaterThan(late.turn);
  });

  it('throwing everything in needs an army, and opens a march traced to the card', () => {
    const weak = open(
      atBeat(7, 'rising', undefined, (d) => {
        if (d.player) d.player.command = ALL_IN_COMMAND - 1;
      }),
    );
    expect(getPending(weak, spine)?.choices[0]?.enabled).toBe(false);
    const s = open(atBeat(7, 'rising'));
    const place = s.pending?.place;
    const after = choose(s, /^Throw everything/);
    expect(
      after.chronicle.some(
        (e) =>
          e.type === 'war_declared' &&
          e.tags.includes('event:a4.spine.07_field_a_march') &&
          place &&
          e.refs.includes(place),
      ),
    ).toBe(true);
  });

  const READINGS: [Side, string, LocId[], string, string[]][] = [
    ['rising', 'freed', [...FREED], 'a4.spine.08_read_b_freed', ['won']],
    ['rising', 'truce', ['loc_hellas'], 'a4.spine.08_read_c_truce', ['won']],
    ['rising', 'crushed', [], 'a4.spine.08_read_z_crushed', ['died', 'underground']],
    ['gold', 'freed', [...FREED], 'a4.spine.08_read_g1_freed', ['died', 'fled', 'unmasked']],
    ['gold', 'truce', ['loc_hellas'], 'a4.spine.08_read_g2_truce', ['signed']],
    ['gold', 'crushed', [], 'a4.spine.08_read_gz_crushed', ['won']],
  ];
  const STATUS: Record<string, string> = { died: 'dead', underground: 'quiet', unmasked: 'quiet' };

  it.each(READINGS)(
    '%s, %s: every choice settles the war, and records the map, the fate and the ending',
    (side, outcome, map, id, fates) => {
      const s = open(atBeat(8, side, held(...map)));
      expect(risingOutcome(s.world)).toBe(outcome);
      expect(s.pending?.event).toBe(id);
      const seen = new Set<unknown>();
      const view = getPending(s, spine);
      expect(view?.choices.length).toBeGreaterThanOrEqual(2);
      view?.choices.forEach((_, i) => {
        const end = advance(s, { choice: i }, spine);
        const fate = String(end.flags[FATE_FLAG]);
        seen.add(fate);
        expect(end.flags[WAR_ENDING_FLAG]).toBe(outcome);
        expect(end.status).toBe('playing');
        expect(end.act).toBe(EPILOGUE_ACT);
        expect(end.ending?.status).toBe(STATUS[fate] ?? 'won');
        expect(end.lastResult?.texts.at(-1)).toBe(end.ending?.text);
        // Stopping there gives the same ending, word for word; the dead have a page to read first.
        const stop = getPending(end, spine)?.choices.findIndex((c) => c.label === 'Let the story end here') ?? -1;
        expect(stop >= 0).toBe(fate !== 'died');
        if (stop >= 0) {
          const over = advance(end, { choice: stop }, spine);
          expect([over.status, over.lastResult?.endText]).toEqual([end.ending?.status, end.ending?.text]);
        }
        expect(end.player?.location === 'loc_luna').toBe(fate === 'fled');
        if (side === 'gold') expect(end.flags[UNMASKED_FLAG] === true).toBe(fate === 'unmasked');
      });
      expect([...seen].sort()).toEqual([...fates].sort());
    },
  );

  it('someone who came over is read a freed Mars of their own', () => {
    const s = atBeat(8, 'rising', held(...FREED), (d) => {
      d.flags[TURNED_FLAG] = true;
    });
    expect(cardOf(s)).toBe('a4.spine.08_read_a_freed_turned');
  });
});

describe('the Act 4 confrontation', () => {
  const accused = (side: Side, edit?: Edit): GameState => {
    const s = open(atBeat(5, side, undefined, both(killTagged('sons-leader'), edit ?? (() => undefined))));
    return produce(s, (d) => {
      if (d.player) d.player.exposure = CONFRONT_EXPOSURE;
    });
  };
  const keeper: Edit = (d) => {
    const n = d.npcs.npc_roque;
    if (!n) return;
    n.tags.push('a2-keeper');
    n.knowsSecret = true;
    n.opinionOfPlayer = KEEPER_SAFE_OPINION;
  };
  const noKeeper = killTagged('ares', 'a2-friend');

  it('comes on the Gold side at the top of exposure; passing leaves CONFRONT_RESET, failing ends it', () => {
    const s = choose(accused('gold', both(noKeeper, stat('bearing', true))), /^Burn the note/);
    expect(s.pending?.event).toBe('a4.spine.confront_z');
    const passed = choose(s, /^Ask which/);
    expect(passed.status).toBe('playing');
    expect(passed.player?.exposure).toBeGreaterThanOrEqual(CONFRONT_RESET);
    expect(passed.player?.exposure).toBeLessThan(CONFRONT_EXPOSURE);
    const failing = produce(s, stat('bearing', false));
    const failed = choose(failing, /^Ask which/);
    expect(failed.status).toBe('exposed');
    expect(failed.flags[FATE_FLAG]).toBeUndefined();
  });

  it('is open from the first season of the act', () => {
    const s = produce(open(atBeat(5, 'gold', undefined, noKeeper)), (d) => {
      if (d.player) d.player.exposure = CONFRONT_EXPOSURE;
      d.flags[ACT_STARTED_FLAG] = d.turn;
      for (const f of ['a4.beat1', 'a4.beat2', 'a4.beat3', 'a4.beat4']) Reflect.deleteProperty(d.flags, f);
    });
    expect(choose(s, /^Tell him no, and see/).pending?.event).toBe('a4.spine.confront_z');
  });

  it('a keeper can save you once', () => {
    const s = choose(accused('gold', both(noKeeper, keeper)), /^Burn the note/);
    expect(s.pending?.event).toBe('a4.spine.confront_a_keeper');
    expect(choose(s, /^Look at/).flags['a3.keeper_saved']).toBe(true);
    const spent = accused(
      'gold',
      both(noKeeper, keeper, (d) => {
        d.flags['a3.keeper_saved'] = true;
      }),
    );
    expect(choose(spent, /^Burn the note/).pending?.event).toBe('a4.spine.confront_z');
  });

  it('a friend from the Institute who knows can be the keeper', () => {
    const friend: Edit = (d) => {
      keeper(d);
      const n = d.npcs.npc_roque;
      if (n) n.tags = [...n.tags.filter((t) => t !== 'a2-keeper'), 'a2-friend'];
    };
    const s = choose(accused('gold', both(noKeeper, friend)), /^Burn the note/);
    expect(s.pending?.event).toBe('a4.spine.confront_c_friend');
  });

  it('never comes for a player the Society already knows', () => {
    const s = choose(accused('gold', noKeeper), /^Go over alone/);
    expect(s.pending?.event).toMatch(/06_known/);
  });

  it('has several wordings, since it can return', () => {
    for (const d of act4Finale.filter((e) => e.trigger === 'confrontation')) {
      expect((d.variants ?? []).filter((v) => v.when === undefined).length, d.id).toBeGreaterThanOrEqual(2);
    }
  });
});

describe('the finale’s cards', () => {
  const mine: readonly EventDef[] = [...act4Finale, ...darrowAct4];

  it('pass the lint with no errors or warnings, once the opening sets its flags', () => {
    // What opening.ts (ticket A4.2) hands over: both sides, beat 4, the rising, and the second from beat 2.
    const stub: EventDef = {
      id: 'a4.test.opening',
      act: 4,
      kind: 'ambient',
      title: 'Before',
      text: 'Before.',
      cast: { second: { optional: true } },
      choices: SIDES.map((v) => ({
        label: v,
        effects: [
          { k: 'flag', flag: SIDE_FLAG, v },
          { k: 'flag', flag: 'a4.beat1', v: true },
          { k: 'flag', flag: 'a4.beat4', v: true },
          { k: 'rising' },
          { k: 'npcTag', role: 'second', tag: 'a4-second' },
        ],
      })),
    };
    const world = lintWorldOf(
      newGame({ seed: 42, content: canonContent, player: lykosRed }),
      newGame({ seed: 42, content: canonContent, player: darrow, canon: true }),
    );
    const { errors, warnings } = lintEvents([...events, stub], world);
    expect([...errors, ...warnings].filter((m) => mine.some((d) => m.includes(d.id)))).toEqual([]);
  });

  it('are all in the game', () => {
    for (const d of mine) expect(reg[d.id], d.id).toBeDefined();
  });

  it('keep each text to a card’s length', () => {
    for (const d of mine) {
      for (const text of [d.text, ...(d.variants ?? []).map((v) => v.text)]) {
        const words = text.split(/\s+/).length;
        expect(words, `${d.id}: ${text}`).toBeGreaterThanOrEqual(40);
        expect(words, `${d.id}: ${text}`).toBeLessThanOrEqual(95);
      }
    }
  });
});
