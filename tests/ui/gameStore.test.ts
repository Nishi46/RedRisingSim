import { describe, expect, it } from 'vitest';
import { canonContent, lykosRed } from '../../src/content';
import { events } from '../../src/content/events';
import { buildRegistry, type EventDef } from '../../src/sim';
import { createGameStore, type GameStore } from '../../src/store/gameStore';

const registry = buildRegistry(events);

const started = (seed = 42, name?: string): GameStore => {
  const store = createGameStore({ content: canonContent, events: registry, player: lykosRed });
  store.getState().newGame(name === undefined ? { seed } : { seed, name });
  return store;
};

const firstEnabled = (store: GameStore): number => store.getState().pending?.choices.findIndex((c) => c.enabled) ?? -1;

describe('the game store', () => {
  it('starts on the title screen, then a new game draws the first card', () => {
    const store = createGameStore({ content: canonContent, events: registry, player: lykosRed });
    expect(store.getState().screen).toBe('title');
    expect(store.getState().game).toBeNull();
    store.getState().newGame({ seed: 42, name: '  Orla of Lykos ' });
    const s = store.getState();
    expect(s.screen).toBe('game');
    expect(s.game?.player?.name).toBe('Orla of Lykos');
    expect(s.pending?.title).toBeTruthy();
    expect(s.result).toBeNull();
    expect(s.changedTabs).toEqual([]);
  });

  it('lets the engine name the player when the name is blank', () => {
    const blank = started(42, ' ').getState().game?.player?.name;
    expect(blank).toBe(started(42).getState().game?.player?.name);
  });

  it('choose advances the game and shows the result; continueOn shows the next card', () => {
    const store = started();
    const before = store.getState();
    const i = firstEnabled(store);
    const card = before.pending;
    store.getState().choose(i);
    const s = store.getState();
    expect(s.game).not.toBe(before.game);
    expect(s.choices).toEqual([i]);
    expect(s.busy).toBe(false);
    expect(s.result).toMatchObject({ title: card?.title, chosen: card?.choices[i]?.label, turn: before.game?.turn });
    expect(s.result?.texts).toEqual(s.game?.lastResult?.texts);
    expect(s.changedTabs).toContain('chronicle');
    store.getState().continueOn();
    expect(store.getState().result).toBeNull();
    expect(store.getState().pending).not.toBeNull();
  });

  it('ignores a disabled choice, a choice out of range, and a choice while busy', () => {
    const store = started();
    const game = store.getState().game;
    store.setState({
      pending: {
        event: 'x',
        title: 't',
        text: '',
        choices: [{ label: 'locked', enabled: false, reason: 'Needs more', odds: [] }],
      },
    });
    store.getState().choose(0);
    store.getState().choose(5);
    expect(store.getState().game).toBe(game);
    expect(store.getState().choices).toEqual([]);

    const fresh = started();
    fresh.setState({ busy: true });
    fresh.getState().choose(firstEnabled(fresh));
    expect(fresh.getState().result).toBeNull();
    expect(fresh.getState().choices).toEqual([]);
  });

  it('opening a tab clears its change mark', () => {
    const store = started();
    store.setState({ changedTabs: ['world', 'people'] });
    store.getState().setTab('people');
    expect(store.getState().tab).toBe('people');
    expect(store.getState().changedTabs).toEqual(['world']);
  });

  it('a scripted run of choices reaches an ending, and replays the same', () => {
    const play = () => {
      const store = started(7);
      for (let n = 0; n < 200 && store.getState().game?.status === 'playing'; n++) {
        store.getState().choose(firstEnabled(store));
        if (store.getState().game?.status === 'playing') store.getState().continueOn();
      }
      return store.getState();
    };
    const end = play();
    expect(end.game?.status).not.toBe('playing');
    expect(end.result).not.toBeNull();
    expect(end.crash).toBeNull();
    expect(play().choices).toEqual(end.choices);
  });

  it('captures an engine crash with its repro and keeps the last good state', () => {
    const broken: EventDef = {
      id: 't.broken',
      act: 1,
      kind: 'ambient',
      title: 'Broken',
      text: 'It chains to a card that is not there.',
      choices: [
        { label: 'Go', effects: [{ k: 'chain', event: 't.missing' }] },
        { label: 'Stay', effects: [] },
      ],
    };
    const store = createGameStore({ content: canonContent, events: buildRegistry([broken]), player: lykosRed });
    store.getState().newGame({ seed: 3 });
    const game = store.getState().game;
    store.getState().choose(0);
    const s = store.getState();
    expect(s.crash).toMatchObject({ seed: 3, choices: [0] });
    expect(s.crash?.message).toContain('t.missing');
    expect(s.game).toBe(game);
    expect(s.busy).toBe(false);
    expect(s.result).toBeNull();
  });

  it('toTitle drops the game', () => {
    const store = started();
    store.getState().setNumberKeys(false);
    store.getState().toTitle();
    expect(store.getState()).toMatchObject({ screen: 'title', game: null, pending: null, numberKeys: false });
  });
});
