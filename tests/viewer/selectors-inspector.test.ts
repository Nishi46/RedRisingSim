import { describe, expect, it } from 'vitest';
import { militaryOf, type FactionAction, type FactionDecision, type GameState } from '../../src/sim';
import { COLORS } from '../../src/sim/types';
import {
  COLOR_ORDER,
  connections,
  describeEntity,
  explainDecision,
  recentEvents,
  sparkline,
} from '../../src/viewer/selectors';
import { setRelation } from '../../src/sim/world/helpers';
import { fixtureState } from '../fixtures/world';
import { canonHistory, chronicleState, ev, lastOf } from './selectors-fixtures';

const stat = (d: ReturnType<typeof describeEntity>, label: string): string | undefined =>
  d?.stats.find((s) => s.label === label)?.value;

describe('describeEntity', () => {
  const s = fixtureState();

  it('describes a faction with readable stats', () => {
    const d = describeEntity(s, 'fac_augustus');
    expect(d).toMatchObject({ id: 'fac_augustus', kind: 'faction', title: 'House Augustus' });
    expect(d?.subtitle).toContain('cunning');
    expect(stat(d, 'Leader')).toBe('Nero au Augustus');
    expect(stat(d, 'Heir')).toBe('Adrius au Augustus');
    expect(stat(d, 'Disputed by')).toBeUndefined();
    expect(stat(d, 'Power')).toBe('65');
    expect(stat(d, 'Wealth')).toBe('300');
    expect(stat(d, 'Military')).toBe(String(militaryOf(s.world, 'fac_augustus'))); // 40 + 15
    expect(stat(d, 'Holdings')).toBe('1');
    expect(stat(d, 'Alive')).toBe('yes');
  });

  it('describes a location', () => {
    const d = describeEntity(s, 'loc_lykos');
    expect(d).toMatchObject({ kind: 'location', title: 'Lykos' });
    expect(d?.subtitle).toContain('House Augustus');
    expect(stat(d, 'Controller')).toBe('House Augustus');
    expect(stat(d, 'Unrest')).toBe('40');
    expect(stat(d, 'Oppression')).toBe('60');
    expect(stat(d, 'Resentment')).toBe('55');
    expect(stat(d, 'Garrison')).toBe('15');
    expect(stat(d, 'Population')).toBe('905k');
    expect(stat(d, 'Sons cells')).toBe('3.0');
    expect(stat(d, 'He-3 output')).toBe('100');
    expect(stat(d, 'Ships')).toBeUndefined();
  });

  it('shows a mine’s He-3 road once routes are kept', () => {
    const routed = fixtureState((d) => {
      d.world.routes = {
        loc_lykos: {
          path: ['loc_lykos', 'loc_olympia', 'loc_phobos'],
          status: 'cut',
          since: 17,
          blocked: ['loc_olympia'],
        },
      };
    });
    expect(stat(describeEntity(routed, 'loc_lykos'), 'Ships')).toBe('via Olympia · cut since Summer 741');
    const open = fixtureState((d) => {
      d.world.routes = { loc_lykos: { path: ['loc_lykos', 'loc_phobos'], status: 'open', since: 0, blocked: [] } };
    });
    expect(stat(describeEntity(open, 'loc_lykos'), 'Ships')).toBe('direct · open');
  });

  it('describes an npc', () => {
    const d = describeEntity(s, 'npc_darrow');
    expect(d).toMatchObject({ kind: 'npc', title: 'Darrow' });
    expect(stat(d, 'Color')).toBe('Red');
    expect(stat(d, 'Age')).toBe('16');
    expect(stat(d, 'Faction')).toBe('none');
    expect(stat(d, 'Location')).toBe('Lykos');
    expect(stat(d, 'Alive')).toBe('yes');
    expect(describeEntity(s, 'npc_nero')?.stats.find((x) => x.label === 'Faction')?.value).toBe('House Augustus');
  });

  it('describes a Color with its population and where it lives', () => {
    const d = describeEntity(s, 'color_red');
    expect(d).toMatchObject({ kind: 'color', title: 'Red' });
    expect(stat(d, 'Population')).toBe('900k');
    expect(stat(d, 'Lykos')).toBe('900k');
    const brown = describeEntity(s, 'color_brown');
    expect(stat(brown, 'Population')).toBe('300k'); // Phobos, Olympia, Luna
  });

  it('returns null for unknown ids, never throws', () => {
    for (const id of ['fac_nope', 'loc_nope', 'npc_nope', 'color_teal', 'banana', '']) {
      expect(describeEntity(s, id)).toBeNull();
    }
  });

  it('describes every entity in a canon run', () => {
    const end = lastOf(canonHistory());
    const ids = [
      ...Object.keys(end.world.factions),
      ...Object.keys(end.world.locations),
      ...Object.keys(end.npcs),
      ...COLORS.map((c) => `color_${c}`),
    ];
    for (const id of ids) {
      const d = describeEntity(end, id);
      expect(d?.id).toBe(id);
      expect(d?.title).toBeTruthy();
      for (const x of d?.stats ?? []) expect(x.value).not.toMatch(/NaN|undefined|\.\d{3,}/);
    }
  });
});

describe('COLOR_ORDER', () => {
  it('is the engine COLORS list, highest caste first', () => {
    expect(COLOR_ORDER).toEqual(COLORS);
  });
});

describe('sparkline', () => {
  const h = canonHistory();
  const end = lastOf(h);

  it('covers the whole history for each kind of field', () => {
    expect(sparkline(h, 'fac_augustus', 'power')).toHaveLength(h.length);
    expect(sparkline(h, 'fac_augustus', 'military')).toEqual(h.map((s) => militaryOf(s.world, 'fac_augustus')));
    expect(sparkline(h, 'loc_lykos', 'unrest')).toEqual(h.map((s) => s.world.locations.loc_lykos?.unrest));
    expect(sparkline(h, 'color_red', 'population')).toHaveLength(h.length);
    expect(sparkline(h, 'fac_augustus', 'wealth').at(-1)).toBe(end.world.factions.fac_augustus?.wealth);
  });

  it('is empty for unknown ids or fields', () => {
    expect(sparkline(h, 'fac_nope', 'power')).toEqual([]);
    expect(sparkline(h, 'fac_augustus', 'unrest')).toEqual([]);
    expect(sparkline(h, 'npc_nero', 'age')).toEqual([]);
    expect(sparkline([], 'fac_augustus', 'power')).toEqual([]);
  });
});

describe('connections', () => {
  const s = fixtureState((d) => {
    d.world.conflicts.push({
      id: 'cfl_1_fac_bellona',
      kind: 'war',
      attacker: 'fac_bellona',
      defender: 'fac_augustus',
      target: 'loc_lykos',
      startedTurn: 1,
      defenderLossStreak: 0,
      origin: 'we_00001',
    });
    setRelation(d.world, 'fac_augustus', 'fac_sovereign', 72);
  });

  it("lists a faction's ties, strongest first", () => {
    const c = connections(s, 'fac_augustus');
    const rel = c.map((x) => `${x.relation}:${x.otherId}`);
    expect(rel[0]).toBe('at war with:fac_bellona');
    expect(rel).toContain('led by:npc_nero');
    expect(rel).toContain('controls:loc_lykos');
    expect(rel).toContain('ally (+72):fac_sovereign');
    expect(rel).toContain('rival (−90):fac_sons');
    expect(rel).toContain('member:npc_adrius');
    expect(rel.indexOf('rival (−90):fac_sons')).toBeLessThan(rel.indexOf('member:npc_adrius'));
    expect(c.find((x) => x.otherId === 'loc_lykos')?.otherName).toBe('Lykos');
  });

  it('lists ties for locations, npcs and Colors', () => {
    expect(connections(s, 'loc_lykos').map((x) => `${x.relation}:${x.otherId}`)).toEqual(
      expect.arrayContaining(['controlled by:fac_augustus', 'contested by:fac_bellona', 'home of:npc_darrow']),
    );
    expect(connections(s, 'npc_nero').map((x) => `${x.relation}:${x.otherId}`)).toEqual([
      'leads:fac_augustus',
      'lives in:loc_lykos',
    ]);
    expect(connections(s, 'npc_adrius').map((x) => x.relation)).toEqual(['member', 'lives in']);
    expect(connections(s, 'color_red')).toEqual([{ relation: 'lives in', otherId: 'loc_lykos', otherName: 'Lykos' }]);
  });

  it('is empty for unknown ids', () => {
    expect(connections(s, 'fac_nope')).toEqual([]);
    expect(connections(s, 'color_teal')).toEqual([]);
  });

  it('names every connection in a canon run', () => {
    const end = lastOf(canonHistory());
    for (const id of [...Object.keys(end.world.factions), ...Object.keys(end.world.locations)]) {
      for (const c of connections(end, id)) expect(c.otherName).not.toBe(c.otherId);
    }
  });
});

describe('recentEvents', () => {
  const s = chronicleState();
  it('returns the latest events that involve the entity, newest first', () => {
    expect(recentEvents(s, 'fac_augustus', 3).map((e) => e.id)).toEqual(['we_00006', 'we_00004', 'we_00003']);
    expect(recentEvents(s, 'fac_bellona').map((e) => e.id)).toEqual(['we_00007']);
    expect(recentEvents(s, 'loc_lykos')).toHaveLength(6);
  });
  it('is empty for unknown ids', () => {
    expect(recentEvents(s, 'npc_nope')).toEqual([]);
  });
});

describe('explainDecision', () => {
  const decide = (chosen: FactionDecision['chosen'], extra: Partial<FactionDecision> = {}): GameState =>
    fixtureState((d) => {
      d.turn = 5;
      d.world.decisions.fac_bellona = {
        turn: 5,
        chosen,
        alternatives: [
          { action: 'invest', target: null, utility: 0.41234 },
          { action: 'scheme', target: 'fac_augustus', utility: 0.3 },
        ],
        inputs: { relation: -72, militaryRatio: 1.4 },
        event: null,
        ...extra,
      };
    });

  it('explains an attack using the war event for the location', () => {
    const s = decide({ action: 'attack', target: 'fac_augustus', utility: 0.876 }, { event: 'we_00009' });
    const withEvent: GameState = {
      ...s,
      chronicle: [ev(9, 5, 'war_declared', ['fac_bellona', 'fac_augustus', 'loc_lykos'])],
    };
    const x = explainDecision(withEvent, 'fac_bellona');
    expect(x).toMatchObject({
      turn: 5,
      seasonLabel: 'Summer 738',
      chosen: 'March on Lykos (House Augustus)',
      utility: 0.88,
    });
    expect(x?.alternatives).toEqual([
      { text: 'Invest in new legions', utility: 0.41 },
      { text: 'Scheme against House Augustus', utility: 0.3 },
    ]);
    expect(x?.inputs).toEqual([
      { label: 'Relation', value: '−72' },
      { label: 'Military ratio', value: '1.4' },
    ]);
    // without the event the attack is still readable
    expect(explainDecision(s, 'fac_bellona')?.chosen).toBe('Declare war on House Augustus');
  });

  const cases: [FactionAction, string | null, string][] = [
    ['invest', null, 'Invest in new legions'],
    ['ally', 'fac_sovereign', 'Seek an alliance with The Sovereign'],
    ['scheme', 'fac_augustus', 'Scheme against House Augustus'],
    ['petition', 'fac_sovereign', 'Petition The Sovereign for favour'],
    ['crackdown', 'loc_olympia', 'Crack down on Olympia'],
    ['blockade', 'fac_augustus', "Blockade House Augustus's He-3"],
    ['raiseQuota', null, 'Raise the He-3 quota'],
    ['arbitrate', 'fac_augustus', "Arbitrate House Augustus's feud"],
    ['punishHouse', 'fac_augustus', 'Punish House Augustus'],
    ['grantLand', 'fac_bellona', 'Give land to House Bellona'],
    ['sendKnights', 'loc_lykos', 'Send Olympic Knights into Lykos'],
    ['recruit', 'loc_lykos', 'Recruit Sons of Ares in Lykos'],
    ['sabotage', 'loc_phobos', 'Sabotage the docks at Phobos'],
    ['riot', 'loc_lykos', 'Stir a riot in Lykos'],
    ['reveal', null, 'Reveal the Lie of Mars'],
    ['idle', null, 'Wait and watch'],
  ];
  it.each(cases)('reads %s as a sentence', (action, target, text) => {
    const x = explainDecision(decide({ action, target: target as never, utility: 0.5 }), 'fac_bellona');
    expect(x?.chosen).toBe(text);
  });

  it('names both houses for an arbitration with its event', () => {
    const s = decide({ action: 'arbitrate', target: 'fac_augustus', utility: 0.5 }, { event: 'we_00009' });
    const withEvent: GameState = {
      ...s,
      chronicle: [ev(9, 5, 'arbitration', ['fac_bellona', 'fac_augustus', 'fac_sovereign'])],
    };
    expect(explainDecision(withEvent, 'fac_bellona')?.chosen).toBe(
      'Arbitrate between House Augustus and The Sovereign',
    );
  });

  it('is null for a faction with no decision or an unknown faction', () => {
    expect(explainDecision(fixtureState(), 'fac_bellona')).toBeNull();
    expect(explainDecision(fixtureState(), 'fac_nope')).toBeNull();
    expect(explainDecision(fixtureState(), 'loc_lykos')).toBeNull();
  });

  it('is readable for every decision in a canon run', () => {
    const seen = new Set<string>();
    for (const s of canonHistory()) {
      for (const id of Object.keys(s.world.decisions)) {
        const x = explainDecision(s, id);
        expect(x).not.toBeNull();
        seen.add(s.world.decisions[id as `fac_${string}`]?.chosen.action ?? '');
        for (const line of [x?.chosen ?? '', ...(x?.alternatives ?? []).map((a) => a.text)]) {
          expect(line).toMatch(/^[A-Z]/);
          expect(line).not.toMatch(/fac_|loc_|npc_|undefined|raiseQuota|punishHouse|sendKnights|grantLand/);
        }
        for (const i of x?.inputs ?? []) expect(i.label).toMatch(/^[A-Z][a-z0-9 -]*$/i);
      }
    }
    expect(seen.size).toBeGreaterThan(4);
  });
});

describe('succession in the faction inspector', () => {
  it('shows no heir when none is of age, and who disputes the seat', () => {
    const s = fixtureState((d) => {
      const adrius = d.npcs.npc_adrius;
      if (adrius) adrius.age = 10;
      const f = d.world.factions.fac_augustus;
      if (f) f.dispute = { claimant: 'npc_tiberius', since: 0, event: 'we_00001' };
    });
    const d = describeEntity(s, 'fac_augustus');
    expect(stat(d, 'Heir')).toBe('none of age');
    expect(stat(d, 'Disputed by')).toBe('Tiberius au Bellona');
  });

  it('names the child a regent holds the seat for', () => {
    const s = fixtureState((d) => {
      const f = d.world.factions.fac_augustus;
      if (f) f.regency = { heir: 'npc_adrius', since: 0, event: 'we_00001' };
    });
    expect(stat(describeEntity(s, 'fac_augustus'), 'Regent for')).toBe('Adrius au Augustus');
  });
});
