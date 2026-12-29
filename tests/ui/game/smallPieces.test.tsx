// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CrashBanner, crashRepro } from '../../../src/ui/game/CrashBanner';
import { GameMenu } from '../../../src/ui/game/GameMenu';
import { GameStoreProvider } from '../../../src/ui/game/GameStoreContext';
import { TopBar } from '../../../src/ui/game/TopBar';
import { fakeStore } from './fakeStore';

// The menu names the export file; save.ts is another half of ticket 4.5.
vi.mock('../../../src/store/save', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../src/store/save')>()),
  exportFileName: () => 'red-rising-seed42-winter738.rrsim.json',
}));

const setClipboard = (writeText?: (text: string) => Promise<void>) => {
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: writeText && { writeText } });
};
afterEach(() => {
  cleanup();
  setClipboard();
});

describe('the crash banner', () => {
  const crash = { message: 'boom', seed: 42, choices: [0, 0, 2], npc: null };

  it('its repro names the books only when the game follows them', () => {
    expect(crashRepro(crash, null)).not.toContain('canon');
    const books = JSON.parse(crashRepro({ ...crash, canon: true }, null)) as { canon: boolean; cli: string };
    expect(books.canon).toBe(true);
    expect(books.cli).toContain('--interactive --canon --seed 42');
  });

  it('says where it crashed and copies a repro with the 1-based CLI replay', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    setClipboard(writeText);
    render(<CrashBanner crash={crash} season="Winter 738" card="a1.beat.saboteur" />);
    expect(screen.getByRole('alert').textContent).toContain('The game crashed at Winter 738 (seed 42).');
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Copy repro' }));
      await Promise.resolve();
    });
    expect(writeText).toHaveBeenCalledWith(crashRepro(crash, 'a1.beat.saboteur'));
    expect(screen.getByText('Copied.')).toBeTruthy();
    const repro = JSON.parse(crashRepro(crash, 'a1.beat.saboteur')) as { cli: string; card: string };
    expect(repro.cli).toBe('npm run simulate -- --interactive --seed 42 --choices 1,1,3');
    expect(repro.card).toBe('a1.beat.saboteur');
    const darrow = JSON.parse(crashRepro({ ...crash, npc: 'npc_darrow' }, null)) as { cli: string; playing: string };
    expect(darrow.cli).toBe('npm run simulate -- --interactive --darrow --seed 42 --choices 1,1,3');
    expect(darrow.playing).toBe('npc_darrow');
  });

  it('offers the repro by hand when copying is refused', async () => {
    setClipboard(() => Promise.reject(new Error('no')));
    render(<CrashBanner crash={crash} season={null} card={null} />);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Copy repro' }));
      await Promise.resolve();
    });
    expect(screen.getByRole<HTMLTextAreaElement>('textbox').value).toContain('"seed": 42');
  });
});

describe('the menu', () => {
  const menu = () => {
    const store = fakeStore({ menuOpen: true });
    render(
      <GameStoreProvider store={store}>
        <GameMenu />
      </GameStoreProvider>,
    );
    return store;
  };

  it('is a modal dialog with the number-keys setting and Close; focus starts on its heading', () => {
    const store = menu();
    const dialog = screen.getByRole('dialog', { name: 'Menu' });
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Menu' }));
    fireEvent.click(screen.getByRole('checkbox', { name: /Number keys 1–4 choose/ }));
    expect(store.getState().numberKeys).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(store.getState().menuOpen).toBe(false);
  });

  it('keeps Tab inside', () => {
    menu();
    const close = screen.getByRole('button', { name: 'Close' });
    const first = screen.getAllByRole('button')[0];
    close.focus();
    fireEvent.keyDown(close, { key: 'Tab' });
    expect(document.activeElement).toBe(first);
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(close);
  });
});

describe('the top bar', () => {
  it('reads the season, act and place, with the Roman year, and marks changed tabs', () => {
    render(
      <TopBar
        season="Winter 738"
        act={1}
        place="Lykos"
        onMenu={vi.fn()}
        tabsOpen={false}
        tabsChanged
        onTabs={vi.fn()}
      />,
    );
    expect(screen.getByTestId('game-season').textContent).toBe('Winter 738 PCE · Act I · Lykos');
    expect(screen.getByText('DCCXXXVIII')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Tabs (changed)' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Menu' })).toBeTruthy();
  });
});
