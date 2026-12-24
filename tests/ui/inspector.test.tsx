// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { canonContent } from '../../src/content';
import { Inspector } from '../../src/viewer/panels/Inspector';
import { StoreProvider } from '../../src/viewer/StoreContext';
import { describeAction } from '../../src/viewer/selectors/inspector';
import { createWorldStore, currentState, type WorldStore } from '../../src/viewer/worldStore';
import { crisisState } from '../fixtures/crisis';
import { fixtureState } from '../fixtures/world';

// Seed 19: Augustus is at war with Bellona by season 4, and its first crackdown at Lykos is in by season 9.
const SEED = 19;

const setup = (season = 0): WorldStore => {
  const store = createWorldStore({ content: canonContent, seed: SEED, maxSeasons: 40 });
  store.getState().scrubTo(season);
  render(
    <StoreProvider store={store}>
      <Inspector />
    </StoreProvider>,
  );
  return store;
};

const panel = () => screen.getByRole('complementary', { name: 'Inspector' });
const selectNode = (store: WorldStore, id: string) => {
  act(() => {
    store.getState().select({ kind: 'node', id });
  });
};
const statValue = (label: string): string => {
  const stats = within(panel()).getByRole('region', { name: 'Stats' });
  const term = within(stats).getByText(label, { selector: 'dt' });
  return term.nextElementSibling?.textContent ?? '';
};

afterEach(cleanup);

describe('the Inspector (ticket 2.11)', () => {
  it('shows the empty state when nothing is selected', () => {
    setup();
    expect(within(panel()).getByText('Nothing selected')).toBeTruthy();
    expect(
      within(panel()).getByText("Select a standard, a place or a world to see what it is and what it's tied to."),
    ).toBeTruthy();
  });

  it('explains a house: header, badges, stats and a sparkline with the current season marked', () => {
    const store = setup(4);
    selectNode(store, 'fac_augustus');
    const p = within(panel());
    expect(p.getByRole('heading', { level: 2, name: 'House Augustus' })).toBeTruthy();
    expect(p.getByText(/Led by Nero au Augustus/)).toBeTruthy();
    const badges = p.getByRole('list', { name: 'Badges' });
    expect(within(badges).getByText('house')).toBeTruthy();
    expect(within(badges).getByText('cunning')).toBeTruthy();
    expect(within(badges).getByText('at war')).toBeTruthy();
    expect(statValue('Power')).toMatch(/^\d+$/);
    expect(statValue('Military')).toMatch(/^\d+$/);
    const spark = p.getByRole('img', { name: /Power over seasons 0 to 4/ });
    expect(spark.querySelectorAll('circle')).toHaveLength(1);
  });

  it('shows why the house made its last move', () => {
    const store = setup(4);
    selectNode(store, 'fac_augustus');
    const why = within(panel()).getByRole('region', { name: 'Why its last move' });
    const state = currentState(store.getState());
    const decision = state.world.decisions.fac_augustus;
    if (!decision) throw new Error('no decision');
    // The chosen move is told with the event it wrote (an attack names where it marched); the others are bare.
    const event = state.chronicle.find((e) => e.id === decision.event);
    const told = [
      { o: decision.chosen, text: describeAction(state, decision.chosen, event) },
      ...decision.alternatives.map((o) => ({ o, text: describeAction(state, o) })),
    ];
    for (const { o, text } of told) {
      expect(within(why).getAllByText(text).length).toBeGreaterThan(0);
      expect(within(why).getAllByText(new RegExp(o.utility.toFixed(2))).length).toBeGreaterThan(0);
    }
    expect(within(why).getByText(/Driven by/)).toBeTruthy();
  });

  it('lists ties, and clicking one selects that entity', () => {
    const store = setup(4);
    selectNode(store, 'fac_augustus');
    const ties = within(panel()).getByRole('region', { name: 'Ties' });
    fireEvent.click(within(ties).getByRole('button', { name: 'at war with House Bellona' }));
    expect(store.getState().selection).toEqual({ kind: 'node', id: 'fac_bellona' });
    expect(within(panel()).getByRole('heading', { level: 2, name: 'House Bellona' })).toBeTruthy();
  });

  it('lists the last five events, and clicking one selects that event', () => {
    const store = setup(4);
    selectNode(store, 'fac_augustus');
    const recent = within(panel()).getByRole('region', { name: 'Recent events' });
    const rows = within(recent).getAllByRole('button');
    expect(rows).toHaveLength(5);
    fireEvent.click(rows[0] as HTMLElement);
    const newest = currentState(store.getState()).chronicle.findLast((e) => e.refs.includes('fac_augustus'));
    expect(store.getState().event).toBe(newest?.id);
  });

  it('explains a selected event through its entities, each clickable', () => {
    const store = setup(9);
    const crackdown = currentState(store.getState()).chronicle.find(
      (e) => e.text === 'House Augustus cracked down on Lykos.',
    );
    act(() => {
      store.getState().select({ kind: 'event', id: crackdown?.id ?? '' });
    });
    const p = within(panel());
    expect(p.getByText('House Augustus cracked down on Lykos.')).toBeTruthy();
    const tied = p.getByRole('region', { name: 'Tied to' });
    fireEvent.click(within(tied).getByRole('button', { name: /Lykos/ }));
    expect(store.getState().selection).toEqual({ kind: 'node', id: 'loc_lykos' });
  });

  it('explains a place, with its controller as a tie', () => {
    const store = setup(4);
    selectNode(store, 'loc_lykos');
    const p = within(panel());
    expect(p.getByRole('heading', { level: 2, name: 'Lykos' })).toBeTruthy();
    expect(within(p.getByRole('list', { name: 'Badges' })).getByText('place')).toBeTruthy();
    expect(statValue('Unrest')).toMatch(/^\d+$/);
    expect(p.getByRole('img', { name: /Unrest over seasons/ })).toBeTruthy();
    expect(p.getByRole('button', { name: 'controlled by House Augustus' })).toBeTruthy();
    expect(p.queryByRole('region', { name: 'Why its last move' })).toBeNull();
  });

  it('marks a place in revolt', () => {
    const store = setup();
    act(() => {
      store.setState({ history: [crisisState()], cursor: 0 });
    });
    selectNode(store, 'loc_lykos');
    expect(within(within(panel()).getByRole('list', { name: 'Badges' })).getByText('in revolt')).toBeTruthy();
  });

  it('explains a person and a Color', () => {
    const store = setup(4);
    selectNode(store, 'npc_darrow');
    const p = within(panel());
    expect(p.getByRole('heading', { level: 2, name: 'Darrow of Lykos' })).toBeTruthy();
    expect(statValue('Color')).toBe('Red');
    expect(p.getByRole('button', { name: /^lives in / })).toBeTruthy();
    selectNode(store, 'color_red');
    expect(within(panel()).getByRole('heading', { level: 2, name: 'Red' })).toBeTruthy();
    expect(within(panel()).getByRole('img', { name: /Population over seasons/ })).toBeTruthy();
  });

  it('lowers a fallen house and says it is fallen', () => {
    const store = setup();
    act(() => {
      store.setState({
        history: [
          fixtureState((d) => {
            const bellona = d.world.factions.fac_bellona;
            if (bellona) bellona.alive = false;
          }),
        ],
        cursor: 0,
      });
    });
    selectNode(store, 'fac_bellona');
    const p = within(panel());
    expect(within(p.getByRole('list', { name: 'Badges' })).getByText('fallen')).toBeTruthy();
    expect(p.getByRole('heading', { level: 2 }).className).toContain('line-through');
  });

  it('says a house is leaderless when its leader is gone', () => {
    const store = setup();
    act(() => {
      store.setState({
        history: [
          fixtureState((d) => {
            const bellona = d.world.factions.fac_bellona;
            if (bellona) bellona.leader = 'npc_nobody';
          }),
        ],
        cursor: 0,
      });
    });
    selectNode(store, 'fac_bellona');
    expect(within(panel()).getByText(/Leaderless/)).toBeTruthy();
  });

  it('falls back to the empty state for an unknown id', () => {
    const store = setup();
    selectNode(store, 'fac_nobody');
    expect(within(panel()).getByText('Nothing selected')).toBeTruthy();
  });
});
