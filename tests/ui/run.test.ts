// Opening a finished or running game season by season (src/store/run.ts): the save's choices are replayed, and the
// replay has to land on the very state the save holds.

import { describe, expect, it } from 'vitest';
import { canonContent, darrow, heir, lykosRed } from '../../src/content';
import { events } from '../../src/content/events';
import { advance, buildRegistry, getPending, newGame, startGame, type GameState, type PlayerDef } from '../../src/sim';
import { openRun } from '../../src/store/run';
import { serializeSave } from '../../src/store/save';
import { card } from '../fixtures/events';

const registry = buildRegistry(events);
const engine = { content: canonContent, events: registry, players: [lykosRed, darrow, heir] };

/** Plays `cards` cards on a mix of choices and saves. */
function played(
  def: PlayerDef,
  cards: number,
  seed = 7,
  canon = false,
): { state: GameState; choices: number[]; text: string } {
  let state = startGame(newGame({ seed, content: canonContent, player: def, canon }), registry);
  const choices: number[] = [];
  for (let i = 0; i < cards && state.status === 'playing'; i++) {
    const open = (getPending(state, registry)?.choices ?? []).flatMap((c, j) => (c.enabled ? [j] : []));
    const choice = open[i % open.length] ?? 0;
    choices.push(choice);
    state = advance(state, { choice }, registry);
  }
  return { state, choices, text: save(state, choices) };
}
const save = (state: GameState, choices: number[]): string =>
  serializeSave({ version: state.version, savedAt: '2026-12-24T10:00:00.000Z', state, choices });

const opened = (text: string): GameState[] => {
  const run = openRun(text, engine);
  if (!run.ok) throw new Error(run.error.k);
  return run.seasons;
};

describe('openRun', () => {
  it.each([
    ['an original Red with their own name', { ...lykosRed, name: 'Tamsin of Lykos' }],
    ['Darrow', darrow],
  ])('gives every season of %s, ending on the saved state', (_, def) => {
    const { state, text } = played(def, 20);
    const seasons = opened(text);
    expect(seasons).toHaveLength(state.turn + 1);
    expect(seasons.map((s) => s.turn)).toEqual(seasons.map((_s, i) => i));
    expect(JSON.stringify(seasons.at(-1))).toBe(JSON.stringify(state));
  });

  it.each([
    ['an original Red', lykosRed],
    ['Darrow', darrow],
  ])(
    'replays a game of %s that follows the books, exactly',
    (_, def) => {
      // Seeds whose games last into the years when the great houses' beats come.
      let beats = 0;
      for (let seed = 1; seed <= 12; seed++) {
        const { state, text } = played(def, 60, seed, true);
        expect(JSON.stringify(opened(text).at(-1))).toBe(JSON.stringify(state));
        const own = new Set(state.canon?.beats.filter((b) => b.inGame !== true).map((b) => `canon:${b.id}`));
        const tags = state.chronicle.flatMap((e) => e.tags);
        expect(tags.filter((t) => own.has(t))).toEqual([]); // the player's story covers these
        beats += tags.filter((t) => t.startsWith('canon:')).length;
      }
      expect(beats).toBeGreaterThan(0);
    },
    60_000,
  );

  it('keeps from the viewer what an heir hasn’t found out yet, while their game goes on', () => {
    let hidden = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const { state, text } = played(heir, 12, seed, true);
      const carved = state.chronicle.some((e) => e.tags.includes('canon:carved'));
      const shown = JSON.stringify(opened(text).map((s) => [s.chronicle, s.npcs.npc_darrow]));
      if (state.status !== 'playing') expect(shown.includes('Carved him')).toBe(carved);
      else {
        expect(shown).not.toContain('Carved him');
        expect(shown).not.toContain('"carved"');
        if (carved) hidden++;
      }
    }
    expect(hidden).toBeGreaterThan(0);
  });

  it('opens a save made before the first choice', () => {
    const { state, text } = played(lykosRed, 0);
    expect(opened(text)).toHaveLength(state.turn + 1);
  });

  it('says a game can no longer be replayed when its cards have changed since', () => {
    const { state, choices } = played(lykosRed, 12);
    // What a changed card looks like: the choices lead somewhere other than the state that was saved.
    const other = structuredClone(state);
    const line = other.chronicle.at(-1);
    if (line) line.text = 'Something else happened.';
    expect(openRun(save(other, choices), engine)).toEqual({ ok: false, error: { k: 'changed' } });
    // Or a choice that isn't there any more.
    expect(openRun(save(state, [...choices.slice(0, -1), 9]), engine)).toEqual({ ok: false, error: { k: 'changed' } });
  });

  describe('a war finished before there were years after it', () => {
    // The same three cards as they were then, when the last one ended the game, and as they are now.
    const cards = (last: 'end' | 'settle') =>
      buildRegistry([
        card('t.start', { choices: [0, 1].map((n) => ({ label: `Rise ${String(n)}`, effects: RISE })) }),
        card('t.read', {
          act: 4,
          choices: [
            { label: 'Sign', effects: [{ k: last, status: 'won', text: 'There is a line.' }] },
            { label: 'Fall', effects: [{ k: last, status: 'dead', text: 'You fall.' }] },
          ],
        }),
        card('t.after', { act: 5 }),
      ]);
    const RISE = [{ k: 'setAct', act: 4 } as const, { k: 'rising' } as const];
    const old = (choices: number[]): GameState => {
      let s = startGame(newGame({ seed: 7, content: canonContent, player: lykosRed }), cards('end'));
      for (const choice of choices) s = advance(s, { choice }, cards('end'));
      return s;
    };
    const now = { ...engine, events: cards('settle') };

    it.each([
      ['won', 0],
      ['dead', 1],
    ])('opens on the ending it had then: %s', (status, last) => {
      const state = old([0, last]);
      expect([state.status, state.act]).toEqual([status, 4]);
      const run = openRun(save(state, [0, last]), now);
      if (!run.ok) throw new Error(run.error.k);
      expect(run.seasons).toHaveLength(state.turn + 1);
      expect(JSON.stringify(run.seasons.at(-1))).toBe(JSON.stringify(state));
    });

    it('is still refused when anything before the ending has changed', () => {
      const other = structuredClone(old([0, 0]));
      const line = other.chronicle.at(-1);
      if (line) line.text = 'Something else happened.';
      expect(openRun(save(other, [0, 0]), now)).toEqual({ ok: false, error: { k: 'changed' } });
      const moved = structuredClone(old([0, 0]));
      const lykos = moved.world.locations.loc_lykos;
      if (lykos) lykos.garrison += 1;
      expect(openRun(save(moved, [0, 0]), now)).toEqual({ ok: false, error: { k: 'changed' } });
      expect(openRun(save({ ...old([0, 0]), status: 'dead' }, [0, 0]), now)).toEqual({
        ok: false,
        error: { k: 'changed' },
      });
    });
  });

  it('passes on why a file is not a save', () => {
    expect(openRun('not json', engine)).toEqual({ ok: false, error: { k: 'not-a-save' } });
  });
});
