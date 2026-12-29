// The Act 4 ambient pool (ticket A4.4, docs/ACT4_STORY.md): its three groups, which side each card belongs to, the rule
// that it never runs dry (two cards open every season on any map, and no card back word for word in fourteen), and
// how the choices are priced on each side. The worlds are real seed worlds moved into Act 4 by hand, since the cards
// that lead there are other tickets'.

import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { canonContent, darrow, lykosRed } from '../../src/content';
import { events } from '../../src/content/events';
import { act4Ambient } from '../../src/content/events/act4/ambient';
import { SIDE_FLAG, type Side } from '../../src/content/events/act4/shared';
import { advance, buildRegistry, getPending, lintEvents, lintWorldOf, newGame, startGame } from '../../src/sim';
import {
  ACT_STARTED_FLAG,
  PATRON_FLAG,
  RISING_GARRISON,
  RISING_THEATRE,
  TRUST_FLAG,
  TRUST_MAX,
} from '../../src/sim/constants';
import type { Effect, EventDef } from '../../src/sim/events/dsl';
import { applyEffects, newResolution } from '../../src/sim/events/effects';
import { RED_INSTINCT_TAG } from '../../src/sim/events/lint';
import { eligibleCast, eligibleOfKind } from '../../src/sim/events/select';
import { render } from '../../src/sim/events/template';
import type { EntityId, GameState, LocId, MemoryKind, Npc, WorldEventType } from '../../src/sim/types';

const SIDES: readonly Side[] = ['rising', 'gold'];
const SEASONS = 14;
const LEAST_OPEN = 2;
const reg = buildRegistry(act4Ambient);

const byId = (id: string): EventDef => {
  const d = act4Ambient.find((e) => e.id === id);
  if (!d) throw new Error(`no card ${id}`);
  return d;
};
const sideOf = (d: EventDef): Side | undefined =>
  SIDES.find((side) => d.conditions?.some((c) => c.k === 'flag' && c.flag === SIDE_FLAG && c.v === side));
const cardsOf = (side: Side): EventDef[] => act4Ambient.filter((d) => sideOf(d) === side);

const apply = (s: GameState, effects: Effect[]): GameState =>
  produce(s, (d) => {
    applyEffects(d, effects, { event: 'test.setup', cast: {} }, newResolution());
  });

/** The start of Act 4: Carved, with an army, the rising on, and nobody tagged by the spine. */
function begun(side: Side, seed = 42, player = lykosRed): GameState {
  const s = apply(newGame({ seed, content: canonContent, player }), [
    { k: 'carve', presentAs: 'gold' },
    { k: 'flag', flag: PATRON_FLAG, v: 'fac_augustus' },
    { k: 'flag', flag: TRUST_FLAG, v: 2 },
    { k: 'setAct', act: 4 },
    { k: 'flag', flag: SIDE_FLAG, v: side },
    { k: 'rising' },
    ...(side === 'rising' ? [{ k: 'unmask' } as const] : []),
    { k: 'move', to: side === 'rising' ? 'loc_lykos' : 'loc_agea' },
  ]);
  return steady(s);
}

/** The meters off their ends, so that a test is about the cards. */
const steady = (s: GameState): GameState =>
  produce(s, (d) => {
    if (!d.player) return;
    Object.assign(d.player, { health: 70, morale: 60, command: 50 });
    if (sideFlag(d) === 'gold') d.player.exposure = 60;
  });
const sideFlag = (s: GameState): unknown => s.flags[SIDE_FLAG];

/** The Sons hold exactly these places of the theatre; the throne has whatever they lost. No wars. */
const holding = (s: GameState, held: readonly LocId[]): GameState =>
  produce(s, (d) => {
    d.world.conflicts = [];
    for (const id of RISING_THEATRE) {
      const l = d.world.locations[id];
      if (!l) continue;
      if (held.includes(id)) Object.assign(l, { controller: 'fac_sons', garrison: RISING_GARRISON });
      else if (l.controller === 'fac_sons') l.controller = 'fac_sovereign';
    }
  });

/** Nobody left who has a name in the story: only the generated people live. */
const canonDead = (s: GameState): GameState =>
  produce(s, (d) => {
    for (const n of Object.values(d.npcs)) if (!n.tags.includes('filler')) n.alive = false;
  });

const MAPS: Readonly<Record<string, (s: GameState) => GameState>> = {
  'as it begins': (s) => s,
  'nothing held': (s) => holding(s, []),
  'everything held': (s) => holding(s, RISING_THEATRE),
  'only Lykos held': (s) => holding(s, ['loc_lykos']),
  'only the Institute held': (s) => holding(s, ['loc_institute']),
  'Lykos under attack': (s) =>
    apply(holding(s, ['loc_lykos']), [
      { k: 'war', op: 'start', attacker: 'fac_augustus', defender: 'fac_sons', target: 'loc_lykos' },
    ]),
  'every named person dead': canonDead,
  'the patron fallen': (s) =>
    produce(s, (d) => {
      const f = d.world.factions.fac_augustus;
      if (f) f.alive = false;
    }),
  'no patron': (s) => apply(s, [{ k: 'flag', flag: PATRON_FLAG, v: 'sons' }]),
  'the patron is the throne': (s) => apply(s, [{ k: 'flag', flag: PATRON_FLAG, v: 'fac_sovereign' }]),
};

const happen = (s: GameState, type: WorldEventType, refs: EntityId[]): GameState =>
  produce(s, (d) => {
    d.chronicle.push({
      id: `we_test_${type}`,
      turn: d.turn,
      type,
      scope: 'world',
      text: 'It happened.',
      refs,
      causes: [],
      deltas: [],
      tags: [],
    });
  });

const withNpc = (s: GameState, pick: (n: Npc) => boolean, change: (n: Npc) => void): GameState =>
  produce(s, (d) => {
    const n = Object.values(d.npcs)
      .sort((a, b) => (a.id < b.id ? -1 : 1))
      .find((x) => x.alive && pick(x));
    if (!n) throw new Error('nobody fits');
    change(n);
  });
const remembering = (s: GameState, kind: MemoryKind): GameState =>
  withNpc(
    s,
    (n) => n.color === 'red' && n.tags.includes('clan') && n.age >= 16 && !n.memories?.length,
    (n) => {
      n.memories = [{ kind, event: 'test', turn: 0, note: 'you were there' }];
    },
  );
const open = (s: GameState): string[] => eligibleOfKind(s, reg, 'ambient').map((c) => c.def.id);

/** Every effect a choice can have, roll branches included. */
const flat = (effects: readonly Effect[]): Effect[] =>
  effects.flatMap((e) => (e.k === 'roll' ? [e, ...flat(e.pass), ...flat(e.fail)] : [e]));
const meters = (effects: readonly Effect[], field: 'exposure' | 'command' | 'morale'): number[] =>
  flat(effects).flatMap((e) => (e.k === 'player' && e.field === field ? [e.d] : []));
const loses = (effects: readonly Effect[]): boolean =>
  flat(effects).some(
    (e) =>
      e.k === 'kill' ||
      (e.k === 'player' && e.field !== 'exposure' && e.d < 0) ||
      ((e.k === 'opinion' || e.k === 'bump') && e.d < 0),
  );
const choicesOf = (side: Side) =>
  cardsOf(side).flatMap((d) => d.choices.map((c) => ({ id: `${d.id}: ${c.label}`, c })));

describe('the Act 4 ambient pool', () => {
  it('has nine subjects on each side and seven that both sides see', () => {
    // _a/_b are fallbacks of one card; held/attack/lost and well/badly are the two halves of one subject.
    const subject = (id: string): string =>
      id.replace(/_(rising|gold|a|b)$/, '').replace(/_(held|attack|lost|well|badly)$/, '');
    const subjects = (prefix: string): Set<string> =>
      new Set(act4Ambient.filter((d) => d.id.startsWith(prefix)).map((d) => subject(d.id)));
    expect(subjects('a4.rising.').size).toBe(9);
    expect(subjects('a4.gold.').size).toBe(9);
    expect(subjects('a4.war.').size).toBe(7);
    for (const side of SIDES) {
      const own = act4Ambient.filter((d) => d.id.startsWith('a4.war.') && sideOf(d) === side);
      expect(new Set(own.map((d) => subject(d.id))), side).toEqual(subjects('a4.war.'));
    }
  });

  it('is Act 4 ambient, each card for one side, and has a second wording if it can come back', () => {
    for (const d of act4Ambient) {
      expect(d.act, d.id).toBe(4);
      expect(d.kind, d.id).toBe('ambient');
      expect(sideOf(d), d.id).toBeDefined();
      if (d.unique) continue;
      expect(d.cooldown ?? 0, d.id).toBeGreaterThanOrEqual(SEASONS / 2);
      expect(d.variants?.filter((v) => v.when === undefined).length ?? 0, d.id).toBeGreaterThanOrEqual(1);
    }
  });

  it('keeps every text to about 45-90 words', () => {
    for (const d of act4Ambient)
      for (const t of [d.text, ...(d.variants ?? []).map((v) => v.text)]) {
        const n = t.split(/\s+/).length;
        expect(n, `${d.id}: ${t}`).toBeGreaterThanOrEqual(45);
        expect(n, `${d.id}: ${t}`).toBeLessThanOrEqual(92);
      }
  });

  it('passes the content lint, with what the spine sets in place', () => {
    // SIDE_FLAG and 'a4-second' come from the opening (ticket A4.2): a stand-in sets them.
    const opening: EventDef = {
      id: 'a4.test.opening',
      act: 4,
      kind: 'ambient',
      cast: { who: { color: ['red'] } },
      title: 'Test',
      text: 'Test.',
      choices: SIDES.map((v) => ({
        label: v,
        effects: [
          { k: 'flag', flag: SIDE_FLAG, v },
          { k: 'npcTag', role: 'who', tag: 'a4-second' },
          { k: 'npcTag', role: 'who', tag: 'a4-rival' },
        ],
      })),
    };
    const world = lintWorldOf(newGame({ seed: 42, content: canonContent, player: lykosRed }));
    const { errors, warnings } = lintEvents([...events, opening], world);
    const own = new Set(act4Ambient.map((d) => d.id));
    const mine = (line: string): boolean => own.has(line.split(/[\s:]/)[0] ?? '');
    expect(errors.filter(mine)).toEqual([]);
    expect(warnings.filter(mine)).toEqual([]);
  });

  it('is shut outside Act 4, and each side is shut to the other', () => {
    const act3 = apply(begun('gold'), [{ k: 'setAct', act: 3 }]);
    expect(open(act3)).toEqual([]);
    for (const side of SIDES) for (const id of open(begun(side))) expect(sideOf(byId(id)), id).toBe(side);
  });
});

describe('it never runs dry', () => {
  describe.each(SIDES)('on the %s side', (side) => {
    it.each(Object.keys(MAPS))('%s: two cards open every season, none word for word again', (name) => {
      const map = MAPS[name];
      if (!map) throw new Error('no such map');
      for (const seed of [1, 7, 42]) {
        // The map is put back each season, so it stays as extreme as it began.
        const hold = (s: GameState): GameState => steady(map({ ...s, pending: null, seasonCards: 0 }));
        let s = hold(begun(side, seed));
        const seen = new Set<string>();
        for (let i = 0; i < SEASONS; i++) {
          expect(open(s).length, `seed ${String(seed)}, season ${String(i)}`).toBeGreaterThanOrEqual(LEAST_OPEN);
          s = startGame(s, reg);
          const view = getPending(s, reg);
          if (!view) throw new Error('no card');
          const words = `${view.event}: ${view.text}`;
          expect(seen.has(words), words).toBe(false);
          seen.add(words);
          const enabled = view.choices.flatMap((c, n) => (c.enabled ? [n] : []));
          expect(enabled.length, view.event).toBeGreaterThanOrEqual(2);
          const { turn, eventHistory: shown } = s;
          s = advance(s, { choice: enabled[(seed + i * 5) % enabled.length] ?? 0 }, reg);
          expect(s.status, view.event).toBe('playing');
          expect(s.turn, view.event).toBe(turn + 1);
          // The engine has drawn a card for the new season from the map as it ran on. Forget it: the map changes first.
          s = hold({ ...s, eventHistory: shown });
        }
      }
    });
  });
});

describe('cards that answer the world', () => {
  it('news from the front is about the place that was fought over', () => {
    const rising = holding(begun('rising'), ['loc_lykos']);
    expect(open(rising).filter((id) => id.includes('.front_'))).toEqual([]);
    // The player is at Lykos, and nobody brings them news of the place they are in.
    expect(open(happen(rising, 'battle', ['loc_lykos']))).not.toContain('a4.war.front_held_rising');
    const two = holding(begun('rising'), ['loc_lykos', 'loc_yorkton']);
    expect(open(happen(two, 'battle', ['loc_yorkton']))).toContain('a4.war.front_held_rising');
    expect(open(happen(rising, 'battle', ['loc_yorkton']))).toContain('a4.war.front_attack_rising');
    const gold = holding(begun('gold'), ['loc_lykos']);
    expect(open(gold)).not.toContain('a4.war.front_held_gold');
    expect(open(happen(gold, 'battle', ['loc_yorkton']))).toContain('a4.war.front_held_gold');
    expect(open(happen(gold, 'control_change', ['loc_lykos']))).toContain('a4.war.front_lost_gold');
  });

  it('a house that falls is news on both sides', () => {
    for (const side of SIDES) {
      const id = `a4.war.house_falls_${side}`;
      expect(open(begun(side))).not.toContain(id);
      expect(open(happen(begun(side), 'house_fall', []))).toContain(id);
    }
  });

  it('winter only comes in winter, and the miners’ first one only once', () => {
    for (const side of SIDES)
      for (let turn = 40; turn < 48; turn++) {
        const s = produce(begun(side), (d) => {
          d.turn = turn;
          d.flags[ACT_STARTED_FLAG] = 40;
        });
        const winter = side === 'rising' ? turn === 43 : turn % 4 === 3;
        expect(open(s).includes(`a4.war.winter_${side}`), String(turn)).toBe(winter);
      }
  });

  it('bread is for a town: never the Institute', () => {
    expect(open(holding(begun('rising'), ['loc_institute']))).not.toContain('a4.rising.bread');
    expect(open(holding(begun('rising'), ['loc_yorkton']))).toContain('a4.rising.bread');
  });

  it('the truce for the wounded needs a war with the Sons', () => {
    const quiet = holding(begun('gold'), ['loc_lykos']);
    expect(open(quiet)).not.toContain('a4.gold.truce_wounded');
    const war = apply(quiet, [
      { k: 'war', op: 'start', attacker: 'fac_augustus', defender: 'fac_sons', target: 'loc_lykos' },
    ]);
    expect(open(war)).toContain('a4.gold.truce_wounded');
  });

  it('the spy hunt has a version for when there is no second', () => {
    const none = begun('gold');
    expect(open(none)).toContain('a4.gold.spy_hunt_b');
    expect(open(none)).not.toContain('a4.gold.spy_hunt_a');
    const some = withNpc(
      none,
      (n) => n.color === 'gray',
      (n) => n.tags.push('a4-second'),
    );
    expect(open(some)).toContain('a4.gold.spy_hunt_a');
    expect(open(some)).not.toContain('a4.gold.spy_hunt_b');
  });

  it('the man with the files comes once, second or no second', () => {
    const shown = apply(begun('gold'), [{ k: 'flag', flag: 'a4.files', v: true }]);
    expect(open(shown).filter((id) => id.includes('spy_hunt'))).toEqual([]);
    for (const id of ['a4.gold.spy_hunt_a', 'a4.gold.spy_hunt_b'])
      for (const c of byId(id).choices) expect(JSON.stringify(c.effects), id).toContain('a4.files');
  });

  it('somebody remembers you, well or badly', () => {
    for (const side of SIDES) {
      expect(open(begun(side)).filter((id) => id.includes('remembered'))).toEqual([]);
      expect(open(remembering(begun(side), 'saved'))).toContain(`a4.war.remembered_well_${side}`);
      expect(open(remembering(begun(side), 'betrayed'))).toContain(`a4.war.remembered_badly_${side}`);
    }
  });

  it('nobody plays the same scene twice', () => {
    for (const [side, id, role] of [
      ['rising', 'a4.rising.gray_joins', 'prisoner'],
      ['rising', 'a4.rising.hero_liar', 'hero'],
      ['gold', 'a4.gold.gray_wont_fire', 'soldier'],
    ] as const) {
      const s = holding(begun(side), ['loc_lykos']);
      const cast = eligibleCast(s, byId(id));
      const who = cast?.[role];
      if (!cast || !who) throw new Error(`${id} has nobody`);
      for (const c of byId(id).choices) {
        const after = produce(s, (d) => {
          applyEffects(d, c.effects, { event: id, cast, place: 'loc_yorkton' }, newResolution());
        });
        const n = after.npcs[who];
        const tags = byId(id).cast?.[role]?.notTags ?? [];
        expect(!n?.alive || n.tags.some((t) => tags.includes(t)), `${id}: ${c.label}`).toBe(true);
      }
    }
  });
});

describe('what the choices cost', () => {
  it('the rising side never reads or changes exposure', () => {
    for (const d of cardsOf('rising')) expect(JSON.stringify(d), d.id).not.toContain('exposure');
  });

  it('on the rising side command always comes back at a price', () => {
    const gains = choicesOf('rising').filter(({ c }) => meters(c.effects, 'command').some((d) => d >= 6));
    expect(gains.length).toBeGreaterThanOrEqual(12);
    const sure = gains.filter(({ c }) => !c.effects.some((e) => e.k === 'roll'));
    for (const { id, c } of sure) expect(loses(c.effects), id).toBe(true);
  });

  it('winning coldly costs the Sons’ trust, on both sides', () => {
    for (const side of SIDES) {
      const bumps = choicesOf(side).flatMap(({ c }) => flat(c.effects).filter((e) => e.k === 'bump'));
      for (const b of bumps) expect(b).toMatchObject({ flag: TRUST_FLAG, min: 0, max: TRUST_MAX });
      expect(bumps.filter((b) => b.d < 0).length, side).toBeGreaterThanOrEqual(7);
      expect(bumps.filter((b) => b.d > 0).length, side).toBeGreaterThanOrEqual(7);
    }
  });

  it('on the Gold side a third to a little over half of the choices can lower exposure', () => {
    const all = choicesOf('gold');
    const lower = all.filter(({ c }) => meters(c.effects, 'exposure').some((d) => d < 0));
    expect(lower.length / all.length).toBeGreaterThanOrEqual(1 / 3);
    expect(lower.length / all.length).toBeLessThanOrEqual(0.55);
    // For certain, it costs something else.
    for (const { id, c } of lower) if (!c.effects.some((e) => e.k === 'roll')) expect(loses(c.effects), id).toBe(true);
    for (const d of cardsOf('gold')) {
      const ways = d.choices.filter((c) => meters(c.effects, 'exposure').some((x) => x < 0));
      expect(ways.length, d.id).toBeGreaterThanOrEqual(1);
      expect(ways.length, d.id).toBeLessThanOrEqual(d.choices.length);
    }
  });

  it('the Red showing through raises exposure, and is worth something', () => {
    const red = choicesOf('gold').filter(({ c }) => c.tags?.includes(RED_INSTINCT_TAG));
    expect(red.length).toBeGreaterThanOrEqual(10);
    for (const { id, c } of red) {
      const [d = 0] = meters(c.effects, 'exposure');
      expect(d, id).toBeGreaterThanOrEqual(5);
      expect(d, id).toBeLessThanOrEqual(10);
      expect(
        meters(c.effects, 'morale').some((m) => m > 0),
        id,
      ).toBe(true);
    }
  });

  it('keeps every roll between dc 10 and 15', () => {
    for (const d of act4Ambient)
      for (const e of d.choices.flatMap((c) => flat(c.effects)))
        if (e.k === 'roll') {
          expect(e.dc, d.id).toBeGreaterThanOrEqual(10);
          expect(e.dc, d.id).toBeLessThanOrEqual(15);
        }
  });
});

describe('every card can be read and played', () => {
  /** A map and a past in which every card of the side can come. */
  const rich = (side: Side, player = lykosRed): GameState => {
    let s = holding(begun(side, 42, player), ['loc_lykos', 'loc_yorkton']);
    s = apply(s, [{ k: 'war', op: 'start', attacker: 'fac_sovereign', defender: 'fac_sons', target: 'loc_lykos' }]);
    s = remembering(remembering(s, 'saved'), 'betrayed');
    s = produce(s, (d) => {
      d.turn = 43;
      d.flags[ACT_STARTED_FLAG] = 40;
    });
    s = happen(happen(s, 'house_fall', []), 'control_change', ['loc_lykos']);
    return happen(s, 'battle', [...RISING_THEATRE]);
  };

  it.each([
    ['the Red', lykosRed],
    ['Darrow', darrow],
  ] as const)('as %s', (_, player) => {
    for (const side of SIDES)
      for (const def of cardsOf(side)) {
        let s = rich(side, player);
        if (def.id === 'a4.gold.spy_hunt_a')
          s = withNpc(
            s,
            (n) => n.color === 'gray',
            (n) => n.tags.push('a4-second'),
          );
        const one = buildRegistry([def]);
        const shown = startGame(s, one);
        const view = getPending(shown, one);
        expect(view?.event, def.id).toBe(def.id);
        if (!shown.pending) throw new Error('no card');
        const { cast, place } = shown.pending;
        const ctx = { event: def.id, cast, ...(place === undefined ? {} : { place }) };
        for (const text of [
          def.text,
          ...(def.variants ?? []).map((v) => v.text),
          ...def.choices.flatMap((c) => [
            c.label,
            c.resultText ?? '',
            ...flat(c.effects).flatMap((e) => (e.k === 'roll' ? [e.passText ?? '', e.failText ?? ''] : [])),
          ]),
        ])
          expect(render(text, shown, cast, place), def.id).not.toMatch(/[{}]|undefined/);
        for (const c of def.choices) {
          expect(
            c.resultText !== undefined || c.effects.some((e) => e.k === 'roll'),
            `${def.id}: ${c.label} says nothing`,
          ).toBe(true);
          expect(() => {
            produce(shown, (d) => {
              applyEffects(d, c.effects, ctx, newResolution());
            });
          }, def.id).not.toThrow();
        }
      }
  });
});
