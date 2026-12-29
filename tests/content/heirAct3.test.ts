// The heir's Act 3, "The Court" (ticket G.5, docs/GOLD_STORY.md): seven beats in worlds run forward from the canon one,
// a version of every beat for whoever is dead and whatever Act 2 handed over, what each beat leaves behind, the Strike
// from every standing, and the rule for treason and exposure. Act 2 is not played here: the states are made.

import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { canonContent, darrow, heir, lykosRed } from '../../src/content';
import { events } from '../../src/content/events';
import { BEAT_FROM, KNIFE_FLAG } from '../../src/content/events/act3/spine';
import { heirAct3 } from '../../src/content/events/heir/act3';
import { heirAct3Ambient } from '../../src/content/events/heir/act3Ambient';
import { DOUBT, LET_DOWN, MISGIVINGS } from '../../src/content/events/heir/act3Spine';
import { MATCH_FLAG, MATCH_TAG, PRICE_FLAG } from '../../src/content/events/heir/shared';
import {
  advance,
  advanceWorld,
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
  actStartedFlag,
  CONFRONT_EXPOSURE,
  CONFRONT_RESET,
  ENDING_FLAG,
  FAMILY_ANSWERED_FLAG,
  FAMILY_PAID_TAG,
  PATRON_FLAG,
  SIDE_FLAG,
  TREASON_FLAG,
  TRUST_FLAG,
} from '../../src/sim/constants';
import { eligibleOfKind } from '../../src/sim/events/select';

const spine = heirAct3.filter((e) => e.kind === 'spine');
/** The act's spine alone, and Act 4's cards, which are drawn as soon as the Strike is over. */
const spineReg = buildRegistry([...spine, ...events.filter((e) => e.act === 4)]);
const fullReg = buildRegistry(events);
type Registry = typeof spineReg;

const SLOW = 90_000;
const MAX_CARDS = 80;
const SEEDS = [1, 2, 3, 42];
/** About when the Institute lets out. */
const GRADUATION = 26;
const PARENT: NpcId = 'npc_heir_parent';
const SIBLING: NpcId = 'npc_heir_sibling';
const NURSE: NpcId = 'npc_heir_nurse';
const FAMILY = [PARENT, SIBLING, NURSE];

type Policy = (view: PendingView) => number;
type Mutate = (d: GameState) => void;
type Flags = Record<string, FlagValue>;

const enabled = (view: PendingView): number[] => view.choices.flatMap((c, i) => (c.enabled ? [i] : []));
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

const worlds = new Map<number, GameState>();
/** The canon world with the heir in it, run on by itself to the end of the Institute. */
function grown(seed: number): GameState {
  let state = worlds.get(seed);
  if (state) return state;
  state = newGame({ seed, content: canonContent, player: heir });
  while (state.turn < GRADUATION) state = advanceWorld(state);
  worlds.set(seed, state);
  return state;
}

const PLACED = ['fac_augustus', 'fac_bellona', 'fac_telemanus', 'fac_julii', 'fleet', 'sons'] as const;
const LOYAL: Flags = {
  'h.sons': 'apart',
  'h1.sons': 'refused',
  'h1.list': 'signed',
  'h1.nurse': 'reported',
  'h1.debt': 3,
};
const SWORN: Flags = {
  'h.sons': 'with',
  'h1.sons': 'sworn',
  'h1.list': 'struck',
  'h1.nurse': 'delivered',
  'h1.debt': 3,
  [TREASON_FLAG]: true,
};

/** The first day of Act 3, as Act 2 leaves it. */
function court(seed: number, placed: string, flags: Flags, ...mutate: Mutate[]): GameState {
  return produce(grown(seed), (d) => {
    d.act = 3;
    d.flags[ACT_STARTED_FLAG] = d.turn;
    d.flags[actStartedFlag(3)] = d.turn;
    Object.assign(d.flags, { 'a2.placed': placed, 'h1.sibling_doubt': 1, 'h2.found': 'none' }, flags);
    if (d.player && flags[TREASON_FLAG] === true) d.player.exposure = 45;
    for (const m of mutate) m(d);
  });
}
/** Act 3 with `beat` beats behind it, in the season the next one is due. */
function after(beat: number, seed: number, placed: string, flags: Flags, ...mutate: Mutate[]): GameState {
  const due = Object.values(BEAT_FROM)[beat] ?? 0;
  const patron = placed === 'fleet' ? 'fac_sovereign' : placed;
  const trust = flags['h.sons'] === 'with' ? 2 : 0;
  return court(
    seed,
    placed,
    {
      ...Object.fromEntries(Array.from({ length: beat }, (_, i) => [`a3.beat${String(i + 1)}`, true])),
      [PATRON_FLAG]: patron,
      [TRUST_FLAG]: trust,
      ...flags,
    },
    (d) => {
      d.flags[ACT_STARTED_FLAG] = d.turn - due;
    },
    ...mutate,
  );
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
const allGold: Mutate = (d) => {
  for (const npc of Object.values(d.npcs)) if (npc.color === 'gold') npc.alive = false;
};
const lykosLost: Mutate = (d) => {
  const lykos = d.world.locations.loc_lykos;
  if (lykos) lykos.controller = 'fac_sons';
};
const patronGone: Mutate = (d) => {
  const id = d.flags['a2.placed'] as keyof typeof d.world.factions;
  const fac = d.world.factions[id];
  if (fac) fac.alive = false;
};
const you = (d: GameState) => {
  if (!d.player) throw new Error('no player');
  return d.player;
};

interface Shown {
  event: string;
  turn: number;
}
function playOut(start: GameState, policy: Policy, reg: Registry): { state: GameState; shown: Shown[] } {
  let state = startGame(start, reg);
  const shown: Shown[] = [];
  for (let i = 0; i < MAX_CARDS && state.status === 'playing' && state.act === 3; i++) {
    const view = getPending(state, reg);
    if (view === null) throw new Error('no card waiting');
    shown.push({ event: view.event, turn: state.turn });
    state = advance(state, { choice: policy(view) }, reg);
  }
  return { state, shown };
}
const drawn = (state: GameState): string => startGame(state, spineReg).pending?.event ?? 'nothing';
function choose(state: GameState, label: RegExp, reg: Registry = spineReg): GameState {
  const started = state.pending === null ? startGame(state, reg) : state;
  const view = getPending(started, reg);
  const i = view?.choices.findIndex((c) => c.enabled && label.test(c.label)) ?? -1;
  expect(i, `${String(view?.event)} has no open choice ${String(label)}`).toBeGreaterThanOrEqual(0);
  return advance(started, { choice: i }, reg);
}
const beatOf = (id: string): number => Number(/^h3\.spine\.0(\d)_/.exec(id)?.[1] ?? NaN);

describe("the heir's seven beats", () => {
  it('come in order, never before their season, and end in the war or the grave', { timeout: SLOW }, () => {
    const from = [0, ...Object.values(BEAT_FROM)];
    for (const seed of SEEDS) {
      for (const placed of PLACED) {
        for (const flags of placed === 'sons' ? [SWORN] : [SWORN, LOYAL]) {
          for (const policy of [firstEnabled, lastEnabled]) {
            const { state, shown } = playOut(court(seed, placed, flags), policy, spineReg);
            const beats = shown.filter((s) => !s.event.includes('confrontation'));
            expect(beats.map((s) => beatOf(s.event))).toEqual(beats.map((_, i) => i + 1));
            for (const s of beats) {
              expect(s.turn - GRADUATION, s.event).toBeGreaterThanOrEqual(from[beatOf(s.event)] ?? 0);
            }
            if (state.status === 'playing') {
              expect(state.act).toBe(4);
              expect(beats).toHaveLength(7);
              expect(state.flags['a3.beat7']).toBe(true);
              expect(['rising', 'gold']).toContain(state.flags[ENDING_FLAG]);
              expect(state.flags[SIDE_FLAG]).toBeDefined();
              expect(state.flags[MATCH_FLAG]).toMatch(/^(married|promised|refused)$/);
              expect(state.flags[PRICE_FLAG]).toMatch(/^(stopped|signed|let)$/);
              expect(state.turn - GRADUATION).toBeLessThanOrEqual(15);
            }
          }
        }
      }
    }
  });

  it('is deterministic, with every card in play', { timeout: SLOW }, () => {
    const once = () => playOut(court(3, 'fac_bellona', SWORN), lastEnabled, fullReg);
    expect(once()).toEqual(once());
  });

  it('a loyal heir can go from the oath to the war with no secret and no exposure', { timeout: SLOW }, () => {
    const keepsTheRules = byLabel(
      /^Say it as/,
      /^Clear/,
      /^Sign at/,
      /^Go over/,
      /^Drill/,
      /^Begin/,
      /^Sign it/,
      /^Say that it was/,
    );
    for (const seed of SEEDS) {
      const { state, shown } = playOut(court(seed, 'fac_augustus', LOYAL), keepsTheRules, spineReg);
      if (state.status !== 'playing') continue;
      expect(state.flags[TREASON_FLAG]).toBeUndefined();
      expect(you(state).exposure).toBe(0);
      expect(state.flags).toMatchObject({ [ENDING_FLAG]: 'gold', [TRUST_FLAG]: 0, 'h.sons': 'apart' });
      expect(shown.at(-1)?.event).toMatch(/loyal/);
    }
  });
});

describe('whoever is left, whatever Act 2 handed over', () => {
  const losses: NpcId[][] = [
    [],
    [PARENT],
    [SIBLING],
    [NURSE],
    [PARENT, SIBLING],
    [PARENT, NURSE],
    [SIBLING, NURSE],
    FAMILY,
  ];
  const states: [string, Mutate][] = [
    ['as it is', () => undefined],
    ['Lykos lost', lykosLost],
    ['the patron fallen', patronGone],
    [
      'no Reds of Lykos and no cells',
      (d) => {
        everyoneWith('clan')(d);
        everyoneWith('sons-cell')(d);
      },
    ],
    ['every other Gold dead', allGold],
    [
      'no soldiers of any name',
      (d) => {
        for (const n of Object.values(d.npcs)) if (n.color === 'gray') n.alive = false;
      },
    ],
  ];
  it.each(states)('there is a card for every beat: %s', { timeout: SLOW }, (_, mutate) => {
    for (const ids of losses) {
      for (const placed of PLACED) {
        for (const flags of placed === 'sons' ? [SWORN] : [SWORN, LOYAL]) {
          for (const doubt of [0, 3]) {
            for (let beat = 0; beat < 7; beat++) {
              const state = after(beat, 42, placed, { ...flags, 'h1.sibling_doubt': doubt }, dead(...ids), mutate);
              const id = drawn(state);
              expect(beatOf(id), `beat ${String(beat + 1)}, ${placed}, without ${ids.join()}: ${id}`).toBe(beat + 1);
            }
          }
        }
      }
    }
  });

  it('a relative whom the Society has made pay is not at breakfast', () => {
    const paid: Mutate = (d) => {
      for (const id of FAMILY) d.npcs[id]?.tags.push(FAMILY_PAID_TAG);
    };
    expect(drawn(after(4, 42, 'fac_augustus', LOYAL, paid))).toBe('h3.spine.05_z_stamp');
    expect(drawn(after(0, 42, 'fac_augustus', LOYAL, paid))).not.toContain('parent');
  });

  it('the oath follows where Act 2 placed you, and the house that has fallen is the fleet', () => {
    const at = (placed: string, flags: Flags, ...m: Mutate[]) =>
      choose(court(42, placed, flags, ...m), /^S(ay it as|wear for)/);
    for (const [placed, patron] of [
      ['fac_augustus', 'fac_augustus'],
      ['fac_bellona', 'fac_bellona'],
      ['fac_telemanus', 'fac_telemanus'],
      ['fac_julii', 'fac_julii'],
      ['fleet', 'fac_sovereign'],
    ] as const) {
      expect(at(placed, SWORN).flags, placed).toMatchObject({
        [PATRON_FLAG]: patron,
        [TRUST_FLAG]: 2,
        'a3.beat1': true,
      });
      expect(at(placed, LOYAL).flags, placed).toMatchObject({ [PATRON_FLAG]: patron, [TRUST_FLAG]: 0 });
    }
    expect(at('sons', SWORN).flags).toMatchObject({ [PATRON_FLAG]: 'sons', [TRUST_FLAG]: 3 });
    expect(at('fac_bellona', LOYAL, patronGone).flags[PATRON_FLAG]).toBe('fac_sovereign');
    expect(at('sons', LOYAL).flags[PATRON_FLAG]).toBe('fac_sovereign');
  });

  it('only an heir who is with the Sons hears from them', () => {
    const strip = /strip of cloth|the Sons\b/i;
    for (let beat = 0; beat < 7; beat++) {
      for (const placed of ['fac_augustus', 'fleet']) {
        const says = (flags: Flags) => {
          const s = startGame(after(beat, 42, placed, flags), spineReg);
          return getPending(s, spineReg)?.text ?? '';
        };
        // The file may name the Sons, as what your nurse was.
        expect(says(LOYAL), `beat ${String(beat + 1)}`).not.toMatch(beat === 5 ? /strip of cloth/ : strip);
        if (beat !== 2 && beat !== 5) {
          expect(says(SWORN), `beat ${String(beat + 1)}`).toMatch(strip);
        }
      }
    }
  });
});

describe('what the beats leave behind', () => {
  it('the match: one person, tagged, whatever the answer', () => {
    const ways: [RegExp, string][] = [
      [/^Sign at every tab/, 'married'],
      [/^Say yes/, 'promised'],
      [/^Say that you won’t/, 'refused'],
    ];
    for (const [label, how] of ways) {
      const s = choose(after(2, 42, 'fac_augustus', LOYAL), label);
      expect(s.flags).toMatchObject({ [MATCH_FLAG]: how, 'a3.beat3': true });
      const matches = Object.values(s.npcs).filter((n) => n.tags.includes(MATCH_TAG));
      expect(matches).toHaveLength(1);
      expect(matches[0]?.color).toBe('gold');
      expect(matches[0]?.tags).not.toContain('carved');
    }
  });

  it('the price: stopped, signed or let, and what stopping does depends on what the sibling thinks', () => {
    const at = (doubt: number) => after(4, 42, 'fac_augustus', { ...LOYAL, 'h1.sibling_doubt': doubt });
    expect(drawn(at(0))).not.toContain('doubts');
    expect(drawn(at(3))).toContain('doubts');
    expect(choose(at(3), /^Take the pen/).flags).toMatchObject({ [PRICE_FLAG]: 'stopped', [DOUBT]: 1 });
    expect(choose(at(0), /^Sign it yourself/).flags[PRICE_FLAG]).toBe('signed');
    expect(choose(at(0), /^Pass the marm/).flags[PRICE_FLAG]).toBe('let');
    expect(choose(at(0), /^Let them sign it, and/).flags).toMatchObject({ [PRICE_FLAG]: 'let', [TREASON_FLAG]: true });
  });

  it('the file says what you did, and nothing you didn’t', () => {
    const page = (flags: Flags) => {
      const s = startGame(after(5, 42, 'fac_augustus', flags), spineReg);
      return getPending(s, spineReg)?.text ?? '';
    };
    const bare: Flags = { 'h.sons': 'apart', [TREASON_FLAG]: true };
    expect(page({ ...bare, 'h1.list': 'struck' })).toContain('order for a hanging');
    expect(page({ ...bare, 'h1.nurse': 'delivered' })).toContain('school coat');
    expect(page({ ...bare, 'h1.sons': 'sworn' })).toContain('dyer’s cellar');
    expect(page({ ...bare, 'h2.found': 'titus', 'h2.found_did': 'kept' })).toContain('Titus');
    const hidden = page({ ...bare, 'h2.found': 'darrow', 'h2.found_did': 'kept' });
    expect(hidden).toContain('question mark');
    expect(hidden).not.toContain('Darrow');
    expect(page({ 'h.sons': 'apart' })).toContain('There’s nothing in it');
  });

  it('nobody who is dead, carved or paid is cast by accident', { timeout: SLOW }, () => {
    const roles = ['match', 'watcher', 'friend', 'digger', 'condemned', 'lieutenant'];
    for (const seed of SEEDS) {
      let state = startGame(
        court(seed, 'fac_augustus', { ...SWORN, 'h.darrow_in_class': true }, (d) => {
          d.npcs.npc_darrow?.tags.push('542nd-class', 'carved');
        }),
        fullReg,
      );
      for (let i = 0; i < MAX_CARDS && state.status === 'playing' && state.act === 3; i++) {
        const view = getPending(state, fullReg);
        if (!view) break;
        if (view.event.startsWith('h3.')) {
          for (const role of roles) {
            const id = state.pending?.cast[role];
            if (id === undefined) continue;
            expect(id, `${view.event} casts ${role}`).not.toBe('npc_darrow');
            expect(state.npcs[id]?.alive).toBe(true);
          }
        }
        state = advance(state, { choice: enabled(view)[i % enabled(view).length] ?? 0 }, fullReg);
      }
    }
  });
});

describe('the news at court', () => {
  it.each([
    ['revolt', 'h3.world.revolt'],
    ['quota_shortfall', 'h3.world.shortfall'],
    ['house_fall', 'h3.world.fall'],
  ] as const)('answers a %s', (type, id) => {
    const quiet = after(3, 42, 'fac_augustus', LOYAL, (d) => {
      d.chronicle = d.chronicle.filter((e) => e.type !== type);
    });
    const loud = produce(quiet, (d) => {
      d.chronicle.push({
        id: `we_test_${type}`,
        turn: d.turn,
        type,
        scope: 'world',
        text: `A ${type}.`,
        refs: ['loc_lykos'],
        causes: [],
        deltas: [],
        tags: [],
      });
    });
    const news = (s: GameState) => eligibleOfKind(s, fullReg, 'world').map((c) => c.def.id);
    expect(news(quiet)).not.toContain(id);
    expect(news(loud)).toContain(id);
  });
});

describe('the Strike', () => {
  const night = (flags: Flags, seed = 42, placed = 'fac_augustus', ...m: Mutate[]) =>
    after(6, seed, placed, flags, ...m);
  const APART_GUILTY: Flags = { ...LOYAL, [TREASON_FLAG]: true };
  const BROKE: Flags = { ...SWORN, 'h.sons': 'apart' };

  it('knows who you are to the Sons', () => {
    expect(drawn(night(SWORN))).toContain('_sworn_');
    expect(drawn(night({ ...SWORN, [TRUST_FLAG]: 1 }))).toContain('_trusted_');
    expect(drawn(night({ ...SWORN, [TRUST_FLAG]: 0 }))).toContain('_broke_');
    expect(drawn(night(BROKE))).toContain('_broke_');
    expect(drawn(night({ ...APART_GUILTY, [LET_DOWN]: true }))).toContain('_broke_');
    expect(drawn(night(APART_GUILTY))).toContain('_unasked_');
    expect(drawn(night({ ...LOYAL, [DOUBT]: MISGIVINGS }))).toContain('_unasked_');
    // One kindness is not enough to go over on.
    expect(drawn(night({ ...LOYAL, [DOUBT]: 1 }))).toContain('_loyal_home');
    expect(drawn(night(LOYAL))).toBe('h3.spine.07_x_loyal_home');
    expect(drawn(night(LOYAL, 42, 'fac_augustus', dead(PARENT)))).toBe('h3.spine.07_y_loyal');
  });

  it('says what it will cost before you choose', () => {
    for (const flags of [SWORN, BROKE, APART_GUILTY, { ...SWORN, [MATCH_FLAG]: 'married' }]) {
      const s = startGame(night(flags), spineReg);
      expect(getPending(s, spineReg)?.text).toContain('everyone who shares your name will pay for it');
    }
  });

  it('works or fails, and the family pays either way', { timeout: SLOW }, () => {
    const seen = new Set<string>();
    for (const seed of SEEDS) {
      for (const label of [/^Wake your/, /^Go down/, /^Read the book/]) {
        const done = choose(
          night(SWORN, seed, 'fac_augustus', (d) => {
            you(d).command = seed % 2 === 0 ? 80 : 0;
          }),
          label,
        );
        seen.add(String(done.flags[ENDING_FLAG]));
        expect(done.flags[FAMILY_ANSWERED_FLAG], String(done.flags[ENDING_FLAG])).toBe(true);
        if (done.flags[ENDING_FLAG] === 'rising') {
          expect(done).toMatchObject({ status: 'playing', act: 4 });
          expect(done.flags).toMatchObject({ [SIDE_FLAG]: 'rising', 'h.sons': 'with' });
        } else {
          expect(done.status).toBe('dead');
          expect(done.flags[ENDING_FLAG]).toBe('fallen');
        }
      }
    }
    expect([...seen].sort()).toEqual(['fallen', 'rising']);
  });

  it('whoever married you pays too', { timeout: SLOW }, () => {
    const wed = choose(after(2, 42, 'fac_augustus', SWORN), /^Sign at every tab/);
    const spouse = Object.values(wed.npcs).find((n) => n.tags.includes(MATCH_TAG));
    if (!spouse) throw new Error('nobody married');
    for (const seed of SEEDS) {
      const done = choose(
        night({ ...SWORN, [MATCH_FLAG]: 'married' }, seed, 'fac_augustus', (d) => {
          Object.values(d.npcs)
            .find((n) => n.name === spouse.name || (n.tags.includes('542nd-class') && n.tags.includes('filler')))
            ?.tags.push(MATCH_TAG, 'a3-friend');
        }),
        /^Read the book/,
      );
      if (done.flags[ENDING_FLAG] !== 'rising') continue;
      expect(Object.values(done.npcs).find((n) => n.tags.includes(MATCH_TAG))?.tags).toContain(FAMILY_PAID_TAG);
    }
  });

  it('keeping your place starts the war on the Gold side, and nobody at home pays', () => {
    for (const flags of [SWORN, APART_GUILTY]) {
      const done = choose(night(flags), /^Shut the book, and go to bed/);
      expect(done).toMatchObject({ status: 'playing', act: 4 });
      expect(done.flags).toMatchObject({ [ENDING_FLAG]: 'gold', [SIDE_FLAG]: 'gold', 'h.sons': 'apart' });
      expect(done.flags[FAMILY_ANSWERED_FLAG]).toBeUndefined();
      expect(done.flags[KNIFE_FLAG]).toBeUndefined();
    }
  });

  it('the knife is for one who swore and broke it, and for nobody else', { timeout: SLOW }, () => {
    const fates = new Set<string>();
    for (const seed of [...SEEDS, 5, 6, 7, 8]) {
      const done = choose(night(BROKE, seed), /knife/);
      fates.add(String(done.flags[ENDING_FLAG]));
      if (done.status === 'playing') expect(done.flags).toMatchObject({ [KNIFE_FLAG]: true, [SIDE_FLAG]: 'gold' });
      else expect(done.status).toBe('dead');
    }
    expect([...fates].sort()).toEqual(['gold', 'knifed']);
    for (const flags of [SWORN, APART_GUILTY, LOYAL, { ...LOYAL, [DOUBT]: MISGIVINGS }]) {
      const view = getPending(startGame(night(flags), spineReg), spineReg);
      expect(view?.choices.map((c) => c.label).join(' ')).not.toMatch(/knife/);
    }
  });

  it('a loyal heir isn’t asked: the mines rise, and they are on the Gold side', () => {
    for (const label of [/^Dress/, /^Go home/, /^Get out/]) {
      const done = choose(night(LOYAL), label);
      expect(done).toMatchObject({ status: 'playing', act: 4 });
      expect(done.flags).toMatchObject({ [ENDING_FLAG]: 'gold', [SIDE_FLAG]: 'gold' });
      expect(done.flags[TREASON_FLAG]).toBeUndefined();
    }
  });
});

describe('the confrontation', () => {
  /** The file is burned and there is another copy: one roll at the top of the scale. */
  const caught = (flags: Flags, ...m: Mutate[]): GameState => {
    const start = after(4, 42, 'fac_augustus', { ...SWORN, 'h1.sibling_doubt': 3, ...flags }, ...m, (d) => {
      you(d).exposure = CONFRONT_EXPOSURE - 1;
    });
    return choose(start, /^Let them sign it, and/);
  };
  const cold: Mutate = (d) => {
    for (const n of Object.values(d.npcs)) n.opinionOfPlayer = 10;
  };

  it('somebody who loves you can stand up once, and then nobody', () => {
    expect(caught({}).pending?.event).toBe('h3.spine.x_confrontation_a_parent');
    expect(caught({}, dead(PARENT)).pending?.event).toBe('h3.spine.x_confrontation_b_sibling');
    expect(caught({}, cold).pending?.event).toBe('h3.spine.x_confrontation_z');
    const saved = choose(caught({}), /speak for you/);
    expect(saved.status).toBe('playing');
    expect(you(saved).exposure).toBeLessThanOrEqual(CONFRONT_RESET + 5);
    expect(saved.flags['a3.keeper_saved']).toBe(true);
    expect(caught({ 'a3.keeper_saved': true }).pending?.event).toBe('h3.spine.x_confrontation_z');
  });

  it('owning up spares the family', () => {
    const before = caught({});
    const done = choose(before, /only ever you/);
    expect(done.status).toBe('exposed');
    for (const id of FAMILY) {
      expect(done.npcs[id]?.alive).toBe(before.npcs[id]?.alive);
      expect(done.npcs[id]?.tags).not.toContain(FAMILY_PAID_TAG);
    }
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
function outcomes(effects: readonly unknown[]): Loose[][] {
  const own = effects as Loose[];
  const rolls = own.filter((e) => e.k === 'roll');
  if (rolls.length === 0) return [own];
  return rolls.flatMap((r) => [r.pass, r.fail].map((branch) => [...own, ...((branch ?? []) as Loose[])]));
}
const needsGuilt = (conditions: unknown): boolean =>
  ((conditions ?? []) as Loose[]).some((c) => c.k === 'flag' && c.flag === TREASON_FLAG);
const wordings = (e: EventDef): string[] => [e.text, ...(e.variants ?? []).map((v) => v.text)];

describe('the cards', () => {
  it('exposure rises only with the treason that causes it, or when there is a secret already', () => {
    for (const card of heirAct3) {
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

  it('are the heir’s alone, in Act 3, each with a choice that is always open', () => {
    const mine = new Set(heirAct3.map((e) => e.id));
    const inPlay = events.filter((e) => mine.has(e.id));
    expect(inPlay).toHaveLength(heirAct3.length);
    for (const e of inPlay) {
      expect(e.act, e.id).toBe(3);
      expect(JSON.stringify(e.conditions), e.id).toContain('npc_heir');
      expect(
        e.choices.some((c) => (c.requires ?? []).length === 0),
        e.id,
      ).toBe(true);
    }
    for (const player of [lykosRed, darrow]) {
      const state = produce(newGame({ seed: 42, content: canonContent, player }), (d) => {
        d.act = 3;
        d.turn = 30;
        Object.assign(d.flags, { ...SWORN, 'a2.placed': 'fac_augustus', 'a3.beat1': true });
      });
      for (const kind of ['spine', 'ambient', 'world'] as const) {
        expect(eligibleOfKind(state, fullReg, kind).filter((e) => mine.has(e.def.id))).toEqual([]);
      }
    }
  });

  it('are short, say "they" of the family, and repeat only with a second wording', () => {
    for (const e of heirAct3) {
      for (const text of wordings(e)) expect(text.split(/\s+/).length, `${e.id}: ${text}`).toBeLessThanOrEqual(95);
      expect(JSON.stringify(e), e.id).not.toMatch(/\b(himself|herself)\b/);
      expect(JSON.stringify(e), e.id).not.toContain("'t ");
    }
    for (const e of heirAct3Ambient.filter((c) => !c.unique)) {
      expect(e.cooldown, e.id).toBeGreaterThanOrEqual(3);
      expect(e.variants?.length ?? 0, e.id).toBeGreaterThanOrEqual(1);
    }
  });
});
