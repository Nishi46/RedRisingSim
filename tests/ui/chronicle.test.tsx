// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { canonContent } from '../../src/content';
import { seasonLabel, type GameState, type WorldEvent } from '../../src/sim';
import { Dock } from '../../src/viewer/panels/Dock';
import { FALLBACK_ROWS } from '../../src/viewer/panels/chronicle/ChronicleList';
import { causeSummary, filterChronicle, nameOf, traceCauses } from '../../src/viewer/selectors';
import { StoreProvider } from '../../src/viewer/StoreContext';
import { createWorldStore, currentState, type WorldStore } from '../../src/viewer/worldStore';

// Seed 42's first revolt (Lykos, Autumn 745) happens at turn 34; by season 40 the chronicle holds it.
const SEASON = 40;

const setup = (season = SEASON): WorldStore => {
  const store = createWorldStore({ content: canonContent, seed: 42, maxSeasons: 60 });
  act(() => {
    store.getState().scrubTo(season);
  });
  render(
    <StoreProvider store={store}>
      <Dock />
    </StoreProvider>,
  );
  return store;
};

const chronicle = () => screen.getByRole('region', { name: 'Chronicle' });
const why = () => screen.getByRole('region', { name: 'Why did this happen?' });
const rows = () => within(chronicle()).getAllByRole('button', { name: /we_\d{5}/ });
const state = (store: WorldStore): GameState => currentState(store.getState());
const firstRevolt = (s: GameState): WorldEvent => {
  const revolt = s.chronicle.find((e) => e.type === 'revolt');
  if (!revolt) throw new Error('seed 42 should revolt by season 40');
  return revolt;
};

afterEach(cleanup);

describe('the Chronicle (ticket 2.12)', () => {
  it('shows the start-year empty state before any event', () => {
    setup(0);
    expect(within(chronicle()).getByText('The year is 737 PCE. Press Play.')).toBeTruthy();
    expect(within(why()).getByText('Pick a chronicle entry to see why it happened.')).toBeTruthy();
  });

  it('lists events newest first, each with its tag, id, season and text', () => {
    const store = setup();
    const s = state(store);
    const newest = filterChronicle(s)[0];
    if (!newest) throw new Error('no events');
    const first = rows()[0];
    if (!first) throw new Error('no rows');
    expect(first.textContent).toContain(newest.id);
    expect(first.textContent).toContain(seasonLabel(newest.turn, s.startYear));
    expect(first.textContent).toContain(newest.text);
    expect(within(chronicle()).getByText(`${String(s.chronicle.length)} events`)).toBeTruthy();
  });

  it('windows the list instead of rendering every event', () => {
    const store = setup();
    expect(state(store).chronicle.length).toBeGreaterThan(FALLBACK_ROWS);
    expect(rows().length).toBeLessThanOrEqual(FALLBACK_ROWS);
    expect(rows().length).toBeGreaterThan(0);
  });

  it('writes the type on an outlined tag (REVOLT, QUOTA…)', () => {
    setup();
    fireEvent.change(within(chronicle()).getByRole('combobox', { name: 'Event type' }), {
      target: { value: 'revolt' },
    });
    for (const row of rows()) expect(row.textContent).toMatch(/^REVOLT/);
  });

  it('filters by type and by text', () => {
    const store = setup();
    const s = state(store);
    fireEvent.change(within(chronicle()).getByRole('combobox', { name: 'Event type' }), {
      target: { value: 'revolt' },
    });
    expect(rows().map((r) => r.textContent)).toHaveLength(filterChronicle(s, { types: ['revolt'] }).length);

    fireEvent.change(within(chronicle()).getByRole('combobox', { name: 'Event type' }), { target: { value: '' } });
    fireEvent.change(within(chronicle()).getByRole('searchbox', { name: 'Search the chronicle' }), {
      target: { value: 'sabotaged' },
    });
    const expected = filterChronicle(s, { text: 'sabotaged' });
    expect(expected.length).toBeGreaterThan(0);
    expect(rows().length).toBe(Math.min(expected.length, FALLBACK_ROWS));
    for (const row of rows()) expect(row.textContent.toLowerCase()).toContain('sabotaged');
  });

  it('shows "No events match" with a clear button when filters exclude everything', () => {
    setup();
    fireEvent.change(within(chronicle()).getByRole('searchbox', { name: 'Search the chronicle' }), {
      target: { value: 'zzz no such words' },
    });
    expect(within(chronicle()).getByText(/No events match/)).toBeTruthy();
    fireEvent.click(within(chronicle()).getByRole('button', { name: 'Clear filters' }));
    expect(rows().length).toBeGreaterThan(0);
  });

  it('the entity filter follows the node selection, survives picking an event, and clears with ✕', () => {
    const store = setup();
    const s = state(store);
    act(() => {
      store.getState().select({ kind: 'node', id: 'fac_bellona' });
    });
    const expected = filterChronicle(s, { entity: 'fac_bellona' });
    const chip = within(chronicle()).getByRole('button', { name: 'Clear entity filter' }).parentElement;
    expect(chip?.textContent).toContain(nameOf(s, 'fac_bellona'));
    expect(within(chronicle()).getByText(`${String(expected.length)} events`)).toBeTruthy();
    for (const row of rows()) expect(expected.map((e) => e.id)).toContain(row.textContent.match(/we_\d+/)?.[0]);

    const first = rows()[0];
    if (!first) throw new Error('no rows');
    fireEvent.click(first);
    expect(store.getState().selection?.kind).toBe('event');
    expect(within(chronicle()).getByText(`${String(expected.length)} events`)).toBeTruthy();

    fireEvent.click(within(chronicle()).getByRole('button', { name: 'Clear entity filter' }));
    expect(within(chronicle()).getByText(`${String(s.chronicle.length)} events`)).toBeTruthy();
  });

  it('clicking a row selects its event and marks the row', () => {
    const store = setup();
    const first = rows()[0];
    if (!first) throw new Error('no rows');
    fireEvent.click(first);
    const id = first.textContent.match(/we_\d+/)?.[0];
    expect(store.getState().selection).toEqual({ kind: 'event', id });
    expect(rows()[0]?.getAttribute('aria-current')).toBe('true');
    expect(rows()[1]?.getAttribute('aria-current')).toBeNull();
  });
});

describe('Why did this happen? (ticket 2.12)', () => {
  it('clicking a revolt shows its full chain of causes', () => {
    const store = setup();
    const s = state(store);
    const revolt = firstRevolt(s);
    fireEvent.change(within(chronicle()).getByRole('combobox', { name: 'Event type' }), {
      target: { value: 'revolt' },
    });
    const row = rows().find((r) => r.textContent.includes(revolt.id));
    if (!row) throw new Error('revolt row missing');
    fireEvent.click(row);

    const summary = causeSummary(s, revolt.id);
    expect(summary.startsWith('Revolt ←')).toBe(true);
    expect(within(why()).getByText(summary)).toBeTruthy();

    const trace = traceCauses(s, revolt.id);
    const tree = within(why()).getByRole('list', { name: 'Cause tree' });
    const treeRows = within(tree).getAllByRole('button');
    expect(treeRows).toHaveLength(trace.length);
    trace.forEach((t, i) => {
      expect(treeRows[i]?.textContent).toContain(t.event.id);
    });
    // The lineage runs back through crackdowns to quota shortfalls.
    const types = new Set(trace.map((t) => t.event.type));
    expect(types.has('crackdown')).toBe(true);
    expect(types.has('quota_shortfall')).toBe(true);
  });

  it('marks a repeated cause "(see above)" and does not expand it again', () => {
    const store = setup();
    const s = state(store);
    const revolt = firstRevolt(s);
    act(() => {
      store.getState().select({ kind: 'event', id: revolt.id });
    });
    const trace = traceCauses(s, revolt.id);
    const repeats = trace.filter((t) => t.repeated).length;
    expect(repeats).toBeGreaterThan(0);
    expect(within(why()).getAllByText('(see above)')).toHaveLength(repeats);
  });

  it('every row in the tree is clickable and selects that event', () => {
    const store = setup();
    const s = state(store);
    const revolt = firstRevolt(s);
    act(() => {
      store.getState().select({ kind: 'event', id: revolt.id });
    });
    const tree = within(why()).getByRole('list', { name: 'Cause tree' });
    const cause = within(tree).getAllByRole('button')[1];
    if (!cause) throw new Error('no cause row');
    const id = cause.textContent.match(/we_\d+/)?.[0];
    fireEvent.click(cause);
    expect(store.getState().selection).toEqual({ kind: 'event', id });
  });

  it('says plainly when an event has no causes', () => {
    const store = setup();
    const s = state(store);
    const root = s.chronicle.find((e) => e.causes.length === 0);
    if (!root) throw new Error('no root event');
    act(() => {
      store.getState().select({ kind: 'event', id: root.id });
    });
    expect(within(why()).getByText(/root event/i)).toBeTruthy();
  });

  it('offers "show deeper" when the trace hits the depth limit', () => {
    const store = setup(60);
    const s = state(store);
    // Find an event whose 12-deep trace is cut short.
    const deep = [...s.chronicle].reverse().find((e) => {
      const short = traceCauses(s, e.id, 12);
      return short.some((r) => r.depth === 12 && !r.repeated && r.event.causes.length > 0);
    });
    if (!deep) throw new Error('seed 42 should have a trace deeper than 12 by season 60');
    act(() => {
      store.getState().select({ kind: 'event', id: deep.id });
    });
    const tree = () => within(why()).getByRole('list', { name: 'Cause tree' });
    const before = within(tree()).getAllByRole('button').length;
    fireEvent.click(within(why()).getByRole('button', { name: 'Show deeper' }));
    expect(within(tree()).getAllByRole('button').length).toBeGreaterThan(before);
  });
});
