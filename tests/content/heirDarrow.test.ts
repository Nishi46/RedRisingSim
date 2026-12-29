// Darrow's cards in the heir's game (ticket G.4, docs/GOLD_STORY.md, "Darrow in your class"): when each can come, what
// they read of what the player did, and that nothing he says before he is found out says what he is.

import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { canonContent, heir } from '../../src/content';
import { events } from '../../src/content/events';
import { BEAT_FROM as ACT2_FROM } from '../../src/content/events/act2/spine';
import { heirDarrow } from '../../src/content/events/heir/darrow';
import { FOUND_DID_FLAG, FOUND_FLAG, SONS_FLAG } from '../../src/content/events/heir/shared';
import { advance, getPending, newGame, type FlagValue, type GameState } from '../../src/sim';
import {
  CARVED_TAG,
  DARROW_NPC,
  DARROW_TOLD_FLAG,
  FOUND_DARROW,
  HEIR_FOUND_FLAG,
  TREASON_FLAG,
} from '../../src/sim/constants';
import type { Effect } from '../../src/sim/events/dsl';
import { drawCard, eligibleCast } from '../../src/sim/events/select';
import { beginAct, fullReg } from '../fixtures/heirClass';

type Flags = Record<string, FlagValue>;
const BEAT = 'h2.spine.06_a_darrow';
const PAGE = 'h2.spine.06_a_darrow_page';
const SMALL = ['cellar', 'rain', 'bread', 'place', 'list'].map((n) => `h2.darrow.${n}`);

const def = (id: string) => {
  const d = events.find((e) => e.id === id);
  if (!d) throw new Error(`no ${id}`);
  return d;
};
/** Darrow is in the class, unless he was never Carved. */
const year = (flags: Flags = {}, season = 1, carved = true): GameState => {
  const start = produce(newGame({ seed: 42, content: canonContent, player: heir, canon: true }), (d) => {
    d.turn = 11;
    if (carved) d.npcs[DARROW_NPC]?.tags.push(CARVED_TAG, 'secret-member');
  });
  return produce(beginAct(start, 2, flags), (d) => {
    d.turn += season;
  });
};
const later = (act: 3 | 4, flags: Flags = {}, faction: 'fac_augustus' | 'fac_sons' = 'fac_augustus'): GameState =>
  produce(beginAct(year({ 'a2.beat6': true }), act, flags), (d) => {
    const n = d.npcs[DARROW_NPC];
    if (n) n.faction = faction;
  });
const can = (s: GameState, id: string): boolean => eligibleCast(s, def(id)) !== null;
const without = (s: GameState): GameState =>
  produce(s, (d) => {
    if (d.npcs[DARROW_NPC]) d.npcs[DARROW_NPC].alive = false;
  });
const show = (s: GameState, id: string): GameState => {
  const cast = eligibleCast(s, def(id));
  if (!cast) throw new Error(`${id} can’t come`);
  return { ...s, pending: { event: id, cast } } as GameState;
};
const text = (s: GameState, id: string): string => getPending(show(s, id), fullReg)?.text ?? '';
const choose = (s: GameState, re: RegExp): GameState => {
  const i = getPending(s, fullReg)?.choices.findIndex((c) => re.test(c.label)) ?? -1;
  if (i < 0) throw new Error(`no choice ${String(re)}`);
  return advance(s, { choice: i }, fullReg);
};
const JULIAN_DEAD = (d: GameState): void => {
  if (d.npcs.npc_julian) d.npcs.npc_julian.alive = false;
  d.chronicle.push({
    id: 'we_test_julian',
    turn: d.turn - 1,
    type: 'npc_death',
    scope: 'world',
    text: 'Julian died.',
    refs: ['npc_julian', 'loc_institute'],
    causes: [],
    deltas: [],
    tags: [],
  });
};

describe('Darrow, a classmate', () => {
  it('shares its flags with the engine', () => {
    expect(FOUND_FLAG).toBe(HEIR_FOUND_FLAG);
  });

  it('has his scenes only when he is in the class, alive, and not found out yet', () => {
    const s = produce(year({ 'h1.hanged': 'eo', 'h1.list': 'signed' }), JULIAN_DEAD);
    for (const id of SMALL) {
      expect(can(s, id), id).toBe(true);
      expect(can(without(s), id), id).toBe(false);
      expect(can({ ...s, flags: { ...s.flags, 'a2.beat6': true } }, id), id).toBe(false);
      expect(can(produce(year({ 'h1.hanged': 'eo' }, 1, false), JULIAN_DEAD), id), id).toBe(false);
    }
    expect(can(year(), 'h2.darrow.place')).toBe(false);
  });

  it('knows Eo’s name, and that scene comes at once, whatever became of the list', () => {
    expect(can(year({ 'h1.hanged': 'npc_x' }), 'h2.darrow.list')).toBe(false);
    const wordings = ['signed', 'refused', 'struck', 'bought'].map((how) => {
      const s = year({ 'h1.hanged': 'eo', 'h1.list': how });
      return text(s, 'h2.darrow.list');
    });
    expect(new Set(wordings).size).toBe(3);
    let first = 0;
    for (let turn = 1; turn < ACT2_FROM.unmasking; turn++) {
      const beats = Object.fromEntries([2, 3, 4, 5].map((n) => [`a2.beat${String(n)}`, true]));
      const s = year({ ...beats, 'h1.hanged': 'eo', 'h1.list': 'signed' }, turn);
      if (drawCard(s, fullReg, 1)?.event === 'h2.darrow.list') first++;
    }
    // A callback that has waited since Act 1 may slip in ahead once.
    expect(first).toBeGreaterThanOrEqual(ACT2_FROM.unmasking - 2);
  });

  it('says nothing that would tell', () => {
    for (const id of SMALL) {
      const d = def(id);
      const all = JSON.stringify([d.title, d.text, d.variants, d.choices]);
      expect(all, id).not.toMatch(/\bRed\b|Carv|Helldiver|\bmines?\b|Lambda|Sons of|\bhis wife\b/);
    }
  });
});

describe('beat 6, his version', () => {
  const due = year({ 'a2.beat5': true }, ACT2_FROM.unmasking);

  it('keeps the gate of the Red’s beat 6, and needs him there and alive', () => {
    expect(can(due, BEAT)).toBe(true);
    expect(can(year({ 'a2.beat5': true }, ACT2_FROM.unmasking - 1), BEAT)).toBe(false);
    expect(can(year({}, ACT2_FROM.unmasking), BEAT)).toBe(false);
    expect(can({ ...due, flags: { ...due.flags, 'a2.beat6': true } }, BEAT)).toBe(false);
    expect(can(without(due), BEAT)).toBe(false);
    expect(can(year({ 'a2.beat5': true }, ACT2_FROM.unmasking, false), BEAT)).toBe(false);
  });

  it('can be left shut: the beat is done, and he is never found out', () => {
    const s = choose(show(due, BEAT), /shut the book/);
    expect(s.flags).toMatchObject({ 'a2.beat6': true, [FOUND_FLAG]: 'none' });
    expect(s.flags[FOUND_DID_FLAG]).toBeUndefined();
  });

  const page = choose(show(due, BEAT), /names/);
  it('or opened, to his own line', () => {
    expect(page.pending?.event).toBe(PAGE);
    expect(page.flags[FOUND_FLAG]).toBe(FOUND_DARROW);
    const both = choose(
      show({ ...due, flags: { ...due.flags, 'h1.hanged': 'eo', 'h1.list': 'signed' } }, BEAT),
      /names/,
    );
    expect(getPending(both, fullReg)?.text).toMatch(/The first is Eo/);
    expect(getPending(page, fullReg)?.text).not.toMatch(/\bEo\b/);
  });

  it('kept or used it is treason, and he lives', () => {
    for (const [re, how] of [
      [/^Keep/, 'kept'],
      [/^Use/, 'used'],
    ] as const) {
      const s = choose(page, re);
      expect(s.flags).toMatchObject({ 'a2.beat6': true, [FOUND_DID_FLAG]: how, [TREASON_FLAG]: true });
      expect(s.npcs[DARROW_NPC]?.alive).toBe(true);
      expect(s.player?.exposure).toBeGreaterThan(page.player?.exposure ?? 0);
    }
  });

  it('given up he dies for it, and the player pays with the Sons and with their own sleep', () => {
    const s = choose(page, /^Give/);
    expect(s.flags).toMatchObject({ 'a2.beat6': true, [FOUND_DID_FLAG]: 'given', [SONS_FLAG]: 'apart' });
    expect(s.flags[TREASON_FLAG]).toBeUndefined();
    expect(s.npcs[DARROW_NPC]?.alive).toBe(false);
    expect(s.player?.morale).toBeLessThan((page.player?.morale ?? 0) - 10);
    expect(s.player?.reputation.fac_sons ?? 0).toBeLessThan(page.player?.reputation.fac_sons ?? 0);
  });
});

describe('what came of it', () => {
  const how = (did: string): Flags => ({ [FOUND_FLAG]: FOUND_DARROW, [FOUND_DID_FLAG]: did });
  const never: Flags = { [FOUND_FLAG]: 'none' };

  it('Act 3 reads it, and stays innocent when the player never found out', () => {
    const at = (flags: Flags) => ({
      supper: can(later(3, flags), 'h3.darrow.supper'),
      sums: can(later(3, flags), 'h3.darrow.sums'),
      twice: can(later(3, flags), 'h3.darrow.twice'),
    });
    expect(at(how('kept'))).toEqual({ supper: true, sums: true, twice: false });
    expect(at(how('used'))).toEqual({ supper: true, sums: true, twice: false });
    expect(at(never)).toEqual({ supper: true, sums: false, twice: false });
    expect(can(without(later(3, how('given'))), 'h3.darrow.twice')).toBe(true);
    expect(can(without(later(3, how('given'))), 'h3.darrow.supper')).toBe(false);
    expect(new Set([never, how('kept'), how('used')].map((f) => text(later(3, f), 'h3.darrow.supper'))).size).toBe(3);
    // Until he is in Augustus's service he isn't at their table.
    expect(can(later(3, never, 'fac_sons'), 'h3.darrow.supper')).toBe(false);
  });

  it('Act 4: the list has the player’s name on it, or he comes to tell them himself', () => {
    expect(can(later(4, how('kept')), 'h4.darrow.names')).toBe(true);
    expect(can(later(4, how('used')), 'h4.darrow.names')).toBe(true);
    expect(can(later(4, how('kept')), 'h4.darrow.midnight')).toBe(false);
    expect(can(later(4, never), 'h4.darrow.names')).toBe(false);
    const s = show(later(4, never), 'h4.darrow.midnight');
    const told = choose(s, /tell you$/);
    expect(told.pending?.event).toBe('h4.darrow.told');
    expect(told.flags[DARROW_TOLD_FLAG]).toBe(true);
    expect(choose(s, /morning/).flags[DARROW_TOLD_FLAG]).toBeUndefined();
  });
});

describe('the words', () => {
  const results = (effects: readonly Effect[]): string[] =>
    effects.flatMap((e) => (e.k === 'roll' ? [e.passText ?? '', e.failText ?? ''] : []));

  it('are 40 to 95 on a card and at most 95 in a result, with no straight apostrophes', () => {
    for (const d of heirDarrow) {
      const cards = [d.text, ...(d.variants ?? []).map((v) => v.text)];
      const rest = d.choices.flatMap((c) => [c.resultText ?? '', ...results(c.effects)]);
      for (const t of cards) {
        const n = t.split(/\s+/).length;
        expect(n >= 40 && n <= 95, `${d.id}: ${String(n)} words`).toBe(true);
      }
      for (const t of rest) expect(t.split(/\s+/).length, `${d.id}: ${t}`).toBeLessThanOrEqual(95);
      for (const t of [...cards, ...rest, d.title, ...d.choices.map((c) => c.label)])
        expect(t, d.id).not.toMatch(/[a-z]'[a-z]/);
    }
  });
});
