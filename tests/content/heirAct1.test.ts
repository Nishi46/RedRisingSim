// The heir's Act 1, "The Ledger" (ticket G.3, docs/GOLD_STORY.md): six beats in real games on the canon world, every
// fallback for the dead and for a world that has moved on, the rule for treason and exposure, and the ways it can end.
// The spine tests load only the spine, so the engine ticks the world through the seasons in between.

import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { canonContent, darrow, heir, lykosRed } from '../../src/content';
import { events } from '../../src/content/events';
import { heirEvents } from '../../src/content/events/heir';
import { heirAct1Ambient } from '../../src/content/events/heir/act1Ambient';
import { heirAct1Memory } from '../../src/content/events/heir/act1Memory';
import { HEIR_BEAT_FROM, HEIR_CONFRONT_RESET, heirAct1Spine } from '../../src/content/events/heir/act1Spine';
import { heirAct2Spine } from '../../src/content/events/heir/act2Spine';
import { heirAct1World } from '../../src/content/events/heir/act1World';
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
  type WorldEvent,
  type WorldEventType,
} from '../../src/sim';
import { CONFRONT_EXPOSURE, TREASON_FLAG } from '../../src/sim/constants';
import { eligibleOfKind } from '../../src/sim/events/select';

// Act 2's first beat is there for the car to arrive at.
const spineReg = buildRegistry([...heirAct1Spine, ...heirAct2Spine]);
const fullReg = buildRegistry(events);
type Registry = typeof spineReg;

const SEEDS = [1, 2, 3, 7, 42];
const MAX_CARDS = 80;
/** For the tests that play many whole games: the default 5 s is short on a busy machine. */
const SLOW = 60_000;
const PARENT: NpcId = 'npc_heir_parent';
const SIBLING: NpcId = 'npc_heir_sibling';
const NURSE: NpcId = 'npc_heir_nurse';

type Policy = (view: PendingView) => number;
/** The car has gone: Act 1 is over, and Act 2 is at its first card (tests/content/heirAct2.test.ts). */
const wentUp = (s: GameState): boolean => s.status === 'playing' && s.act === 2;
const enabled = (view: PendingView): number[] => view.choices.flatMap((c, i) => (c.enabled ? [i] : []));
/** The first enabled choice matching the earliest pattern; else the first enabled one. */
const byLabel =
  (...wanted: RegExp[]): Policy =>
  (view) => {
    for (const re of wanted) {
      const i = view.choices.findIndex((c) => c.enabled && re.test(c.label));
      if (i >= 0) return i;
    }
    return enabled(view)[0] ?? 0;
  };
const firstEnabled: Policy = (view) => enabled(view)[0] ?? 0;
const lastEnabled: Policy = (view) => enabled(view).at(-1) ?? 0;
/** Keeps every rule there is, and tells the Board the rest. */
const loyal = byLabel(
  /^Hand Gamma/,
  /making fun/,
  /^Say that you understand/,
  /^Take it to the Board/,
  /^Sign/,
  /write to the Board/,
);
const sworn = byLabel(/^Slip/, / is true$/, /^Sew it up/, /change the name/, /^Say you will copy/, /^Lie,/);
const helped = byLabel(/^Ask, aloud/, /^Burn it/, /^Ask what it would cost/, /^Give them one page/, /^Lie,/);
const refused = byLabel(/look at your boots/, /^Burn it/, /^Put the pen down/, /say nothing to anyone/, /^Lie,/);
const POLICIES = [loyal, sworn, helped, refused, firstEnabled];

interface Shown {
  event: string;
  turn: number;
}

function playOut(start: GameState, policy: Policy, reg: Registry): { state: GameState; shown: Shown[] } {
  let state = start;
  const shown: Shown[] = [];
  for (let i = 0; i < MAX_CARDS && state.status === 'playing' && state.act === 1; i++) {
    const view = getPending(state, reg);
    if (view === null) throw new Error('no card waiting');
    shown.push({ event: view.event, turn: state.turn });
    state = advance(state, { choice: policy(view) }, reg);
  }
  return { state, shown };
}

const fresh = (seed: number): GameState => newGame({ seed, content: canonContent, player: heir });
/** Each spine game is played once and shared between the tests that look at it. */
const games = new Map<Policy, Map<number, ReturnType<typeof playOut>>>();
function play(seed: number, policy: Policy): ReturnType<typeof playOut> {
  const ofPolicy = games.get(policy) ?? new Map<number, ReturnType<typeof playOut>>();
  games.set(policy, ofPolicy);
  const done = ofPolicy.get(seed) ?? playOut(startGame(fresh(seed), spineReg), policy, spineReg);
  ofPolicy.set(seed, done);
  return done;
}

type Mutate = (d: GameState) => void;
function storyAt(turn: number, flags: Record<string, FlagValue>, ...mutate: Mutate[]): GameState {
  return produce(fresh(42), (d) => {
    d.turn = turn;
    Object.assign(d.flags, flags);
    for (const m of mutate) m(d);
  });
}

const dead =
  (...ids: NpcId[]): Mutate =>
  (d) => {
    for (const id of ids) {
      const npc = d.npcs[id];
      if (!npc) throw new Error(`no ${id}`);
      npc.alive = false;
    }
  };
const everyoneWith =
  (tag: string): Mutate =>
  (d) => {
    for (const npc of Object.values(d.npcs)) if (npc.tags.includes(tag)) npc.alive = false;
  };
const happened =
  (type: WorldEventType, refs: WorldEvent['refs'] = ['loc_lykos'], tags: string[] = []): Mutate =>
  (d) => {
    d.chronicle.push({
      id: `we_test_${type}`,
      turn: d.turn,
      type,
      scope: 'world',
      text: `A ${type}.`,
      refs,
      causes: [],
      deltas: [],
      tags,
    });
  };
const lykosLost: Mutate = (d) => {
  const lykos = d.world.locations.loc_lykos;
  if (lykos) lykos.controller = 'fac_sons';
};
const lieOut: Mutate = (d) => {
  d.world.lieRevealed = true;
};
const player = (d: GameState) => {
  if (!d.player) throw new Error('no player');
  return d.player;
};

const drawn = (state: GameState): string | undefined => startGame(state, spineReg).pending?.event;
/** The state after taking the choice whose label matches. */
function choose(state: GameState, label: RegExp, reg: Registry = spineReg): GameState {
  const started = state.pending === null ? startGame(state, reg) : state;
  const view = getPending(started, reg);
  const i = view?.choices.findIndex((c) => label.test(c.label)) ?? -1;
  expect(i, `${String(view?.event)} has no choice ${String(label)}`).toBeGreaterThanOrEqual(0);
  return advance(started, { choice: i }, reg);
}

const after = (beat: number, more: Record<string, FlagValue> = {}): Record<string, FlagValue> => ({
  ...Object.fromEntries(Array.from({ length: beat }, (_, i) => [`h1.beat${String(i + 1)}`, true])),
  ...more,
});
const beatOf = (id: string): number => Number(/^h1\.spine\.0(\d)_/.exec(id)?.[1] ?? NaN);
const exposureOf = (s: GameState): number => player(s).exposure;

describe("the heir's six beats", () => {
  it('come in order, never before their season, and end at the Institute in the twelfth', { timeout: SLOW }, () => {
    const from = [0, ...Object.values(HEIR_BEAT_FROM)];
    for (const seed of SEEDS) {
      for (const policy of POLICIES) {
        const { state, shown } = play(seed, policy);
        const beats = shown.filter((s) => !s.event.includes('confrontation'));
        expect(beatOf(beats[0]?.event ?? '')).toBe(1);
        beats.forEach((s, i) => {
          const beat = beatOf(s.event);
          const prev = i === 0 ? 1 : beatOf(beats[i - 1]?.event ?? '');
          expect(beat === prev || beat === prev + 1, `${s.event} after beat ${String(prev)}`).toBe(true);
          expect(s.turn, s.event).toBeGreaterThanOrEqual(from[beat] ?? 0);
        });
        if (!wentUp(state)) {
          expect(['broken', 'exposed']).toContain(state.status);
          continue;
        }
        expect(shown.at(-1)?.event).toBe('h1.spine.06_z_car');
        expect(state.turn).toBeGreaterThanOrEqual(10);
        expect(state.turn).toBeLessThanOrEqual(13);
        for (let b = 1; b <= 6; b++) expect(state.flags[`h1.beat${String(b)}`]).toBe(true);
      }
    }
  });

  it('all three answers to the Sons go on to the car', { timeout: SLOW }, () => {
    const answers: [Policy, string][] = [
      [sworn, 'sworn'],
      [helped, 'helped'],
      [refused, 'refused'],
      [loyal, 'refused'],
    ];
    for (const [policy, answer] of answers) {
      const up = SEEDS.map((seed) => play(seed, policy).state).filter(wentUp);
      expect(up.length, answer).toBeGreaterThan(0);
      for (const s of up) expect(s.flags['h1.sons']).toBe(answer);
    }
  });

  it('a loyal heir has no secret and no exposure, and is a full way to play', { timeout: SLOW }, () => {
    for (const seed of SEEDS) {
      const { state } = play(seed, loyal);
      expect(wentUp(state)).toBe(true);
      expect(state.flags[TREASON_FLAG]).toBeUndefined();
      expect(exposureOf(state)).toBe(0);
      expect(state.flags).toMatchObject({ 'h1.list': 'signed', 'h1.cellar_told': true, 'h1.nurse_gone': true });
    }
  });

  it('is deterministic', { timeout: SLOW }, () => {
    const again = playOut(startGame(fresh(7), fullReg), lastEnabled, fullReg);
    expect(playOut(startGame(fresh(7), fullReg), lastEnabled, fullReg)).toEqual(again);
  });
});

describe('whatever the world has done', () => {
  const household: NpcId[][] = [[], [PARENT], [SIBLING], [NURSE]];
  const losses: NpcId[][] = household.flatMap((a) =>
    household.flatMap((b) => household.map((c) => [...new Set([...a, ...b, ...c])])),
  );
  const worlds: [string, Mutate][] = [
    ['as it began', () => undefined],
    ['Lykos lost', lykosLost],
    ['a riot at Lykos', happened('riot')],
    ['a revolt at Lykos', happened('revolt')],
    ['the Lie out', lieOut],
    [
      'Lykos lost and the Lie out',
      (d) => {
        lykosLost(d);
        lieOut(d);
      },
    ],
    ['every clan dead', everyoneWith('clan')],
    ['every cell dead', everyoneWith('sons-cell')],
    ['Eo and Darrow dead', dead('npc_eo', 'npc_darrow')],
  ];
  const beats: [number, number][] = Object.values(HEIR_BEAT_FROM).map((turn, i) => [i, turn]);

  it.each(worlds)('there is a card for every beat, whoever is left at home: %s', { timeout: SLOW }, (_, mutate) => {
    for (const ids of losses) {
      for (const [done, turn] of beats) {
        for (const nurseGone of [false, true]) {
          const flags = after(done, nurseGone ? { 'h1.nurse_gone': true, 'h1.nurse': 'reported' } : {});
          const id = drawn(storyAt(turn, flags, dead(...ids), mutate));
          expect(beatOf(id ?? ''), `beat ${String(done + 1)} without ${ids.join()}: ${String(id)}`).toBe(done + 1);
        }
      }
    }
  });

  it.each(worlds)('and every goodbye leads to the car: %s', { timeout: SLOW }, (_, mutate) => {
    for (const ids of losses) {
      const { state, shown } = playOut(
        startGame(storyAt(HEIR_BEAT_FROM.car, after(5), dead(...ids), mutate), spineReg),
        firstEnabled,
        spineReg,
      );
      expect(wentUp(state)).toBe(true);
      const scenes = shown.map((s) => s.event.slice('h1.spine.06_'.length).split('_')[1]);
      const wanted = [
        ...(ids.includes(NURSE) ? [] : ['nurse']),
        ...(ids.includes(SIBLING) ? [] : ['sibling']),
        ...(ids.includes(PARENT) ? [] : ['parent']),
        'car',
      ];
      expect(scenes).toEqual(wanted);
    }
  });

  it('nobody taken by the Board packs your trunk', () => {
    const id = drawn(storyAt(HEIR_BEAT_FROM.car, after(5, { 'h1.nurse_gone': true })));
    expect(id).toBe('h1.spine.06_b_sibling_p');
  });

  it('the Lie is told in its own way once it is out, or once Lykos is no place for a child', () => {
    const at = (...m: Mutate[]) => drawn(storyAt(HEIR_BEAT_FROM.lie, after(1), ...m));
    expect(at()).toBe('h1.spine.02_c_parks');
    expect(at(lieOut)).toBe('h1.spine.02_a_known');
    expect(at(lykosLost)).toBe('h1.spine.02_b_windows');
    expect(at(dead(PARENT))).toBe('h1.spine.02_d_alone');
  });
});

describe('beat 4: the list', () => {
  const unrest =
    (v: number): Mutate =>
    (d) => {
      const lykos = d.world.locations.loc_lykos;
      if (lykos) lykos.unrest = v;
    };
  const list = (flags: Record<string, FlagValue>, ...m: Mutate[]) =>
    storyAt(HEIR_BEAT_FROM.list, after(3, flags), ...m);
  const tellMiner: Mutate = (d) => {
    const digger = Object.values(d.npcs).find((n) => n.color === 'red' && n.tags.includes('clan') && n.alive);
    if (!digger) throw new Error('no digger');
    digger.tags.push('h1-told');
  };

  it('holds whoever you told, or Eo when Lykos is restless, or somebody of the clans', () => {
    expect(drawn(list({}, unrest(80), tellMiner))).toBe('h1.spine.04_a_told');
    expect(drawn(list({}, unrest(80)))).toBe('h1.spine.04_b_song');
    expect(drawn(list({}, unrest(80), dead('npc_eo')))).toBe('h1.spine.04_c_clan');
    expect(drawn(list({}, unrest(5)))).toBe('h1.spine.04_c_clan');
  });

  it('signing hangs her, and Lykos feels it', () => {
    const before = list({}, unrest(80));
    const signed = choose(before, /^Sign/);
    expect(signed.npcs.npc_eo?.alive).toBe(false);
    expect(signed.flags).toMatchObject({ 'h1.list': 'signed', 'h1.hanged': 'eo' });
    expect(signed.flags[TREASON_FLAG]).toBeUndefined();
    const resentment = (s: GameState) => s.world.locations.loc_lykos?.resentment ?? 0;
    expect(resentment(signed)).toBeGreaterThan(resentment(before));
  });

  it('refusing saves nobody: the sibling signs', () => {
    const after4 = choose(list({}, unrest(80)), /^Put the pen down/);
    expect(after4.npcs.npc_eo?.alive).toBe(false);
    expect(after4.flags).toMatchObject({ 'h1.list': 'refused', 'h1.sibling_signed': true });
  });

  it('changing the name is treason whether or not it works, and a success is remembered', () => {
    const lived = new Set<boolean>();
    for (let seed = 1; seed <= 20; seed++) {
      const start = produce(fresh(seed), (d) => {
        d.turn = HEIR_BEAT_FROM.list;
        Object.assign(d.flags, after(3));
        unrest(80)(d);
      });
      const done = choose(start, /change the name/);
      const eo = done.npcs.npc_eo;
      lived.add(eo?.alive === true);
      expect(done.flags).toMatchObject({ [TREASON_FLAG]: true, 'h1.list': 'struck' });
      if (eo?.alive) expect(eo.tags).toContain('h1-listed');
    }
    expect([...lived].sort()).toEqual([false, true]);
  });
});

interface Loose {
  k?: string;
  flag?: string;
  field?: string;
  d?: number;
  v?: unknown;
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
const allCards = [...heirAct1Spine, ...heirAct1Ambient, ...heirAct1Memory, ...heirAct1World];
const needsGuilt = (conditions: unknown): boolean =>
  ((conditions ?? []) as Loose[]).some((c) => c.k === 'flag' && c.flag === TREASON_FLAG);

describe('treason and exposure', () => {
  it('exposure rises only with the treason that causes it, or when there is a secret already', () => {
    for (const card of allCards) {
      for (const choice of card.choices) {
        for (const effects of outcomes(choice.effects)) {
          const rises = effects.some((e) => e.k === 'player' && e.field === 'exposure' && (e.d ?? 0) > 0);
          if (!rises) continue;
          const sets = effects.some((e) => e.k === 'flag' && e.flag === TREASON_FLAG);
          expect(
            sets || needsGuilt(card.conditions) || needsGuilt(choice.requires),
            `${card.id}: ${choice.label}`,
          ).toBe(true);
        }
      }
    }
  });

  it('the hem is where it starts: hiding it or carrying it is treason, and handing it in is not', () => {
    const hem = storyAt(HEIR_BEAT_FROM.nurse, after(2));
    for (const [label, how, guilty] of [
      [/^Burn it/, 'burned', true],
      [/^Sew it up/, 'delivered', true],
      [/^Take it to the Board/, 'reported', undefined],
    ] as const) {
      const done = choose(hem, label);
      expect(done.flags['h1.nurse']).toBe(how);
      expect(done.flags[TREASON_FLAG]).toBe(guilty);
      expect(exposureOf(done) > 0).toBe(guilty === true);
      expect(done.npcs[NURSE]).toMatchObject({ alive: true, knowsSecret: guilty === true });
    }
  });
});

describe('the ways it can end', () => {
  /** One more altered list, and the Board has enough. */
  const caught = (flags: Record<string, FlagValue>, ...m: Mutate[]) =>
    choose(
      storyAt(
        HEIR_BEAT_FROM.list,
        after(3, { [TREASON_FLAG]: true, ...flags }),
        (d) => void (player(d).exposure = CONFRONT_EXPOSURE - 1),
        ...m,
      ),
      /change the name/i,
    );

  it('at full exposure the Board comes to breakfast, and a second time', () => {
    expect(caught({}).pending?.event).toBe('h1.spine.x_confrontation');
    expect(caught({ 'h1.questioned': true }).pending?.event).toBe('h1.spine.x_confrontation_again');
  });

  it('somebody else can pay for it, with their life', () => {
    const parent = choose(caught({}), /^Let your parent/);
    expect(parent.status).toBe('playing');
    expect(parent.npcs[PARENT]?.alive).toBe(false);
    expect(parent.flags['h1.parent_took']).toBe(true);
    const nurse = choose(caught({}), /nurse$/);
    expect(nurse.status).toBe('playing');
    expect(nurse.npcs[NURSE]?.alive).toBe(false);
    expect(HEIR_CONFRONT_RESET).toBeLessThan(CONFRONT_EXPOSURE);
  });

  it('or nobody can, and there is still a choice', () => {
    const view = getPending(caught({}, dead(PARENT, NURSE, SIBLING)), spineReg);
    expect(view?.choices.map((c) => c.enabled)).toEqual([true, false, false, true]);
  });

  it('confessing ends the game, and spares the house', () => {
    const own = choose(caught({}), /it was you$/);
    expect(own.status).toBe('exposed');
    for (const id of [PARENT, SIBLING, NURSE]) expect(own.npcs[id]?.alive).toBe(true);
    // The engine's own rule for a traitor's family (events/family.ts) leaves them alone too.
    expect(own.chronicle.filter((e) => e.tags.some((t) => t.startsWith('family:')))).toEqual([]);
  });

  it('health or morale at nothing ends it too', () => {
    const low = (field: 'morale') =>
      choose(
        storyAt(HEIR_BEAT_FROM.nurse, after(2), (d) => void (player(d)[field] = 1)),
        /^Take it to the Board/,
      );
    expect(low('morale').status).toBe('broken');
    const statuses = new Set<string>();
    for (let turn = 2; turn < 30; turn++) {
      const s = produce(storyAt(turn, {}), (d) => {
        const digger = Object.values(d.npcs).find((n) => n.color === 'red' && n.tags.includes('clan') && n.alive);
        if (!digger) throw new Error('no digger');
        player(d).health = 1;
        d.pending = { event: 'h1.mine.lift', turn, cast: { digger: digger.id }, causes: [] };
      });
      statuses.add(choose(s, /^Climb out/, fullReg).status);
    }
    expect(statuses).toContain('dead');
  });
});

describe("the heir's smaller cards", () => {
  const others = heirEvents.filter((e) => e.kind !== 'spine');

  it('about twenty-five of them, each with a choice that is always open', () => {
    expect(heirAct1Ambient.length).toBeGreaterThanOrEqual(20);
    for (const card of allCards) {
      expect(card.act, card.id).toBe(1);
      expect(card.id).toMatch(/^h1\./);
      expect(
        card.choices.some((c) => (c.requires ?? []).length === 0),
        card.id,
      ).toBe(true);
    }
  });

  it('one that can come twice has a second wording and a cooldown', () => {
    const repeatable = others.filter((e) => e.unique !== true);
    expect(repeatable.length).toBeGreaterThan(0);
    for (const card of repeatable) {
      expect(card.cooldown ?? 0, card.id).toBeGreaterThanOrEqual(3);
      expect(card.variants?.length ?? 0, card.id).toBeGreaterThanOrEqual(1);
    }
  });

  it('are at most 95 words, and never settle what the family are', () => {
    const canonHe = /cassius|roque|antonia|virginia|chair|hired_silver|fish|holo|talk|01_a_laurel/;
    for (const card of allCards) {
      for (const text of [card.text, ...(card.variants ?? []).map((v) => v.text)]) {
        expect(text.split(/\s+/).length, card.id).toBeLessThanOrEqual(95);
        if (!canonHe.test(card.id)) expect(text, card.id).not.toMatch(/\b(he|him|his|she|her|hers)\b/i);
      }
    }
  });

  it('the people of the books are cast from the books, and a memory card from the memory', () => {
    const callbacks = heirAct1Memory.filter((c) => JSON.stringify(c.cast).includes('remembers'));
    expect(callbacks.length).toBeGreaterThanOrEqual(2);
    const start = startGame(fresh(42), fullReg);
    const ids = new Set(eligibleOfKind(start, fullReg, 'ambient').map((c) => c.def.id));
    for (const c of heirAct1Memory) expect(ids.has(c.id), c.id).toBe(false);
  });

  it('the holo waits for the hanging, and the broadcast for the Lie', () => {
    const ids = (s: GameState) => new Set(eligibleOfKind(s, fullReg, 'world').map((c) => c.def.id));
    const quiet = storyAt(5, after(3));
    expect(ids(quiet).has('h1.world.holo')).toBe(false);
    expect(ids(quiet).has('h1.world.broadcast')).toBe(false);
    const hanged = storyAt(5, after(3), happened('npc_death', ['npc_eo', 'loc_lykos'], ['canon:eo']));
    expect(ids(hanged).has('h1.world.holo')).toBe(true);
    const told = storyAt(5, after(3), happened('lie_revealed', []), lieOut);
    expect(ids(told).has('h1.world.broadcast')).toBe(true);
  });

  it('are the heir’s alone', () => {
    const reds: GameState[] = [lykosRed, darrow].map((p) => newGame({ seed: 42, content: canonContent, player: p }));
    for (const kind of ['spine', 'ambient', 'world'] as const) {
      for (const red of reds) {
        for (const c of eligibleOfKind(red, fullReg, kind)) expect(c.def.id).not.toMatch(/^h1\./);
      }
      for (const c of eligibleOfKind(fresh(42), fullReg, kind)) {
        if (kind === 'spine') expect(c.def.id).toMatch(/^h1\./);
      }
    }
    const gate = (e: EventDef) => JSON.stringify(e.conditions ?? []);
    for (const e of heirEvents) expect(gate(e), e.id).toContain('npc_heir');
  });
});
