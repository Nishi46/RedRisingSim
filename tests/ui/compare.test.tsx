// @vitest-environment jsdom
// The Compare tab (viewer.md § Two worlds). Worlds are built by hand, never a pinned season.
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { produce } from 'immer';
import { afterEach, describe, expect, it } from 'vitest';
import { canonContent, lykosRed } from '../../src/content';
import { newGame, type GameState } from '../../src/sim';
import { emit } from '../../src/sim/chronicle';
import { ViewerApp } from '../../src/viewer/ViewerApp';
import { createWorldStore, followsBooks, type Advance } from '../../src/viewer/worldStore';

/** Nothing happens in a free world; in one that follows the books Lykos falls to the Sons in season 1. */
const step: Advance = (s) =>
  produce(s, (d: GameState) => {
    if (d.turn === 5) throw new Error('boom');
    emit(d, { type: 'battle', text: `Season ${String(d.turn)} goes by.`, refs: [], causes: [] });
    if (d.canon && d.turn === 1) {
      const lykos = d.world.locations.loc_lykos;
      const eo = d.npcs.npc_eo;
      if (!lykos || !eo) throw new Error('no Lykos');
      lykos.controller = 'fac_sons';
      eo.alive = false;
      emit(d, { type: 'battle', text: 'Lykos rises.', refs: ['loc_lykos'], causes: [] });
    }
    d.turn += 1;
  });

const setup = (canon = false, turn = 0) => {
  const store = createWorldStore({ content: canonContent, seed: 7, maxSeasons: 40, canon, advance: step });
  store.getState().scrubTo(turn);
  store.getState().setTab('compare');
  render(<ViewerApp store={store} playback={false} />);
  return store;
};
const panel = () => screen.getByRole('region', { name: 'Two worlds' });
const row = (list: string, name: string) => {
  const found = within(within(panel()).getByRole('list', { name: list }))
    .getAllByRole('listitem')
    .find((li) => li.textContent.startsWith(name));
  if (!found) throw new Error(`no row ${name}`);
  return found;
};
const mark = () => screen.queryByRole('button', { name: /^The two worlds part/ });

afterEach(cleanup);

describe('the Compare tab', () => {
  it('says so while the two are the same', () => {
    setup();
    expect(panel().textContent).toContain('Two worlds of seed 7');
    expect(panel().textContent).toContain('Not parted yet.');
    expect(panel().textContent).toContain('Press Play.');
    expect(within(panel()).queryByRole('list')).toBeNull();
    expect(mark()).toBeNull();
  });

  it('shows where they part, who holds what, and who is left', () => {
    setup(false, 3);
    const text = panel().textContent;
    expect(text).toContain('On screen: Free world. Held against: Follows the books.');
    expect(text).toMatch(/Parted in \w+ \d+ · differ: 1 of 12 places, 0 of 7 powers · 1 person alive in only one/);
    expect(text).toContain("Nothing the other world doesn't have.");
    expect(row('The map', 'Lykos').textContent).toContain('Free world: House Augustus');
    expect(row('The map', 'Lykos').textContent).toContain('Follows the books: The Sons of Ares');
    expect(row('The powers', 'House Augustus').textContent).toContain('in both');
    expect(text).toContain('Eo of Lykos');
    expect(text).toContain('1 event the same in both.');
  });

  it("picks an event of the world on screen, and only reads the other's", () => {
    const store = setup(true, 3);
    const event = within(panel()).getByRole('button', { name: /Lykos rises/ });
    fireEvent.click(event);
    expect(event.getAttribute('aria-current')).toBe('true');
    expect(store.getState().event).not.toBeNull();
    fireEvent.click(within(panel()).getByRole('button', { name: 'Put the other on screen' }));
    expect(followsBooks(store.getState())).toBe(false);
    expect(store.getState()).toMatchObject({ cursor: 3, view: { tab: 'compare' } });
    expect(within(panel()).queryByRole('button', { name: /Lykos rises/ })).toBeNull();
    expect(panel().textContent).toContain('Lykos rises.');
  });

  it('keeps the focus in the panel when the line that had it is gone', () => {
    const store = setup(true, 2);
    const news = within(panel()).getAllByRole('button', { name: /Lykos rises/ });
    const line = news[news.length - 1] as HTMLElement; // in the news of the season, under the parting
    line.focus();
    act(() => {
      store.getState().stepForward();
    });
    expect(line.isConnected).toBe(false);
    expect(document.activeElement).toBe(panel());
  });

  it('marks the parting on the timeline while it is open', () => {
    const store = setup(false, 3);
    expect(mark()?.getAttribute('aria-label')).toContain('Lykos rises.');
    fireEvent.click(mark() as HTMLElement);
    expect(store.getState().cursor).toBe(2);
    act(() => {
      store.getState().setTab('books');
    });
    expect(mark()).toBeNull();
  });

  it('chooses between comparisons once there are interventions, and then never swaps them away', () => {
    const store = setup(false, 2);
    const swap = () => within(panel()).queryByRole('button', { name: 'Put the other on screen' });
    expect(within(panel()).queryByRole('group', { name: 'What to compare' })).toBeNull();
    expect(swap()).not.toBeNull();
    act(() => {
      store.getState().addIntervention(2, { kind: 'setQuota', quota: 90 });
    });
    expect(swap()).toBeNull();
    expect(panel().textContent).toContain('Held against: Untouched');
    fireEvent.click(within(panel()).getByRole('button', { name: 'The books' }));
    expect(panel().textContent).toContain('Held against: Follows the books');
    expect(within(panel()).getByRole('button', { name: 'The books' }).getAttribute('aria-pressed')).toBe('true');
  });

  it('holds a played game against the world without its player', () => {
    const store = setup();
    const first = newGame({ seed: 7, content: canonContent, player: lykosRed });
    act(() => {
      store.getState().openRun({ slot: null, seasons: [first, step(first, [])] });
    });
    expect(panel().textContent).toContain('On screen: Your game. Held against: Without you.');
    fireEvent.click(within(panel()).getByRole('button', { name: 'See it without you' }));
    expect(store.getState().run).toBeNull();
    expect(document.activeElement).toBe(panel());
  });

  it('says when the other world broke', () => {
    const store = createWorldStore({
      content: canonContent,
      seed: 7,
      maxSeasons: 40,
      advance: (s, log) => {
        if (s.canon && s.turn === 1) throw new Error('boom');
        return step(s, log);
      },
    });
    store.getState().scrubTo(3);
    store.getState().setTab('compare');
    render(<ViewerApp store={store} playback={false} />);
    expect(panel().textContent).toMatch(/The other world broke at .* boom/);
  });
});
