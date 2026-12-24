// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { canonContent } from '../../src/content';
import type { FacId } from '../../src/sim';
import { Ledgers } from '../../src/viewer/panels/Ledgers';
import { PLOT_MARGIN, VIEW_W } from '../../src/viewer/panels/ledgers/frame';
import { factionLegend, factionSeries, he3Series, unrestHeatmap } from '../../src/viewer/selectors';
import { StoreProvider } from '../../src/viewer/StoreContext';
import { createWorldStore, type WorldStore } from '../../src/viewer/worldStore';

const SEASON = 125;

let store: WorldStore;
// One seed 42 history up to season 125, shared by every test (computing it is the slow part).
beforeAll(() => {
  store = createWorldStore({ content: canonContent, seed: 42, maxSeasons: 200 });
  store.getState().scrubTo(SEASON);
});

const setup = () => {
  act(() => {
    store.getState().scrubTo(SEASON);
  });
  render(
    <StoreProvider store={store}>
      <Ledgers />
    </StoreProvider>,
  );
};
const chart = (name: string) => screen.getByRole('figure', { name });
const readout = (name: string) => within(chart(name)).getByRole('list', { name: /^Values at/ });
const item = (name: string, key: string) => {
  const li = readout(name).querySelector(`[data-key="${key}"]`);
  if (!li) throw new Error(`no readout item ${key} in ${name}`);
  return li;
};
const round = (n: number | undefined) => String(Math.round(n ?? Number.NaN));

afterEach(cleanup);

describe('the Ledgers tab (ticket 2.13)', () => {
  it('draws the four charts, each with its gold cursor at season 125', () => {
    setup();
    expect(screen.getByRole('region', { name: 'Ledgers' })).toBeTruthy();
    const figures = screen.getAllByRole('figure');
    expect(figures.map((f) => f.getAttribute('aria-label'))).toEqual([
      'House power over time',
      'Unrest by place',
      'He-3 produced, shipped and quota',
      "The Sons' strength",
    ]);
    for (const f of figures) {
      const cursor = within(f).getByTestId('chart-cursor');
      expect(cursor.getAttribute('data-turn')).toBe(String(SEASON));
      expect(cursor.getAttribute('stroke')).toBe('var(--color-accent)');
    }
  });

  it("pins season 125's house power in the readout", () => {
    setup();
    const history = store.getState().history;
    const row = factionSeries(history, 'power')[SEASON];
    expect(readout('House power over time').getAttribute('aria-label')).toBe(`Values at ${String(row?.label)}`);
    for (const { id, name } of factionLegend(history)) {
      const li = item('House power over time', id);
      expect(li.textContent).toContain(name);
      expect(li.querySelector('[data-value]')?.textContent).toBe(round(row?.[id]));
    }
  });

  it('switches the house chart between power, wealth and military', () => {
    setup();
    const history = store.getState().history;
    const metric = within(chart('House power over time')).getByRole('group', { name: 'Metric' });
    fireEvent.click(within(metric).getByRole('button', { name: 'Wealth' }));
    expect(within(metric).getByRole('button', { name: 'Wealth' }).getAttribute('aria-pressed')).toBe('true');
    const row = factionSeries(history, 'wealth')[SEASON];
    const id: FacId = 'fac_bellona';
    expect(item('House power over time', id).querySelector('[data-value]')?.textContent).toBe(round(row?.[id]));
  });

  it("pins season 125's He-3 ledger in the readout", () => {
    setup();
    const row = he3Series(store.getState().history)[SEASON];
    for (const key of ['produced', 'shipped', 'quota', 'shortfall', 'lostOnRoute', 'tolls'] as const)
      expect(item('He-3 produced, shipped and quota', key).querySelector('[data-value]')?.textContent).toBe(
        round(row?.[key]),
      );
  });

  it("pins season 125's unrest per place in the heatmap readout", () => {
    setup();
    const m = unrestHeatmap(store.getState().history);
    const col = m.turns.indexOf(SEASON);
    m.locations.forEach((loc, i) => {
      const li = item('Unrest by place', loc.id);
      expect(li.textContent).toContain(loc.name);
      expect(li.querySelector('[data-value]')?.textContent).toBe(round(m.values[i]?.[col]));
    });
  });

  it("pins the Sons' power at season 125", () => {
    setup();
    const row = factionSeries(store.getState().history, 'power')[SEASON];
    expect(item("The Sons' strength", 'power').querySelector('[data-value]')?.textContent).toBe(round(row?.fac_sons));
    expect(item("The Sons' strength", 'cells').querySelector('[data-value]')?.textContent).toMatch(/^\d+(\.\d)?$/);
  });

  it('follows the cursor when it moves', () => {
    setup();
    act(() => {
      store.getState().scrubTo(60);
    });
    for (const f of screen.getAllByRole('figure'))
      expect(within(f).getByTestId('chart-cursor').getAttribute('data-turn')).toBe('60');
    const row = he3Series(store.getState().history)[60];
    expect(item('He-3 produced, shipped and quota', 'quota').querySelector('[data-value]')?.textContent).toBe(
      round(row?.quota),
    );
  });

  it('clicking a chart scrubs to that season', () => {
    setup();
    const svg = within(chart('He-3 produced, shipped and quota')).getByRole('img');
    svg.getBoundingClientRect = () => ({ left: 0, top: 0, width: VIEW_W, height: 220 }) as DOMRect;
    const last = store.getState().history.length - 1;
    fireEvent.click(svg, { clientX: PLOT_MARGIN.left });
    expect(store.getState().cursor).toBe(0);
    fireEvent.click(svg, { clientX: VIEW_W - PLOT_MARGIN.right });
    expect(store.getState().cursor).toBe(last);
  });

  it('a fallen house ends with a lowered standard', () => {
    setup();
    const last = store.getState().history.at(-1);
    const fallen = Object.values(last?.world.factions ?? {}).filter((f) => !f.alive);
    const marks = within(chart('House power over time')).queryAllByTestId('fallen-mark');
    expect(marks).toHaveLength(fallen.length);
  });
});
