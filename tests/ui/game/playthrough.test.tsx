// @vitest-environment jsdom
// The real thing, wired: the game store over the canon content and Act 1, the game screen and the side tabs. Plays
// seed 42 to an ending with the keyboard and the mouse, as a player would (ticket 4.3's "done when").
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { canonContent, lykosRed } from '../../../src/content';
import { events } from '../../../src/content/events';
import { buildRegistry } from '../../../src/sim';
import { createGameStore } from '../../../src/store/gameStore';
import { GameScreen } from '../../../src/ui/game/GameScreen';
import { GameStoreProvider } from '../../../src/ui/game/GameStoreContext';
import { SideTabs } from '../../../src/ui/game/side/SideTabs';

/** The press lasts 150 ms before the choice is taken (game.md § Motion). */
const PRESS_MS = 150;
/** Act 1 ends well within this many cards. */
const MAX_CARDS = 80;

function setup() {
  const store = createGameStore({ content: canonContent, events: buildRegistry(events), player: lykosRed });
  store.getState().newGame({ seed: 42 });
  render(
    <GameStoreProvider store={store}>
      <GameScreen side={<SideTabs />} />
    </GameStoreProvider>,
  );
  return store;
}

const enabledChoices = () =>
  screen
    .queryAllByRole('button')
    .filter((b) => b.classList.contains('game-choice') && !b.getAttribute('aria-disabled'));

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('playing Act 1 in the browser (tickets 4.2–4.4 together)', () => {
  it('shows the first card, its choices and the side tabs', () => {
    const store = setup();
    const pending = store.getState().pending;
    expect(pending).not.toBeNull();
    expect(screen.getByRole('heading', { name: pending?.title })).toBeTruthy();
    expect(screen.getByRole('tablist', { name: 'Where you stand' })).toBeTruthy();
    expect(screen.getByRole('tab', { name: /World/ }).getAttribute('aria-selected')).toBe('true');
  });

  it('plays seed 42 to an ending with the mouse: choose, read the result, continue', () => {
    const store = setup();
    for (let cards = 0; cards < MAX_CARDS && store.getState().game?.status === 'playing'; cards++) {
      const [first] = enabledChoices();
      expect(first, `card ${String(cards)} has an enabled choice`).toBeTruthy();
      if (!first) return;
      fireEvent.click(first);
      act(() => {
        vi.advanceTimersByTime(PRESS_MS);
      });
      const result = store.getState().result;
      expect(result).not.toBeNull();
      expect(screen.getByRole('region', { name: result?.title })).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: /Continue/ }));
    }
    const s = store.getState();
    expect(s.game?.status).not.toBe('playing');
    expect(s.crash).toBeNull();
    expect(s.choices.length).toBeGreaterThan(5);
  });

  it('chooses with the number keys while the card has focus', () => {
    const store = setup();
    const card = screen.getByRole('heading', { name: store.getState().pending?.title });
    card.focus();
    fireEvent.keyDown(card, { key: '1' });
    act(() => {
      vi.advanceTimersByTime(PRESS_MS);
    });
    expect(store.getState().choices).toEqual([0]);
    const heading = screen.getByRole('region', { name: store.getState().result?.title });
    expect(within(heading).getByRole('button', { name: /Continue/ })).toBeTruthy();
  });

  it('the World tab shows Lykos in exact numbers and elsewhere as rumour', () => {
    setup();
    expect(screen.getByText(/Lykos · you are here/)).toBeTruthy();
    expect(screen.getAllByText('rumour').length).toBeGreaterThan(3);
  });
});
