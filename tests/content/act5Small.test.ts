// The small pool of the years after the war (ticket E.4): two cards at most, after beats 2 and 4, for whoever lived.

import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { canonContent, darrow, heir, lykosRed } from '../../src/content';
import { events } from '../../src/content/events';
import { HEIR_ENDING_FLAG } from '../../src/content/events/heir/act4Shared';
import {
  beatFlag,
  BUILT_FLAG,
  DOOR_FLAG,
  HOME_FLAG,
  KIN_FLAG,
  SMALL_FLAG,
  SMALL_MAX,
  STORY_ENDS,
  tookSmall,
} from '../../src/content/events/act5/shared';
import { act5Small } from '../../src/content/events/act5/small';
import { advance, advanceWorld, buildRegistry, getPending, newGame, startGame, type GameState } from '../../src/sim';
import {
  ACT_STARTED_FLAG,
  EPILOGUE_ACT,
  EPILOGUE_STEP,
  FATE_FLAG,
  RISING_THEATRE,
  SIDE_FLAG,
  WAR_ENDING_FLAG,
  type Fate,
} from '../../src/sim/constants';
import { eligibleOfKind } from '../../src/sim/events/select';

const registry = buildRegistry(events);
const PLAYERS = { lykosRed, darrow, heir };
type Who = keyof typeof PLAYERS;

interface After {
  side: 'rising' | 'gold';
  ending: 'freed' | 'truce' | 'crushed';
  fate: Fate;
  /** The heir's own ending, where it changes what is true of them. */
  heirs?: readonly string[];
}
/** Every way to outlive the war. */
const AFTER: readonly After[] = [
  { side: 'rising', ending: 'freed', fate: 'won', heirs: ['free', 'servant', 'traitor', 'house', 'last'] },
  { side: 'rising', ending: 'truce', fate: 'won', heirs: ['free', 'traitor', 'house', 'last'] },
  { side: 'rising', ending: 'crushed', fate: 'underground', heirs: ['traitor', 'last'] },
  { side: 'gold', ending: 'freed', fate: 'fled', heirs: ['house', 'last'] },
  { side: 'gold', ending: 'freed', fate: 'unmasked', heirs: ['free'] },
  { side: 'gold', ending: 'truce', fate: 'signed', heirs: ['servant', 'traitor', 'house', 'last'] },
  { side: 'gold', ending: 'crushed', fate: 'won', heirs: ['servant', 'house', 'last'] },
];
const HELD = {
  freed: ['loc_agea', 'loc_phobos', 'loc_lykos', 'loc_yorkton'],
  truce: ['loc_lykos'],
  crushed: [],
} as const;

const SEASONS = 52;
const worlds = new Map<string, GameState>();
function grown(who: Who, seed: number): GameState {
  const key = `${who}:${String(seed)}`;
  let s = worlds.get(key);
  if (!s) {
    s = newGame({ seed, content: canonContent, player: PLAYERS[who] });
    for (let i = 0; i < SEASONS; i++) s = advanceWorld(s);
    worlds.set(key, s);
  }
  return s;
}

/** The first morning of Act 5, `a` being how the war ended. */
const peace = (who: Who, seed: number, a: After, own?: string): GameState =>
  produce(grown(who, seed), (d) => {
    d.act = EPILOGUE_ACT;
    d.pending = null;
    d.ending = { status: 'won', text: 'It ends.' };
    Object.assign(d.flags, {
      [ACT_STARTED_FLAG]: d.turn,
      [SIDE_FLAG]: a.side,
      [WAR_ENDING_FLAG]: a.ending,
      [FATE_FLAG]: a.fate,
      ...(own === undefined ? {} : { [HEIR_ENDING_FLAG]: own }),
    });
    d.world.conflicts = [];
    for (const id of RISING_THEATRE) {
      const l = d.world.locations[id];
      if (l) l.controller = (HELD[a.ending] as readonly string[]).includes(id) ? 'fac_sons' : 'fac_augustus';
    }
    if (d.player) d.player.location = a.fate === 'fled' ? 'loc_luna' : 'loc_agea';
  });
/** Beat `n` has just been played, and `flags` say how. */
const afterBeat = (s: GameState, n: number, flags: GameState['flags'] = {}): GameState =>
  produce(s, (d) => {
    for (let b = 1; b <= n; b++) d.flags[beatFlag(b)] = true;
    d.turn += (n - 1) * EPILOGUE_STEP;
    Object.assign(d.flags, flags);
  });
const open = (s: GameState): string[] => eligibleOfKind(s, registry, 'world').map((c) => c.def.id);

const cases = (Object.keys(PLAYERS) as Who[]).flatMap((who) =>
  AFTER.flatMap((a) =>
    (who === 'heir' ? (a.heirs ?? []) : [undefined]).map((own) => ({
      name: [who, a.side, a.ending, a.fate, own ?? ''].join(' ').trim(),
      who,
      a,
      own,
    })),
  ),
);

/** Plays an epilogue from its first morning, and says what came, with the season of each. */
function play(start: GameState, step: number): { id: string; turn: number }[] {
  let s = startGame(start, registry);
  const seen: { id: string; turn: number }[] = [];
  for (let n = 0; n < 20 && s.status === 'playing'; n++) {
    const view = getPending(s, registry);
    if (!view) break;
    seen.push({ id: view.event, turn: s.turn });
    const can = view.choices.flatMap((c, i) => (c.enabled && c.label !== STORY_ENDS ? [i] : []));
    s = advance(s, { choice: can[(n * step) % can.length] ?? 0 }, registry);
  }
  expect(s.status).not.toBe('playing');
  return seen;
}

describe('the small pool', () => {
  it('is all world cards of Act 5, once each, and every choice counts', () => {
    expect(act5Small.length).toBeGreaterThanOrEqual(14);
    for (const d of act5Small) {
      expect(d.id).toMatch(/^a5\.small\./);
      expect([d.act, d.kind, d.unique], d.id).toEqual([EPILOGUE_ACT, 'world', true]);
      for (const c of d.choices) {
        expect(c.effects, `${d.id}: ${c.label}`).toContainEqual(tookSmall);
        const words = (c.resultText ?? '').split(/\s+/).length;
        expect(words, `${d.id}: ${c.label}`).toBeGreaterThanOrEqual(15);
        expect(words, `${d.id}: ${c.label}`).toBeLessThanOrEqual(45);
      }
      expect(d.text.split(/\s+/).length, d.id).toBeLessThanOrEqual(95);
    }
  });

  it.each(cases)('has at least 4 to choose from both times: $name', ({ who, a, own }) => {
    for (const seed of [1, 2, 3]) {
      const start = peace(who, seed, a, own);
      // The barest answers: none of the cards that need an earlier one can come.
      const plain = { [HOME_FLAG]: 'post', [DOOR_FLAG]: 'nobody', [BUILT_FLAG]: 'bread', [KIN_FLAG]: 'none' };
      expect(open(afterBeat(start, 1, plain))).toEqual([]);
      const first = open(afterBeat(start, 2, plain));
      expect(first.length, first.join()).toBeGreaterThanOrEqual(4);
      expect(open(afterBeat(start, 2, { ...plain, [SMALL_FLAG]: 1 }))).toEqual([]);
      expect(open(afterBeat(start, 3, { ...plain, [SMALL_FLAG]: 1 }))).toEqual([]);
      // One of them has gone by then.
      const second = open(afterBeat(start, 4, { ...plain, [SMALL_FLAG]: 1 }));
      expect(second.length - 1, second.join()).toBeGreaterThanOrEqual(4);
      expect(open(afterBeat(start, 4, { ...plain, [SMALL_FLAG]: SMALL_MAX }))).toEqual([]);
    }
  });

  it.each(cases)(
    'comes at most twice a game, never twice in a season, and never before beat 2: $name',
    ({ who, a, own, name }) => {
      for (const step of [1, 2]) {
        const seen = play(peace(who, 4, a, own), step);
        const small = seen.filter((c) => c.id.startsWith('a5.small.'));
        expect(small.length, name).toBeLessThanOrEqual(SMALL_MAX);
        expect(small.length, name).toBeGreaterThan(0);
        expect(new Set(small.map((c) => c.turn)).size, name).toBe(small.length);
        expect(
          seen.findIndex((c) => c.id.startsWith('a5.small.')),
          name,
        ).toBeGreaterThanOrEqual(2);
      }
    },
  );
});

describe('who a small card is for', () => {
  const at = (who: Who, fate: Fate, ending: After['ending'], own?: string, flags: GameState['flags'] = {}) => {
    const a = AFTER.find((x) => x.fate === fate && x.ending === ending);
    if (!a) throw new Error(`no such ending: ${fate} ${ending}`);
    return open(afterBeat(peace(who, 2, a, own), 4, { [SMALL_FLAG]: 1, ...flags })).map((id) => id.slice(9));
  };

  it('nobody is found, by the post or by a crowd, while they live under another name', () => {
    for (const who of ['lykosRed', 'darrow', 'heir'] as const) {
      const ids = at(who, 'underground', 'crushed', 'traitor', { [KIN_FLAG]: 'apart' });
      expect(ids).toEqual(expect.arrayContaining(['cousin', 'holiday']));
      for (const id of ['letter', 'enemy', 'signature', 'statue', 'socks', 'head', 'supper', 'winter', 'vote'])
        expect(ids).not.toContain(id);
    }
  });

  it('a statue, an election and a winter are for the side that rose, where it held', () => {
    for (const ending of ['freed', 'truce'] as const)
      expect(at('darrow', 'won', ending)).toEqual(expect.arrayContaining(['statue', 'vote', 'winter']));
    for (const ids of [at('darrow', 'signed', 'truce'), at('darrow', 'won', 'crushed'), at('darrow', 'fled', 'freed')])
      for (const id of ['statue', 'vote', 'winter', 'cousin', 'holiday']) expect(ids).not.toContain(id);
  });

  it('the hut is on the line, and the club is for those who left', () => {
    expect(at('lykosRed', 'signed', 'truce')).toContain('hen');
    expect(at('lykosRed', 'won', 'freed')).not.toContain('hen');
    expect(at('lykosRed', 'fled', 'freed')).toContain('club');
    expect(at('lykosRed', 'signed', 'truce')).not.toContain('club');
  });

  it('there is no hut, no statue and no election once the Sons hold nothing', () => {
    const a = AFTER.find((x) => x.side === 'rising' && x.ending === 'truce');
    if (!a) throw new Error('no truce');
    const s = produce(afterBeat(peace('lykosRed', 2, a), 2), (d) => {
      for (const id of RISING_THEATRE) {
        const l = d.world.locations[id];
        if (l?.controller === 'fac_sons') l.controller = 'fac_augustus';
      }
    });
    for (const id of ['hen', 'statue', 'vote']) expect(open(s)).not.toContain(`a5.small.${id}`);
  });

  it('news of an election is from somewhere else, and only a generated Gold comes with questions', () => {
    const def = (name: string) => act5Small.find((d) => d.id === `a5.small.${name}`);
    expect(def('vote')?.place).toMatchObject({ pick: 'held', away: true });
    expect(def('head')?.cast?.head?.tags).toContain('filler');
  });

  it('a Red and a Gold each have their own', () => {
    const red = at('lykosRed', 'won', 'freed');
    const gold = at('heir', 'won', 'freed', 'free');
    expect(red).toEqual(expect.arrayContaining(['dark', 'supper']));
    expect(gold).toEqual(expect.arrayContaining(['spoon', 'sums']));
    for (const id of ['spoon', 'sums']) expect(red).not.toContain(id);
    for (const id of ['dark', 'supper']) expect(gold).not.toContain(id);
  });

  it('an heir kept indoors, or left out of the pardon, meets nothing in the street', () => {
    const kept = at('heir', 'won', 'truce', 'house');
    for (const id of ['statue', 'medal', 'signature', 'hen', 'winter']) expect(kept).not.toContain(id);
    const named = at('heir', 'won', 'truce', 'traitor');
    for (const id of ['statue', 'hen', 'song']) expect(named).not.toContain(id);
  });

  it('the earlier answers come back', () => {
    const with_ = (flags: GameState['flags']) => at('lykosRed', 'won', 'truce', undefined, flags);
    expect(with_({ [HOME_FLAG]: 'away' })).toContain('bet');
    expect(with_({ [DOOR_FLAG]: 'open' })).toContain('cup');
    expect(with_({ [BUILT_FLAG]: 'names' })).toContain('wall');
    expect(with_({ [KIN_FLAG]: 'apart' })).toContain('socks');
    const none = with_({ [HOME_FLAG]: 'post', [DOOR_FLAG]: 'settled', [BUILT_FLAG]: 'school', [KIN_FLAG]: 'kept' });
    for (const id of ['bet', 'cup', 'wall', 'socks']) expect(none).not.toContain(id);
  });
});
