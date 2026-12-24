import { describe, expect, it } from 'vitest';
import { canonContent, darrow } from '../../src/content';
import { events } from '../../src/content/events';
import { advance, buildRegistry, getPending, newGame, startGame, type GameState } from '../../src/sim';
import { emit } from '../../src/sim/chronicle';
import { produce } from 'immer';
import { isYours, playerHand } from '../../src/viewer/selectors';
import { AFTER_RUN_SEASONS, createWorldStore, currentState } from '../../src/viewer/worldStore';

const registry = buildRegistry(events);

/** A short real game's seasons, taken as they go by. */
const seasons: GameState[] = (() => {
  const start = newGame({ seed: 7, content: canonContent, player: darrow });
  const out = [start];
  const note = (s: GameState) => {
    out[s.turn] = s;
  };
  let s = startGame(start, registry, note);
  for (let i = 0; i < 10 && s.status === 'playing'; i++) {
    const choice = (getPending(s, registry)?.choices ?? []).findIndex((c) => c.enabled);
    s = advance(s, { choice }, registry, note);
  }
  note(s);
  return out;
})();
const last = seasons.length - 1;

const make = () => createWorldStore({ content: canonContent, seed: 42, maxSeasons: 400 });
const opened = () => {
  const store = make();
  store.getState().openRun({ slot: 'auto', seasons });
  return store;
};

describe('a played game in the viewer store', () => {
  it('opens at its last season, with every season behind it', () => {
    const s = opened().getState();
    expect(last).toBeGreaterThan(2);
    expect(s).toMatchObject({ seed: 7, cursor: last, playing: false, maxSeasons: last + AFTER_RUN_SEASONS });
    expect(s.run).toEqual({ slot: 'auto', name: 'Darrow of Lykos', lastTurn: last });
    expect(s.history).toBe(seasons);
  });

  it('goes on past the last season without the player', () => {
    const store = opened();
    store.getState().scrubTo(last + 8);
    const s = currentState(store.getState());
    expect(s.turn).toBe(last + 8);
    expect(s.chronicle.filter((e) => e.turn > last).some(isYours)).toBe(false);
  });

  it('never lets a hand from outside change a season the player lived', () => {
    const store = opened();
    const quota = { kind: 'setQuota', quota: 500 } as const;
    store.getState().addIntervention(last - 1, quota);
    expect(store.getState().interventions).toEqual([]);
    store.getState().addIntervention(last, quota);
    store.getState().scrubTo(last + 1);
    expect(store.getState().interventions).toHaveLength(1);
    expect(store.getState().history.slice(0, last + 1)).toEqual(seasons);
    expect(currentState(store.getState()).chronicle.some((e) => e.type === 'intervention')).toBe(true);
  });

  it('closes to the same season of the same seed, without the player', () => {
    const store = opened();
    store.getState().closeRun();
    const s = store.getState();
    expect(s).toMatchObject({ seed: 7, cursor: last, run: null, maxSeasons: 400 });
    const alone = createWorldStore({ content: canonContent, seed: 7 });
    alone.getState().scrubTo(last);
    expect(currentState(s)).toEqual(currentState(alone.getState()));
  });

  it('a new seed leaves the game', () => {
    const store = opened();
    store.getState().newSeed(3);
    expect(store.getState()).toMatchObject({ seed: 3, cursor: 0, run: null, maxSeasons: 400 });
  });
});

describe('playerHand', () => {
  it('is empty in a world without a player', () => {
    const store = make();
    store.getState().scrubTo(30);
    expect(playerHand(currentState(store.getState())).size).toBe(0);
  });

  it('finds what the player did, and what came of it at any depth', () => {
    const s = produce(newGame({ seed: 1, content: canonContent }), (d) => {
      const root = emit(d, { type: 'riot', text: 'a riot', refs: [], causes: [] });
      const mine = emit(d, { type: 'war_declared', text: 'my war', refs: [], causes: [root], tags: ['event:a3.x'] });
      const battle = emit(d, { type: 'battle', text: 'its battle', refs: [], causes: [mine] });
      emit(d, { type: 'npc_death', text: 'its dead', refs: [], causes: [battle] });
      emit(d, { type: 'crackdown', text: 'after the riot', refs: [], causes: [root] });
    });
    expect(s.chronicle.map((e) => playerHand(s).get(e.id))).toEqual([
      undefined,
      'you',
      'from-you',
      'from-you',
      undefined,
    ]);
  });
});
