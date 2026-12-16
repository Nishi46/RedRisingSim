// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { Profiler } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { canonContent } from '../../src/content';
import type { GameState, WorldEvent, WorldEventType } from '../../src/sim';
import { Timeline } from '../../src/viewer/panels/Timeline';
import { ScrubberMarks } from '../../src/viewer/panels/timeline/ScrubberMarks';
import { StoreProvider } from '../../src/viewer/StoreContext';
import { createWorldStore } from '../../src/viewer/worldStore';

const ev = (id: number, type: WorldEventType, turn: number, text: string): WorldEvent => ({
  id: `we_${String(id).padStart(5, '0')}`,
  turn,
  type,
  scope: 'world',
  text,
  refs: [],
  causes: [],
  deltas: [],
  tags: [],
});
const CHRONICLE = [
  ev(1, 'war_declared', 10, 'A war.'),
  ev(2, 'revolt', 20, 'A revolt.'),
  ev(3, 'riot', 25, 'A riot.'),
  ev(4, 'house_fall', 30, 'A fall.'),
];

/** A 100-season store whose 41 computed seasons carry a hand-written chronicle. */
function setup() {
  const store = createWorldStore({ content: canonContent, seed: 1, maxSeasons: 100 });
  const first = store.getState().history[0] as GameState;
  const history = Array.from({ length: 41 }, (_, turn) => ({
    ...first,
    turn,
    chronicle: CHRONICLE.filter((e) => e.turn < turn),
  }));
  store.setState({ history, cursor: 40 });
  return store;
}
const show = () => {
  const store = setup();
  render(
    <StoreProvider store={store}>
      <Timeline />
    </StoreProvider>,
  );
  return store;
};
const bar = () => screen.getByRole('toolbar', { name: 'Marks on the timeline' });
const buttons = () => within(bar()).getAllByRole('button');

afterEach(cleanup);

describe('the marks on the scrubber', () => {
  it('shows a named, titled button per mark, each kind with its own shape', () => {
    show();
    expect(buttons().map((b) => b.getAttribute('aria-label'))).toEqual([
      'War, Autumn 739: A war.',
      'Revolt, Spring 742: A revolt.',
      'House fall, Autumn 744: A fall.',
    ]);
    for (const b of buttons()) expect(b.title).toBe(b.getAttribute('aria-label'));
    expect(new Set(buttons().map((b) => b.querySelector('path')?.getAttribute('d'))).size).toBe(3);
  });

  it('a click jumps to the first season where the event is in the chronicle', () => {
    const store = show();
    fireEvent.click(screen.getByRole('button', { name: /^Revolt/ }));
    const { cursor, history } = store.getState();
    expect(cursor).toBe(21);
    expect(history[cursor]?.chronicle.at(-1)?.type).toBe('revolt');
  });

  it('is one tab stop: arrows, Home and End move between the marks without moving the season', () => {
    const store = show();
    const tabStops = () => buttons().filter((b) => b.tabIndex === 0);
    expect(tabStops()).toEqual([buttons()[0]]);
    const press = (key: string) => {
      fireEvent.keyDown(document.activeElement as Element, { key });
      return buttons().indexOf(document.activeElement as HTMLElement);
    };
    buttons()[0]?.focus();
    expect(press('ArrowRight')).toBe(1);
    expect(tabStops()).toEqual([buttons()[1]]);
    expect(press('End')).toBe(2);
    expect(press('ArrowRight')).toBe(2);
    expect(press('ArrowLeft')).toBe(1);
    expect(press('Home')).toBe(0);
    expect(store.getState().cursor).toBe(40);
  });

  it('an intervention gets its diamond at once, and loses it when removed', () => {
    const store = show();
    act(() => {
      store.getState().addIntervention(50, { kind: 'setQuota', quota: 50 });
    });
    expect(screen.getByRole('button', { name: 'Intervention, Autumn 749: He-3 quota set to 50' })).toBeTruthy();
    act(() => {
      store.getState().removeIntervention(0);
    });
    expect(screen.queryByRole('button', { name: /^Intervention/ })).toBeNull();
  });

  it('marks the computed part of the line, not just the part behind the knob', () => {
    const store = show();
    act(() => {
      store.getState().scrubTo(5);
    });
    expect(screen.getByTestId('computed-seasons').style.width).toBe('40%');
  });

  it('cinematic mode hides the scrubber and its marks; no marks means no toolbar', () => {
    const store = show();
    act(() => {
      store.getState().toggleCinematic();
    });
    expect(screen.queryByRole('toolbar')).toBeNull();
    act(() => {
      store.getState().toggleCinematic();
      store.getState().newSeed(2);
    });
    expect(screen.queryByRole('toolbar')).toBeNull();
  });

  it('does not re-render for seasons that add no mark', () => {
    const store = setup();
    let renders = 0;
    render(
      <StoreProvider store={store}>
        <Profiler id="marks" onRender={() => (renders += 1)}>
          <ScrubberMarks />
        </Profiler>
      </StoreProvider>,
    );
    const before = renders;
    const add = (turn: number, event?: WorldEvent) => {
      act(() => {
        const { history } = store.getState();
        const last = history[history.length - 1] as GameState;
        const chronicle = [...last.chronicle, event ?? ev(100 + turn, 'riot', turn, 'Noise.')];
        store.setState({ history: [...history, { ...last, turn, chronicle }], cursor: turn });
      });
    };
    for (let t = 41; t < 60; t++) add(t);
    expect(renders).toBe(before);
    add(60, ev(200, 'revolt', 59, 'New.'));
    expect(renders).toBeGreaterThan(before);
  });
});
