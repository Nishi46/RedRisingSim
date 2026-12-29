// The world store in canon mode (viewer.md § The books): the switch, and what keeps it.
import { produce } from 'immer';
import { describe, expect, it, vi } from 'vitest';
import { canonContent } from '../../src/content';
import { advanceWorld, newGame, type Intervention } from '../../src/sim';
import { crashRepro, createWorldStore, currentState, followsBooks } from '../../src/viewer/worldStore';

const make = (canon?: boolean) =>
  createWorldStore({ content: canonContent, seed: 42, maxSeasons: 60, ...(canon !== undefined && { canon }) });
const quota: Intervention = { kind: 'setQuota', quota: 50 };

/** The world the engine makes with nobody touching it. */
const alone = (canon: boolean, turns: number) => {
  let s = newGame({ seed: 42, content: canonContent, canon });
  for (let i = 0; i < turns; i++) s = advanceWorld(s, []);
  return s;
};

describe('the world store in canon mode', () => {
  it('is off by default', () => {
    expect(followsBooks(make().getState())).toBe(false);
    expect(currentState(make().getState()).canon).toBeUndefined();
  });

  it('can start on', () => {
    const store = make(true);
    store.getState().scrubTo(12);
    expect(followsBooks(store.getState())).toBe(true);
    expect(currentState(store.getState())).toEqual(alone(true, 12));
  });

  it('the switch makes the other world of the same seed, at the same season, and back', () => {
    const store = make();
    store.getState().scrubTo(12);
    store.getState().setTab('ledgers');
    store.getState().select({ kind: 'node', id: 'fac_augustus' });
    const free = currentState(store.getState());
    store.getState().setFollowBooks(true);
    expect(store.getState()).toMatchObject({ seed: 42, cursor: 12, selection: null, event: null, playing: false });
    expect(store.getState().view).toMatchObject({ tab: 'ledgers', stop: { kind: 'system' } });
    expect(currentState(store.getState())).toEqual(alone(true, 12));
    store.getState().setFollowBooks(false);
    expect(currentState(store.getState())).toEqual(free);
  });

  it('switching to what the world already is changes nothing', () => {
    const store = make();
    store.getState().scrubTo(3);
    const before = store.getState();
    store.getState().setFollowBooks(false);
    expect(store.getState()).toBe(before);
  });

  it('a new seed keeps the switch', () => {
    const store = make(true);
    store.getState().newSeed(7);
    expect(store.getState()).toMatchObject({ seed: 7, cursor: 0 });
    expect(followsBooks(store.getState())).toBe(true);
  });

  it('interventions work in a canon world, and go with it', () => {
    const store = make(true);
    store.getState().scrubTo(6);
    store.getState().addIntervention(2, quota);
    expect(followsBooks(store.getState())).toBe(true);
    expect(currentState(store.getState()).chronicle.some((e) => e.type === 'intervention')).toBe(true);
    store.getState().setFollowBooks(false);
    expect(store.getState().interventions).toEqual([]);
  });

  it('the crash repro says so, and only then', () => {
    const host = globalThis as unknown as { console: { error: (...args: unknown[]) => void } };
    const quiet = vi.spyOn(host.console, 'error').mockImplementation(() => undefined);
    const crashed = (canon: boolean) => {
      const store = createWorldStore({
        content: canonContent,
        seed: 42,
        canon,
        advance: () => {
          throw new Error('boom');
        },
      });
      store.getState().stepForward();
      return JSON.parse(crashRepro(store.getState()) ?? '') as Record<string, unknown>;
    };
    expect(crashed(true)).toEqual({ seed: 42, canon: true, season: 0, interventions: [], error: 'boom' });
    expect(crashed(false)).not.toHaveProperty('canon');
    quiet.mockRestore();
  });

  it('a game in canon mode, once there are any, closes to a world that follows the books too', () => {
    const start = newGame({ seed: 7, content: canonContent, canon: true });
    const store = make();
    store.getState().openRun({ slot: 'auto', seasons: [start, produce(start, (d) => void (d.turn = 1))] });
    expect(followsBooks(store.getState())).toBe(true);
    // The switch is not for a played game.
    store.getState().setFollowBooks(false);
    expect(store.getState().run).not.toBeNull();
    store.getState().closeRun();
    expect(store.getState()).toMatchObject({ seed: 7, run: null, cursor: 1 });
    expect(followsBooks(store.getState())).toBe(true);
  });

  it('content without beats has no canon mode', () => {
    const bare = { ...canonContent };
    delete bare.canon;
    const store = createWorldStore({ content: bare, seed: 42, canon: true });
    expect(store.getState().book).toBeNull();
    store.getState().setFollowBooks(true);
    expect(followsBooks(store.getState())).toBe(false);
  });
});
