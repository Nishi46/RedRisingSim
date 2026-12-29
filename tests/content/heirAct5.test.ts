// The heir's years after the war (ticket E.3, docs/EPILOGUE_STORY.md), from the hand-made wars of
// tests/fixtures/heirWar.ts: every way the war can end for them leads through all six beats to a last page, whoever is
// left alive, and no card says anything that isn't so.

import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import {
  BUILT_FLAG,
  DIED,
  DOOR_FLAG,
  DOOR_TAG,
  HOME_FLAG,
  KIN_FLAG,
  STORY_ENDS,
  TOLD_FLAG,
  beatFlag,
} from '../../src/content/events/act5/shared';
import { READ_FROM } from '../../src/content/events/act4/finale';
import type { Side } from '../../src/content/events/act4/shared';
import { heirAct4 } from '../../src/content/events/heir/act4';
import { CROSSED_TAG, HEIR_ENDING_FLAG } from '../../src/content/events/heir/act4Shared';
import { heirAct5 } from '../../src/content/events/heir/act5';
import { forPlayer } from '../../src/content/events/playing';
import { advance, buildRegistry, getPending, startGame } from '../../src/sim';
import {
  EPILOGUE_ACT,
  FAMILY_PAID_TAG,
  FAMILY_RENOUNCED_TAG,
  FATE_FLAG,
  HEIR_NPC,
  RISING_FREED_KEYS,
  RISING_THEATRE,
  TREASON_FLAG,
  WAR_ENDING_FLAG,
} from '../../src/sim/constants';
import type { EventDef } from '../../src/sim/events/dsl';
import type { FlagValue, GameState, LocId, NpcId } from '../../src/sim/types';
import { NURSE_ID, PARENT_ID, SIBLING_ID, warOf } from '../fixtures/heirWar';

type Edit = (d: GameState) => void;
const LONG = 120_000;
const spine = buildRegistry(
  forPlayer(
    HEIR_NPC,
    [...heirAct4, ...heirAct5].filter((d) => d.kind === 'spine'),
  ),
);
const OUTCOMES = {
  freed: [...RISING_FREED_KEYS, 'loc_lykos', 'loc_yorkton'],
  truce: ['loc_lykos'],
  crushed: [],
} as const satisfies Record<string, readonly LocId[]>;
type Outcome = keyof typeof OUTCOMES;
const SIDES: readonly Side[] = ['rising', 'gold'];

const kin =
  (id: NpcId, alive: boolean, ...tags: string[]): Edit =>
  (d) => {
    const n = d.npcs[id];
    if (!n) throw new Error(`no ${id}`);
    n.alive = alive;
    n.tags = [...n.tags.filter((t) => t !== FAMILY_PAID_TAG && t !== FAMILY_RENOUNCED_TAG), ...tags];
  };
const all =
  (...edits: Edit[]): Edit =>
  (d) => {
    for (const e of edits) e(d);
  };
/** Everybody at home, and then fewer and fewer of them. */
const HOMES: Record<string, Edit> = {
  all: all(kin(PARENT_ID, true), kin(SIBLING_ID, true), kin(NURSE_ID, true)),
  crossed: all(kin(PARENT_ID, true), kin(SIBLING_ID, true, CROSSED_TAG), kin(NURSE_ID, false)),
  sworn: all(
    kin(PARENT_ID, true, FAMILY_RENOUNCED_TAG),
    kin(SIBLING_ID, true, FAMILY_RENOUNCED_TAG),
    kin(NURSE_ID, true, FAMILY_PAID_TAG),
  ),
  sibling: all(kin(PARENT_ID, false), kin(SIBLING_ID, true, FAMILY_PAID_TAG), kin(NURSE_ID, false)),
  nurse: all(kin(PARENT_ID, false), kin(SIBLING_ID, false), kin(NURSE_ID, true)),
  none: all(kin(PARENT_ID, false), kin(SIBLING_ID, false), kin(NURSE_ID, false)),
  nobody: (d) => {
    // Not a soul in the world but the player.
    for (const n of Object.values(d.npcs)) if (n.id !== HEIR_NPC && n.id !== d.player?.npc) n.alive = false;
  },
};

/** The reading of the map, as the war has left it. */
const reading = (side: Side, outcome: Outcome, home: Edit, guilty = true): GameState =>
  startGame(
    warOf(8, side, { guilty, withSons: false, match: 'promised' }, (d) => {
      d.turn += READ_FROM;
      for (let b = 1; b <= 7; b++) d.flags[`a4.beat${String(b)}`] = true;
      d.flags['h4.paid'] = 2;
      d.flags['h4.sibling'] = 'spared';
      for (const id of RISING_THEATRE) {
        const l = d.world.locations[id];
        if (!l) continue;
        if ((OUTCOMES[outcome] as readonly LocId[]).includes(id)) l.controller = 'fac_sons';
        else if (l.controller === 'fac_sons') l.controller = 'fac_sovereign';
      }
      d.world.conflicts = [];
      home(d);
    }),
    spine,
  );

interface Played {
  cards: string[];
  texts: string[];
  end: GameState;
}
/** Plays to the end, taking `pick` at each beat, never the early ending. */
function play(from: GameState, pick: (beat: number, open: number[]) => number): Played {
  const cards: string[] = [];
  const texts: string[] = [];
  let s = from;
  while (s.status === 'playing' && cards.length < 12) {
    const view = getPending(s, spine);
    if (!view) throw new Error('no card');
    cards.push(view.event);
    texts.push(view.text);
    const open = view.choices.flatMap((c, i) => (c.enabled && c.label !== STORY_ENDS ? [i] : []));
    const choice = open[pick(cards.length, open) % open.length] ?? 0;
    s = advance(s, { choice }, spine);
    texts.push(...(s.lastResult?.texts ?? []), s.lastResult?.endText ?? '');
  }
  return { cards, texts, end: s };
}
const beatsOf = (cards: readonly string[]): number[] => cards.map((id) => Number(/^h5\.spine\.0(\d)_/.exec(id)?.[1]));

describe('every way the war can end', () => {
  for (const side of SIDES)
    for (const outcome of Object.keys(OUTCOMES) as Outcome[])
      it(
        `leads through all the years to a last page: ${side}, ${outcome}`,
        () => {
          for (const [home, edit] of Object.entries(HOMES)) {
            const s = reading(side, outcome, edit);
            const n = getPending(s, spine)?.choices.length ?? 0;
            for (let c = 0; c < n; c++) {
              const after = advance(s, { choice: c }, spine);
              const where = `${home}: ${String(after.flags[HEIR_ENDING_FLAG])}`;
              expect(after.act, where).toBe(EPILOGUE_ACT);
              const died = after.flags[FATE_FLAG] === 'died';
              for (let way = 0; way < 3; way++) {
                const { cards, texts, end } = play(after, (beat) => way + (way === 2 ? beat : 0));
                expect(end.status, where).toBe(after.ending?.status);
                expect(beatsOf(cards), where).toEqual(died ? [0] : [1, 2, 3, 4, 5, 6]);
                for (const t of texts) expect(t, where).not.toMatch(/[{}]|undefined/);
                // Only a door with nobody left in the world to come to it falls to the last version.
                expect(
                  cards.filter((id) => id.endsWith('_z')),
                  where,
                ).toEqual(cards.filter((id) => id === 'h5.spine.02_z' && ['nobody', 'none'].includes(home)));
              }
            }
          }
        },
        LONG,
      );

  it(
    'has a loyal heir, who never did anything against the Society, to an end as well',
    () => {
      for (const outcome of Object.keys(OUTCOMES) as Outcome[]) {
        const s = reading('gold', outcome, HOMES.all as Edit, false);
        (getPending(s, spine)?.choices ?? []).forEach((_, choice) => {
          const after = advance(s, { choice }, spine);
          const loyal = after.flags[TREASON_FLAG] !== true;
          const { texts, end } = play(after, () => 0);
          expect(end.status).not.toBe('playing');
          if (loyal) expect(texts.join(' ')).not.toMatch(/treason|traitor|what you hid|your secret|the Sons/i);
        });
      }
    },
    LONG,
  );
});

describe('the bridge', () => {
  const first = heirAct5.filter((d) => /\.01_/.test(d.id));
  it('ends with the ending the war gave, word for word', () => {
    expect(first.length).toBeGreaterThan(8);
    for (const d of first) {
      expect(d.choices.at(-1), d.id).toEqual({ label: STORY_ENDS, effects: [{ k: 'close' }] });
      expect(d.choices.filter((c) => c.label === STORY_ENDS)).toHaveLength(1);
    }
    const after = advance(reading('gold', 'truce', HOMES.all as Edit), { choice: 0 }, spine);
    const last = (getPending(after, spine)?.choices.length ?? 0) - 1;
    expect(advance(after, { choice: last }, spine).lastResult?.endText).toBe(after.ending?.text);
  });

  it('never lets anybody walk out who is not free to', () => {
    for (const id of ['h5.spine.01_c_tally', 'h5.spine.01_j_guard'])
      expect(JSON.stringify(first.find((d) => d.id === id)?.choices), id).not.toContain('"away"');
  });

  it('moves you only to a town that is as the card says', () => {
    for (const side of SIDES)
      for (const outcome of Object.keys(OUTCOMES) as Outcome[])
        for (const home of ['all', 'crossed', 'none']) {
          const s = reading(side, outcome, HOMES[home] as Edit);
          (getPending(s, spine)?.choices ?? []).forEach((_, c) => {
            const after = advance(s, { choice: c }, spine);
            if (after.flags[FATE_FLAG] === 'died') return;
            (getPending(after, spine)?.choices ?? []).slice(0, -1).forEach((_c, choice) => {
              const next = advance(after, { choice }, spine);
              if (next.player?.location === after.player?.location) return;
              // Nine years in the tally office are at Lykos, by sentence of the Reds who hold it.
              const sentenced = after.flags[FATE_FLAG] === 'unmasked';
              const to = sentenced ? 'loc_lykos' : 'loc_agea';
              expect(next.player?.location).toBe(to);
              expect(after.world.locations[to]?.controller === 'fac_sons').toBe(sentenced || side === 'rising');
            });
          });
        }
  });
});

describe('whoever is not free to go, or to be named', () => {
  it('is never put down by name on a form while they are in hiding', () => {
    const s = produce(advance(reading('rising', 'crushed', HOMES.sibling as Edit), { choice: 2 }, spine), (d) => {
      for (let b = 1; b <= 3; b++) d.flags[beatFlag(b)] = true;
      d.flags[DOOR_FLAG] = 'open';
      d.turn += 40;
      d.pending = null;
    });
    const v = getPending(startGame(s, spine), spine);
    expect(v?.event).toBe('h5.spine.04_d_form');
    expect(v?.text).toContain('a relation');
  });

  it('is on the upper floor to the last page, if they were taken home under guard', () => {
    const after = advance(reading('rising', 'truce', HOMES.sibling as Edit), { choice: 2 }, spine);
    expect(after.flags[HEIR_ENDING_FLAG]).toBe('house');
    const { cards, texts } = play(after, () => 0);
    expect(cards[0]).toBe('h5.spine.01_j_guard');
    expect(cards[2]).toBe('h5.spine.03_d_in_the_wash');
    expect(texts.join(' ')).toContain('gave up guarding the stairs');
    expect(texts.join(' ')).not.toMatch(/town meeting|in the road/);
  });
});

describe('nine years at Lykos', () => {
  it('are not walked out of: whoever is left comes to the tally office', () => {
    for (const [home, card] of [
      ['all', 'h5.spine.04_b_bench'],
      ['nurse', 'h5.spine.04_c_sleeve'],
    ] as const) {
      const after = advance(reading('gold', 'freed', HOMES[home] as Edit), { choice: 1 }, spine);
      expect(after.flags[FATE_FLAG]).toBe('unmasked');
      const { cards, texts } = play(after, () => 0);
      expect(cards[3]).toBe(card);
      expect(texts.join(' ')).toMatch(/takes a number|across from the tally office/);
      expect(texts.join(' ')).toContain('The nine were up in the spring');
    }
  });
});

describe('who comes', () => {
  const door = (side: Side, outcome: Outcome, home: Edit, choice: number, edit?: Edit): GameState => {
    const read = advance(reading(side, outcome, home), { choice }, spine);
    const s = edit ? produce(read, edit) : read;
    return advance(s, { choice: 0 }, spine);
  };
  const id = (s: GameState): string => s.pending?.event ?? '';

  it('is the sibling who crossed, the one who did not, or the one who stood beside you', () => {
    expect(id(door('rising', 'truce', HOMES.crossed as Edit, 1))).toBe('h5.spine.02_a_crossed');
    expect(id(door('rising', 'truce', HOMES.all as Edit, 1))).toBe('h5.spine.02_b_across');
    expect(id(door('gold', 'truce', HOMES.all as Edit, 0))).toBe('h5.spine.02_c_beside');
  });

  it('is the match, when there is no sibling, and they keep the tag', () => {
    const s = door('gold', 'truce', HOMES.none as Edit, 0);
    expect(id(s)).toBe('h5.spine.02_d_match');
    const who = s.pending?.cast.match;
    const next = advance(s, { choice: 0 }, spine);
    expect(who && next.npcs[who]?.tags).toContain(DOOR_TAG);
    expect(next.flags[DOOR_FLAG]).toBe('settled');
  });

  it('is else whoever remembers you, by what they remember', () => {
    const remembering =
      (kind: 'saved' | 'betrayed' | 'witnessed'): Edit =>
      (d) => {
        for (const n of Object.values(d.npcs)) {
          delete n.memories;
          n.tags = n.tags.filter((t) => t !== 'h3-match');
        }
        const n = Object.values(d.npcs).find((x) => x.alive && x.tags.includes('filler') && x.tags.includes('clan'));
        if (n) n.memories = [{ kind, turn: 1, event: 't.x', note: 'you did a thing' }];
      };
    const at = (k: 'saved' | 'betrayed' | 'witnessed'): string =>
      id(door('gold', 'truce', HOMES.none as Edit, 0, remembering(k)));
    expect(at('saved')).toBe('h5.spine.02_e_owed');
    expect(at('betrayed')).toBe('h5.spine.02_f_wronged');
    expect(at('witnessed')).toBe('h5.spine.02_g_saw');
  });
});

describe('the last page', () => {
  const pageOf = (flags: Record<string, FlagValue>, side: Side = 'gold'): string => {
    const after = advance(reading(side, 'truce', HOMES.all as Edit), { choice: 0 }, spine);
    const s = produce(after, (d) => {
      for (let b = 1; b <= 5; b++) d.flags[beatFlag(b)] = true;
      d.turn += 40;
      Object.assign(d.flags, flags);
      d.pending = null;
    });
    const v = getPending(startGame(s, spine), spine);
    expect(v?.event).toMatch(/^h5\.spine\.06_[abc]_/);
    return v?.text ?? '';
  };
  const ANSWERS = {
    [HOME_FLAG]: 'post',
    [DOOR_FLAG]: 'settled',
    [BUILT_FLAG]: 'school',
    [KIN_FLAG]: 'none',
    [TOLD_FLAG]: 'true',
  };

  it('is made of every answer you gave', () => {
    const base = pageOf(ANSWERS);
    for (const [f, others] of Object.entries({
      [HOME_FLAG]: ['trade', 'away'],
      [DOOR_FLAG]: ['open', 'nobody'],
      [BUILT_FLAG]: ['names', 'machine', 'bread'],
      [KIN_FLAG]: ['kept', 'apart'],
      [TOLD_FLAG]: ['kind', 'other'],
    }))
      for (const v of others) expect(pageOf({ ...ANSWERS, [f]: v }), `${f} ${v}`).not.toBe(base);
  });

  it('only closes the game, with words of its own', () => {
    for (const d of heirAct5.filter((x) => /\.0[06]_/.test(x.id)))
      for (const c of d.choices) {
        expect(c.effects, d.id).toHaveLength(1);
        expect(c.effects[0], d.id).toMatchObject({ k: 'close' });
        expect((c.effects[0] as { text?: string }).text, d.id).toBeTruthy();
      }
  });
});

describe('the cards themselves', () => {
  const words = (t: string): number => t.split(/\s+/).length;
  const own = heirAct5.filter((d) => !d.id.endsWith('_z'));
  const texts = (d: EventDef): string[] => [d.text, ...(d.variants ?? []).map((v) => v.text)];
  const results = (d: EventDef): string[] =>
    d.choices.flatMap((c) => [
      ...(c.resultText ? [c.resultText] : []),
      ...c.effects.flatMap((e) => (e.k === 'close' && e.text ? [e.text] : [])),
    ]);

  it('are beats of Act 5, each seen once, and the dead have a page of their own', () => {
    for (const d of own) {
      expect(d).toMatchObject({ act: EPILOGUE_ACT, kind: 'spine', unique: true });
      expect(d.id).toMatch(/^h5\.spine\.0[0-6]_[a-n]_[a-z_]+$/);
      if (d.id.includes('.00_')) expect(d.conditions, d.id).toContainEqual(DIED);
    }
  });

  it('keep to 95 words, with short results and curly apostrophes', () => {
    for (const d of own) {
      for (const t of texts(d)) expect(words(t), `${d.id}: ${t}`).toBeLessThanOrEqual(95);
      for (const t of results(d)) {
        expect(words(t), `${d.id}: ${t}`).toBeGreaterThanOrEqual(15);
        expect(words(t), `${d.id}: ${t}`).toBeLessThanOrEqual(45);
      }
      for (const t of [...texts(d), ...results(d), ...d.choices.map((c) => c.label)])
        expect(t, d.id).not.toMatch(/\w'\w/);
    }
  });

  it('change nothing but flags, opinions, tags, and where you are', () => {
    const allowed = new Set(['flag', 'opinion', 'npcTag', 'move', 'close', 'chronicle', 'remember']);
    for (const d of own) for (const c of d.choices) for (const e of c.effects) expect(allowed, d.id).toContain(e.k);
  });

  it('never say what Darrow is, and cast nobody by name', () => {
    for (const d of own) {
      expect(JSON.stringify(d), d.id).not.toMatch(/Darrow|npc_darrow/);
      for (const r of Object.values(d.cast ?? {})) expect(r.npc, d.id).toBeUndefined();
    }
  });

  it('read every answer in a later card', () => {
    const conditions = (beat: number): string =>
      JSON.stringify(
        own
          .filter((d) => Number(/\.0(\d)_/.exec(d.id)?.[1]) > beat)
          .map((d) => [d.conditions, d.variants?.map((v) => v.when)]),
      );
    [HOME_FLAG, DOOR_FLAG, BUILT_FLAG, KIN_FLAG, TOLD_FLAG].forEach((f, i) => {
      expect(conditions(i + 1), f).toContain(`"${f}"`);
    });
    expect(conditions(0)).toContain(WAR_ENDING_FLAG);
  });
});
