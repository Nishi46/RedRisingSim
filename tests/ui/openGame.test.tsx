// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { canonContent, darrow } from '../../src/content';
import { events } from '../../src/content/events';
import { advance, buildRegistry, getPending, newGame, seasonLabel, startGame, type GameState } from '../../src/sim';
import type { RunSource } from '../../src/viewer/runs';
import { restoreUrl, runFromUrl, urlFor } from '../../src/viewer/urlState';
import { ViewerApp } from '../../src/viewer/ViewerApp';
import { createWorldStore } from '../../src/viewer/worldStore';

const registry = buildRegistry(events);
const seasons: GameState[] = (() => {
  const start = newGame({ seed: 7, content: canonContent, player: darrow });
  const out = [start];
  const note = (s: GameState) => {
    out[s.turn] = s;
  };
  let s = startGame(start, registry, note);
  for (let i = 0; i < 10; i++) {
    const choice = (getPending(s, registry)?.choices ?? []).findIndex((c) => c.enabled);
    s = advance(s, { choice }, registry, note);
  }
  note(s);
  return out;
})();
const last = seasons.length - 1;
const lastSeason = seasonLabel(last, seasons[0]?.startYear ?? 0);

const source = (over: Partial<RunSource> = {}): RunSource => ({
  list: () => [{ slot: 'auto', label: 'Winter 738 · Darrow of Lykos · Act I', note: 'autosaved today 14:02' }],
  open: (slot) => Promise.resolve({ ok: true, run: { slot, seasons } }),
  openFile: () => Promise.resolve({ ok: false, error: 'That file isn’t a Red Rising save.' }),
  ...over,
});
const setup = (runs: RunSource, notice?: string) => {
  const store = createWorldStore({ content: canonContent, seed: 42, maxSeasons: 60 });
  render(<ViewerApp store={store} playback={false} runs={runs} notice={notice} />);
  return store;
};
const openPanel = () => {
  fireEvent.click(screen.getByRole('button', { name: 'Open' }));
  return within(screen.getByRole('dialog', { name: 'Open a game' }));
};
const openGame = async () => {
  const game = openPanel().getByRole('button', { name: /Darrow of Lykos/ });
  await act(async () => {
    fireEvent.click(game);
    await Promise.resolve();
  });
};

afterEach(cleanup);

describe('opening a game', () => {
  it('lists the saves, and opens one at its last season with a strip that says whose it is', async () => {
    const store = setup(source());
    await openGame();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(store.getState().cursor).toBe(last);
    const strip = screen.getByRole('region', { name: 'Your game' });
    expect(strip.textContent).toContain('Darrow of Lykos');
    expect(strip.textContent).toContain(lastSeason);
    expect(within(strip).queryByRole('button', { name: 'Your last season' })).toBeNull();
  });

  it('says when nothing is saved, and Escape closes the panel and gives the focus back', () => {
    setup(source({ list: () => [] }));
    const panel = openPanel();
    expect(panel.getByText('No saved games in this browser.')).toBeTruthy();
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Open' }));
  });

  it('keeps the panel open with the reason when a game or a file can’t be opened', async () => {
    const store = setup(source({ open: () => Promise.resolve({ ok: false, error: 'Older cards.' }) }));
    await openGame();
    expect(screen.getByRole('alert').textContent).toBe('Older cards.');
    await act(async () => {
      fireEvent.change(screen.getByLabelText('Save file'), { target: { files: [new File(['x'], 'x.json')] } });
      await Promise.resolve();
    });
    expect(screen.getByRole('alert').textContent).toContain('isn’t a Red Rising save');
    expect(store.getState()).toMatchObject({ seed: 42, run: null });
  });

  it('past the last season says the world goes on, and can go back or see it without the player', async () => {
    const store = setup(source());
    await openGame();
    act(() => {
      store.getState().scrubTo(last + 3);
    });
    const strip = screen.getByRole('region', { name: 'Your game' });
    expect(strip.textContent).toContain('goes on without you');
    fireEvent.click(within(strip).getByRole('button', { name: 'Your last season' }));
    expect(store.getState().cursor).toBe(last);
    fireEvent.click(within(strip).getByRole('button', { name: 'See it without you' }));
    expect(store.getState()).toMatchObject({ run: null, seed: 7, cursor: last });
    expect(screen.queryByRole('region', { name: 'Your game' })).toBeNull();
  });

  it('marks what the player did in the chronicle and on the scrubber, and can show only that', async () => {
    setup(source());
    expect(screen.queryByRole('button', { name: 'Yours' })).toBeNull();
    await openGame();
    const rows = () => within(screen.getByRole('list', { name: 'Chronicle events' })).getAllByRole('button');
    fireEvent.click(screen.getByRole('button', { name: 'Yours' }));
    expect(rows().length).toBeGreaterThan(0);
    for (const row of rows()) expect(row.textContent).toMatch(/You/i);
    const marks = within(screen.getByRole('toolbar', { name: 'Marks on the timeline' }));
    expect(marks.getAllByRole('button', { name: /[Yy]our story/ }).length).toBeGreaterThan(0);
  });

  it('Hand of Fate won’t touch the seasons the player lived', async () => {
    const store = setup(source());
    await openGame();
    act(() => {
      store.getState().scrubTo(1);
      store.getState().setTab('fate');
    });
    const form = screen.getByRole('form', { name: /quota/i });
    fireEvent.change(within(form).getAllByRole('spinbutton')[0] ?? form, { target: { value: '500' } });
    fireEvent.submit(form);
    expect(within(form).getByRole('alert').textContent).toContain(`Your game runs to ${lastSeason}`);
  });

  it('closes when focus moves on, but not when it only leaves the page', () => {
    setup(source());
    openPanel();
    const game = screen.getByRole('button', { name: /Darrow of Lykos/ });
    fireEvent.blur(game, { relatedTarget: null });
    expect(screen.queryByRole('dialog')).not.toBeNull();
    fireEvent.blur(game, { relatedTarget: screen.getByRole('button', { name: 'Play' }) });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('the strip hands focus to the season slider, and says what leaving drops', async () => {
    const store = setup(source());
    await openGame();
    expect(screen.queryByText(/interventions? goes? too/)).toBeNull();
    act(() => {
      store.getState().addIntervention(last, { kind: 'setQuota', quota: 500 });
    });
    expect(screen.getByText('Without you, your 1 intervention goes too.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'See it without you' }));
    expect(document.activeElement).toBe(screen.getByRole('slider', { name: 'Season' }));
  });

  it('in cinematic mode the strip hands focus to Play, the only control left', async () => {
    const store = setup(source());
    await openGame();
    act(() => {
      store.getState().toggleCinematic();
    });
    fireEvent.click(screen.getByRole('button', { name: 'See it without you' }));
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Play' }));
  });

  it('the notice about a link goes for good once a game is opened', async () => {
    const store = setup(source(), 'That saved game isn’t in this browser.');
    await openGame();
    act(() => {
      store.getState().closeRun();
    });
    expect(screen.queryByText(/isn’t in this browser/)).toBeNull();
  });

  it('shows why a linked game couldn’t be opened, until dismissed', () => {
    setup(source(), 'That saved game isn’t in this browser. This is seed 42, without you.');
    expect(screen.getByText(/isn’t in this browser/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(screen.queryByText(/isn’t in this browser/)).toBeNull();
  });
});

describe('the address of a played game', () => {
  it('names its save and season, and comes back to them', () => {
    const store = createWorldStore({ content: canonContent, seed: 42 });
    store.getState().openRun({ slot: 'auto', seasons });
    store.getState().scrubTo(2);
    const url = urlFor(store.getState());
    expect(url).toBe('?run=auto&seed=7&turn=2');
    expect(runFromUrl(url)).toBe('auto');
    const again = createWorldStore({ content: canonContent, seed: 42 });
    again.getState().openRun({ slot: 'auto', seasons });
    restoreUrl(again, url);
    expect(again.getState()).toMatchObject({ seed: 7, cursor: 2 });
    expect(runFromUrl('?seed=42')).toBeNull();
  });
});
