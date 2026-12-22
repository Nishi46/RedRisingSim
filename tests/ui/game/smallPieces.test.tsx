// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CrashBanner, crashRepro } from '../../../src/ui/game/CrashBanner';
import { EndPlaceholder } from '../../../src/ui/game/EndPlaceholder';
import { GameMenu } from '../../../src/ui/game/GameMenu';
import { TopBar } from '../../../src/ui/game/TopBar';

const setClipboard = (writeText?: (text: string) => Promise<void>) => {
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: writeText && { writeText } });
};
afterEach(() => {
  cleanup();
  setClipboard();
});

describe('the end placeholder', () => {
  it('heads each ending, shows the end text, and takes focus', () => {
    render(<EndPlaceholder status="dead" endText="The Grays reach you before the knife is through the rope." />);
    const h = screen.getByRole('heading', { name: 'You died.' });
    expect(document.activeElement).toBe(h);
    expect(screen.getByText(/The Grays reach you/)).toBeTruthy();
    cleanup();
    render(<EndPlaceholder status="won" endText={null} />);
    expect(screen.getByRole('heading', { name: /^You made it\./ })).toBeTruthy();
  });
});

describe('the crash banner', () => {
  const crash = { message: 'boom', seed: 42, choices: [0, 0, 2] };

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
  it('is a modal dialog with the number-keys setting and Close; focus starts on its heading', () => {
    const onNumberKeys = vi.fn();
    const onClose = vi.fn();
    render(<GameMenu numberKeys onNumberKeys={onNumberKeys} onClose={onClose} />);
    const dialog = screen.getByRole('dialog', { name: 'Menu' });
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Menu' }));
    fireEvent.click(screen.getByRole('checkbox', { name: /Number keys 1–4 choose/ }));
    expect(onNumberKeys).toHaveBeenCalledWith(false);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('keeps Tab inside', () => {
    render(<GameMenu numberKeys onNumberKeys={vi.fn()} onClose={vi.fn()} />);
    const close = screen.getByRole('button', { name: 'Close' });
    close.focus();
    fireEvent.keyDown(close, { key: 'Tab' });
    expect(document.activeElement).toBe(screen.getByRole('checkbox'));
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
