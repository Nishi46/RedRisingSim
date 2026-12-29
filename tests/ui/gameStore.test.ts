import { describe, expect, it } from 'vitest';
import { canonContent, darrow, lykosRed } from '../../src/content';
import { events } from '../../src/content/events';
import { buildRegistry, type EventDef } from '../../src/sim';
import { SAVE_VERSION } from '../../src/sim';
import { createGameStore, type GameStore } from '../../src/store/gameStore';
import { serializeSave, slotKey, type SaveStorage } from '../../src/store/save';

const registry = buildRegistry(events);

class MemoryStorage implements SaveStorage {
  readonly items = new Map<string, string>();
  full = false;
  getItem(key: string): string | null {
    return this.items.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    if (this.full) throw new DOMException('The quota has been exceeded.', 'QuotaExceededError');
    this.items.set(key, value);
  }
  removeItem(key: string): void {
    this.items.delete(key);
  }
}

const NOW = new Date('2026-12-22T14:02:00.000Z');

const started = (seed = 42, name?: string, storage: SaveStorage = new MemoryStorage()): GameStore => {
  const store = createGameStore({ content: canonContent, events: registry, player: lykosRed, storage, now: () => NOW });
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

  describe('who the player is (ticket D.4)', () => {
    const both = (storage: SaveStorage = new MemoryStorage()) =>
      createGameStore({
        content: canonContent,
        events: registry,
        player: lykosRed,
        others: [darrow],
        storage,
        now: () => NOW,
      });

    it('offers the players it was given, the default first', () => {
      expect(both().getState().playable).toEqual([null, 'npc_darrow']);
      expect(started().getState().playable).toEqual([null]);
    });

    it('starts the original Red unless told otherwise, and Darrow under his own name', () => {
      const store = both();
      store.getState().newGame({ seed: 42 });
      expect(store.getState().game).toEqual(started().getState().game);
      store.getState().newGame({ seed: 42, name: 'Orla', npc: 'npc_darrow' });
      expect(store.getState().game?.player).toMatchObject({ name: 'Darrow of Lykos', npc: 'npc_darrow' });
      expect(store.getState().crash).toBeNull();
    });

    it('saves and loads who was played', () => {
      const storage = new MemoryStorage();
      const store = both(storage);
      store.getState().newGame({ seed: 42, npc: 'npc_darrow' });
      expect(store.getState().slots.find((s) => s.slot === 'auto')?.save).toMatchObject({ npc: 'npc_darrow' });
      const other = both(storage);
      expect(other.getState().load('auto')).toBe(true);
      expect(other.getState().game?.player?.npc).toBe('npc_darrow');
    });

    it('a player it was not given crashes with a repro that names them', () => {
      const store = started();
      store.getState().newGame({ seed: 42, npc: 'npc_eo' });
      expect(store.getState().crash).toMatchObject({ seed: 42, npc: 'npc_eo' });
    });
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
        place: null,
        choices: [
          {
            label: 'locked',
            enabled: false,
            reason: 'Needs more',
            odds: [],
            place: null,
            endsStory: false,
            joinsRising: false,
          },
        ],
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

describe('saving and loading', () => {
  /** Takes the first enabled choice and moves on to the next card, `n` times. */
  const play = (store: GameStore, n: number) => {
    for (let k = 0; k < n && store.getState().game?.status === 'playing'; k++) {
      store.getState().choose(firstEnabled(store));
      store.getState().continueOn();
    }
  };

  it('a slot saved in one store loads in another at the same card, with the same replay log', () => {
    const storage = new MemoryStorage();
    const store = started(42, undefined, storage);
    play(store, 3);
    const before = store.getState();
    expect(before.save(2)).toBe(true);
    expect(before.saveError).toBeNull();
    expect(store.getState().slots.find((s) => s.slot === 2)?.save).toMatchObject({
      name: before.game?.player?.name,
      act: before.game?.act,
      savedAt: NOW.toISOString(),
      status: 'playing',
    });

    const other = createGameStore({ content: canonContent, events: registry, player: lykosRed, storage });
    expect(other.getState().load(2)).toBe(true);
    const after = other.getState();
    expect(after.screen).toBe('game');
    expect(after.game).toEqual(before.game);
    expect(after.choices).toEqual(before.choices);
    expect(after.pending?.title).toBe(before.pending?.title);
    expect(after.pending?.choices).toEqual(before.pending?.choices);
    expect(after.result).toBeNull();
    expect(after.loadError).toBeNull();
  });

  it('a loaded game that has ended shows its ending', () => {
    const storage = new MemoryStorage();
    const store = started(7, undefined, storage);
    play(store, 200);
    expect(store.getState().game?.status).not.toBe('playing');
    store.getState().save(1);
    const other = createGameStore({ content: canonContent, events: registry, player: lykosRed, storage });
    other.getState().load(1);
    expect(other.getState()).toMatchObject({ screen: 'game', pending: null, result: null });
    expect(other.getState().game?.status).toBe(store.getState().game?.status);
  });

  it('autosaves after a new game and after every choice', () => {
    const storage = new MemoryStorage();
    const store = started(42, undefined, storage);
    expect(store.getState().autosave).toEqual({ k: 'saved', turn: store.getState().game?.turn });
    store.getState().choose(firstEnabled(store));
    const s = store.getState();
    expect(s.autosave).toEqual({ k: 'saved', turn: s.game?.turn });
    const auto = JSON.parse(storage.getItem(slotKey('auto')) ?? '{}') as { state: unknown; choices: number[] };
    expect(auto.state).toEqual(s.game);
    expect(auto.choices).toEqual(s.choices);
    expect(s.slots.find((x) => x.slot === 'auto')?.save).not.toBeNull();
  });

  it('a full storage reports the failure and play goes on', () => {
    const storage = new MemoryStorage();
    const store = started(42, undefined, storage);
    storage.full = true;
    expect(store.getState().save(1)).toBe(false);
    expect(store.getState().saveError).toEqual({ k: 'full' });
    store.getState().choose(firstEnabled(store));
    expect(store.getState().autosave).toEqual({ k: 'failed' });
    expect(store.getState().result).not.toBeNull();
    expect(store.getState().choices).toHaveLength(1);
    store.getState().continueOn();
    expect(store.getState().pending).not.toBeNull();

    storage.full = false;
    expect(store.getState().save(1)).toBe(true);
    expect(store.getState().saveError).toBeNull();
  });

  it('with no storage, saving is unavailable', () => {
    const store = createGameStore({ content: canonContent, events: registry, player: lykosRed });
    store.getState().newGame({ seed: 42 });
    expect(store.getState().pending).not.toBeNull();
    expect(store.getState().autosave).toEqual({ k: 'failed' });
    expect(store.getState().save(1)).toBe(false);
    expect(store.getState().saveError).toEqual({ k: 'unavailable' });
  });

  it('imports and exports save files', () => {
    const store = started();
    play(store, 2);
    const file = store.getState().exportSave();
    expect(file?.fileName).toMatch(/^red-rising-seed42-[a-z]+\d+\.rrsim\.json$/);

    const other = started(9);
    expect(other.getState().importSave(file?.text ?? '')).toBe(true);
    expect(other.getState().game).toEqual(store.getState().game);
    expect(other.getState().choices).toEqual(store.getState().choices);
    expect(
      createGameStore({ content: canonContent, events: registry, player: lykosRed }).getState().exportSave(),
    ).toBeNull();
  });

  it('refuses a too-new or broken import and keeps the current game', () => {
    const store = started();
    const game = store.getState().game;
    const tooNew = JSON.stringify({ version: SAVE_VERSION + 2, savedAt: NOW.toISOString(), state: {}, choices: [] });
    expect(store.getState().importSave(tooNew)).toBe(false);
    expect(store.getState().loadError).toEqual({ k: 'too-new', version: SAVE_VERSION + 2, supported: SAVE_VERSION });
    expect(store.getState().game).toBe(game);
    expect(store.getState().importSave('hello')).toBe(false);
    expect(store.getState().loadError).toEqual({ k: 'not-a-save' });
    store.getState().setMenuOpen(true);
    store.getState().setMenuOpen(false);
    expect(store.getState().loadError).toBeNull();
  });

  it('loading an empty slot fails as not a save; a damaged slot reads as damaged', () => {
    const storage = new MemoryStorage();
    const store = started(42, undefined, storage);
    expect(store.getState().load(3)).toBe(false);
    expect(store.getState().loadError).toEqual({ k: 'not-a-save' });
    const game = store.getState().game;
    if (game === null) throw new Error('no game');
    storage.setItem(
      slotKey(3),
      serializeSave({
        version: SAVE_VERSION,
        savedAt: NOW.toISOString(),
        state: { ...game, pending: { event: 'nope' } } as typeof game,
        choices: [],
      }),
    );
    expect(store.getState().load(3)).toBe(false);
    expect(store.getState().loadError).toEqual({ k: 'damaged' });
    expect(store.getState().game).toBe(game);
  });

  it('lists the slots, empty, unreadable and saved', () => {
    const storage = new MemoryStorage();
    storage.setItem(slotKey(3), 'junk');
    const store = createGameStore({
      content: canonContent,
      events: registry,
      player: lykosRed,
      storage,
      now: () => NOW,
    });
    store.getState().refreshSlots();
    expect(store.getState().slots).toEqual([
      { slot: 1, save: null, unreadable: false },
      { slot: 2, save: null, unreadable: false },
      { slot: 3, save: null, unreadable: true },
      { slot: 'auto', save: null, unreadable: false },
    ]);
    store.getState().newGame({ seed: 42 });
    store.getState().save(1);
    expect(store.getState().slots.map((s) => s.save !== null)).toEqual([true, false, false, true]);
  });

  it('knows which slot holds the game on screen: the same seed, player and choices', () => {
    const storage = new MemoryStorage();
    const store = started(42, undefined, storage);
    expect(store.getState().slotOfGame()).toBe('auto');
    store.getState().save(2);
    store.getState().choose(firstEnabled(store));
    store.getState().continueOn();
    expect(store.getState().slotOfGame()).toBe('auto');
    store.getState().load(2);
    expect(store.getState().slotOfGame()).toBe(2);
    storage.removeItem(slotKey(2));
    expect(store.getState().slotOfGame()).toBeNull();
  });
});

describe('a game that follows the books (docs/CANON_MODE.md, ticket C.4)', () => {
  const canonGame = (storage: SaveStorage) => {
    const store = started(42, undefined, storage);
    store.getState().newGame({ seed: 42, canon: true });
    return store;
  };

  it('is only made when asked for, and survives a save', () => {
    const storage = new MemoryStorage();
    expect(started().getState().game?.canon).toBeUndefined();
    const store = canonGame(storage);
    expect(store.getState().books).toBe(true);
    expect(store.getState().game?.canon).toEqual(canonContent.canon);
    store.getState().save(1);
    expect(store.getState().slots.find((s) => s.slot === 1)?.save?.canon).toBe(true);
    const other = started(7, undefined, storage);
    other.getState().load(1);
    expect(other.getState().game).toEqual(store.getState().game);
  });

  it('is not mistaken for the free game of the same seed and choices', () => {
    const storage = new MemoryStorage();
    const store = canonGame(storage);
    store.getState().save(1);
    storage.removeItem(slotKey('auto'));
    expect(store.getState().slotOfGame()).toBe(1);
    store.getState().newGame({ seed: 42 });
    storage.removeItem(slotKey('auto'));
    expect(store.getState().slotOfGame()).toBeNull();
  });
});
