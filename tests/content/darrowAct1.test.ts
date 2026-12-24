// Darrow's Act 1 (ticket D.2, docs/DARROW_STORY.md): his six beats in real games on the canon world, with Eo hanged and
// with Eo alive, the quiet lives, and every fallback for the dead. The spine tests load only his spine, so the engine
// ticks the world through the seasons in between; the playthroughs of seed 42 load every event there is.

import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { canonContent, darrow, lykosRed } from '../../src/content';
import { events } from '../../src/content/events';
import { BEAT_FROM } from '../../src/content/events/act1/spine';
import { darrowEvents } from '../../src/content/events/darrow';
import { darrowAct1Ambient } from '../../src/content/events/darrow/act1Ambient';
import { darrowAct1Spine, SILENCED_OPINION } from '../../src/content/events/darrow/act1Spine';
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
  type WorldEventType,
} from '../../src/sim';
import { eligibleOfKind } from '../../src/sim/events/select';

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
const spineReg = buildRegistry([...darrowAct1Spine, actTwoRest]);
const fullReg = buildRegistry(events);
type Registry = typeof spineReg;

const SEEDS = [1, 2, 3, 7, 42];
const MAX_CARDS = 80;
/** For the tests that play many whole games: the default 5 s is short on a busy machine. */
const SLOW = 30_000;

type Policy = (view: PendingView) => number;
const enabled = (view: PendingView): number[] => view.choices.flatMap((c, i) => (c.enabled ? [i] : []));
/** The first enabled choice matching the earliest pattern; else the last enabled one (usually the careful one). */
const byLabel =
  (...wanted: RegExp[]): Policy =>
  (view) => {
    for (const re of wanted) {
      const i = view.choices.findIndex((c) => c.enabled && re.test(c.label));
      if (i >= 0) return i;
    }
    return enabled(view).at(-1) ?? 0;
  };
const JOIN = [/^Go with the Sons/, /^Ask what they need/];
const garden = /^Go with her/;
/** Canon: the garden, her song, the burial, his own rope. */
const canonRoad = byLabel(garden, /^Let her sing/, /^Cut her down/, ...JOIN);
/** He hangs in her place. */
const inHerPlace = byLabel(garden, /^Take the garden/, ...JOIN);
/** She sings, he leaves her there, and joins later. */
const leavesHer = byLabel(/^Let her sing/, /^Leave her/, ...JOIN);
const REFUSE = [/^Say you have a clan/, /^Ask them to send you home/, /^Go back to the drill/];
const firstEnabled: Policy = (view) => enabled(view)[0] ?? 0;
const lastEnabled: Policy = (view) => enabled(view).at(-1) ?? 0;

interface Shown {
  event: string;
  turn: number;
  text: string;
}

function playOut(start: GameState, policy: Policy, reg: Registry): { state: GameState; shown: Shown[] } {
  let state = start;
  const shown: Shown[] = [];
  for (let i = 0; i < MAX_CARDS && state.status === 'playing' && state.act === 1; i++) {
    const view = getPending(state, reg);
    if (view === null) throw new Error('no card waiting');
    shown.push({ event: view.event, turn: state.turn, text: view.text });
    state = advance(state, { choice: policy(view) }, reg);
  }
  return { state, shown };
}

const fresh = (seed: number): GameState => newGame({ seed, content: canonContent, player: darrow });
const replay = (seed: number, policy: Policy, reg: Registry = spineReg) =>
  playOut(startGame(fresh(seed), reg), policy, reg);
/** Each game is played once and shared between the tests that look at it. */
const games = new Map<Policy, Map<string, ReturnType<typeof playOut>>>();
function play(seed: number, policy: Policy, reg: Registry = spineReg): ReturnType<typeof playOut> {
  const ofPolicy = games.get(policy) ?? new Map<string, ReturnType<typeof playOut>>();
  games.set(policy, ofPolicy);
  const key = `${reg === fullReg ? 'full' : 'spine'}:${String(seed)}`;
  const done = ofPolicy.get(key) ?? replay(seed, policy, reg);
  ofPolicy.set(key, done);
  return done;
}

function storyAt(turn: number, flags: string[], mutate?: (d: GameState) => void, seed = 42): GameState {
  return produce(fresh(seed), (d) => {
    d.turn = turn;
    for (const f of flags) d.flags[f] = true;
    mutate?.(d);
  });
}

const dead =
  (...ids: NpcId[]) =>
  (d: GameState): void => {
    for (const id of ids) {
      const npc = d.npcs[id];
      if (!npc) throw new Error(`no ${id}`);
      npc.alive = false;
    }
  };

function happenedAtLykos(d: GameState, type: WorldEventType): void {
  d.chronicle.push({
    id: 'we_test1',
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

const drawn = (state: GameState): string | undefined => startGame(state, spineReg).pending?.event;
/** The state after taking the choice whose label matches. */
function choose(state: GameState, label: RegExp): GameState {
  const started = state.pending === null ? startGame(state, spineReg) : state;
  const view = getPending(started, spineReg);
  const i = view?.choices.findIndex((c) => label.test(c.label)) ?? -1;
  expect(i, `${String(view?.event)} has no choice ${String(label)}`).toBeGreaterThanOrEqual(0);
  return advance(started, { choice: i }, spineReg);
}

const BEFORE_SONG = ['d1.beat1', 'd1.beat2', 'a1.beat2', 'd1.beat3'];
const AFTER_SONG = [...BEFORE_SONG, 'd1.beat4'];
const moveTo =
  (loc: 'loc_yorkton') =>
  (d: GameState): void => {
    if (d.player) d.player.location = loc;
  };

function expectCarved(state: GameState): void {
  expect(state.status).toBe('playing');
  expect(state.act).toBe(2);
  expect(state.player?.presentedColor).toBe('gold');
  expect(state.player?.trueColor).toBe('red');
  expect(state.player?.location).toBe('loc_yorkton');
  expect(state.flags['d1.joined']).toBe(true);
}

describe('seed 42 as Darrow, with every card in the game', () => {
  it('reaches the Carving with Eo hanged', () => {
    const { state, shown } = play(42, canonRoad, fullReg);
    expectCarved(state);
    expect(state.flags).toMatchObject({
      'd1.eo_dead': true,
      'd1.hanged': true,
      'a1.beat2': true,
      'a1.knows_song': true,
    });
    expect(state.flags['d1.eo_lives']).toBeUndefined();
    expect(state.flags['d1.eo_lost']).toBeUndefined();
    expect(state.npcs.npc_eo).toMatchObject({ alive: false, knowsSecret: false });
    const ids = shown.map((s) => s.event);
    const song = ids.findIndex((id) => id.startsWith('d1.spine.04_song_'));
    expect(ids.slice(song + 1, song + 3)).toEqual(['d1.spine.04_song_burial', 'd1.spine.05_rope_burial']);
    expect(ids).toContain('d1.spine.06_carving_song');
    expect(state.flags['d1.knows_child']).toBe(true);
    expect(state.turn).toBeGreaterThanOrEqual(10);
    expect(state.turn).toBeLessThanOrEqual(15);
  });

  it('reaches the Carving with Eo alive, who then knows what he is', () => {
    const { state, shown } = play(42, inHerPlace, fullReg);
    expectCarved(state);
    expect(state.flags).toMatchObject({ 'd1.eo_lives': true, 'd1.hanged': true, 'd1.garden': true });
    expect(state.flags['d1.eo_dead']).toBeUndefined();
    expect(state.flags['d1.eo_silenced']).toBeUndefined();
    expect(state.npcs.npc_eo).toMatchObject({ alive: true, knowsSecret: true });
    expect(shown.map((s) => s.event)).toEqual(
      expect.arrayContaining(['d1.spine.05_rope_garden', 'd1.spine.05_wait_2_eo', 'd1.spine.06_carving_eo']),
    );
  });

  it('never shows him the original Red’s own cards, a mine in Yorkton, or a name that isn’t his clan’s', () => {
    for (const policy of [canonRoad, inHerPlace, leavesHer, firstEnabled]) {
      const { shown } = play(42, policy, fullReg);
      let away = false;
      for (const s of shown) {
        expect(s.event).not.toMatch(/^a1\.spine\.|tadhg_dare|red_flower|narol_drunk|helldiver_race/);
        if (!s.event.startsWith('d1.mine.two_helldivers'))
          expect(s.text, s.event).not.toMatch(/Omicron|Sorcha|Tadhg|Brigid|Faolan/);
        if (away) expect(s.event).toMatch(/^d1\.spine\./);
        if (s.event.startsWith('d1.spine.05_safehouse')) away = true;
      }
    }
  });

  it('is deterministic', () => {
    expect(replay(42, canonRoad, fullReg)).toEqual(play(42, canonRoad, fullReg));
  });
});

describe("Darrow's Act 1 spine", () => {
  const beatOf = (id: string): number => Number(/^d1\.spine\.0(\d)_/.exec(id)?.[1] ?? NaN);

  it('plays the beats in order from the Laurel, never before their season', { timeout: SLOW }, () => {
    const from = [0, BEAT_FROM.quotaDay, BEAT_FROM.family, BEAT_FROM.whispers, BEAT_FROM.tragedy, 0, BEAT_FROM.carving];
    for (const seed of SEEDS) {
      for (const policy of [canonRoad, inHerPlace, leavesHer, firstEnabled, lastEnabled]) {
        const { shown } = play(seed, policy);
        expect(shown[0]?.event).toBe('d1.spine.01_laurel');
        shown.forEach((s, i) => {
          const beat = beatOf(s.event);
          const prev = i === 0 ? 1 : beatOf(shown[i - 1]?.event ?? '');
          expect(beat === prev || beat === prev + 1, `${s.event} after beat ${String(prev)}`).toBe(true);
          expect(s.turn, s.event).toBeGreaterThanOrEqual(from[beat] ?? 0);
          if (s.event.startsWith('d1.spine.05_recruitment')) {
            expect(s.turn, s.event).toBeGreaterThanOrEqual(BEAT_FROM.recruitment);
          }
        });
      }
    }
  });

  it('joining leads to the Carving and Act 2 in 10 to 15 seasons, whatever became of Eo', { timeout: SLOW }, () => {
    for (const seed of SEEDS) {
      for (const policy of [canonRoad, inHerPlace, leavesHer]) {
        const { state, shown } = play(seed, policy);
        expectCarved(state);
        expect(shown.slice(-2).map((s) => s.event)).toEqual([
          'd1.spine.06_carving_mirror',
          'd1.spine.06_carving_lessons',
        ]);
        expect(state.turn).toBeGreaterThanOrEqual(10);
        expect(state.turn).toBeLessThanOrEqual(15);
      }
    }
  });

  it('ends beat 4 with exactly one of eo_dead and eo_lives, and only with an Eo to match', { timeout: SLOW }, () => {
    for (const seed of SEEDS) {
      for (const policy of [canonRoad, inHerPlace, leavesHer, byLabel(/^Stop her/, /^Leave her/, ...JOIN)]) {
        const { state } = play(seed, policy);
        expect(state.flags['d1.eo_dead'] === true).toBe(state.flags['d1.eo_lives'] !== true);
        if (state.flags['d1.eo_dead']) expect(state.npcs.npc_eo?.alive).toBe(false);
        else if (state.npcs.npc_eo?.alive) expect(state.npcs.npc_eo.knowsSecret).toBe(true);
      }
    }
  });
});

describe('beat 4: Eo’s song', () => {
  const at = (flags: string[], type: WorldEventType | null) =>
    storyAt(BEAT_FROM.tragedy, [...BEFORE_SONG, ...flags], (d) => {
      if (type) happenedAtLykos(d, type);
    });

  it('is shaped by the garden and by what the world did to Lykos', () => {
    expect(drawn(at(['d1.garden', 'd1.seen'], 'riot'))).toBe('d1.spine.04_song_seen');
    expect(drawn(at([], 'crackdown'))).toBe('d1.spine.04_song_hanging');
    expect(drawn(at([], 'quota_shortfall'))).toBe('d1.spine.04_song_hanging');
    expect(drawn(at([], null))).toBe('d1.spine.04_song_petty');
  });

  it('letting her sing hangs her, stirs Lykos and is told in the chronicle', () => {
    const before = at([], null);
    const after = choose(before, /^Let her sing/);
    expect(after.npcs.npc_eo?.alive).toBe(false);
    expect(after.flags['d1.eo_dead']).toBe(true);
    const unrest = (s: GameState) => s.world.locations.loc_lykos?.unrest ?? 0;
    expect(unrest(after)).toBeGreaterThan(unrest(before));
    expect(
      after.chronicle.some((e) => e.type === 'story' && e.scope === 'world' && e.text.includes('forbidden song')),
    ).toBe(true);
    expect(after.pending?.event).toBe('d1.spine.04_song_burial');
  });

  it('stopping her can work, at a price, or fail', () => {
    const outcomes = new Set<string>();
    for (let seed = 1; seed <= 12; seed++) {
      const before = storyAt(BEAT_FROM.tragedy, BEFORE_SONG, undefined, seed);
      const after = choose(before, /^Stop her/);
      if (after.flags['d1.eo_silenced']) {
        outcomes.add('silenced');
        expect(after.flags['d1.eo_lives']).toBe(true);
        expect(after.flags['d1.eo_dead']).toBeUndefined();
        expect(after.npcs.npc_eo?.opinionOfPlayer).toBe((before.npcs.npc_eo?.opinionOfPlayer ?? 0) + SILENCED_OPINION);
      } else {
        outcomes.add('sang');
        expect(after.flags['d1.eo_dead']).toBe(true);
        expect(after.pending?.event).toBe('d1.spine.04_song_burial');
      }
    }
    expect([...outcomes].sort()).toEqual(['sang', 'silenced']);
  });

  it('he can take her place only if they were in the garden together', () => {
    const third = (flags: string[]) => getPending(startGame(at(flags, null), spineReg), spineReg)?.choices[2];
    expect(third([])).toMatchObject({ label: 'Take the garden on yourself', enabled: false });
    expect(third(['d1.garden'])?.enabled).toBe(true);
    const after = choose(at(['d1.garden'], null), /^Take the garden/);
    expect(after.npcs.npc_eo?.alive).toBe(true);
    expect(after.pending?.event).toBe('d1.spine.05_rope_garden');
  });

  it('cutting her down always leads to his own rope, and the rope to Yorkton', () => {
    for (const seed of SEEDS) {
      const sung = choose(storyAt(BEAT_FROM.tragedy, BEFORE_SONG, undefined, seed), /^Let her sing/);
      const cut = choose(sung, /^Cut her down/);
      expect(cut.pending?.event).toBe('d1.spine.05_rope_burial');
      const woke = choose(cut, /^Say her name/);
      expect(woke.flags['d1.hanged']).toBe(true);
      expect(woke.player?.location).toBe('loc_yorkton');
      expect(woke.pending?.event).toBe('d1.spine.05_safehouse');
    }
  });

  it('Dio tells him about the child at Lykos, if he left Eo and lives there still', () => {
    const left = choose(choose(at([], null), /^Let her sing/), /^Leave her/);
    expect(left.pending?.event).toBe('d1.spine.04_song_dio');
    const noDio = storyAt(BEAT_FROM.recruitment, [...AFTER_SONG, 'd1.eo_dead'], dead('npc_eo', 'npc_dio'));
    expect(drawn(produce(noDio, (d) => void (d.flags['d1.eo_lost'] = true)))).toBe('d1.spine.05_recruitment');
  });
});

describe('when Eo is already dead', () => {
  it('the garden is found alone, and beat 4 takes Kieran, or a friend of the clan', () => {
    expect(drawn(storyAt(BEAT_FROM.family, ['d1.beat1'], dead('npc_eo')))).toBe('d1.spine.02_garden_alone');
    const quiet = (...ids: NpcId[]) => drawn(storyAt(BEAT_FROM.tragedy, BEFORE_SONG, dead('npc_eo', ...ids)));
    expect(quiet()).toBe('d1.spine.04_loss_cave_in_brother');
    expect(quiet('npc_kieran')).toBe('d1.spine.04_loss_cave_in_clan');
    const hanging = (...ids: NpcId[]) =>
      storyAt(BEAT_FROM.tragedy, BEFORE_SONG, (d) => {
        dead('npc_eo', ...ids)(d);
        happenedAtLykos(d, 'crackdown');
      });
    expect(drawn(hanging())).toBe('d1.spine.04_loss_hanging_brother');
    expect(drawn(hanging('npc_kieran'))).toBe('d1.spine.04_loss_hanging_clan');
    const cut = choose(hanging(), /^Cut the body down/);
    expect(cut.pending?.event).toBe('d1.spine.05_rope_kin');
    expect(cut.npcs.npc_kieran?.alive).toBe(false);
  });

  it('the rest of the act runs as if she had hanged, but never says she sang', { timeout: SLOW }, () => {
    for (const seed of SEEDS) {
      for (const policy of [byLabel(/^Cut the body/, ...JOIN), byLabel(/^Stand still|^Walk home/, ...JOIN)]) {
        const start = startGame(produce(fresh(seed), dead('npc_eo')), spineReg);
        const { state, shown } = playOut(start, policy, spineReg);
        expectCarved(state);
        expect(state.flags).toMatchObject({ 'd1.eo_dead': true, 'd1.eo_lost': true, 'a1.beat2': true });
        for (const s of shown) expect(s.event).not.toMatch(/04_song_(seen|hanging|petty|burial)|06_carving_song/);
      }
    }
  });

  it('or dies after her song was stopped: Narol comes alone, and the Carving has its own words', () => {
    const lived = ['d1.eo_lives', ...AFTER_SONG];
    expect(drawn(storyAt(BEAT_FROM.recruitment, lived, dead('npc_eo')))).toBe('d1.spine.05_recruitment');
    const table = storyAt(BEAT_FROM.carving, [...lived, 'd1.joined'], (d) => {
      dead('npc_eo')(d);
      moveTo('loc_yorkton')(d);
    });
    expect(drawn(table)).toBe('d1.spine.06_carving');
    expectCarved(playOut(startGame(table, spineReg), firstEnabled, spineReg).state);
  });
});

describe('when Narol is already dead', () => {
  it('every beat of his has someone else', () => {
    const noNarol = dead('npc_narol');
    expect(drawn(storyAt(0, [], noNarol))).toBe('d1.spine.01_laurel_no_uncle');
    expect(drawn(storyAt(BEAT_FROM.family, ['d1.beat1'], noNarol))).toBe('d1.spine.02_garden_no_uncle');
    expect(drawn(storyAt(BEAT_FROM.whispers, ['d1.beat1', 'd1.beat2'], noNarol))).toBe('d1.spine.03_whispers_cell');
    expect(drawn(storyAt(BEAT_FROM.recruitment, [...AFTER_SONG, 'd1.eo_lives', 'd1.eo_silenced'], noNarol))).toBe(
      'd1.spine.05_recruitment_eo_silent_cell',
    );
  });

  it('and the act still reaches the Carving, with all his close family dead too', { timeout: SLOW }, () => {
    const family: NpcId[] = ['npc_narol', 'npc_eo', 'npc_deanna', 'npc_kieran', 'npc_dio', 'npc_dancer', 'npc_mickey'];
    for (const seed of SEEDS) {
      for (const ids of [family, family.slice(0, 1)]) {
        for (const policy of [canonRoad, inHerPlace, byLabel(/^Cut the body/, ...JOIN)]) {
          const start = startGame(produce(fresh(seed), dead(...ids)), spineReg);
          expectCarved(playOut(start, policy, spineReg).state);
        }
      }
    }
  });
});

describe('beat 5: recruitment', () => {
  it('an Eo who lost her song still brings him to the Sons', () => {
    const lives = [...AFTER_SONG, 'd1.eo_lives', 'd1.eo_silenced'];
    expect(drawn(storyAt(BEAT_FROM.recruitment, lives))).toBe('d1.spine.05_recruitment_eo_silent');
    const lieTold = storyAt(BEAT_FROM.recruitment, lives, (d) => {
      d.world.lieRevealed = true;
    });
    expect(drawn(lieTold)).toBe('d1.spine.05_recruitment_eo_silent_holo');
  });

  it('the safe house knows whether the Lie is out', () => {
    const woke = [...AFTER_SONG, 'd1.eo_dead', 'd1.condemned', 'd1.hanged'];
    const at = (revealed: boolean) =>
      drawn(
        storyAt(BEAT_FROM.tragedy + 1, woke, (d) => {
          moveTo('loc_yorkton')(d);
          d.world.lieRevealed = revealed;
        }),
      );
    expect(at(false)).toBe('d1.spine.05_safehouse');
    expect(at(true)).toBe('d1.spine.05_safehouse_holo');
  });

  it('an informer must win the Sons over, and Eo can speak for him', () => {
    const informed = [...AFTER_SONG, 'd1.informed'];
    const choices = (flags: string[]) =>
      getPending(startGame(storyAt(BEAT_FROM.recruitment, [...informed, ...flags]), spineReg), spineReg)?.choices ?? [];
    expect(choices(['d1.eo_lives', 'd1.eo_silenced']).map((c) => c.enabled)).toEqual([false, true, true]);
    expect(choices(['d1.eo_lives', 'd1.eo_silenced'])[1]?.label).toBe('Let Eo speak for you');
  });

  it('refusing twice is a quiet life, with Eo, with a silent Eo, or without her', { timeout: SLOW }, () => {
    const endings: [Policy, RegExp][] = [
      [byLabel(garden, /^Take the garden/, ...REFUSE), /never stops singing/],
      [byLabel(/^Let her sing/, /^Leave her/, ...REFUSE), /back down into the dark/],
    ];
    for (const seed of SEEDS) {
      for (const [policy, text] of endings) {
        const { state, shown } = play(seed, policy);
        expect(state.status).toBe('quiet');
        expect(state.act).toBe(1);
        expect(shown.at(-1)?.event).toMatch(/^d1\.spine\.05_recruitment_again/);
        if (state.npcs.npc_eo?.alive !== false || text.source.includes('dark'))
          expect(state.lastResult?.endText).toMatch(text);
      }
    }
    const silent = storyAt(
      BEAT_FROM.recruitment,
      [...AFTER_SONG, 'd1.eo_lives', 'd1.eo_silenced', 'd1.sons_refused'],
      (d) => {
        happenedAtLykos(d, 'riot');
      },
    );
    expect(choose(silent, /^Go back to the drill/).lastResult?.endText).toMatch(/never sings again/);
  });

  it('a hanged man who refuses goes home to Lykos', () => {
    const woke = storyAt(
      BEAT_FROM.tragedy + 1,
      [...AFTER_SONG, 'd1.eo_dead', 'd1.condemned', 'd1.hanged'],
      moveTo('loc_yorkton'),
    );
    const home = choose(woke, /^Ask them to send you home/);
    expect(home.flags['d1.sons_refused']).toBe(true);
    expect(home.player?.location).toBe('loc_lykos');
  });
});

describe("Darrow's cards and the shared pool", () => {
  it('has about eight ambient cards of his own, each with a choice that is always open', () => {
    expect(darrowAct1Ambient.length).toBeGreaterThanOrEqual(8);
    expect(darrowAct1Ambient.length).toBeLessThanOrEqual(10);
    for (const d of darrowAct1Ambient) {
      expect(d).toMatchObject({ act: 1, kind: 'ambient' });
      expect(d.cooldown ?? 0, d.id).toBeGreaterThanOrEqual(4);
      expect(
        d.choices.some((c) => (c.requires ?? []).length === 0),
        d.id,
      ).toBe(true);
    }
  });

  it('are all his alone, and the original Red keeps the three cards he replaces', () => {
    const ids = (s: GameState) => new Set(eligibleOfKind(s, fullReg, 'ambient').map((c) => c.def.id));
    const his = ids(fresh(42));
    const original = ids(newGame({ seed: 42, content: canonContent, player: lykosRed }));
    for (const id of ['a1.clan.tadhg_dare', 'a1.clan.red_flower', 'a1.sons.narol_drunk']) {
      expect(his.has(id), id).toBe(false);
      expect(original.has(id), id).toBe(true);
    }
    for (const d of darrowEvents) expect(original.has(d.id), d.id).toBe(false);
    for (const d of darrowAct1Ambient) expect(his.has(d.id), d.id).toBe(true);
  });
});
