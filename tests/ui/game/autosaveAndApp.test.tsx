// @vitest-environment jsdom
// The top bar's autosave status (game.md § Top bar, § Responsive) and the game's root, GameApp: the title screen, or
// the game screen with its side tabs, and the end screen's New game landing on the title's form.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GameApp } from '../../../src/ui/game/GameApp';
import { TopBar, type TopBarProps } from '../../../src/ui/game/TopBar';
import { fakeStore, gameAt, spyOf } from './fakeStore';
import { saboteur } from './views';

// The menu names the export file; save.ts is another half of ticket 4.5.
vi.mock('../../../src/store/save', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../src/store/save')>()),
  exportFileName: () => 'red-rising-seed42-winter738.rrsim.json',
}));

vi.mock('../../../src/sim', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../../src/sim')>();
  const views = await import('./views');
  return { ...real, playerView: () => views.doran() };
});

afterEach(cleanup);

const bar = (over: Partial<TopBarProps> = {}) => {
  const p: TopBarProps = {
    season: 'Winter 738',
    act: 1,
    place: 'Lykos',
    onMenu: vi.fn(),
    tabsOpen: false,
    tabsChanged: false,
    onTabs: vi.fn(),
    ...over,
  };
  render(<TopBar {...p} />);
  return p;
};

describe('the autosave status', () => {
  it('reads "autosaved · Winter 738", and the small-screen dot carries it as its name', () => {
    bar({ autosave: { k: 'saved', season: 'Winter 738' } });
    expect(screen.getByText('autosaved · Winter 738')).toBeTruthy();
    const dot = screen.getByRole('img', { name: 'Autosaved · Winter 738' });
    expect(dot.getAttribute('title')).toBe('Autosaved · Winter 738');
  });

  it('a failure is visible text, never only the dot, and opens the menu', () => {
    const p = bar({ autosave: { k: 'failed' } });
    expect(screen.queryByRole('img')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'save failed' }));
    expect(p.onMenu).toHaveBeenCalledOnce();
  });

  it('shows nothing before the first autosave', () => {
    bar({ autosave: null });
    expect(screen.queryByText(/autosaved/)).toBeNull();
  });
});

describe('GameApp', () => {
  it('shows the title screen on the title', () => {
    render(<GameApp store={fakeStore({ screen: 'title', game: null })} />);
    expect(screen.getByRole('heading', { name: 'RED RISING' })).toBeTruthy();
  });

  it('shows the game with its side tabs and the autosave season from the store', () => {
    render(<GameApp store={fakeStore({ pending: saboteur(), autosave: { k: 'saved', turn: 7 } })} />);
    expect(screen.getByRole('heading', { name: 'A saboteur for the quota' })).toBeTruthy();
    expect(screen.getByRole('tablist')).toBeTruthy();
    expect(screen.getByText('autosaved · Winter 738')).toBeTruthy();
  });

  it("the end screen's New game goes to the title's new-game form; Play again restarts the seed", () => {
    const store = fakeStore({ game: gameAt({ status: 'dead', seed: 42 }), choices: [0, 1] });
    render(<GameApp store={store} />);
    fireEvent.click(screen.getByRole('button', { name: 'Play seed 42 again' }));
    expect(spyOf(store, 'newGame')).toHaveBeenCalledWith({ seed: 42, name: 'Ash of Lykos', npc: null, canon: false });
    expect(screen.getByRole('link', { name: 'Watch this world go on' }).getAttribute('href')).toBe('/?seed=42&turn=7');
    fireEvent.click(screen.getByRole('button', { name: 'New game' }));
    expect(spyOf(store, 'toTitle')).toHaveBeenCalledOnce();
    expect(screen.getByLabelText('Your name (or leave it to the clan)')).toBeTruthy();
  });

  it('links to the run itself when a save holds the game', () => {
    render(<GameApp store={fakeStore({ game: gameAt({ status: 'dead', seed: 42 }), slotOfGame: () => 'auto' })} />);
    expect(screen.getByRole('link', { name: 'Watch this world go on' }).getAttribute('href')).toBe(
      '/?run=auto&seed=42&turn=7',
    );
  });
});
