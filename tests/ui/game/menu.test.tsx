// @vitest-environment jsdom
// The menu's saves (game.md § Menu): Save with the overwrite confirm, Load with the leave-game confirm, Export,
// Import, Back to title, the four inline errors with their way out, and where focus goes.
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GameStore, GameUiState } from '../../../src/store/gameStore';
import type { LoadError } from '../../../src/store/save';
import { GameMenu } from '../../../src/ui/game/GameMenu';
import { GameScreen } from '../../../src/ui/game/GameScreen';
import { GameStoreProvider } from '../../../src/ui/game/GameStoreContext';
import { NOW, fakeStore, gameAt, someSlots, spyOf } from './fakeStore';
import { saboteur } from './views';

vi.mock('../../../src/store/save', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../src/store/save')>()),
  exportFileName: () => 'red-rising-seed42-winter738.rrsim.json',
}));
vi.mock('../../../src/sim', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../../src/sim')>();
  const views = await import('./views');
  return { ...real, playerView: () => views.doran() };
});

const menuStore = (over: Partial<GameUiState> = {}) =>
  fakeStore({ menuOpen: true, slots: someSlots(), autosave: { k: 'saved', turn: 7 }, ...over });
const setup = (over: Partial<GameUiState> = {}) => {
  const store = menuStore(over);
  render(
    <GameStoreProvider store={store}>
      <GameMenu />
    </GameStoreProvider>,
  );
  return store;
};
const spy = spyOf;
const region = (name: string) => screen.getByRole('region', { name });
/** Makes an action fail the way the store does: set the error, return false. */
const failing = (store: GameStore, k: 'save' | 'load' | 'importSave', patch: Partial<GameUiState>) => {
  store.setState({
    [k]: vi.fn(() => {
      store.setState(patch);
      return false;
    }),
  });
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('the menu: Save', () => {
  it('shows the three slots; an empty one saves at once and the menu closes', () => {
    const store = setup();
    const slots = within(region('Save')).getAllByRole('button');
    expect(slots.map((b) => b.textContent)).toEqual([
      'Slot 1Autumn 737 · Doran of Lykos · Act Ian original Red · saved yesterday 21:40Overwrite',
      'Slot 2Spring 738 · Doran of Lykos · Act Ian original Red · saved today 14:02Overwrite',
      'Slot 3Empty slotSave here',
    ]);
    fireEvent.click(within(region('Save')).getByRole('button', { name: /^Slot 3/ }));
    expect(spy(store, 'save')).toHaveBeenCalledWith(3);
    expect(store.getState().menuOpen).toBe(false);
  });

  it('an occupied slot asks before overwriting', () => {
    const store = setup();
    fireEvent.click(within(region('Save')).getByRole('button', { name: /^Slot 2/ }));
    const ask = screen.getByRole('group', { name: 'Overwrite slot 2?' });
    expect(ask.textContent).toContain('Overwrite slot 2?');
    expect(document.activeElement).toBe(within(ask).getByRole('button', { name: 'Keep it' }));
    fireEvent.click(within(ask).getByRole('button', { name: 'Keep it' }));
    expect(spy(store, 'save')).not.toHaveBeenCalled();
    expect(screen.queryByRole('group', { name: 'Overwrite slot 2?' })).toBeNull();
    fireEvent.click(within(region('Save')).getByRole('button', { name: /^Slot 2/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Yes, overwrite' }));
    expect(spy(store, 'save')).toHaveBeenCalledWith(2);
  });

  it('storage full: the error under Save, with Export instead', () => {
    const store = setup();
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    const created: Blob[] = [];
    URL.createObjectURL = vi.fn((b: Blob) => {
      created.push(b);
      return 'blob:x';
    });
    URL.revokeObjectURL = vi.fn();
    failing(store, 'save', { saveError: { k: 'full' } });
    fireEvent.click(within(region('Save')).getByRole('button', { name: /^Slot 3/ }));
    expect(store.getState().menuOpen).toBe(true);
    const alert = within(region('Save')).getByRole('alert');
    expect(alert.textContent).toBe("Couldn't save: browser storage is full. Export instead.");
    fireEvent.click(within(alert).getByRole('button', { name: 'Export instead' }));
    expect(spy(store, 'exportSave')).toHaveBeenCalledOnce();
    expect(created).toHaveLength(1);
    expect(click).toHaveBeenCalledOnce();
    click.mockRestore();
  });
});

describe('the menu: Load', () => {
  it('lists the autosave and the saved slots; loading a game in progress asks first', () => {
    const store = setup();
    const load = region('Load');
    const auto = within(load).getByRole('button', { name: /^Auto/ });
    expect(auto.textContent).toContain('Winter 738 · Doran of Lykos · Act Ian original Red · autosaved today 14:31');
    expect(within(load).getAllByRole('button')).toHaveLength(3);
    fireEvent.click(auto);
    const ask = screen.getByRole('group', { name: 'Leave this game?' });
    expect(ask.textContent).toContain('Leave this game? It was autosaved in Winter 738.');
    fireEvent.click(within(ask).getByRole('button', { name: 'Stay' }));
    expect(spy(store, 'load')).not.toHaveBeenCalled();
    fireEvent.click(within(load).getByRole('button', { name: /^Slot 1/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Yes, leave it' }));
    expect(spy(store, 'load')).toHaveBeenCalledWith(1);
    expect(store.getState().menuOpen).toBe(false);
  });

  it('loads at once when the game is over', () => {
    const store = setup({ game: gameAt({ status: 'dead' }) });
    fireEvent.click(within(region('Load')).getByRole('button', { name: /^Auto/ }));
    expect(spy(store, 'load')).toHaveBeenCalledWith('auto');
  });

  it('a damaged save shows its error under Load', () => {
    const store = setup({ game: gameAt({ status: 'quiet' }) });
    failing(store, 'load', { loadError: { k: 'damaged' } });
    fireEvent.click(within(region('Load')).getByRole('button', { name: /^Slot 2/ }));
    expect(within(region('Load')).getByRole('alert').textContent).toBe("This save is damaged and can't be loaded.");
  });
});

describe('the menu: moving a game', () => {
  it('Export downloads the save under its file name', () => {
    const store = setup();
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    URL.createObjectURL = vi.fn(() => 'blob:x');
    URL.revokeObjectURL = vi.fn();
    const button = within(region('Move a game')).getByRole('button', { name: /^Export/ });
    expect(button.textContent).toContain('red-rising-seed42-winter738.rrsim.json');
    fireEvent.click(button);
    expect(spy(store, 'exportSave')).toHaveBeenCalledOnce();
    const a = click.mock.contexts[0] as HTMLAnchorElement;
    expect(a.download).toBe('red-rising-seed42-winter738.rrsim.json');
    expect(a.href).toBe('blob:x');
    click.mockRestore();
  });

  it.each<[LoadError, string]>([
    [{ k: 'not-a-save' }, "That file isn't a Red Rising save."],
    [{ k: 'too-new', version: 7, supported: 5 }, 'This save is from a newer version (v7); this one reads up to v5.'],
  ])('a failed import shows its error under Move a game: %j', async (error, copy) => {
    const store = setup();
    failing(store, 'importSave', { loadError: error });
    fireEvent.change(screen.getByLabelText('Import a save file'), { target: { files: [new File(['x'], 'x.json')] } });
    await waitFor(() => {
      expect(within(region('Move a game')).getByRole('alert').textContent).toBe(copy);
    });
    expect(spy(store, 'importSave')).toHaveBeenCalledWith('x');
  });

  it('Back to title leaves the game', () => {
    const store = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Back to title' }));
    expect(spy(store, 'toTitle')).toHaveBeenCalledOnce();
  });
});

describe('focus', () => {
  const inScreen = (over: Partial<GameUiState> = {}) => {
    const store = fakeStore({ pending: saboteur(), slots: someSlots(), autosave: { k: 'saved', turn: 7 }, ...over });
    render(
      <GameStoreProvider store={store}>
        <GameScreen side={null} />
      </GameStoreProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Menu' }));
    return store;
  };

  it('after a save, focus returns to the Menu button', () => {
    inScreen();
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Menu' }));
    fireEvent.click(within(region('Save')).getByRole('button', { name: /^Slot 3/ }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Menu' }));
  });

  it("after a load, focus goes to the loaded card's title", () => {
    const store = inScreen();
    store.setState({
      load: vi.fn(() => {
        store.setState({ choices: [0, 1], pending: saboteur() });
        return true;
      }),
    });
    fireEvent.click(within(region('Load')).getByRole('button', { name: /^Auto/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Yes, leave it' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'A saboteur for the quota' }));
  });

  it('closing the menu clears its errors', () => {
    const store = inScreen({ saveError: { k: 'full' } });
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(spy(store, 'clearErrors')).toHaveBeenCalled();
    expect(store.getState().saveError).toBeNull();
  });
});
