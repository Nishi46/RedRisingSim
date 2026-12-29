// The heir's Act 4 (ticket G.6, docs/GOLD_STORY.md), from the hand-made states of tests/fixtures/heirWar.ts: the beats
// come in order whatever the acts before handed over, no beat is ever without a card, every ending can be reached, and
// nobody but the heir sees any of it.

import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { darrow, heir, lykosRed } from '../../src/content';
import { events } from '../../src/content/events';
import { READ_FROM } from '../../src/content/events/act4/finale';
import { ENDS_STORY_TAG } from '../../src/content/events/act4/opening';
import { BEAT_FROM, SIDE_FLAG, TURNED_FLAG, WAR_ENDING_FLAG, type Side } from '../../src/content/events/act4/shared';
import { heirAct4 } from '../../src/content/events/heir/act4';
import { heirAct5 } from '../../src/content/events/heir/act5';
import { heirAct4Ambient } from '../../src/content/events/heir/act4Ambient';
import { CROSSED_TAG, HEIR_ENDING_FLAG, HEIR_SIBLING_FLAG } from '../../src/content/events/heir/act4Shared';
import { MATCH_TAG, NURSE_GONE, PRICE_FLAG } from '../../src/content/events/heir/shared';
import { forPlayer } from '../../src/content/events/playing';
import { advance, buildRegistry, getPending, startGame } from '../../src/sim';
import {
  CONFRONT_EXPOSURE,
  FAMILY_ANSWERED_FLAG,
  FAMILY_PAID_TAG,
  FAMILY_RENOUNCED_TAG,
  FATE_FLAG,
  HEIR_NPC,
  RISING_FREED_KEYS,
  RISING_THEATRE,
  TREASON_FLAG,
} from '../../src/sim/constants';
import type { Condition, Effect, EventDef } from '../../src/sim/events/dsl';
import type { GameState, LocId, NpcId } from '../../src/sim/types';
import { NURSE_ID, PARENT_ID, SIBLING_ID, warOf, type Handover } from '../fixtures/heirWar';

type Edit = (d: GameState) => void;
const SIDES: readonly Side[] = ['rising', 'gold'];
const reg = buildRegistry(events);
/** Only the spine's own cards, so that a beat's card is the only thing that can come. */
const spine = buildRegistry(
  forPlayer(
    HEIR_NPC,
    [...heirAct4, ...heirAct5].filter((d) => d.kind === 'spine'),
  ),
);
const byId = new Map(heirAct4.map((d) => [d.id, d]));
const cardOf = (id: string): EventDef => {
  const d = byId.get(id);
  if (!d) throw new Error(`no card ${id}`);
  return d;
};

const FREED: readonly LocId[] = [...RISING_FREED_KEYS, 'loc_lykos', 'loc_yorkton'];
const held =
  (...places: LocId[]): Edit =>
  (d) => {
    for (const id of RISING_THEATRE) {
      const l = d.world.locations[id];
      if (!l) continue;
      if (places.includes(id)) l.controller = 'fac_sons';
      else if (l.controller === 'fac_sons') l.controller = 'fac_sovereign';
    }
    d.world.conflicts = [];
  };
const SEASON = [
  0,
  0,
  BEAT_FROM.march,
  BEAT_FROM.mask,
  BEAT_FROM.cost,
  BEAT_FROM.offer,
  BEAT_FROM.known,
  BEAT_FROM.field,
  READ_FROM,
];
const atBeat =
  (beat: number, map: Edit, edit?: Edit): Edit =>
  (d) => {
    d.turn += SEASON[beat] ?? 0;
    for (let b = 1; b < beat; b++) d.flags[`a4.beat${String(b)}`] = true;
    d.flags['h4.paid'] = 2;
    map(d);
    edit?.(d);
  };
const drawn = (s: GameState): string => startGame(s, spine).pending?.event ?? 'none';
/** Whoever the houses have not hurt, unless a test says so: the bridge has already made them pay. */
const kin =
  (id: NpcId, alive: boolean, tag?: string): Edit =>
  (d) => {
    const n = d.npcs[id];
    if (!n) throw new Error(`no ${id}`);
    n.alive = alive;
    n.tags = n.tags.filter((t) => t !== FAMILY_PAID_TAG && t !== FAMILY_RENOUNCED_TAG);
    if (tag) n.tags.push(tag);
  };
const all =
  (...edits: Edit[]): Edit =>
  (d) => {
    for (const e of edits) e(d);
  };
const ALONE = all(kin(PARENT_ID, false), kin(SIBLING_ID, false), kin(NURSE_ID, false));
const DEAD: Partial<Handover> = { parent: 'dead', sibling: 'dead', nurse: 'dead', match: null };

function* effectsOf(effects: readonly Effect[]): Generator<Effect> {
  for (const e of effects) {
    yield e;
    if (e.k === 'roll') {
      yield* effectsOf(e.pass);
      yield* effectsOf(e.fail);
    }
  }
}
const random = (seed: number): (() => number) => {
  let a = seed * 7919 + 13;
  return () => {
    a = (a * 48271) % 2147483647;
    return a / 2147483647;
  };
};
const beatOf = (id: string): number | null => {
  const m = /^h4\.spine\.0(\d)_(?!p\d)/.exec(id);
  return m ? Number(m[1]) : null;
};

/** Three hundred a side were played by script for the balance; these are for the order of things. */
const WARS = 16;
const WARS_MS = 60_000;

describe('every war', () => {
  for (const side of SIDES)
    it(
      `plays its beats in order on the ${side} side, to an end, whoever is left alive`,
      () => {
        const read = new Set<unknown>();
        for (let seed = 1; seed <= WARS; seed++) {
          const over = seed % 5 === 0 ? DEAD : {};
          let s = startGame(warOf(seed, side, over), reg);
          const roll = random(seed);
          const beats: number[] = [];
          let changes = 0;
          for (let i = 0; i < 200 && s.status === 'playing'; i++) {
            const id = s.pending?.event ?? '';
            expect(id).not.toMatch(/^a4\.spine/);
            const beat = beatOf(id);
            if (beat !== null && beat !== beats.at(-1)) beats.push(beat);
            const open = (getPending(s, reg)?.choices ?? []).flatMap((c, n) =>
              c.enabled && c.label !== 'Let the story end here' ? [n] : [],
            );
            expect(open.length, id).toBeGreaterThan(0);
            const was = s.flags[SIDE_FLAG];
            s = advance(s, { choice: open[Math.floor(roll() * open.length)] ?? 0 }, reg);
            if (s.flags[SIDE_FLAG] !== was) changes++;
          }
          expect(s.status, String(seed)).not.toBe('playing');
          expect(beats, String(seed)).toEqual([1, 2, 3, 4, 5, 6, 7, 8].slice(0, beats.length));
          expect(changes).toBeLessThanOrEqual(1);
          expect(changes === 1).toBe(s.flags[TURNED_FLAG] === true);
          if (s.flags[WAR_ENDING_FLAG] !== undefined) {
            read.add(s.flags[HEIR_ENDING_FLAG]);
            expect(['last', 'free', 'servant', 'traitor', 'house']).toContain(s.flags[HEIR_ENDING_FLAG]);
            expect(s.flags[FATE_FLAG]).toBeDefined();
          }
        }
        expect(read.size).toBeGreaterThanOrEqual(3);
      },
      WARS_MS,
    );
});

describe('a beat always has a card', () => {
  const maps: Record<string, Edit> = { nothing: held(), lykos: held('loc_lykos'), freed: held(...FREED) };
  for (const side of SIDES)
    it(`on the ${side} side, with nobody left and any map`, () => {
      for (const [name, map] of Object.entries(maps))
        for (let beat = 1; beat <= 8; beat++) {
          const s = warOf(3, side, DEAD, atBeat(beat, map, ALONE));
          expect(drawn(s), `${name}, beat ${String(beat)}`).toMatch(new RegExp(`^h4\\.spine\\.0${String(beat)}_`));
        }
    });

  it('and the last card of each beat needs nobody', () => {
    for (const id of [
      '01_morning_z',
      '01_morning_g3',
      '02_march_z',
      '02_hold_z',
      '03_orders_z',
      '03_sign_z',
      '04_cost_z',
      '04_gas_z',
      '05_offer_z_legion',
      '05_offer_gz_hem',
      '06_known_y_stranger',
      '06_known_gz_orders',
      '07_field_z_nothing_held',
      '07_field_gz_tunnels',
      '08_read_z_2',
      '08_read_gz_crushed_3_alone',
    ])
      expect(
        Object.values(cardOf(`h4.spine.${id}`).cast ?? {}).every((r) => r.optional),
        id,
      ).toBe(true);
  });
});

describe('what the family paid', () => {
  it(
    'comes by letter after the Strike, about somebody it really happened to, and no more than twice',
    () => {
      const FATE: Record<string, (s: GameState) => boolean> = {
        p1: (s) => s.npcs[PARENT_ID]?.alive === false,
        p2: (s) => s.npcs[SIBLING_ID]?.alive === false,
        p3: (s) => s.npcs[NURSE_ID]?.alive === false,
        p4: (s) => s.npcs[PARENT_ID]?.tags.includes(FAMILY_RENOUNCED_TAG) === true,
        p5: (s) => s.npcs[PARENT_ID]?.tags.includes(FAMILY_PAID_TAG) === true,
      };
      const seen = new Set<string>();
      for (let seed = 1; seed <= 40; seed++) {
        let s = startGame(
          warOf(seed, 'rising', { parent: 'alive', sibling: 'alive', nurse: 'alive', regard: 0 }),
          spine,
        );
        let letters = 0;
        for (let i = 0; i < 5; i++) {
          const key = /01_(p\d)/.exec(s.pending?.event ?? '')?.[1];
          if (key) {
            letters++;
            seen.add(key);
            expect(FATE[key]?.(s), `${String(seed)} ${key}`).toBe(true);
          }
          s = advance(s, { choice: 0 }, spine);
        }
        expect(letters).toBeLessThanOrEqual(2);
      }
      expect([...seen].sort()).toEqual(['p1', 'p2', 'p3', 'p4', 'p5']);
    },
    WARS_MS,
  );
});

describe('beat 5', () => {
  it('asks a loyal heir too, and never asks twice', () => {
    const s = warOf(4, 'gold', { guilty: false, withSons: false, nurse: 'alive' }, atBeat(5, held('loc_lykos')));
    expect(drawn(s)).toBe('h4.spine.05_offer_g0_nurse');
    const after = produce(s, (d) => {
      d.flags['a4.beat5'] = true;
      d.turn += 2;
    });
    expect(drawn(after)).toMatch(/^h4\.spine\.06_/);
  });

  it('falls from the nurse to the cellar, to Dancer, to a note', () => {
    const gone: Partial<Handover> = { nurse: 'dead' };
    const dancerDead: Edit = (d) => {
      for (const n of Object.values(d.npcs)) if (n.tags.includes('sons-leader')) n.alive = false;
    };
    const cellar: Edit = (d) => {
      const red = Object.values(d.npcs).find((n) => n.alive && n.color === 'red' && n.tags.includes('clan'));
      red?.tags.push('h1-cellar');
    };
    const lykos = held('loc_lykos');
    expect(drawn(warOf(4, 'gold', gone, atBeat(5, lykos, cellar)))).toBe('h4.spine.05_offer_g1_cellar');
    expect(drawn(warOf(4, 'gold', gone, atBeat(5, lykos)))).toBe('h4.spine.05_offer_g2_dancer');
    expect(drawn(warOf(4, 'gold', gone, atBeat(5, lykos, dancerDead)))).toBe('h4.spine.05_offer_gz_hem');
  });

  it('makes the family pay for going over, and for nothing else on the Gold side', () => {
    const s = startGame(warOf(4, 'gold', { nurse: 'alive' }, atBeat(5, held('loc_lykos'))), spine);
    const took = (choice: number): GameState => advance(s, { choice }, spine);
    expect(took(0).flags[FAMILY_ANSWERED_FLAG]).toBeUndefined();
    for (const over of [1, 2]) {
      const t = took(over);
      expect(t.flags[FAMILY_ANSWERED_FLAG]).toBe(true);
      expect(t.flags[SIDE_FLAG]).toBe('rising');
      expect(t.flags[TREASON_FLAG]).toBe(true);
    }
  });
});

describe('beat 6', () => {
  const lykos = held('loc_lykos');
  const six = (over: Partial<Handover>, ...edits: Edit[]): GameState =>
    warOf(6, 'rising', { sibling: 'alive', ...over }, atBeat(6, lykos, all(...edits)));

  it('is your sibling across the field, as the houses have left them', () => {
    const at = (tag?: string): string => drawn(six({}, kin(SIBLING_ID, true, tag)));
    expect(at(FAMILY_PAID_TAG)).toBe('h4.spine.06_known_a_sibling_1_paid');
    expect(at(FAMILY_RENOUNCED_TAG)).toBe('h4.spine.06_known_a_sibling_2_renounced');
    expect(at()).toBe('h4.spine.06_known_a_sibling_3');
  });

  it('lets them cross only if they doubt, or you once stopped their hand', () => {
    const canCross = (over: Partial<Handover>): boolean | undefined =>
      getPending(startGame(six(over, kin(SIBLING_ID, true)), spine), spine)?.choices[0]?.enabled;
    expect(canCross({ doubt: 3, price: 'let' })).toBe(true);
    expect(canCross({ doubt: 0, price: 'stopped' })).toBe(true);
    expect(canCross({ doubt: 1, price: 'let' })).toBe(false);
    expect(canCross({ doubt: 0, price: 'signed' })).toBe(false);
  });

  it('is said differently for what you said at the car, and at the price', () => {
    const says = (over: Partial<Handover>, edit: Edit = () => undefined): string =>
      getPending(startGame(six(over, kin(SIBLING_ID, true), edit), spine), spine)?.text ?? '';
    const texts = [
      says({ car: 'doubt', price: 'let' }),
      says({ car: 'duty', price: 'let' }),
      says({ car: 'truth', price: 'signed' }),
      says({ car: 'truth', price: 'let' }),
      says({ car: 'truth', price: 'let' }, (d) => {
        d.flags[TURNED_FLAG] = true;
      }),
    ];
    expect(new Set(texts).size).toBe(texts.length);
  });

  it('is your match, or the friend of the party, when there is no sibling', () => {
    const dead = kin(SIBLING_ID, false);
    const friend: Edit = (d) => {
      const n = Object.values(d.npcs).find(
        (x) =>
          x.alive && x.color === 'gold' && !x.tags.some((t) => ['carved', 'half-red', 'secret-member'].includes(t)),
      );
      n?.tags.push('h1-friend');
    };
    expect(drawn(six({ match: 'married' }, dead))).toBe('h4.spine.06_known_b_match');
    expect(drawn(six({ match: null }, dead, friend))).toBe('h4.spine.06_known_c_birthday');
  });

  it('on the Gold side is the nurse, then a name you took off a list, then the one who heard about the rain', () => {
    const red =
      (tag: string): Edit =>
      (d) => {
        const n = Object.values(d.npcs).find((x) => x.alive && x.color === 'red' && x.tags.includes('clan'));
        n?.tags.push(tag);
      };
    const gold = (over: Partial<Handover>, edit: Edit = () => undefined): string =>
      drawn(warOf(6, 'gold', over, atBeat(6, lykos, edit)));
    expect(gold({ nurse: 'alive' })).toBe('h4.spine.06_known_g1_nurse');
    expect(gold({ nurse: 'hostage' }, red('h1-listed'))).toBe('h4.spine.06_known_g2_listed');
    expect(gold({ nurse: 'dead' }, red('h1-told'))).toBe('h4.spine.06_known_g3_told');
    expect(gold({ nurse: 'dead' })).toBe('h4.spine.06_known_gz_orders');
    expect(gold({ nurse: 'alive' }, (d) => void (d.flags[NURSE_GONE] = true))).toBe('h4.spine.06_known_gz_orders');
  });
});

describe('the endings', () => {
  const lookup = (side: Side, map: Edit, edit: Edit): { id: string; ends: unknown[] } => {
    const s = startGame(
      warOf(8, side, { parent: 'alive', sibling: 'alive', guilty: true }, atBeat(8, map, edit)),
      spine,
    );
    const ends = (getPending(s, spine)?.choices ?? []).map(
      (_, choice) => advance(s, { choice }, spine).flags[HEIR_ENDING_FLAG],
    );
    return { id: s.pending?.event ?? '', ends };
  };
  const HOME = all(kin(PARENT_ID, true), kin(SIBLING_ID, true));

  it('can each be reached, on both sides and over all three maps', () => {
    const truce = held('loc_lykos');
    const freed = held(...FREED);
    const crushed = held();
    const table = (side: Side, map: Edit): string[] => [
      ...new Set([...lookup(side, map, HOME).ends, ...lookup(side, map, ALONE).ends].map(String)),
    ];
    expect(table('rising', freed).sort()).toEqual(['free', 'last', 'servant', 'traitor']);
    expect(table('rising', truce).sort()).toEqual(['free', 'house', 'last', 'traitor']);
    expect(table('rising', crushed).sort()).toEqual(['free', 'last', 'traitor']);
    expect(table('gold', freed).sort()).toEqual(['free', 'house', 'last', 'servant']);
    expect(table('gold', truce).sort()).toEqual(['house', 'last', 'servant', 'traitor']);
    expect(table('gold', crushed).sort()).toEqual(['house', 'last', 'servant', 'traitor']);
  });

  it('are the last of your name only when nobody of your blood is living', () => {
    for (const side of SIDES)
      for (const map of [held(), held('loc_lykos'), held(...FREED)])
        for (const edit of [HOME, all(kin(PARENT_ID, false), kin(SIBLING_ID, true)), ALONE]) {
          const { ends } = lookup(side, map, edit);
          expect(ends.includes('last')).toBe(edit === ALONE);
          if (edit === ALONE) expect(ends).not.toContain('house');
        }
  });

  it('send nobody home to a sibling who is already with them, or has sworn them away', () => {
    const crossed = all(kin(PARENT_ID, false), kin(SIBLING_ID, true, CROSSED_TAG));
    const sworn = all(kin(PARENT_ID, false), kin(SIBLING_ID, true, FAMILY_RENOUNCED_TAG));
    expect(lookup('rising', held('loc_lykos'), crossed).id).toBe('h4.spine.08_read_b_4_estranged');
    expect(lookup('rising', held('loc_lykos'), sworn).id).toBe('h4.spine.08_read_b_4_estranged');
    expect(lookup('rising', held(...FREED), crossed).id).toBe('h4.spine.08_read_a_1_crossed');
  });

  it('can be had early, in the heir’s own words', () => {
    const early = [...heirAct4].filter((d) => d.choices.some((c) => c.tags?.includes(ENDS_STORY_TAG)));
    expect(early.map((d) => d.id).sort()).toEqual([
      'h4.spine.01_morning_a_books',
      'h4.spine.01_morning_g1_knife',
      'h4.spine.01_morning_g2_sibling',
      'h4.spine.01_morning_g3',
      'h4.spine.01_morning_z',
    ]);
  });
});

describe('the laced tent', () => {
  // The card comes when a scene ends with exposure at the top: the first morning's third choice.
  const tent = (guilty: boolean): GameState => {
    const kinAlive = { parent: 'alive', sibling: 'alive', nurse: 'alive' } as const;
    const morning = startGame(warOf(9, 'gold', { guilty, ...kinAlive }), reg);
    return advance(
      produce(morning, (d) => {
        if (d.player) d.player.exposure = CONFRONT_EXPOSURE;
      }),
      { choice: 2 },
      reg,
    );
  };

  it('spares the family of an heir who owns up', () => {
    const s = tent(true);
    expect(s.pending?.event).toBe('h4.spine.confront_a_guilty');
    const end = advance(s, { choice: 3 }, reg);
    expect(end.status).toBe('exposed');
    for (const id of [PARENT_ID, SIBLING_ID, NURSE_ID]) {
      expect(end.npcs[id]?.alive).toBe(true);
      expect(end.npcs[id]?.tags).not.toContain(FAMILY_PAID_TAG);
    }
  });

  it('lets a parent die for it', () => {
    const after = advance(tent(true), { choice: 2 }, reg);
    expect(after.status).toBe('playing');
    expect(after.npcs[PARENT_ID]?.alive).toBe(false);
    expect(after.npcs[SIBLING_ID]?.alive).toBe(true);
  });

  it('has something to say to an heir who has done nothing', () => {
    expect(tent(false).pending?.event).toBe('h4.spine.confront_b_soft');
  });
});

describe('the cards themselves', () => {
  const texts = (d: EventDef): string[] => [d.text, ...(d.variants ?? []).map((v) => v.text)];

  it('keep to 95 words, and give a repeatable card a second wording', () => {
    for (const d of heirAct4) {
      for (const t of texts(d)) expect(t.split(/\s+/).length, `${d.id}: ${t}`).toBeLessThanOrEqual(95);
      if (d.cooldown) expect(d.variants?.length ?? 0, d.id).toBeGreaterThan(0);
    }
  });

  it('raise exposure only by treason, by conscience, by a chance gone wrong, or for an heir with a secret', () => {
    const guilty = (cs: readonly Condition[] = []): boolean =>
      cs.some((c) => c.k === 'flag' && c.flag === TREASON_FLAG);
    for (const d of heirAct4Ambient)
      for (const c of d.choices)
        for (const e of effectsOf(c.effects))
          if (e.k === 'player' && e.field === 'exposure' && e.d > 0)
            expect(
              guilty(d.conditions) || guilty(c.requires) || c.tags?.some((t) => ['treason', 'conscience'].includes(t)),
              `${d.id}: ${c.label}`,
            ).toBe(true);
  });

  it('never say what Darrow is, and never cast him by what he is', () => {
    for (const d of heirAct4) {
      expect(JSON.stringify(d), d.id).not.toMatch(/Darrow|npc_darrow/);
      for (const [role, r] of Object.entries(d.cast ?? {})) expect(r.npc, `${d.id} ${role}`).toBeUndefined();
    }
  });

  it('are seen by the heir alone', () => {
    const ids = new Set(heirAct4.map((d) => d.id));
    for (const d of events.filter((x) => ids.has(x.id)))
      expect(d.conditions).toContainEqual({ k: 'playing', npc: HEIR_NPC });
    for (const player of [lykosRed, darrow]) {
      const s = startGame(warOf(2, 'gold', {}, undefined, player), reg);
      expect(s.pending?.event).toMatch(/^a4\./);
    }
    expect(startGame(warOf(2, 'gold', {}, undefined, heir), reg).pending?.event).toMatch(/^h4\./);
  });

  it('read what Act 3 hands over', () => {
    const read = JSON.stringify(heirAct4);
    for (const name of [
      PRICE_FLAG,
      MATCH_TAG,
      HEIR_SIBLING_FLAG,
      FAMILY_ANSWERED_FLAG,
      'h2.found_did',
      'h1.sibling_doubt',
    ])
      expect(read).toContain(name);
  });
});
