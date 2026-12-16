// What the store does when the engine throws (viewer.md § States, "Error").
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { canonContent } from '../../src/content';
import { advanceWorld, type Intervention } from '../../src/sim';
import { createWorldStore, crashRepro, currentState, type Advance } from '../../src/viewer/worldStore';

const quota: Intervention = { kind: 'setQuota', quota: 1_000_000 };
const kill: Intervention = { kind: 'killNpc', npc: 'npc_darrow' };

// This folder compiles without DOM or Node types.
const host = globalThis as unknown as { console: { error: (...args: unknown[]) => void } };
const logged = vi.spyOn(host.console, 'error');

beforeEach(() => {
  logged.mockReset().mockImplementation(() => undefined);
});
afterEach(() => {
  // However it crashed, the cursor is on a computed season and the history is whole.
  for (const { getState } of stores.splice(0)) {
    const s = getState();
    expect(currentState(s).turn).toBe(s.cursor);
    expect(s.history.map((h) => h.turn)).toEqual(s.history.map((_, i) => i));
  }
});

const stores: ReturnType<typeof createWorldStore>[] = [];
const make = (advance: Advance) => {
  const store = createWorldStore({ content: canonContent, seed: 42, maxSeasons: 30, advance });
  stores.push(store);
  return store;
};
/** An engine that can't play out season `n`. */
const breaksAt =
  (n: number): Advance =>
  (state, interventions) => {
    if (state.turn === n) throw new Error(`broke in ${String(n)}`);
    return advanceWorld(state, interventions);
  };
/** An engine that only breaks on an intervention of this kind. */
const breaksOn =
  (kind: Intervention['kind']): Advance =>
  (state, interventions) => {
    if (interventions?.some((i) => i.kind === kind)) throw new Error(`broke on ${kind}`);
    return advanceWorld(state, interventions);
  };

describe('an engine crash', () => {
  it('while playing: keeps every season computed, stops, and rests on the last good one', () => {
    const store = make(breaksAt(6));
    store.getState().setSpeed(4);
    store.getState().play();
    store.getState().tick();
    expect(store.getState()).toMatchObject({ cursor: 4, playing: true, crash: null });
    store.getState().tick();
    const s = store.getState();
    expect(s).toMatchObject({ cursor: 6, playing: false, crash: { turn: 6, message: 'broke in 6' } });
    expect(s.history).toHaveLength(7);
    store.getState().tick();
    expect(logged).toHaveBeenCalledTimes(1); // stopped, so nothing is retried
  });

  it('is logged with the season, the seed and the error itself', () => {
    const store = make(breaksAt(0));
    store.getState().stepForward();
    expect(logged).toHaveBeenCalledWith(
      'The world crashed at season 0 (seed 42)',
      expect.objectContaining({ message: 'broke in 0' }),
    );
    expect(store.getState()).toMatchObject({ cursor: 0, crash: { turn: 0 } });
  });

  it('while scrubbing far ahead: stops where it broke', () => {
    const store = make(breaksAt(5));
    store.getState().scrubTo(20);
    expect(store.getState()).toMatchObject({ cursor: 5, crash: { turn: 5 } });
    expect(store.getState().history).toHaveLength(6);
  });

  it('going back clears it and keeps the seasons; coming forward again finds it again', () => {
    const store = make(breaksAt(5));
    store.getState().scrubTo(20);
    store.getState().stepBack();
    expect(store.getState()).toMatchObject({ cursor: 4, crash: null });
    expect(store.getState().history).toHaveLength(6);
    store.getState().stepForward();
    expect(store.getState()).toMatchObject({ cursor: 5, crash: null });
    store.getState().stepForward();
    expect(store.getState()).toMatchObject({ cursor: 5, crash: { turn: 5 } });
  });

  it('can be retried', () => {
    let broken = true;
    const store = make((state, interventions) => {
      if (broken && state.turn === 3) throw new Error('once');
      return advanceWorld(state, interventions);
    });
    store.getState().scrubTo(3);
    store.getState().play();
    store.getState().tick();
    expect(store.getState()).toMatchObject({ playing: false, crash: { turn: 3 } });
    broken = false;
    store.getState().play();
    expect(store.getState()).toMatchObject({ playing: true, crash: null });
    store.getState().tick();
    expect(store.getState()).toMatchObject({ cursor: 4, crash: null });
  });

  it('while recomputing after an intervention: the cursor falls back, the log keeps it, removing it recovers', () => {
    const store = make(breaksOn('setQuota'));
    store.getState().scrubTo(12);
    store.getState().addIntervention(4, quota);
    const s = store.getState();
    expect(s).toMatchObject({ cursor: 4, playing: false, crash: { turn: 4, message: 'broke on setQuota' } });
    expect(s.history).toHaveLength(5);
    expect(s.interventions).toEqual([{ turn: 4, action: quota }]);
    s.removeIntervention(0);
    expect(store.getState()).toMatchObject({ cursor: 4, crash: null, interventions: [] });
    store.getState().scrubTo(12);
    expect(store.getState()).toMatchObject({ cursor: 12, crash: null });
  });

  it('while recomputing after an intervention is removed', () => {
    // This engine needs the killing to get past season 3.
    const store = make((state, interventions) => {
      if (state.turn === 3 && !interventions?.length) throw new Error('needs it');
      return advanceWorld(state, interventions);
    });
    store.getState().addIntervention(3, kill);
    store.getState().scrubTo(9);
    store.getState().removeIntervention(0);
    expect(store.getState()).toMatchObject({ cursor: 3, crash: { turn: 3 }, interventions: [] });
  });

  it('a crash past the cursor is not met, and the cursor stays', () => {
    const store = make(breaksOn('setQuota'));
    store.getState().scrubTo(10);
    store.getState().scrubTo(2);
    store.getState().addIntervention(6, quota);
    expect(store.getState()).toMatchObject({ cursor: 2, crash: null });
  });

  it('an intervention at or before the crash clears it; a later one cannot have fixed it', () => {
    const store = make(breaksAt(5));
    store.getState().scrubTo(8);
    store.getState().addIntervention(9, kill);
    expect(store.getState().crash).toMatchObject({ turn: 5 });
    store.getState().addIntervention(5, kill);
    expect(store.getState()).toMatchObject({ cursor: 5, crash: null });
  });

  it('a new seed clears it', () => {
    const store = make(breaksAt(5));
    store.getState().scrubTo(8);
    store.getState().newSeed(7);
    expect(store.getState()).toMatchObject({ seed: 7, cursor: 0, crash: null });
  });

  it('the repro names the seed, the season, the interventions and the error', () => {
    const store = make(breaksOn('setQuota'));
    store.getState().scrubTo(12);
    expect(crashRepro(store.getState())).toBeNull();
    store.getState().addIntervention(4, quota);
    expect(JSON.parse(crashRepro(store.getState()) ?? '')).toEqual({
      seed: 42,
      season: 4,
      interventions: [{ turn: 4, action: quota }],
      error: 'broke on setQuota',
    });
  });

  it('copes with something thrown that is not an Error', () => {
    const store = make(() => {
      // eslint-disable-next-line @typescript-eslint/only-throw-error
      throw 'a string';
    });
    store.getState().stepForward();
    expect(store.getState().crash).toEqual({ turn: 0, message: 'a string' });
  });
});
