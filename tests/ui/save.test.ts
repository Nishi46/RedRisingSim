import { describe, expect, it } from 'vitest';
import { canonContent, darrow, lykosRed } from '../../src/content';
import { events } from '../../src/content/events';
import {
  SAVE_VERSION,
  advance,
  buildRegistry,
  getPending,
  newGame,
  runWorld,
  seasonLabel,
  startGame,
  type GameState,
} from '../../src/sim';
import {
  exportFileName,
  parseSave,
  serializeSave,
  summarize,
  type Migration,
  type SaveFile,
} from '../../src/store/save';

const registry = buildRegistry(events);

/** A real seed-42 game `cards` choices in, taking the first enabled choice each time. */
function playedGame(cards: number, seed = 42): { state: GameState; choices: number[] } {
  let state = startGame(newGame({ seed, content: canonContent, player: lykosRed }), registry);
  const choices: number[] = [];
  for (let n = 0; n < cards && state.status === 'playing'; n++) {
    const i = getPending(state, registry)?.choices.findIndex((c) => c.enabled) ?? -1;
    if (i < 0) break;
    state = advance(state, { choice: i }, registry);
    choices.push(i);
  }
  return { state, choices };
}

const fileOf = (state: GameState, choices: number[] = []): SaveFile => ({
  version: state.version,
  savedAt: '2026-12-22T14:02:00.000Z',
  state,
  choices,
});

describe('save files', () => {
  const { state, choices } = playedGame(6);
  const file = fileOf(state, choices);

  it('round-trips a real game several cards in', () => {
    expect(choices.length).toBeGreaterThan(3);
    const parsed = parseSave(serializeSave(file));
    expect(parsed).toEqual({ ok: true, file });
    if (!parsed.ok) return;
    expect(getPending(parsed.file.state, registry)).toEqual(getPending(state, registry));
  });

  it('refuses what is not a save', () => {
    for (const text of ['', 'not json', '42', 'null', '[]', '{"hello":1}', '{"version":"5","state":{}}']) {
      expect(parseSave(text)).toEqual({ ok: false, error: { k: 'not-a-save' } });
    }
  });

  it('refuses a save from a newer version, naming both versions', () => {
    const text = JSON.stringify({ ...file, version: SAVE_VERSION + 2 });
    expect(parseSave(text)).toEqual({
      ok: false,
      error: { k: 'too-new', version: SAVE_VERSION + 2, supported: SAVE_VERSION },
    });
  });

  it('calls a save of the right shape but broken insides damaged', () => {
    const damaged = (over: Record<string, unknown>) =>
      parseSave(JSON.stringify({ ...JSON.parse(serializeSave(file)), ...over }));
    expect(damaged({ state: { ...state, chronicle: 'gone' } })).toEqual({ ok: false, error: { k: 'damaged' } });
    expect(damaged({ state: { ...state, version: SAVE_VERSION - 1 } })).toEqual({ ok: false, error: { k: 'damaged' } });
    expect(damaged({ choices: [0, -1] })).toEqual({ ok: false, error: { k: 'damaged' } });
    expect(damaged({ savedAt: 3 })).toEqual({ ok: false, error: { k: 'damaged' } });
    // An older version with no migration for it can't be read.
    expect(damaged({ version: SAVE_VERSION - 1 })).toEqual({ ok: false, error: { k: 'damaged' } });
  });

  it('runs the migrations in order from the file version up', () => {
    const calls: number[] = [];
    const step =
      (from: number): Migration =>
      (old) => {
        calls.push(from);
        const s = old.state as Record<string, unknown>;
        return { ...old, version: from + 1, state: { ...s, version: from + 1 } };
      };
    // A v3 file: the save before the two schema changes the fake table undoes.
    const v3 = { ...file, version: SAVE_VERSION - 2, state: { ...state, version: SAVE_VERSION - 2 } };
    const parsed = parseSave(JSON.stringify(v3), {
      [SAVE_VERSION - 2]: step(SAVE_VERSION - 2),
      [SAVE_VERSION - 1]: step(SAVE_VERSION - 1),
    });
    expect(calls).toEqual([SAVE_VERSION - 2, SAVE_VERSION - 1]);
    expect(parsed).toEqual({ ok: true, file });
  });

  it('calls a save whose migration throws damaged', () => {
    const v4 = { ...file, version: SAVE_VERSION - 1 };
    const parsed = parseSave(JSON.stringify(v4), {
      [SAVE_VERSION - 1]: () => {
        throw new Error('bad');
      },
    });
    expect(parsed).toEqual({ ok: false, error: { k: 'damaged' } });
  });

  it('names the export file after the seed and season', () => {
    const fresh = newGame({ seed: 42, content: canonContent, player: lykosRed });
    expect(exportFileName({ ...fresh, turn: 7, startYear: 737 })).toBe('red-rising-seed42-winter738.rrsim.json');
    expect(exportFileName({ ...fresh, seed: 3, turn: 0, startYear: 737 })).toBe(
      'red-rising-seed3-spring737.rrsim.json',
    );
  });

  it('says when the player was Darrow, in the file name and the slot; a save with no npc is an original Red’s', () => {
    const his = newGame({ seed: 42, content: canonContent, player: darrow });
    expect(exportFileName({ ...his, turn: 7, startYear: 737 })).toBe('red-rising-seed42-darrow-winter738.rrsim.json');
    const canon = { beats: [], shields: {} };
    expect(exportFileName({ ...his, canon, turn: 7, startYear: 737 })).toBe(
      'red-rising-seed42-darrow-books-winter738.rrsim.json',
    );
    const slot = summarize(1, serializeSave({ ...file, state: his }));
    expect(slot.save).toMatchObject({ name: 'Darrow of Lykos', npc: 'npc_darrow' });
    expect(state.player).not.toHaveProperty('npc');
    expect(summarize(1, serializeSave(file)).save?.npc).toBeNull();
  });

  it('summarizes a slot without loading it', () => {
    expect(summarize(2, null)).toEqual({ slot: 2, save: null, unreadable: false });
    expect(summarize(1, 'junk')).toEqual({ slot: 1, save: null, unreadable: true });
    expect(summarize('auto', serializeSave(file))).toEqual({
      slot: 'auto',
      save: {
        season: seasonLabel(state.turn, state.startYear),
        name: state.player?.name,
        npc: null,
        canon: false,
        act: state.act,
        savedAt: file.savedAt,
        status: state.status,
      },
      unreadable: false,
    });
  });

  it('keeps a long game well under 1 MB', () => {
    // Act 1 ends within ~20 cards, so the size is measured on a game whose world has run 60 seasons past its
    // start: the chronicle is what grows, and 60 seasons is more than 60 cards' worth of it.
    const long = runWorld(playedGame(3).state, 60);
    const size = new TextEncoder().encode(serializeSave(fileOf(long, [0, 0, 0]))).length;
    console.info(`seed 42 save 60 seasons in: ${String(size)} bytes`);
    expect(size).toBeLessThan(1024 * 1024);
  });
});
