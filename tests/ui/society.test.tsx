// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { canonContent } from '../../src/content';
import { COLORS } from '../../src/sim';
import { Rail } from '../../src/viewer/panels/Rail';
import { Society } from '../../src/viewer/panels/Society';
import { colorPyramid, formatPopulation } from '../../src/viewer/selectors';
import { StoreProvider } from '../../src/viewer/StoreContext';
import { LENS_LABELS, LENSES } from '../../src/viewer/scene/types';
import { createWorldStore, currentState, type WorldStore } from '../../src/viewer/worldStore';

const SEASON = 125;
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

let store: WorldStore;
beforeAll(() => {
  store = createWorldStore({ content: canonContent, seed: 42, maxSeasons: 200 });
  store.getState().scrubTo(SEASON);
});

const renderIn = (node: React.ReactNode) => {
  act(() => {
    store.getState().scrubTo(SEASON);
    store.getState().select(null);
  });
  render(<StoreProvider store={store}>{node}</StoreProvider>);
};
const steps = (group: HTMLElement) => within(group).getAllByRole('button');

afterEach(cleanup);

describe('the Society pyramid on the rail (ticket 2.13)', () => {
  const pyramid = () => screen.getByRole('group', { name: 'The fourteen Colors, Gold at the top' });

  it('keeps the Lenses', () => {
    renderIn(<Rail />);
    for (const lens of LENSES) expect(screen.getByRole('checkbox', { name: LENS_LABELS[lens] })).toBeTruthy();
  });

  it('has the fourteen Colors as steps, Gold at the apex and Red at the base', () => {
    renderIn(<Rail />);
    const names = steps(pyramid()).map((b) => b.getAttribute('data-color'));
    expect(names).toEqual([...COLORS]);
    expect(within(pyramid()).getByText('highColors')).toBeTruthy();
    expect(within(pyramid()).getByText('midColors')).toBeTruthy();
    expect(within(pyramid()).getByText('lowColors')).toBeTruthy();
  });

  it("shows each Color's population share at the cursor", () => {
    renderIn(<Rail />);
    const rows = colorPyramid(currentState(store.getState()));
    const total = rows.reduce((s, r) => s + r.population, 0);
    const red = rows.find((r) => r.color === 'red');
    const share = ((red?.population ?? 0) / total) * 100;
    const redStep = steps(pyramid()).at(-1);
    expect(redStep?.textContent).toContain('Red');
    expect(redStep?.textContent).toContain(`${share < 1 ? share.toFixed(1) : String(Math.round(share))}%`);
  });

  it('clicking a step selects that Color', () => {
    renderIn(<Rail />);
    const gold = steps(pyramid())[0];
    if (!gold) throw new Error('no Gold step');
    fireEvent.click(gold);
    expect(store.getState().selection).toEqual({ kind: 'node', id: 'color_gold' });
    expect(gold.getAttribute('aria-pressed')).toBe('true');
  });
});

describe('the Society tab (ticket 2.13)', () => {
  const tab = () => screen.getByRole('region', { name: 'The Society' });
  const pyramid = () => within(tab()).getByRole('group', { name: 'The fourteen Colors, Gold at the top' });

  it("shows each Color's population at the cursor season", () => {
    renderIn(<Society />);
    const rows = colorPyramid(currentState(store.getState()));
    const buttons = steps(pyramid());
    expect(buttons).toHaveLength(14);
    rows.forEach((r, i) => {
      expect(buttons[i]?.getAttribute('data-color')).toBe(r.color);
      expect(buttons[i]?.textContent).toContain(capital(r.color));
      expect(buttons[i]?.textContent).toContain(formatPopulation(r.population));
    });
  });

  it('shows where each Color lives and its trend, with the cursor at season 125', () => {
    renderIn(<Society />);
    const red = within(tab()).getByRole('list', { name: 'Where the Reds live' });
    expect(within(red).getAllByRole('listitem').length).toBeGreaterThan(0);
    const dots = within(tab()).getAllByTestId('sparkline-cursor');
    expect(dots).toHaveLength(14);
    for (const d of dots) expect(d.getAttribute('data-turn')).toBe(String(SEASON));
  });

  it('follows the timeline cursor', () => {
    renderIn(<Society />);
    act(() => {
      store.getState().scrubTo(10);
    });
    const rows = colorPyramid(currentState(store.getState()));
    const gray = rows.find((r) => r.color === 'gray');
    expect(steps(pyramid())[9]?.textContent).toContain(formatPopulation(gray?.population ?? 0));
  });

  it('toggles between log and linear scale', () => {
    renderIn(<Society />);
    const scale = within(tab()).getByRole('group', { name: 'Scale' });
    const log = within(scale).getByRole('button', { name: 'Log' });
    const linear = within(scale).getByRole('button', { name: 'Linear' });
    expect(log.getAttribute('aria-pressed')).toBe('true');
    const goldFill = () => pyramid().querySelector('[data-color="gold"] [data-fill]')?.getAttribute('data-fill');
    const before = goldFill();
    fireEvent.click(linear);
    expect(linear.getAttribute('aria-pressed')).toBe('true');
    expect(goldFill()).not.toBe(before);
  });

  it('clicking a step selects that Color', () => {
    renderIn(<Society />);
    fireEvent.click(steps(pyramid())[13] as HTMLElement);
    expect(store.getState().selection).toEqual({ kind: 'node', id: 'color_red' });
  });
});
