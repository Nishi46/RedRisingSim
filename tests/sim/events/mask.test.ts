// Darrow in the heir's class (docs/GOLD_STORY.md): when he is there, and that no screen gives him away until the player
// has found him out. The games are real ones, in canon mode; see tests/fixtures/heirClass.ts for what is stood in for.

import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { canonContent, darrow, heir, lykosRed } from '../../../src/content';
import { startGame, newGame, type GameState, type Npc } from '../../../src/sim';
import {
  CARVED_TAG,
  COHORT_TAG,
  DARROW_CLASS_FLAG,
  DARROW_GOLD_NAME,
  DARROW_HIDDEN_TAGS,
  DARROW_NPC,
  DARROW_TOLD_FLAG,
  FOUND_DARROW,
  HEIR_FOUND_FLAG,
  PATRON_FLAG,
  SIDE_FLAG,
} from '../../../src/sim/constants';
import { castCandidates } from '../../../src/sim/events/cast';
import { houseOf } from '../../../src/sim/events/institute';
import { asSeen, knowsAll } from '../../../src/sim/events/mask';
import { turnLines } from '../../../src/sim/events/transcript';
import * as views from '../../../src/sim/selectors';
import { pickSuccessor } from '../../../src/sim/world/npcs';
import { anyChoice, apply, beginAct, fullReg, gather, playTo, throughAct1 } from '../../fixtures/heirClass';

const SLOW = 120_000;
const SEEDS = Array.from({ length: 24 }, (_, i) => i + 1);

const him = (s: GameState): Npc => {
  const n = s.npcs[DARROW_NPC];
  if (!n) throw new Error('no Darrow');
  return n;
};
const inClass = (s: GameState): boolean => s.flags[DARROW_CLASS_FLAG] === true;

/** Everything the game's screens, the terminal game and the end screen can show for a step. */
function screens(before: GameState | null, after: GameState): unknown[] {
  return [
    views.playerView(after),
    views.visibleWorld(after),
    views.housesView(after),
    views.warView(after),
    views.cardView(after, fullReg),
    views.peopleView(after),
    views.chronicleView(after, 'all'),
    views.chronicleView(after, 'here'),
    views.chronicleView(after, 'yours'),
    views.runSummary(after),
    after.lastResult,
    ...(before
      ? [
          views.storySince(before, after),
          views.meanwhile(before, after),
          views.resultChanges(before, after),
          turnLines(before, after),
        ]
      : []),
  ];
}

/** In one sentence: a card may well name him in one and Lykos, where the heir’s own work is, in the next. */
const GIVEAWAYS = [
  /Carved him/,
  /canon:(carved|julian|lancer)/,
  new RegExp(DARROW_HIDDEN_TAGS.filter((t) => t.includes('-')).join('|')),
  /Darrow au Andromedus[^".]*(Lykos|Lambda|Carved|Helldiver|\bRed\b|Sons|Julian)/,
  /(Carved|Sons of Ares|Julian)[^".]*Darrow au Andromedus/,
  /only you know/,
];

function leaks(before: GameState | null, after: GameState): string[] {
  const text = JSON.stringify(screens(before, after));
  const found = GIVEAWAYS.flatMap((re) => {
    const m = re.exec(text);
    return m ? [`turn ${String(after.turn)}: ${text.slice(Math.max(0, m.index - 80), m.index + 160)}`] : [];
  });
  const row = views.peopleView(after).find((r) => r.npc.id === DARROW_NPC);
  if (
    row &&
    inClass(after) &&
    (row.color !== 'gold' || row.group !== 'others' || /Lykos|Lambda|Red|kin/.test(row.role))
  )
    found.push(`turn ${String(after.turn)}: ${JSON.stringify(row)}`);
  if (row && !inClass(after)) found.push(`turn ${String(after.turn)}: met before the Institute`);
  return found;
}

const arrivals = SEEDS.flatMap((seed) => {
  const s = throughAct1(seed);
  return s ? [{ seed, state: gather(s) }] : [];
});
const classes = arrivals.filter((a) => inClass(a.state));
const classOf = (i = 0): GameState => {
  const c = classes[i];
  if (!c) throw new Error('he is in nobody’s class');
  return c.state;
};
const found = (s: GameState): GameState => ({ ...s, flags: { ...s.flags, [HEIR_FOUND_FLAG]: FOUND_DARROW } });

describe('Darrow in the heir’s class', () => {
  it('is there in a good share of the games that follow the books, but not in all', () => {
    expect(arrivals.length).toBeGreaterThan(8);
    expect(classes.length / arrivals.length).toBeGreaterThan(0.4);
    expect(classes.length).toBeLessThan(arrivals.length);
  });

  it('comes under his Gold name, in House Mars, when he was Carved; and otherwise stays at home', () => {
    for (const { state } of classes) {
      expect(him(state)).toMatchObject({ name: DARROW_GOLD_NAME, color: 'red', location: 'loc_institute' });
      expect(him(state).tags).toEqual(expect.arrayContaining([COHORT_TAG, CARVED_TAG]));
      expect(houseOf(him(state))).toBe('mars');
    }
    for (const { state } of arrivals.filter((a) => !inClass(a.state))) {
      expect(him(state).mask).toBeUndefined();
      expect(him(state).tags).not.toContain(COHORT_TAG);
      expect(him(state).tags).not.toContain(CARVED_TAG);
    }
  });

  it('is for no other game: not a Red’s, not Darrow’s, not an heir’s without the books', () => {
    const carved = (player: typeof heir, canon: boolean): GameState =>
      apply(
        produce(newGame({ seed: 1, content: canonContent, player, canon }), (d) => {
          d.npcs[DARROW_NPC]?.tags.push(CARVED_TAG);
        }),
        [{ k: 'enrol' }],
      );
    expect(inClass(carved(heir, true))).toBe(true);
    for (const s of [carved(heir, false), carved(lykosRed, true), carved(darrow, true)]) {
      expect(inClass(s)).toBe(false);
      expect(him(s).mask).toBeUndefined();
      expect(asSeen(s)).toBe(s);
    }
  });

  it('is paired with Julian: by the next season Julian is dead, and nobody says by whom', () => {
    for (const { state, seed } of classes) {
      if (!state.npcs.npc_julian?.alive) continue;
      const next = playTo(state, state.turn + 1, anyChoice(seed));
      expect(next.npcs.npc_julian?.alive).toBe(false);
      expect(him(next).tags).toContain('julians-killer');
      const death = next.chronicle.find((e) => e.type === 'npc_death' && e.refs.includes('npc_julian'));
      expect(death?.refs).not.toContain(DARROW_NPC);
      expect(JSON.stringify(views.chronicleView(next, 'all'))).toContain('Julian au Bellona died in the Passage');
    }
  });

  it('is a Gold to every card, even once he has been found out', () => {
    for (const s of [classOf(), found(classOf())]) {
      expect(castCandidates(s, { color: ['red'] })).not.toContain(DARROW_NPC);
      expect(castCandidates(s, { tags: [CARVED_TAG] })).not.toContain(DARROW_NPC);
      expect(castCandidates(s, { faction: 'fac_sons' })).not.toContain(DARROW_NPC);
      expect(castCandidates(s, { color: ['gold'], tags: [COHORT_TAG], notTags: [CARVED_TAG] })).toContain(DARROW_NPC);
    }
  });

  it('never takes the Sons’ seat, where the whole world would read his name', () => {
    const s = produce(classOf(), (d) => {
      for (const n of Object.values(d.npcs)) if (n.faction === 'fac_sons' && n.id !== DARROW_NPC) n.alive = false;
    });
    expect(him(s).faction).toBe('fac_sons');
    expect(pickSuccessor(s, 'fac_sons')?.id).not.toBe(DARROW_NPC);
  });
});

describe('what the player is shown', () => {
  it(
    'never gives him away in a whole game in which he isn’t found out',
    () => {
      const seen = { steps: 0, met: 0, lancer: 0 };
      const all: string[] = [];
      const watch = (before: GameState | null, after: GameState): void => {
        seen.steps++;
        all.push(...leaks(before, after));
        if (views.peopleView(after).some((r) => r.npc.id === DARROW_NPC)) seen.met++;
      };
      for (const { seed } of classes.slice(0, 6)) {
        const pick = anyChoice(seed);
        const home = throughAct1(seed, true, pick, watch);
        if (!home) throw new Error(`seed ${String(seed)} no longer gets to the Institute`);
        let s = gather(home);
        watch(home, s);
        s = playTo(s, s.turn + 8, pick, watch);
        if (s.status !== 'playing') continue;
        const act3 = { 'a2.beat5': true, 'a2.beat6': true, [HEIR_FOUND_FLAG]: 'none', 'a3.beat2': true };
        s = startGame(beginAct(s, 3, { ...act3, [PATRON_FLAG]: 'fac_augustus' }), fullReg);
        s = playTo(s, s.turn + 6, pick, watch);
        if (him(s).faction === 'fac_augustus') seen.lancer++;
        if (s.status !== 'playing') continue;
        s = startGame(beginAct(s, 4, { 'a4.beat2': true, [SIDE_FLAG]: 'gold' }), fullReg);
        for (let i = 0; i < 6 && s.status === 'playing' && s.flags[DARROW_TOLD_FLAG] === undefined; i++)
          s = playTo(s, s.turn + 1, pick, (b, a) => {
            if (a.flags[DARROW_TOLD_FLAG] === undefined) watch(b, a);
          });
      }
      expect([...new Set(all)].slice(0, 5)).toEqual([]);
      expect(seen.steps).toBeGreaterThan(100);
      expect(seen.met).toBeGreaterThan(20);
      expect(seen.lancer).toBeGreaterThan(0);
    },
    SLOW,
  );

  it('would be caught by these checks if nothing were hidden', () => {
    const s = produce(classOf(), (d) => {
      d.player?.met?.push(DARROW_NPC);
    });
    expect(leaks(null, s)).toEqual([]);
    expect(leaks(null, found(s)).length).toBeGreaterThan(1);
  });

  it('is what he is, once the player has found out or been told', () => {
    const s = produce(classOf(), (d) => {
      d.player?.met?.push(DARROW_NPC);
    });
    const row = (g: GameState) => views.peopleView(g).find((r) => r.npc.id === DARROW_NPC);
    expect(row(s)).toMatchObject({ color: 'gold', npc: { name: DARROW_GOLD_NAME } });
    for (const g of [found(s), { ...s, flags: { ...s.flags, [DARROW_TOLD_FLAG]: true } }]) {
      expect(knowsAll(g)).toBe(true);
      expect(asSeen(g)).toBe(g);
      expect(row(g)).toMatchObject({ color: 'red', role: 'a Carved Red of Lykos, and only you know' });
      expect(views.changedTabs(s, g)).toContain('people');
      expect(JSON.stringify(views.chronicleView(g, 'all'))).toContain('Carved');
    }
    const other = { ...s, flags: { ...s.flags, [HEIR_FOUND_FLAG]: 'titus' } };
    expect(row(other)).toMatchObject({ color: 'gold' });
  });

  it('counts his beats as the player’s own story until then', () => {
    const own = asSeen(classOf())
      .canon?.beats.filter((b) => b.inGame === undefined)
      .map((b) => b.id);
    expect(own).toEqual(expect.arrayContaining(['carved', 'julian', 'lancer']));
    expect(own).not.toContain('eo');
  });

  it('keeps him a digger at Lykos between the Carver and the Institute', () => {
    const s = produce(newGame({ seed: 1, content: canonContent, player: heir, canon: true }), (d) => {
      const n = d.npcs[DARROW_NPC];
      if (!n) return;
      Object.assign(n, { faction: 'fac_sons', location: 'loc_yorkton' });
      n.tags.push(CARVED_TAG, 'secret-member');
    });
    const shown = him(asSeen(s));
    expect(shown).toMatchObject({ faction: null, location: 'loc_lykos', color: 'red' });
    expect(shown.tags).not.toContain(CARVED_TAG);
  });
});

it('plays out the same way twice, and stays plain JSON', () => {
  const [first] = classes;
  const again = first && throughAct1(first.seed);
  if (!first || !again) throw new Error('no class');
  expect(gather(again)).toEqual(first.state);
  expect(JSON.parse(JSON.stringify(first.state))).toEqual(first.state);
});
