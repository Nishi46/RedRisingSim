// The Act 1 spine (ticket 3.5b, docs/ACT1_STORY.md): the six beats played in real games on the canon world. Only spine
// cards are loaded, so the engine ticks the world through the seasons in between. A stub Act 2 card stands in for
// the content after the Carving, so the game has something to draw once the act moves on.

import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { act1Events } from '../../src/content/events/act1';
import { act1Spine, BEAT_FROM } from '../../src/content/events/act1/spine';
import { canonContent, lykosRed } from '../../src/content/index';
import {
  advance,
  buildRegistry,
  getPending,
  newGame,
  startGame,
  type EventDef,
  type GameState,
  type NpcId,
  type PendingView,
  type WorldEvent,
  type WorldEventType,
} from '../../src/sim';

const actTwoRest: EventDef = {
  id: 'a2.test.rest',
  act: 2,
  kind: 'ambient',
  title: 'Rest',
  text: 'A quiet season.',
  choices: [
    { label: 'Rest', effects: [] },
    { label: 'Wait', effects: [] },
  ],
};
const reg = buildRegistry([...act1Spine, actTwoRest]);

const SEEDS = [1, 2, 3, 7, 42];
const MAX_CARDS = 60;

/** Picks a choice index for the waiting card. */
type Policy = (view: PendingView, state: GameState) => number;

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

/** Joins the Sons, never risks the gallows rescue. */
const joiner = byLabel(/^Stand still/, /^Go with them/, /^Ask what they need/);
/** Refuses the Sons every time. */
const refuser = byLabel(/^Stand still/, /^Say no/, /^Ask them to let you go/, /^Go back to the drill/);
const firstEnabled: Policy = (view) => enabled(view)[0] ?? 0;
const lastEnabled: Policy = (view) => enabled(view).at(-1) ?? 0;

interface Shown {
  event: string;
  turn: number;
  cast: Readonly<Record<string, NpcId>>;
}

/** Plays from `state` (a game already started) until Act 1 is over or the game ends. */
function playOut(start: GameState, policy: Policy): { state: GameState; shown: Shown[] } {
  let state = start;
  const shown: Shown[] = [];
  for (let i = 0; i < MAX_CARDS && state.status === 'playing' && state.act === 1; i++) {
    const view = getPending(state, reg);
    if (view === null || state.pending === null) throw new Error('no card waiting');
    shown.push({ event: view.event, turn: state.turn, cast: state.pending.cast });
    state = advance(state, { choice: policy(view, state) }, reg);
  }
  return { state, shown };
}

const fresh = (seed: number): GameState => newGame({ seed, content: canonContent, player: lykosRed });
const play = (seed: number, policy: Policy) => playOut(startGame(fresh(seed), reg), policy);

const beatOf = (id: string): number => Number(/^a1\.spine\.0(\d)_/.exec(id)?.[1] ?? NaN);

/** The canon world at `turn` with the story already past these flags (no card drawn yet). */
function storyAt(seed: number, turn: number, flags: string[], mutate?: (d: GameState) => void): GameState {
  return produce(fresh(seed), (d) => {
    d.turn = turn;
    for (const f of flags) d.flags[f] = true;
    mutate?.(d);
  });
}

function killNpc(d: GameState, id: NpcId): void {
  const npc = d.npcs[id];
  if (!npc) throw new Error(`no ${id}`);
  npc.alive = false;
}

/** A world event of `type` at Lykos last season. */
function happenedAtLykos(d: GameState, type: WorldEventType, id = 'we_test1'): void {
  d.chronicle.push({
    id: id as WorldEvent['id'],
    turn: d.turn - 1,
    type,
    scope: 'world',
    text: `A ${type} at Lykos.`,
    refs: ['loc_lykos'],
    causes: [],
    deltas: [],
    tags: [],
  });
}

const BEFORE_TRAGEDY = ['a1.beat1', 'a1.beat2', 'a1.beat3'];
const BEFORE_RECRUITING = [...BEFORE_TRAGEDY, 'a1.beat4'];
const drawn = (state: GameState) => startGame(state, reg).pending;

describe('the Act 1 spine', () => {
  it('spaces the beats so Act 1 lasts 10 to 15 seasons, with room for ambient cards between them', () => {
    expect(BEAT_FROM.tragedy).toBeGreaterThanOrEqual(7);
    expect(BEAT_FROM.recruitment).toBeGreaterThanOrEqual(BEAT_FROM.tragedy + 2);
    expect(BEAT_FROM.carving).toBeGreaterThanOrEqual(BEAT_FROM.recruitment + 2);
  });

  it('fires beat 1 first and each beat only after the previous one, at or after its season', () => {
    const minTurn = [
      0,
      BEAT_FROM.quotaDay,
      BEAT_FROM.family,
      BEAT_FROM.whispers,
      BEAT_FROM.tragedy,
      BEAT_FROM.recruitment,
      BEAT_FROM.carving,
    ];
    for (const seed of SEEDS) {
      for (const policy of [joiner, firstEnabled, lastEnabled]) {
        const { shown } = play(seed, policy);
        expect(shown[0]?.event).toBe('a1.spine.01_quota_day');
        const beats = shown.map((s) => beatOf(s.event));
        expect(beats.every((b) => Number.isInteger(b))).toBe(true);
        // Never goes back, never skips a beat.
        beats.forEach((b, i) => {
          const prev = beats[i - 1] ?? 1;
          expect(b === prev || b === prev + 1).toBe(true);
        });
        // The faked hanging is chained straight from the gallows, in the tragedy's season, and the wait in Yorkton
        // starts the season after joining.
        const gated = shown.filter((s) => !/05_(recruitment_gallows|wait_)/.test(s.event));
        for (const s of gated) expect(s.turn).toBeGreaterThanOrEqual(minTurn[beatOf(s.event)] ?? 0);
      }
    }
  });

  it('joining the Sons leads to the Carving and Act 2, presenting as a Gold', () => {
    for (const seed of SEEDS) {
      const { state, shown } = play(seed, joiner);
      expect(state.status).toBe('playing');
      expect(state.act).toBe(2);
      expect(state.player?.presentedColor).toBe('gold');
      expect(state.player?.trueColor).toBe('red');
      expect(state.player?.location).toBe('loc_yorkton');
      expect(state.flags['a1.joined']).toBe(true);
      const events = shown.map((s) => s.event);
      expect(events.slice(-3)).toEqual([
        expect.stringMatching(/^a1\.spine\.06_carving(_cell)?$/) as unknown,
        'a1.spine.06_carving_mirror',
        'a1.spine.06_carving_lessons',
      ]);
      expect(state.chronicle.some((e) => e.type === 'story' && e.text.includes('Carver'))).toBe(true);
      // Act 1 lasts 10–15 seasons (docs/ACT1_STORY.md).
      expect(state.turn).toBeGreaterThanOrEqual(11);
      expect(state.turn).toBeLessThanOrEqual(15);
    }
  });

  it('refusing the Sons twice ends in a quiet life', () => {
    for (const seed of SEEDS) {
      const { state, shown } = play(seed, refuser);
      expect(state.status).toBe('quiet');
      expect(state.act).toBe(1);
      expect(state.lastResult?.endText).toMatch(/back down into the dark/);
      expect(shown.at(-1)?.event).toMatch(/^a1\.spine\.05_recruitment_again(_cell)?$/);
    }
  });

  it('never kills Sorcha, whatever the player chooses', () => {
    for (const seed of SEEDS) {
      for (const policy of [joiner, refuser, firstEnabled, lastEnabled]) {
        const { state, shown } = play(seed, policy);
        expect(state.npcs.npc_sorcha?.alive).toBe(true);
        const tragedies = shown.filter((s) => s.event.startsWith('a1.spine.04_tragedy_'));
        expect(tragedies).toHaveLength(1);
        for (const s of tragedies) expect(s.cast.victim).not.toBe('npc_sorcha');
      }
    }
  }, 20_000);

  it('the cut-down at the gallows ends in death or in the Sons faking the hanging', () => {
    const outcomes = new Set<string>();
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8, 42]) {
      const s = startGame(
        storyAt(seed, BEAT_FROM.tragedy, BEFORE_TRAGEDY, (d) => {
          happenedAtLykos(d, 'riot');
        }),
        reg,
      );
      const view = getPending(s, reg);
      expect(view?.event).toMatch(/^a1\.spine\.04_tragedy_hanging_/);
      const cut = view?.choices.findIndex((c) => c.label === 'Cut the body down') ?? -1;
      const after = advance(s, { choice: cut }, reg);
      if (after.status === 'dead') outcomes.add('dead');
      else {
        expect(after.pending?.event).toBe('a1.spine.05_recruitment_gallows');
        expect(after.flags['a1.cut_down']).toBe(true);
        outcomes.add('rescued');
      }
    }
    expect([...outcomes].sort()).toEqual(['dead', 'rescued']);
  });

  it('is deterministic: same seed and choices, same game', () => {
    for (const policy of [joiner, lastEnabled]) {
      expect(play(42, policy)).toEqual(play(42, policy));
    }
  });
});

describe('beat 4: the tragedy', () => {
  it('takes Tadhg when the player is unmarried, Brigid when married', () => {
    expect(drawn(storyAt(42, BEAT_FROM.tragedy, BEFORE_TRAGEDY))?.cast.victim).toBe('npc_tadhg');
    expect(drawn(storyAt(42, BEAT_FROM.tragedy, [...BEFORE_TRAGEDY, 'a1.married']))?.cast.victim).toBe('npc_brigid');
  });

  it('takes the other one when the usual victim is already dead', () => {
    const married = drawn(
      storyAt(42, BEAT_FROM.tragedy, [...BEFORE_TRAGEDY, 'a1.married'], (d) => {
        killNpc(d, 'npc_brigid');
      }),
    );
    expect(married?.event).toBe('a1.spine.04_tragedy_cave_in_sibling');
    expect(married?.cast.victim).toBe('npc_tadhg');

    const single = drawn(
      storyAt(42, BEAT_FROM.tragedy, BEFORE_TRAGEDY, (d) => {
        killNpc(d, 'npc_tadhg');
      }),
    );
    expect(single?.event).toBe('a1.spine.04_tragedy_cave_in_beloved');
    expect(single?.cast.victim).toBe('npc_brigid');
  });

  it('takes a clansfolk friend, never Sorcha, when Brigid and Tadhg are both dead', () => {
    for (const seed of SEEDS) {
      const s = startGame(
        storyAt(seed, BEAT_FROM.tragedy, BEFORE_TRAGEDY, (d) => {
          killNpc(d, 'npc_brigid');
          killNpc(d, 'npc_tadhg');
        }),
        reg,
      );
      expect(s.pending?.event).toBe('a1.spine.04_tragedy_cave_in_clan');
      const victim = s.pending?.cast.victim;
      expect(victim).toBeDefined();
      expect(victim).not.toBe('npc_sorcha');
      expect(s.npcs[victim ?? 'npc_none']?.tags).toContain('clan');
      const after = advance(s, { choice: 1 }, reg);
      expect(after.npcs[victim ?? 'npc_none']?.alive).toBe(false);
      expect(after.npcs.npc_sorcha?.alive).toBe(true);
    }
  });

  it('is shaped by the world: a rising, a riot, a missed quota, or else a cave-in', () => {
    const at = (type: WorldEventType | null) =>
      drawn(
        storyAt(42, BEAT_FROM.tragedy, BEFORE_TRAGEDY, (d) => {
          if (type) happenedAtLykos(d, type);
        }),
      );
    expect(at('revolt')?.event).toBe('a1.spine.04_tragedy_rising_sibling');
    expect(at('riot')?.event).toBe('a1.spine.04_tragedy_hanging_sibling');
    expect(at('quota_shortfall')?.event).toBe('a1.spine.04_tragedy_quota_sibling');
    expect(at(null)?.event).toBe('a1.spine.04_tragedy_cave_in_sibling');
    // Crackdowns follow every missed quota at Lykos, so one alone doesn't choose a hanging.
    expect(at('crackdown')?.event).toBe('a1.spine.04_tragedy_cave_in_sibling');
    // A hanging cites the world event that caused it.
    expect(at('riot')?.causes).toEqual(['we_test1']);
  });

  it('a hanging goes into the world chronicle with the victim and the player named', () => {
    const s = startGame(
      storyAt(42, BEAT_FROM.tragedy, [...BEFORE_TRAGEDY, 'a1.knows_song'], (d) => {
        happenedAtLykos(d, 'riot');
      }),
      reg,
    );
    const sing = getPending(s, reg)?.choices.findIndex((c) => c.label.startsWith('Sing')) ?? -1;
    const after = advance(s, { choice: sing }, reg);
    const line = after.chronicle.find((e) => e.type === 'story' && e.scope === 'world');
    expect(line?.text).toMatch(/^Tadhg was hanged at Lykos\. .+ sang the forbidden song/);
    expect(line?.causes).toEqual(['we_test1']);
    expect(after.npcs.npc_tadhg?.alive).toBe(false);
  });
});

describe('beat 5: recruitment', () => {
  it('shows the surface through a window, or the broadcast once the Lie is revealed', () => {
    expect(drawn(storyAt(42, BEAT_FROM.recruitment, BEFORE_RECRUITING))?.event).toBe('a1.spine.05_recruitment');
    const revealed = storyAt(42, BEAT_FROM.recruitment, BEFORE_RECRUITING, (d) => {
      d.world.lieRevealed = true;
    });
    expect(drawn(revealed)?.event).toBe('a1.spine.05_recruitment_holo');
  });

  it('falls to another Red of the Sons when Narol is dead', () => {
    const s = startGame(
      storyAt(42, BEAT_FROM.recruitment, BEFORE_RECRUITING, (d) => {
        killNpc(d, 'npc_narol');
      }),
      reg,
    );
    expect(s.pending?.event).toBe('a1.spine.05_recruitment_cell');
    const sons = s.pending?.cast.sons ?? 'npc_none';
    expect(s.npcs[sons]?.tags).toContain('sons-cell');
    expect(s.npcs[sons]?.color).toBe('red');
    // Joining still works.
    const join = getPending(s, reg)?.choices.findIndex((c) => c.label === 'Go with them') ?? -1;
    const after = advance(s, { choice: join }, reg);
    expect(after.flags['a1.joined']).toBe(true);
    expect(after.player?.location).toBe('loc_yorkton');
  });

  it('an informer has to win the Sons over', () => {
    const view = getPending(
      startGame(storyAt(42, BEAT_FROM.recruitment, [...BEFORE_RECRUITING, 'a1.informed']), reg),
      reg,
    );
    expect(view?.choices.find((c) => c.label === 'Go with them')?.enabled).toBe(false);
    expect(view?.choices.find((c) => c.label.startsWith('Swear'))?.enabled).toBe(true);
  });
});

describe('waiting in Yorkton for the Carving', () => {
  const full = buildRegistry([...act1Events, actTwoRest]);
  /** The cards shown from the first season after joining until the Carver's table. */
  function waitFrom(turn: number, flags: string[], mutate?: (d: GameState) => void): string[] {
    let s = startGame(
      storyAt(42, turn, [...BEFORE_RECRUITING, 'a1.joined', ...flags], (d) => {
        if (d.player) d.player.location = 'loc_yorkton';
        mutate?.(d);
      }),
      full,
    );
    const shown: string[] = [];
    while (s.pending !== null && !s.pending.event.startsWith('a1.spine.06_')) {
      shown.push(s.pending.event);
      s = advance(s, { choice: firstEnabled(getPending(s, full) as PendingView, s) }, full);
    }
    return shown;
  }

  it('fills even the longest wait with Yorkton cards, never one of the mines', () => {
    // The earliest anyone joins is the tragedy's own season, so the wait starts the season after.
    const longest = BEAT_FROM.carving - BEAT_FROM.tragedy - 1;
    for (const flags of [[], ['a1.cut_down'], ['a1.married'], ['a1.informed'], ['a1.cut_down', 'a1.informed']]) {
      for (const orphan of [false, true]) {
        const shown = waitFrom(BEAT_FROM.tragedy + 1, flags, (d) => {
          if (orphan) killNpc(d, 'npc_sorcha');
        });
        expect(shown).toHaveLength(longest);
        expect(new Set(shown).size).toBe(longest);
        for (const e of shown) expect(e).toMatch(/^a1\.spine\.05_wait_/);
      }
    }
  });

  it('opens with home for the hanged and the widowed, and with the informer’s past for an informer', () => {
    const first = (flags: string[]) => waitFrom(BEAT_FROM.carving - 1, flags)[0];
    expect(first(['a1.cut_down'])).toBe('a1.spine.05_wait_1_home');
    expect(first(['a1.married'])).toBe('a1.spine.05_wait_1_home');
    expect(first(['a1.informed'])).toBe('a1.spine.05_wait_2_informer');
    expect(first([])).toBe('a1.spine.05_wait_3_sky');
  });
});

describe('fallbacks for the Sons', () => {
  it('beat 3 comes from another Red of the Sons when Narol is dead', () => {
    const s = startGame(
      storyAt(42, BEAT_FROM.whispers, ['a1.beat1', 'a1.beat2'], (d) => {
        killNpc(d, 'npc_narol');
      }),
      reg,
    );
    expect(s.pending?.event).toBe('a1.spine.03_whispers_cell');
  });

  it('beat 6 is explained by another Red of the Sons when Dancer is dead, and still ends Act 1', () => {
    let s = startGame(
      storyAt(42, BEAT_FROM.carving, [...BEFORE_RECRUITING, 'a1.joined'], (d) => {
        killNpc(d, 'npc_dancer');
        killNpc(d, 'npc_mickey');
        killNpc(d, 'npc_matteo');
        const p = d.player;
        if (p) p.location = 'loc_yorkton';
      }),
      reg,
    );
    expect(s.pending?.event).toBe('a1.spine.06_carving_cell');
    s = playOut(s, firstEnabled).state;
    expect(s.act).toBe(2);
    expect(s.status).toBe('playing');
    expect(s.player?.presentedColor).toBe('gold');
  });
});
