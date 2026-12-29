// @vitest-environment jsdom
// The title screen (game.md § Title screen): first run, Continue with the saves, the inline New game form, Load, and
// Import with its inline errors. Over a store filled by hand.
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GameStore, GameUiState } from '../../../src/store/gameStore';
import type { LoadError } from '../../../src/store/save';
import { GameStoreProvider } from '../../../src/ui/game/GameStoreContext';
import { TitleScreen } from '../../../src/ui/game/TitleScreen';
import { NOW, fakeStore, saved, someSlots, spyOf } from './fakeStore';

const setup = (over: Partial<GameUiState> = {}, startWith?: 'new') => {
  const store = fakeStore({ screen: 'title', game: null, ...over });
  render(
    <GameStoreProvider store={store}>
      <TitleScreen startWith={startWith} />
    </GameStoreProvider>,
  );
  return store;
};
const fn = spyOf;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('the title screen', () => {
  it('on first run offers New game and the viewer, and reads the slots on mount', () => {
    const store = setup();
    expect(fn(store, 'refreshSlots')).toHaveBeenCalledOnce();
    expect(screen.getByRole('heading', { name: 'RED RISING' })).toBeTruthy();
    expect(screen.getByText('A Red of Lykos, a mine under a green world.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'New game' }).className).toContain('btn-primary');
    expect(screen.getByRole('link', { name: 'Watch the world without you' }).getAttribute('href')).toBe('/');
    expect(screen.queryByRole('button', { name: /^Continue/ })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Load' })).toBeNull();
  });

  it('with saves, Continue is the primary and loads the autosave; Load lists the slots', () => {
    const store = setup({ slots: someSlots() });
    const cont = screen.getByRole('button', { name: /^Continue/ });
    expect(cont.className).toContain('btn-primary');
    expect(cont.textContent).toContain('Winter 738 · Doran of Lykos, an original Red · autosaved today 14:31');
    expect(screen.getByRole('button', { name: 'New game' }).className).not.toContain('btn-primary');
    expect(screen.getByRole('button', { name: 'Import a save…' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Watch the world without you' })).toBeTruthy();
    fireEvent.click(cont);
    expect(fn(store, 'load')).toHaveBeenCalledWith('auto');

    fireEvent.click(screen.getByRole('button', { name: 'Load' }));
    const list = screen.getByRole('list', { name: 'Saves' });
    expect(within(list).getAllByRole('button')).toHaveLength(3);
    const slot1 = within(list).getByRole('button', { name: /^Slot 1/ });
    expect(slot1.textContent).toContain('Autumn 737 · Doran of Lykos · Act I');
    expect(slot1.textContent).toContain('an original Red · saved yesterday 21:40');
    fireEvent.click(slot1);
    expect(fn(store, 'load')).toHaveBeenLastCalledWith(1);
  });

  it('the New game form: a visible name label with a placeholder, a seed with a random button and help, Start', () => {
    const store = setup();
    fireEvent.click(screen.getByRole('button', { name: 'New game' }));
    const name = screen.getByLabelText<HTMLInputElement>('Your name (or leave it to the clan)');
    expect(name.placeholder).not.toBe('');
    const seed = screen.getByLabelText<HTMLInputElement>('Seed');
    expect(screen.getByText('The same seed and the same choices tell the same story.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Random seed' }));
    expect(seed.value).toMatch(/^\d+$/);
    fireEvent.change(name, { target: { value: 'Eo of Lykos' } });
    fireEvent.change(seed, { target: { value: '42' } });
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    expect(fn(store, 'newGame')).toHaveBeenCalledWith({ seed: 42, name: 'Eo of Lykos', npc: null, canon: false });
  });

  it('Who are you? is a radio group on the original Red, and takes the focus when the form opens', () => {
    setup({}, 'new');
    const group = screen.getByRole('group', { name: 'Who are you?' });
    const [red, darrow] = within(group).getAllByRole<HTMLInputElement>('radio');
    expect(red?.checked).toBe(true);
    expect(darrow?.checked).toBe(false);
    expect(document.activeElement).toBe(red);
    expect(within(group).getByRole('radio', { name: 'An original Red of Lykos' })).toBe(red);
    expect(within(group).getByRole('radio', { name: 'Darrow of Lykos' })).toBe(darrow);
    const line = document.getElementById(darrow?.getAttribute('aria-describedby') ?? '');
    expect(line?.textContent).toContain('married to Eo');
  });

  it('Darrow’s name is fixed: the field turns read-only, a typed name comes back, and Start says who', () => {
    const store = setup({}, 'new');
    fireEvent.change(screen.getByLabelText('Your name (or leave it to the clan)'), { target: { value: 'Orla' } });
    fireEvent.click(screen.getByRole('radio', { name: 'Darrow of Lykos' }));
    const name = screen.getByLabelText<HTMLInputElement>('Your name');
    expect(name.readOnly).toBe(true);
    expect(name.value).toBe('Darrow of Lykos');
    fireEvent.click(screen.getByRole('radio', { name: 'An original Red of Lykos' }));
    expect(screen.getByLabelText<HTMLInputElement>('Your name (or leave it to the clan)').value).toBe('Orla');
    fireEvent.click(screen.getByRole('radio', { name: 'Darrow of Lykos' }));
    fireEvent.change(screen.getByLabelText('Seed'), { target: { value: '7' } });
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    expect(fn(store, 'newGame')).toHaveBeenCalledWith({ seed: 7, name: '', npc: 'npc_darrow', canon: false });
  });

  it('a save of Darrow’s shows his name alone, on Continue and on its row', () => {
    const darrow = { name: 'Darrow of Lykos', npc: 'npc_darrow' } as const;
    setup({ slots: [saved('auto', 'Winter 738', NOW.toISOString(), darrow)] });
    const cont = screen.getByRole('button', { name: /^Continue/ });
    expect(cont.textContent).toContain('Winter 738 · Darrow of Lykos · autosaved today');
    fireEvent.click(screen.getByRole('button', { name: 'Load' }));
    const row = within(screen.getByRole('list', { name: 'Saves' })).getByRole('button');
    expect(row.textContent).toContain('Winter 738 · Darrow of Lykos · Act I');
    expect(row.textContent).not.toContain('original Red');
  });

  it('a blank seed picks one; a bad seed says why and starts nothing; Cancel goes back', () => {
    const store = setup({}, 'new');
    const seed = screen.getByLabelText<HTMLInputElement>('Seed');
    fireEvent.change(seed, { target: { value: 'abc' } });
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    expect(fn(store, 'newGame')).not.toHaveBeenCalled();
    expect(screen.getByRole('alert').textContent).toBe('A seed is a whole number from 0 to 4294967295.');
    fireEvent.change(seed, { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    const arg = fn(store, 'newGame').mock.calls[0]?.[0] as { seed: number; name: string };
    expect(Number.isInteger(arg.seed)).toBe(true);
    expect(arg.name).toBe('');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.getByRole('button', { name: 'New game' })).toBeTruthy();
  });

  /** Picks a file, and waits until its text has reached importSave. */
  const importFile = async (store: GameStore, text: string) => {
    const input = screen.getByLabelText<HTMLInputElement>('Import a save file');
    expect(input.type).toBe('file');
    fireEvent.change(input, { target: { files: [new File([text], 'x.rrsim.json')] } });
    await waitFor(() => {
      expect(fn(store, 'importSave')).toHaveBeenCalledWith(text);
    });
  };

  it("Import a save… reads the file's text into importSave", async () => {
    const store = setup({ slots: someSlots() });
    await importFile(store, '{"version":1}');
  });

  it.each<[LoadError, string]>([
    [{ k: 'not-a-save' }, "That file isn't a Red Rising save."],
    [{ k: 'too-new', version: 7, supported: 5 }, 'This save is from a newer version (v7); this one reads up to v5.'],
    [{ k: 'damaged' }, "This save is damaged and can't be loaded."],
  ])('a failed import shows its error inline: %j', async (error, copy) => {
    const store = setup({ slots: someSlots() });
    store.setState({
      importSave: vi.fn(() => {
        store.setState({ loadError: error });
        return false;
      }),
    });
    await importFile(store, 'nope');
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toBe(copy);
    });
  });
});

describe('Follow the books', () => {
  const box = () => screen.getByRole<HTMLInputElement>('checkbox', { name: 'Follow the books' });
  const start = () => {
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
  };

  it('is off until ticked, explained, and kept when you change who you are', () => {
    const store = setup({}, 'new');
    expect(box().checked).toBe(false);
    expect(document.getElementById(box().getAttribute('aria-describedby') ?? '')?.textContent).toMatch(/novels/);
    start();
    expect(fn(store, 'newGame')).toHaveBeenLastCalledWith(expect.objectContaining({ canon: false }));
    fireEvent.click(box());
    fireEvent.click(screen.getByRole('radio', { name: 'Darrow of Lykos' }));
    expect(box().checked).toBe(true);
    start();
    expect(fn(store, 'newGame')).toHaveBeenLastCalledWith(expect.objectContaining({ npc: 'npc_darrow', canon: true }));
  });

  it('is not offered when the content has no books', () => {
    setup({ books: false }, 'new');
    expect(screen.queryByRole('checkbox')).toBeNull();
  });

  it('is named on the saves that have it', () => {
    setup({ slots: [saved('auto', 'Winter 738', undefined, undefined, true)] });
    expect(screen.getByRole('button', { name: /^Continue/ }).textContent).toContain(
      'an original Red · follows the books · autosaved',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Load' }));
    expect(screen.getByRole('list', { name: 'Saves' }).textContent).toContain('follows the books');
  });
});
