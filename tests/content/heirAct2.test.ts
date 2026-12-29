// The heir's Act 2, the Institute (ticket G.4, docs/GOLD_STORY.md): the car arrives at the gate, seven beats in the
// seasons of the Red's act, a card for each of them whoever is dead, the rule for treason and exposure, what is handed
// to Act 3, and the ways it can end. Act 3 isn't this file's business, so a card of its own stands in for it.

import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { canonContent, darrow, heir, lykosRed } from '../../src/content';
import { events } from '../../src/content/events';
import { BEAT_FROM, PLACEMENT_REP } from '../../src/content/events/act2/spine';
import { heirAct1Spine } from '../../src/content/events/heir/act1Spine';
import { heirAct2 } from '../../src/content/events/heir/act2';
import { heirAct2Ambient } from '../../src/content/events/heir/act2Ambient';
import { heirAct2Memory } from '../../src/content/events/heir/act2Memory';
import { heirAct2Spine } from '../../src/content/events/heir/act2Spine';
import { heirAct2World } from '../../src/content/events/heir/act2World';
import { FOUND_DID_FLAG, FOUND_FLAG, SONS_FLAG } from '../../src/content/events/heir/shared';
import {
  advance,
  buildRegistry,
  getPending,
  newGame,
  startGame,
  type EventDef,
  type FlagValue,
  type GameState,
  type NpcId,
  type PendingView,
} from '../../src/sim';
import {
  ACT_STARTED_FLAG,
  CONFRONT_EXPOSURE,
  CONFRONT_RESET,
  DARROW_CLASS_FLAG,
  FAMILY_ANSWERED_FLAG,
  TREASON_FLAG,
} from '../../src/sim/constants';
import { eligibleOfKind } from '../../src/sim/events/select';

const act3Card: EventDef = {
  id: 'test.act3',
  act: 3,
  kind: 'ambient',
  weight: 1,
  cooldown: 0,
  title: 'Act 3',
  text: 'Act 3.',
  choices: [
    { label: 'One', effects: [] },
    { label: 'Two', effects: [] },
  ],
};
const spineReg = buildRegistry([...heirAct1Spine, ...heirAct2Spine, act3Card]);
const fullReg = buildRegistry([...events, act3Card]);
type Registry = typeof spineReg;

const SLOW = 60_000;
const MAX_CARDS = 150;
const PARENT: NpcId = 'npc_heir_parent';
const SIBLING: NpcId = 'npc_heir_sibling';
const NURSE: NpcId = 'npc_heir_nurse';
const TITUS: NpcId = 'npc_titus';
const JULIAN: NpcId = 'npc_julian';

type Mutate = (d: GameState) => void;
const player = (d: GameState) => {
  if (!d.player) throw new Error('no player');
  return d.player;
};
const kill = (d: GameState, ...ids: NpcId[]): void => {
  for (const id of ids) {
    const npc = d.npcs[id];
    if (!npc) throw new Error(`no ${id}`);
    npc.alive = false;
  }
};

/** At the gate, as the car leaves you. */
function atGate(seed: number, ...mutate: Mutate[]): GameState {
  return produce(newGame({ seed, content: canonContent, player: heir }), (d) => {
    d.act = 2;
    d.turn = 12;
    d.flags[ACT_STARTED_FLAG] = 12;
    for (let b = 1; b <= 6; b++) d.flags[`h1.beat${String(b)}`] = true;
    Object.assign(player(d), { morale: 45, health: 90 });
    for (const m of mutate) m(d);
  });
}
const flags =
  (f: Record<string, FlagValue>): Mutate =>
  (d) =>
    void Object.assign(d.flags, f);
const guilty = flags({ [TREASON_FLAG]: true });

type Policy = (view: PendingView, n: number) => number;
const enabled = (view: PendingView): number[] => view.choices.flatMap((c, i) => (c.enabled ? [i] : []));
/** Steps through the choices, a different way for every k. */
const mixed =
  (k: number): Policy =>
  (view, n) => {
    const can = enabled(view);
    return can[(k * 7 + n * 3 + Math.floor(n / 5)) % can.length] ?? 0;
  };

function playOut(start: GameState, policy: Policy, reg: Registry, healthy = false) {
  let state = startGame(start, reg);
  const shown: { event: string; season: number }[] = [];
  for (let n = 0; n < MAX_CARDS && state.status === 'playing' && state.act === 2; n++) {
    const view = getPending(state, reg);
    if (!view) throw new Error('no card waiting');
    shown.push({ event: view.event, season: state.turn - Number(state.flags[ACT_STARTED_FLAG]) });
    state = advance(state, { choice: policy(view, n) }, reg);
    if (healthy) state = produce(state, (d) => void Object.assign(player(d), { health: 80, morale: 60, exposure: 20 }));
  }
  return { state, shown };
}
function choose(state: GameState, label: RegExp, reg: Registry = spineReg): GameState {
  const started = state.pending === null ? startGame(state, reg) : state;
  const view = getPending(started, reg);
  const i = view?.choices.findIndex((c) => c.enabled && label.test(c.label)) ?? -1;
  expect(i, `${String(view?.event)} has no open choice ${String(label)}`).toBeGreaterThanOrEqual(0);
  return advance(started, { choice: i }, reg);
}
const drawn = (s: GameState): string | undefined => startGame(s, spineReg).pending?.event;
const beatOf = (id: string): number => Number(/^h2\.spine\.0(\d)_/.exec(id)?.[1] ?? NaN);

/** In the class, sorted, with `done` beats behind you. */
function inClass(done: number, turn: number, ...mutate: Mutate[]): GameState {
  let s = choose(atGate(42), /^Keep nothing/);
  s = choose(s, /^Say that you won’t/);
  s = choose(s, /^Go back for one/);
  return produce(s, (d) => {
    d.pending = null;
    // The next beat was shown already, in passing: it is still to come.
    d.eventHistory = Object.fromEntries(Object.entries(d.eventHistory).filter(([id]) => !(beatOf(id) > 2)));
    Object.assign(player(d), { health: 80, morale: 60 });
    d.turn = 12 + turn;
    for (let b = 1; b <= done; b++) d.flags[`a2.beat${String(b)}`] = true;
    for (const m of mutate) m(d);
  });
}

describe('from the car to Placement', () => {
  it('the car leads to the gate, in the same season or the next', () => {
    const car = produce(newGame({ seed: 42, content: canonContent, player: heir }), (d) => {
      d.turn = 12;
      for (let b = 1; b <= 5; b++) d.flags[`h1.beat${String(b)}`] = true;
      kill(d, PARENT, SIBLING, NURSE);
      d.flags[TREASON_FLAG] = true;
      player(d).exposure = CONFRONT_EXPOSURE - 1;
    });
    for (const i of [0, 1]) {
      const started = startGame(car, spineReg);
      expect(started.pending?.event).toBe('h1.spine.06_z_car');
      const up = advance(started, { choice: i }, spineReg);
      expect(up).toMatchObject({ act: 2, status: 'playing' });
      expect(up.lastResult?.texts.join('')).not.toBe('');
      // What they say of you in Agea stays there: nobody is confronted between the car and the gate.
      expect(up.pending?.event).toMatch(/^h2\.spine\.01_arrival_/);
    }
  });

  it('the seven beats come in order, never before the Red’s seasons, and end the act', { timeout: SLOW }, () => {
    const from = [0, ...Object.values(BEAT_FROM)];
    for (let seed = 1; seed <= 24; seed++) {
      const { state, shown } = playOut(atGate(seed, ...(seed % 2 ? [guilty] : [])), mixed(seed), spineReg, true);
      const beats = shown.filter((s) => !s.event.includes('confrontation'));
      expect(beatOf(beats[0]?.event ?? '')).toBe(1);
      beats.forEach((s, i) => {
        const beat = beatOf(s.event);
        const prev = i === 0 ? 1 : beatOf(beats[i - 1]?.event ?? '');
        expect(beat === prev || beat === prev + 1, `${s.event} after beat ${String(prev)}`).toBe(true);
        expect(s.season, s.event).toBeGreaterThanOrEqual(from[beat] ?? 0);
      });
      expect(state, `seed ${String(seed)}`).toMatchObject({ act: 3, status: 'playing' });
      for (let b = 1; b <= 6; b++) expect(state.flags[`a2.beat${String(b)}`]).toBe(true);
      expect(state.flags['a2.placed']).toBeDefined();
      expect(['titus', 'none']).toContain(state.flags[FOUND_FLAG]);
      if (state.flags[FOUND_FLAG] === 'none') expect(state.flags[FOUND_DID_FLAG]).toBeUndefined();
      else expect(['kept', 'used', 'given']).toContain(state.flags[FOUND_DID_FLAG]);
    }
  });

  it('is deterministic with every card in the deck', { timeout: SLOW }, () => {
    const once = playOut(atGate(7, guilty), mixed(3), fullReg);
    expect(playOut(atGate(7, guilty), mixed(3), fullReg)).toEqual(once);
  });

  it('a loyal heir gets through without a secret, and is never accused', { timeout: SLOW }, () => {
    // Reports Titus, and otherwise takes the first thing on offer that isn't treason.
    const sets = (e: Loose) => e.k === 'flag' && e.flag === TREASON_FLAG;
    const obedient: Policy = (view) =>
      view.choices.findIndex(
        (c, i) => c.enabled && !outcomes(fullReg[view.event]?.choices[i]?.effects ?? []).some((o) => o.some(sets)),
      );
    const ends: string[] = [];
    for (let seed = 1; seed <= 12; seed++) {
      const { state, shown } = playOut(atGate(seed), obedient, fullReg);
      ends.push(state.act === 3 ? 'act3' : state.status);
      expect(state.flags[TREASON_FLAG], `seed ${String(seed)}`).toBeUndefined();
      expect(shown.filter((s) => s.event.includes('confrontation'))).toEqual([]);
    }
    expect(ends.filter((e) => e === 'act3').length).toBeGreaterThanOrEqual(8);
    expect(ends).not.toContain('exposed');
  });
});

describe('whoever is dead', () => {
  const FAMILY = [PARENT, SIBLING, NURSE];
  const worlds: [string, Mutate][] = [
    ['everyone alive', () => undefined],
    [
      'the whole family dead',
      (d) => {
        kill(d, ...FAMILY);
      },
    ],
    [
      'the whole class dead',
      (d) => {
        for (const n of Object.values(d.npcs)) if (n.tags.includes('542nd-class')) n.alive = false;
      },
    ],
    [
      'nobody at all',
      (d) => {
        for (const n of Object.values(d.npcs))
          if (n.tags.includes('542nd-class') || FAMILY.includes(n.id)) n.alive = false;
      },
    ],
  ];
  it.each(worlds)('there is a card for every beat, and a way out: %s', { timeout: SLOW }, (_, mutate) => {
    for (const secret of [false, true]) {
      const more: Mutate[] = secret ? [mutate, guilty] : [mutate];
      expect(beatOf(drawn(atGate(42, ...more)) ?? '')).toBe(1);
      Object.values(BEAT_FROM).forEach((season, i) => {
        if (i < 2) return;
        expect(beatOf(drawn(inClass(i, season, ...more)) ?? ''), `beat ${String(i + 1)}`).toBe(i + 1);
      });
      for (const k of [1, 2, 3]) {
        const { state } = playOut(atGate(k, ...more), mixed(k), spineReg, true);
        expect(state).toMatchObject({ act: 3, status: 'playing' });
      }
    }
  });
});

describe('the Passage', () => {
  it('kills somebody you knew, whichever way you come out', { timeout: SLOW }, () => {
    for (const label of [0, 1, 2]) {
      const gate = choose(atGate(42), /^Keep nothing/);
      const partner = gate.pending?.cast.partner;
      expect(partner).toBeDefined();
      const out = advance(gate, { choice: label }, spineReg);
      expect(partner && out.npcs[partner]?.alive).toBe(false);
      expect(out.flags['h2.passage']).toBe(['quick', 'waited', 'refused'][label]);
    }
  });

  it('is with the friend from the birthday party, when there is one', () => {
    const start = atGate(42, (d) => {
      const known = Object.values(d.npcs).find((n) => n.tags.includes('542nd-class') && n.tags.includes('filler'));
      known?.tags.push('h1-friend');
    });
    const gate = choose(start, /^Keep the pin/);
    expect(gate.pending?.event).toBe('h2.spine.01_passage_a_friend');
    expect(choose(gate, /^Sit down/).flags['h2.friend']).toBe(true);
  });

  it('is never with Julian or anyone else the books need', { timeout: SLOW }, () => {
    for (let seed = 1; seed <= 25; seed++) {
      const gate = choose(atGate(seed, flags({ [DARROW_CLASS_FLAG]: true })), /^Keep nothing/);
      const partner = gate.pending?.cast.partner;
      if (partner === undefined) continue;
      expect(partner).not.toBe(JULIAN);
      expect(gate.npcs[partner]?.tags).toContain('filler');
    }
  });
});

describe('two fires', () => {
  it('Titus has the big one if he is in your house, and never Virginia, who would not', { timeout: SLOW }, () => {
    const rivals = new Set<string>();
    for (let seed = 1; seed <= 30; seed++) {
      const { state } = playOut(atGate(seed), mixed(seed), spineReg, true);
      const rival = Object.values(state.npcs).find((n) => n.tags.includes('a2-rival'));
      if (rival) rivals.add(rival.tags.includes('filler') ? 'filler' : rival.id);
    }
    expect(rivals).toContain('filler');
    for (const id of rivals) expect(['filler', TITUS, 'npc_adrius', 'npc_antonia']).toContain(id);
  });
});

describe('finding out', () => {
  const season = BEAT_FROM.unmasking;
  const ready = (...m: Mutate[]) => inClass(5, season, ...m);

  it('is Titus, wherever he was sorted; or his body; or nobody', () => {
    const housemate =
      (yes: boolean): Mutate =>
      (d) => {
        const t = d.npcs[TITUS];
        if (t) t.tags = [...t.tags.filter((x) => x !== 'housemate'), ...(yes ? ['housemate'] : [])];
      };
    expect(drawn(ready(housemate(true)))).toBe('h2.spine.06_b_titus');
    expect(drawn(ready(housemate(false)))).toBe('h2.spine.06_c_titus_other');
    expect(
      drawn(
        ready((d) => {
          kill(d, TITUS);
        }),
      ),
    ).toBe('h2.spine.06_z_nobody');
    const died = ready((d) => {
      kill(d, TITUS);
      d.chronicle.push({
        id: 'we_test_titus',
        turn: d.turn - 2,
        type: 'npc_death',
        scope: 'player',
        text: 'Titus died.',
        refs: [TITUS, 'loc_institute'],
        causes: [],
        deltas: [],
        tags: [],
      });
    });
    expect(drawn(died)).toBe('h2.spine.06_d_titus_dead');
  });

  it('can be kept or used, which is treason, or given up, which kills him', () => {
    for (const [label, did, secret] of [
      [/^Say nothing/, 'kept', true],
      [/^Tell him what/, 'used', true],
      [/^Tell the Proctors/, 'given', undefined],
    ] as const) {
      const before = ready();
      const after = choose(before, label);
      expect(after.flags).toMatchObject({ [FOUND_FLAG]: 'titus', [FOUND_DID_FLAG]: did, 'a2.beat6': true });
      expect(after.flags[TREASON_FLAG]).toBe(secret);
      expect(after.npcs[TITUS]?.alive).toBe(did !== 'given');
      if (did === 'given') expect(player(after).morale).toBeLessThan(player(before).morale);
    }
  });
});

describe('Placement', () => {
  const row = (...m: Mutate[]) => inClass(6, BEAT_FROM.placement, ...m);
  const wanted =
    (fac: 'fac_augustus' | 'fac_bellona' | 'fac_telemanus' | 'fac_julii'): Mutate =>
    (d) =>
      void (player(d).reputation[fac] = PLACEMENT_REP);

  it('a house, the fleet and the Sons are each a way out', () => {
    const placed = (s: GameState) => s.flags['a2.placed'];
    expect(placed(choose(row(wanted('fac_augustus')), /^House Augustus/))).toBe('fac_augustus');
    expect(placed(choose(row(wanted('fac_bellona')), /^House Bellona/))).toBe('fac_bellona');
    const more = (...m: Mutate[]) => choose(row(...m), /who else is bidding/);
    expect(placed(choose(more(wanted('fac_telemanus')), /^House Telemanus/))).toBe('fac_telemanus');
    expect(placed(choose(more(wanted('fac_julii')), /^House Julii/))).toBe('fac_julii');
    const no = (...m: Mutate[]) => choose(row(wanted('fac_augustus'), ...m), /^Refuse them all/);
    expect(placed(choose(no(), /fleet$/))).toBe('fleet');
    expect(placed(choose(no(guilty, flags({ [SONS_FLAG]: 'with' })), /to the Sons$/))).toBe('sons');
  });

  it('only an heir who is with the Sons can go to them', () => {
    const view = getPending(choose(row(wanted('fac_augustus'), guilty), /^Refuse them all/), spineReg);
    expect(view?.choices.find((c) => c.label.endsWith('to the Sons'))?.enabled).toBe(false);
  });

  it('somebody nobody bids for still goes on, with the family at the rail or without', () => {
    const unwanted: Mutate = (d) => {
      for (const fac of ['fac_augustus', 'fac_bellona', 'fac_telemanus', 'fac_julii'] as const)
        player(d).reputation[fac] = 0;
    };
    for (const m of [
      [unwanted],
      [
        unwanted,
        (d: GameState) => {
          kill(d, PARENT);
        },
      ],
    ]) {
      const after = choose(row(...m), /^Help the clerk/);
      expect(after.act).toBe(3);
      expect(after.flags['a2.placed']).toBe('fac_augustus');
    }
  });
});

describe('the confrontation', () => {
  it('comes at full exposure, and a second time', () => {
    const first = choose(
      produce(inClass(3, BEAT_FROM.betrayal, guilty), (d) => void (player(d).exposure = CONFRONT_EXPOSURE + 30)),
      /./,
    );
    expect(first.pending?.event ?? first.status).toBe('h2.spine.x_confrontation');
    const parent = choose(first, /^Let your parent/);
    expect(parent.status).toBe('playing');
    expect(parent.npcs[PARENT]?.alive).toBe(false);
    expect(parent.flags).toMatchObject({ 'h1.parent_took': true, 'h2.accused': true });
    expect(player(parent).exposure).toBeLessThan(CONFRONT_EXPOSURE);
    expect(CONFRONT_RESET).toBeLessThan(CONFRONT_EXPOSURE);
  });

  it('confessing ends the game, and spares the house', () => {
    const at = produce(inClass(3, BEAT_FROM.betrayal, guilty), (d) => {
      d.pending = { event: 'h2.spine.x_confrontation', turn: d.turn, cast: { parent: PARENT }, causes: [] };
    });
    const own = choose(at, /^Say that it’s all correct/);
    expect(own.status).toBe('exposed');
    expect(own.flags[FAMILY_ANSWERED_FLAG]).toBe(true);
    for (const id of [PARENT, SIBLING, NURSE]) expect(own.npcs[id]?.alive).toBe(true);
    expect(own.chronicle.filter((e) => e.tags.some((t) => t.startsWith('family:')))).toEqual([]);
  });
});

interface Loose {
  k?: string;
  flag?: string;
  field?: string;
  d?: number;
  pass?: unknown[];
  fail?: unknown[];
}
/** Every effect list a choice can run, each joined to the lists that run with it. */
function outcomes(effects: readonly unknown[]): Loose[][] {
  const own = effects as Loose[];
  const rolls = own.filter((e) => e.k === 'roll');
  if (rolls.length === 0) return [own];
  return rolls.flatMap((r) => [r.pass, r.fail].map((branch) => [...own, ...((branch ?? []) as Loose[])]));
}
const needsGuilt = (conditions: unknown): boolean =>
  ((conditions ?? []) as Loose[]).some((c) => c.k === 'flag' && c.flag === TREASON_FLAG);

describe('every card of the act', () => {
  it('raises exposure only with the treason that causes it, or when there is a secret already', () => {
    for (const card of heirAct2) {
      // The accusation only comes to somebody at full exposure.
      if (card.trigger === 'confrontation') continue;
      for (const choice of card.choices) {
        for (const effects of outcomes(choice.effects)) {
          if (!effects.some((e) => e.k === 'player' && e.field === 'exposure' && (e.d ?? 0) > 0)) continue;
          const sets = effects.some((e) => e.k === 'flag' && e.flag === TREASON_FLAG);
          expect(
            sets || needsGuilt(card.conditions) || needsGuilt(choice.requires),
            `${card.id}: ${choice.label}`,
          ).toBe(true);
        }
      }
    }
  });

  it('has a choice that is always open, and a second wording if it can come twice', () => {
    for (const card of heirAct2) {
      expect(card.act, card.id).toBe(2);
      expect(card.id).toMatch(/^h2\./);
      expect(
        card.choices.some((c) => (c.requires ?? []).length === 0),
        card.id,
      ).toBe(true);
      if (card.unique === true) continue;
      expect(card.cooldown ?? 0, card.id).toBeGreaterThanOrEqual(3);
      expect(card.variants?.length ?? 0, card.id).toBeGreaterThanOrEqual(1);
    }
  });

  it('is at most 95 words, with curly apostrophes, and never settles what the family are', () => {
    // Titus, Fitchner in his wolf pelt.
    const he = /titus/;
    for (const card of heirAct2) {
      const results = card.choices.flatMap((c) => [c.label, c.resultText ?? '']);
      for (const text of [card.text, ...(card.variants ?? []).map((v) => v.text)]) {
        expect(text.split(/\s+/).length, card.id).toBeLessThanOrEqual(95);
        if (!he.test(card.id)) expect(text, card.id).not.toMatch(/\b(he|him|his|she|her|hers)\b/i);
      }
      for (const t of [card.text, ...results]) expect(t, card.id).not.toMatch(/\w'\w/);
    }
  });

  it('leaves at least four small cards to a loyal heir with nothing to hide', () => {
    const small = [...heirAct2Ambient, ...heirAct2Memory, ...heirAct2World];
    const state = inClass(3, BEAT_FROM.factions + 1, flags({ 'h1.list': 'signed', 'h1.debt': 2 }));
    const ids = new Set(eligibleOfKind(state, fullReg, 'ambient').map((c) => c.def.id));
    const open = small.filter((c) => ids.has(c.id));
    expect(open.length).toBeGreaterThanOrEqual(4);
    for (const c of open) {
      const innocent = c.choices.some((ch) =>
        outcomes(ch.effects).every((o) => !o.some((e) => e.flag === TREASON_FLAG)),
      );
      expect(innocent, c.id).toBe(true);
    }
  });

  it('is the heir’s alone', () => {
    for (const card of heirAct2) expect(JSON.stringify(card.conditions ?? []), card.id).not.toBe('[]');
    for (const p of [lykosRed, darrow]) {
      const red = produce(newGame({ seed: 42, content: canonContent, player: p }), (d) => {
        d.act = 2;
        d.flags[ACT_STARTED_FLAG] = 0;
        d.flags['a2.arrived'] = true;
        for (let b = 1; b <= 3; b++) d.flags[`a2.beat${String(b)}`] = true;
        d.turn = 14;
      });
      for (const kind of ['spine', 'ambient', 'world'] as const) {
        for (const c of eligibleOfKind(red, fullReg, kind)) expect(c.def.id).not.toMatch(/^h2\./);
      }
    }
  });
});

describe('the Sons', () => {
  const card = (id: string, sons: string, ...m: Mutate[]) =>
    produce(inClass(2, 3, flags({ [SONS_FLAG]: sons }), ...m), (d) => {
      d.pending = { event: id, turn: d.turn, cast: {}, causes: [] };
    });
  const offered = (sons: string, ...m: Mutate[]) =>
    new Set(eligibleOfKind(inClass(2, 4, flags({ [SONS_FLAG]: sons }), ...m), fullReg, 'ambient').map((c) => c.def.id));

  it('send orders to an heir who is with them, and ask one who is apart once more', () => {
    expect(offered('with', guilty)).toContain('h2.sons.order');
    expect(offered('with', guilty)).not.toContain('h2.sons.again');
    expect(offered('apart')).toContain('h2.sons.again');
    expect(offered('apart')).not.toContain('h2.sons.order');
    expect(fullReg['h2.sons.again']?.unique).toBe(true);
  });

  it('either can change their mind', () => {
    const joined = choose(card('h2.sons.again', 'apart'), /could do with a walk/, fullReg);
    expect(joined.flags).toMatchObject({ [SONS_FLAG]: 'with', [TREASON_FLAG]: true });
    const left = choose(card('h2.sons.order', 'with', guilty), /last time$/, fullReg);
    expect(left.flags[SONS_FLAG]).toBe('apart');
  });
});
