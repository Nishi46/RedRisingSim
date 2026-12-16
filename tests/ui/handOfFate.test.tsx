// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { canonContent } from '../../src/content';
import type { GameState, NpcId } from '../../src/sim';
import { HandOfFate } from '../../src/viewer/panels/HandOfFate';
import { describeIntervention, validateIntervention, validateSeason } from '../../src/viewer/panels/fate/rules';
import { StoreProvider } from '../../src/viewer/StoreContext';
import { createWorldStore, type WorldStore } from '../../src/viewer/worldStore';

const MAX = 40;
const NERO = 'npc_nero' as NpcId;

const newStore = () => createWorldStore({ content: canonContent, seed: 42, maxSeasons: MAX });

const setup = (cursor = 0) => {
  const store = newStore();
  act(() => {
    store.getState().scrubTo(cursor);
  });
  render(
    <StoreProvider store={store}>
      <HandOfFate />
    </StoreProvider>,
  );
  return store;
};

const at = (store: WorldStore, turn: number): GameState => {
  const s = store.getState().history[turn];
  if (!s) throw new Error(`season ${String(turn)} not computed`);
  return s;
};

/** Chronicle lines after a season, in order. */
const linesAfter = (state: GameState, turn: number): string[] =>
  state.chronicle.filter((e) => e.turn > turn).map((e) => `${String(e.turn)} ${e.type} ${e.text}`);

const form = (name: string) => screen.getByRole('form', { name });
const pick = (scope: HTMLElement, label: string, value: string) => {
  fireEvent.change(within(scope).getByLabelText(label), { target: { value } });
};
const apply = (scope: HTMLElement) => {
  fireEvent.click(within(scope).getByRole('button', { name: 'Apply' }));
};

afterEach(cleanup);

describe('the Hand of Fate tab (ticket 2.14)', () => {
  it('keeps its landmark and shows one form per intervention kind', () => {
    setup();
    expect(screen.getByRole('region', { name: 'Hand of Fate' })).toBeTruthy();
    for (const name of [
      'Set the quota',
      'Strike a person dead',
      'Force a war',
      "Change a house's temperament",
      'Set oppression',
    ]) {
      expect(form(name)).toBeTruthy();
    }
    expect(screen.getByText(/No interventions yet/)).toBeTruthy();
  });

  it('the season field defaults to the cursor', () => {
    setup(7);
    const season = within(form('Strike a person dead')).getByLabelText<HTMLInputElement>('At season');
    expect(season.value).toBe('7');
  });

  it('lists people sorted by name, grouped by house, living only', () => {
    setup();
    const select = within(form('Strike a person dead')).getByLabelText<HTMLSelectElement>('Person');
    const groups = Array.from(select.querySelectorAll('optgroup')).map((g) => g.label);
    expect(groups).toContain('House Augustus');
    expect([...groups].sort((a, b) => a.localeCompare(b))).toEqual(groups);
    const augustus = Array.from(select.querySelectorAll('optgroup[label="House Augustus"] option')).map(
      (o) => o.textContent,
    );
    expect(augustus).toContain('Nero au Augustus');
    expect([...augustus].sort((a, b) => a.localeCompare(b))).toEqual(augustus);
  });

  it('"Kill Nero au Augustus at season 10" from the UI changes the history that follows, and ✕ restores it', () => {
    const baseline = newStore();
    act(() => {
      baseline.getState().scrubTo(30);
    });
    const before = linesAfter(at(baseline, 30), 9);
    expect(at(baseline, 11).npcs[NERO]?.alive).toBe(true);

    const store = setup(30);
    const kill = form('Strike a person dead');
    pick(kill, 'At season', '10');
    pick(kill, 'Person', NERO);
    apply(kill);

    expect(store.getState().interventions).toEqual([{ turn: 10, action: { kind: 'killNpc', npc: NERO } }]);
    expect(store.getState().cursor).toBe(30);
    expect(at(store, 10).npcs[NERO]?.alive).toBe(true);
    for (let t = 11; t <= 30; t++) expect(at(store, t).npcs[NERO]?.alive).toBe(false);
    const final = at(store, 30);
    expect(final.chronicle.some((e) => e.type === 'intervention' && e.turn === 10)).toBe(true);
    expect(linesAfter(final, 9).filter((l) => !l.includes(' intervention '))).not.toEqual(before);

    // The status line and the scheduled list name Nero, not his id.
    expect(screen.getByRole('status').textContent).toContain('Nero au Augustus struck dead');
    const list = screen.getByRole('list', { name: 'Scheduled interventions' });
    expect(within(list).getByText(/Nero au Augustus struck dead/)).toBeTruthy();
    expect(within(list).getByText(/Season 10/)).toBeTruthy();

    fireEvent.click(within(list).getByRole('button', { name: /^Remove/ }));
    expect(store.getState().interventions).toEqual([]);
    expect(at(store, 30).chronicle).toEqual(at(baseline, 30).chronicle);
    expect(at(store, 30).npcs).toEqual(at(baseline, 30).npcs);
    expect(screen.getByText(/No interventions yet/)).toBeTruthy();
  });

  it('each form produces the right Intervention', () => {
    const store = setup();
    const s0 = at(store, 0);

    const quota = form('Set the quota');
    pick(quota, 'Quota', '75');
    apply(quota);

    const temper = form("Change a house's temperament");
    pick(temper, 'House', 'fac_bellona');
    const next = s0.world.factions.fac_bellona?.temperament === 'pious' ? 'cunning' : 'pious';
    pick(temper, 'Temperament', next);
    apply(temper);

    const loc = Object.values(s0.world.locations).find((l) => l.controller === 'fac_augustus');
    if (!loc) throw new Error('Augustus holds nothing');
    const opp = form('Set oppression');
    pick(opp, 'Place', loc.id);
    pick(opp, 'Oppression', '80');
    apply(opp);

    const war = form('Force a war');
    pick(war, 'Attacker', 'fac_bellona');
    pick(war, 'Defender', 'fac_augustus');
    pick(war, 'Target place', loc.id);
    apply(war);

    expect(store.getState().interventions).toEqual([
      { turn: 0, action: { kind: 'setQuota', quota: 75 } },
      { turn: 0, action: { kind: 'setTemperament', faction: 'fac_bellona', temperament: next } },
      { turn: 0, action: { kind: 'setOppression', location: loc.id, oppression: 80 } },
      { turn: 0, action: { kind: 'forceWar', attacker: 'fac_bellona', defender: 'fac_augustus', target: loc.id } },
    ]);
    expect(screen.getAllByRole('button', { name: /^Remove/ })).toHaveLength(4);
  });

  it('shows inline messages for bad input and schedules nothing', () => {
    const store = setup();
    const s0 = at(store, 0);
    const expectError = (scope: HTMLElement, text: RegExp) => {
      apply(scope);
      expect(within(scope).getByRole('alert').textContent).toMatch(text);
    };

    const kill = form('Strike a person dead');
    expectError(kill, /Choose a person/);
    pick(kill, 'Person', NERO);
    pick(kill, 'At season', String(MAX));
    expectError(kill, new RegExp(`from 0 to ${String(MAX - 1)}`));

    const quota = form('Set the quota');
    pick(quota, 'Quota', '-5');
    expectError(quota, /0 or more/);

    const opp = form('Set oppression');
    pick(opp, 'Place', 'loc_lykos');
    pick(opp, 'Oppression', '150');
    expectError(opp, /from 0 to 100/);

    const war = form('Force a war');
    pick(war, 'Attacker', 'fac_augustus');
    pick(war, 'Defender', 'fac_augustus');
    expectError(war, /cannot make war on itself/);
    const notHeld = Object.values(s0.world.locations).find((l) => l.controller !== 'fac_bellona');
    if (!notHeld) throw new Error('fixture');
    pick(war, 'Defender', 'fac_bellona');
    pick(war, 'Target place', notHeld.id);
    expectError(war, /does not hold/);

    const temper = form("Change a house's temperament");
    expectError(temper, /Choose a house/);

    expect(store.getState().interventions).toEqual([]);
    const season = within(kill).getByLabelText('At season');
    expect(season.getAttribute('aria-invalid')).toBe('true');
  });
});

describe('the Hand of Fate rules', () => {
  const s0 = createWorldStore({ content: canonContent, seed: 42, maxSeasons: MAX }).getState().history[0];
  if (!s0) throw new Error('no world');

  it('describes interventions with names, not ids', () => {
    expect(describeIntervention(s0, { kind: 'killNpc', npc: NERO })).toBe('Nero au Augustus struck dead');
    expect(describeIntervention(s0, { kind: 'setQuota', quota: 75 })).toBe('He-3 quota set to 75');
    expect(describeIntervention(s0, { kind: 'setTemperament', faction: 'fac_bellona', temperament: 'cunning' })).toBe(
      'House Bellona turned cunning',
    );
    expect(describeIntervention(s0, { kind: 'setOppression', location: 'loc_lykos', oppression: 80 })).toBe(
      `Oppression at ${s0.world.locations.loc_lykos?.name ?? ''} set to 80`,
    );
    expect(
      describeIntervention(s0, {
        kind: 'forceWar',
        attacker: 'fac_bellona',
        defender: 'fac_augustus',
        target: 'loc_agea',
      }),
    ).toBe(`House Bellona driven to war on House Augustus over ${s0.world.locations.loc_agea?.name ?? ''}`);
  });

  it('validates seasons and actions like the engine does', () => {
    expect(validateSeason('10', MAX)).toEqual({ turn: 10 });
    expect(validateSeason('', MAX)).toHaveProperty('error');
    expect(validateSeason('2.5', MAX)).toHaveProperty('error');
    expect(validateSeason(String(MAX), MAX)).toHaveProperty('error');
    expect(validateIntervention(s0, { kind: 'killNpc', npc: NERO })).toBeNull();
    const dead = { ...s0, npcs: { ...s0.npcs, [NERO]: { ...s0.npcs[NERO], alive: false } } };
    expect(validateIntervention(dead, { kind: 'killNpc', npc: NERO })).toMatch(/already dead/);
    expect(validateIntervention(s0, { kind: 'setQuota', quota: Number.NaN })).toMatch(/0 or more/);
    expect(validateIntervention(s0, { kind: 'setTemperament', faction: 'fac_nobody', temperament: 'pious' })).toMatch(
      /Choose a house/,
    );
  });
});
