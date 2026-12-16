import { describe, expect, it } from 'vitest';
import { canonContent } from '../../src/content';
import { advanceWorld, newGame, type GameState, type Intervention } from '../../src/sim';
import {
  atEnd,
  canStepBack,
  createWorldStore,
  currentState,
  DEFAULT_FILTERS,
  DEFAULT_MAX_SEASONS,
} from '../../src/viewer/worldStore';

const make = (maxSeasons = 30, seed = 42) => createWorldStore({ content: canonContent, seed, maxSeasons });
const bigQuota: Intervention = { kind: 'setQuota', quota: 1_000_000 };
const currentStateAt = (h: readonly GameState[], i: number): GameState => currentState({ history: h, cursor: i });

describe('createWorldStore', () => {
  it('starts paused at season 0 with defaults', () => {
    const s = make().getState();
    expect(s.seed).toBe(42);
    expect(s.history).toHaveLength(1);
    expect(s.history[0]).toEqual(newGame({ seed: 42, content: canonContent }));
    expect(s.cursor).toBe(0);
    expect(s.playing).toBe(false);
    expect(s.speed).toBe(1);
    expect(s.selection).toBeNull();
    expect(s.interventions).toEqual([]);
    expect(s.filters).toEqual(DEFAULT_FILTERS);
    expect(s.filters.nodeTypes).not.toContain('npc');
    expect(s.maxSeasons).toBe(30);
    expect(createWorldStore({ content: canonContent, seed: 1 }).getState().maxSeasons).toBe(DEFAULT_MAX_SEASONS);
  });

  it('newSeed resets everything', () => {
    const store = make();
    const st = store.getState();
    st.addIntervention(1, bigQuota);
    st.scrubTo(5);
    st.select({ kind: 'node', id: 'fac_augustus' });
    st.play();
    st.setSpeed(4);
    st.newSeed(7);
    const s = store.getState();
    expect(s.seed).toBe(7);
    expect(s.history).toHaveLength(1);
    expect(s.history[0]).toEqual(newGame({ seed: 7, content: canonContent }));
    expect(s.cursor).toBe(0);
    expect(s.playing).toBe(false);
    expect(s.interventions).toEqual([]);
    expect(s.selection).toBeNull();
  });

  it('steps forward and back', () => {
    const store = make();
    const { stepForward, stepBack } = store.getState();
    expect(canStepBack(store.getState())).toBe(false);
    stepBack();
    expect(store.getState().cursor).toBe(0);
    stepForward();
    stepForward();
    expect(store.getState().cursor).toBe(2);
    expect(currentState(store.getState()).turn).toBe(2);
    expect(store.getState().history).toHaveLength(3);
    stepBack();
    expect(store.getState().cursor).toBe(1);
    expect(store.getState().history).toHaveLength(3);
    expect(canStepBack(store.getState())).toBe(true);
    stepForward();
    expect(store.getState().history).toHaveLength(3);
    expect(currentState(store.getState())).toEqual(advanceWorld(currentStateAt(store.getState().history, 1)));
  });

  it('scrubbing back then forward gives identical states (deep and reference equal)', () => {
    const store = make();
    store.getState().scrubTo(10);
    const forward = store.getState().history.slice();
    const at10 = currentState(store.getState());
    store.getState().scrubTo(3);
    expect(currentState(store.getState())).toBe(forward[3]);
    store.getState().scrubTo(10);
    expect(currentState(store.getState())).toBe(at10);
    expect(store.getState().history).toEqual(forward);
    store.getState().history.forEach((s, i) => {
      expect(s).toBe(forward[i]);
    });
  });

  it('scrubbing ahead computes the missing seasons, and clamps to [0, maxSeasons]', () => {
    const store = make(12);
    store.getState().scrubTo(8);
    expect(store.getState().history).toHaveLength(9);
    expect(currentState(store.getState()).turn).toBe(8);
    store.getState().scrubTo(-5);
    expect(store.getState().cursor).toBe(0);
    store.getState().scrubTo(999);
    expect(store.getState().cursor).toBe(12);
    expect(store.getState().history).toHaveLength(13);
    expect(atEnd(store.getState())).toBe(true);
  });

  it('respects maxSeasons and stops playing there', () => {
    const store = make(5);
    store.getState().setSpeed(4);
    store.getState().play();
    store.getState().tick();
    expect(store.getState().cursor).toBe(4);
    expect(store.getState().playing).toBe(true);
    store.getState().tick();
    expect(store.getState().cursor).toBe(5);
    expect(store.getState().history).toHaveLength(6);
    expect(store.getState().playing).toBe(false);
    store.getState().stepForward();
    expect(store.getState().history).toHaveLength(6);
    expect(store.getState().cursor).toBe(5);
    store.getState().play();
    expect(store.getState().playing).toBe(false);
  });

  it('tick advances `speed` seasons only while playing', () => {
    const store = make();
    store.getState().tick();
    expect(store.getState().cursor).toBe(0);
    store.getState().togglePlay();
    expect(store.getState().playing).toBe(true);
    store.getState().tick();
    expect(store.getState().cursor).toBe(1);
    store.getState().setSpeed(16);
    store.getState().tick();
    expect(store.getState().cursor).toBe(17);
    store.getState().pause();
    store.getState().tick();
    expect(store.getState().cursor).toBe(17);
    store.getState().togglePlay();
    store.getState().togglePlay();
    expect(store.getState().playing).toBe(false);
  });

  it('keeps the selected node and the picked event side by side', () => {
    const store = make();
    const picked = () => [store.getState().selection?.id ?? null, store.getState().event];
    store.getState().select({ kind: 'node', id: 'fac_augustus' });
    store.getState().select({ kind: 'event', id: 'evt_1' });
    expect(picked()).toEqual(['fac_augustus', 'evt_1']);
    store.getState().select({ kind: 'node', id: 'fac_julii' });
    expect(picked()).toEqual(['fac_julii', 'evt_1']);
    store.getState().clearEvent();
    expect(picked()).toEqual(['fac_julii', null]);
    store.getState().select({ kind: 'event', id: 'evt_1' });
    store.getState().select(null);
    expect(picked()).toEqual([null, null]);
  });

  it('setFilters', () => {
    const store = make();
    store.getState().setFilters({ tags: ['war'] });
    expect(store.getState().filters).toEqual({ ...DEFAULT_FILTERS, tags: ['war'] });
  });

  it('addIntervention truncates after its turn and recomputes up to the old cursor', () => {
    const store = make();
    store.getState().scrubTo(10);
    const before = store.getState().history.slice();
    store.getState().addIntervention(4, bigQuota);
    const s = store.getState();
    expect(s.interventions).toEqual([{ turn: 4, action: bigQuota }]);
    expect(s.cursor).toBe(10);
    expect(s.history).toHaveLength(11);
    for (let i = 0; i <= 4; i++) expect(s.history[i]).toBe(before[i]);
    expect(s.history[5]).not.toBe(before[5]);
    expect(s.history[5]).toEqual(advanceWorld(currentStateAt(before, 4), [bigQuota]));
    expect(s.history[5]).not.toEqual(before[5]);
  });

  it('addIntervention keeps the cursor when it is at or before the intervention', () => {
    const store = make();
    store.getState().scrubTo(10);
    store.getState().scrubTo(2);
    store.getState().addIntervention(6, bigQuota);
    expect(store.getState().cursor).toBe(2);
    expect(store.getState().history).toHaveLength(7);
  });

  it('removeIntervention restores the uninterrupted history', () => {
    const plain = make();
    plain.getState().scrubTo(10);
    const store = make();
    store.getState().scrubTo(10);
    store.getState().addIntervention(4, bigQuota);
    store.getState().addIntervention(7, { kind: 'killNpc', npc: 'npc_darrow' });
    store.getState().removeIntervention(0);
    expect(store.getState().interventions).toEqual([{ turn: 7, action: { kind: 'killNpc', npc: 'npc_darrow' } }]);
    store.getState().removeIntervention(0);
    expect(store.getState().interventions).toEqual([]);
    expect(store.getState().cursor).toBe(10);
    expect(store.getState().history).toEqual(plain.getState().history);
    store.getState().removeIntervention(5);
    expect(store.getState().history).toHaveLength(11);
  });

  it('is deterministic across two stores with the same seed and interventions', () => {
    const a = make();
    const b = make();
    for (const st of [a, b]) {
      st.getState().addIntervention(2, { kind: 'killNpc', npc: 'npc_darrow' });
      st.getState().scrubTo(15);
    }
    expect(a.getState().history).toEqual(b.getState().history);
  });
});
