import { describe, expect, it } from 'vitest';
import { canonContent } from '../../src/content';
import { COLORS, newGame, runWorld } from '../../src/sim';
import type { Conflict, GameState } from '../../src/sim';
import { buildGraph, diffGraph } from '../../src/viewer/graph/buildGraph';
import {
  ALL_FILTERS,
  DEFAULT_FILTERS,
  EDGE_TYPES,
  NODE_TYPES,
  type EdgeType,
  type Graph,
  type GraphEdge,
  type GraphFilters,
  type GraphNode,
  type NodeType,
} from '../../src/viewer/graph/types';
import { fixtureState } from '../fixtures/world';

const all = (state: GameState): Graph => buildGraph(state, ALL_FILTERS);
const node = (g: Graph, id: string): GraphNode | undefined => g.nodes.find((n) => n.id === id);
const edge = (g: Graph, id: string): GraphEdge | undefined => g.edges.find((e) => e.id === id);
const edgesOf = (g: Graph, type: EdgeType): GraphEdge[] => g.edges.filter((e) => e.type === type);
const nodesOf = (g: Graph, type: NodeType): GraphNode[] => g.nodes.filter((n) => n.type === type);

const war = (over: Partial<Conflict> = {}): Conflict => ({
  id: 'cfl_1',
  kind: 'war',
  attacker: 'fac_bellona',
  defender: 'fac_augustus',
  target: 'loc_lykos',
  startedTurn: 0,
  defenderLossStreak: 1,
  origin: 'we_1',
  ...over,
});

const canon0 = newGame({ seed: 42, content: canonContent });
const canonStates: GameState[] = [canon0, runWorld(canon0, 1), runWorld(canon0, 8), runWorld(canon0, 30)];

function expectNoDanglingEdges(g: Graph): void {
  const ids = new Set<string>(g.nodes.map((n) => n.id));
  for (const e of g.edges) {
    expect(ids.has(e.source), `${e.id} source`).toBe(true);
    expect(ids.has(e.target), `${e.id} target`).toBe(true);
  }
}

describe('buildGraph: nodes', () => {
  it('a canon state has 14 color, 7 faction and 12 location nodes', () => {
    for (const s of canonStates) {
      const g = all(s);
      expect(nodesOf(g, 'color')).toHaveLength(14);
      expect(nodesOf(g, 'faction')).toHaveLength(7);
      expect(nodesOf(g, 'location')).toHaveLength(12);
    }
  });

  it('maps the 14 Colors to color_<name> nodes ranked in COLORS order, sized by total population', () => {
    const g = all(fixtureState());
    COLORS.forEach((c, rank) => {
      expect(node(g, `color_${c}`)).toMatchObject({ type: 'color', color: c, rank });
    });
    // Fixture: red 900 (Lykos), brown 300 (Phobos/Olympia/Luna default 100 each), gray 5.
    expect(node(g, 'color_red')).toMatchObject({ population: 900, size: 1 });
    expect(node(g, 'color_brown')).toMatchObject({ population: 300, size: 300 / 900 });
    expect(node(g, 'color_gray')).toMatchObject({ population: 5, size: 5 / 900 });
    expect(node(g, 'color_gold')).toMatchObject({ population: 0, size: 0 });
    expect(node(g, 'color_gold')).toMatchObject({ tier: 'high' });
    expect(node(g, 'color_gray')).toMatchObject({ tier: 'mid' });
    expect(node(g, 'color_red')).toMatchObject({ tier: 'low' });
  });

  it('maps factions with power, temperament and alive; size is power / 100', () => {
    const g = all(fixtureState());
    expect(node(g, 'fac_bellona')).toMatchObject({
      type: 'faction',
      label: 'House Bellona',
      kind: 'house',
      temperament: 'martial',
      alive: true,
      power: 55,
      size: 0.55,
    });
  });

  it('keeps a fallen faction as a node with alive false', () => {
    const g = all(
      fixtureState((d) => {
        const b = d.world.factions.fac_bellona;
        if (b) {
          b.alive = false;
          b.power = 0;
        }
      }),
    );
    expect(node(g, 'fac_bellona')).toMatchObject({ type: 'faction', alive: false, size: 0 });
  });

  it('maps locations with unrest and population, sized by population relative to the largest', () => {
    const g = all(fixtureState());
    expect(node(g, 'loc_lykos')).toMatchObject({
      type: 'location',
      label: 'Lykos',
      controller: 'fac_augustus',
      unrest: 40,
      population: 905,
      he3Output: 100,
      size: 1,
    });
    expect(node(g, 'loc_luna')).toMatchObject({ population: 100, size: 100 / 905 });
  });

  it('maps alive NPCs with their Color; a dead NPC has no node and no edges', () => {
    const s = fixtureState((d) => {
      const n = d.npcs.npc_adrius;
      if (n) n.alive = false;
    });
    const g = all(s);
    expect(node(g, 'npc_darrow')).toMatchObject({ type: 'npc', color: 'red', faction: null, location: 'loc_lykos' });
    expect(node(g, 'npc_nero')).toMatchObject({ type: 'npc', color: 'gold', faction: 'fac_augustus' });
    expect(node(g, 'npc_adrius')).toBeUndefined();
    expect(g.edges.filter((e) => e.source === 'npc_adrius' || e.target === 'npc_adrius')).toEqual([]);
  });

  it('every size is within 0..1', () => {
    for (const s of [...canonStates, fixtureState()]) {
      for (const n of all(s).nodes) {
        expect(n.size, n.id).toBeGreaterThanOrEqual(0);
        expect(n.size, n.id).toBeLessThanOrEqual(1);
      }
    }
  });
});

describe('buildGraph: edges', () => {
  it('relation: one per unordered faction pair, keeping the sign, weight |value| / 100, skipping 0', () => {
    const s = fixtureState((d) => {
      const r = d.world.relations;
      if (r.fac_sovereign && r.fac_bellona) {
        r.fac_sovereign.fac_bellona = 0;
        r.fac_bellona.fac_sovereign = 0;
      }
    });
    const g = all(s);
    const rel = edgesOf(g, 'relation');
    expect(rel.map((e) => e.id)).toEqual([
      'relation:fac_augustus:fac_bellona',
      'relation:fac_augustus:fac_sons',
      'relation:fac_augustus:fac_sovereign',
      'relation:fac_bellona:fac_sons',
      'relation:fac_sons:fac_sovereign',
    ]);
    expect(edge(g, 'relation:fac_augustus:fac_bellona')).toMatchObject({
      source: 'fac_augustus',
      target: 'fac_bellona',
      value: -80,
      weight: 0.8,
    });
    expect(edge(g, 'relation:fac_augustus:fac_sovereign')).toMatchObject({ value: -15, weight: 0.15 });
    const pos = all(fixtureState());
    expect(edge(pos, 'relation:fac_bellona:fac_sovereign')).toMatchObject({ value: 20, weight: 0.2 });
  });

  it('controls: controller → location', () => {
    const g = all(fixtureState());
    expect(edgesOf(g, 'controls').map((e) => [e.id, e.source, e.target])).toEqual([
      ['controls:fac_augustus:loc_lykos', 'fac_augustus', 'loc_lykos'],
      ['controls:fac_bellona:loc_olympia', 'fac_bellona', 'loc_olympia'],
      ['controls:fac_sovereign:loc_luna', 'fac_sovereign', 'loc_luna'],
      ['controls:fac_sovereign:loc_phobos', 'fac_sovereign', 'loc_phobos'],
    ]);
  });

  it('at_war appears for a pushed conflict (war or revolt) and disappears when it ends', () => {
    expect(edgesOf(all(fixtureState()), 'at_war')).toEqual([]);
    const atWar = fixtureState((d) => {
      d.world.conflicts.push(war());
      d.world.conflicts.push(
        war({ id: 'cfl_2', kind: 'revolt', attacker: 'fac_sons', defender: 'fac_augustus', origin: 'we_2' }),
      );
    });
    const g = all(atWar);
    expect(edge(g, 'at_war:cfl_1')).toMatchObject({
      type: 'at_war',
      source: 'fac_bellona',
      target: 'fac_augustus',
      conflict: 'cfl_1',
      weight: 1,
    });
    expect(edge(g, 'at_war:cfl_2')).toMatchObject({ source: 'fac_sons', target: 'fac_augustus', conflict: 'cfl_2' });
    const ended = fixtureState((d) => {
      d.world.conflicts = atWar.world.conflicts.filter((c) => c.id !== 'cfl_1');
    });
    expect(edgesOf(all(ended), 'at_war').map((e) => e.id)).toEqual(['at_war:cfl_2']);
    expect(edgesOf(all(atWar), 'relation').every((e) => e.conflict === null)).toBe(true);
  });

  it('he3_flow: mine → shipping hub → the Sovereign (tithe) and the mine controller, weighted by the ledger', () => {
    const s = fixtureState((d) => {
      d.world.ledger = { quota: 100, produced: 80, shipped: 60, shortfall: 40 };
    });
    const flows = edgesOf(all(s), 'he3_flow');
    expect(flows.map((e) => [e.id, e.source, e.target])).toEqual([
      ['he3_flow:loc_lykos:loc_phobos', 'loc_lykos', 'loc_phobos'],
      ['he3_flow:loc_phobos:fac_augustus', 'loc_phobos', 'fac_augustus'],
      ['he3_flow:loc_phobos:fac_sovereign', 'loc_phobos', 'fac_sovereign'],
    ]);
    const [mine, house, throne] = flows;
    expect(mine).toMatchObject({ value: 80, weight: 0.8 });
    expect(house?.value).toBeCloseTo(42);
    expect(house?.weight).toBeCloseTo(0.42);
    expect(throne?.value).toBeCloseTo(18);
    expect(throne?.weight).toBeCloseTo(0.18);
  });

  it('he3_flow: splits production between mines by output and merges shares per receiving faction', () => {
    const s = fixtureState((d) => {
      const o = d.world.locations.loc_olympia;
      if (o) o.he3Output = 300;
      d.world.ledger = { quota: 100, produced: 200, shipped: 200, shortfall: 0 };
    });
    const g = all(s);
    expect(edge(g, 'he3_flow:loc_lykos:loc_phobos')?.value).toBeCloseTo(50);
    expect(edge(g, 'he3_flow:loc_olympia:loc_phobos')?.value).toBeCloseTo(150);
    expect(edge(g, 'he3_flow:loc_phobos:fac_bellona')?.value).toBeCloseTo(150 * 0.7);
    expect(edge(g, 'he3_flow:loc_phobos:fac_sovereign')?.value).toBeCloseTo(60);
    for (const e of edgesOf(g, 'he3_flow')) expect(e.weight).toBeLessThanOrEqual(1);
  });

  it('he3_flow: no edge to a dead controller or a dead Sovereign', () => {
    const s = fixtureState((d) => {
      d.world.ledger = { quota: 100, produced: 80, shipped: 80, shortfall: 20 };
      const a = d.world.factions.fac_augustus;
      const sov = d.world.factions.fac_sovereign;
      if (a) a.alive = false;
      if (sov) sov.alive = false;
    });
    expect(edgesOf(all(s), 'he3_flow').map((e) => e.id)).toEqual(['he3_flow:loc_lykos:loc_phobos']);
  });

  it('member_of / leads: npc → faction (leads for the leader); lives_in: npc → location', () => {
    const g = all(fixtureState());
    expect(edge(g, 'leads:npc_nero:fac_augustus')).toMatchObject({ source: 'npc_nero', target: 'fac_augustus' });
    expect(edge(g, 'member_of:npc_adrius:fac_augustus')).toMatchObject({ value: 15, weight: 0.15 });
    expect(edge(g, 'member_of:npc_nero:fac_augustus')).toBeUndefined();
    expect(g.edges.some((e) => e.source === 'npc_darrow' && (e.type === 'member_of' || e.type === 'leads'))).toBe(
      false,
    );
    expect(edge(g, 'lives_in:npc_darrow:loc_lykos')).toMatchObject({ source: 'npc_darrow', target: 'loc_lykos' });
    expect(edgesOf(g, 'lives_in')).toHaveLength(6);
  });

  it('serves: a 13-link caste spine, each Color serving the one above it in COLORS order', () => {
    const serves = edgesOf(all(fixtureState()), 'serves');
    expect(serves).toHaveLength(13);
    for (let i = 1; i < COLORS.length; i++) {
      const lower = COLORS[i] ?? '';
      const upper = COLORS[i - 1] ?? '';
      expect(serves).toContainEqual(
        expect.objectContaining({
          id: `serves:color_${lower}:color_${upper}`,
          source: `color_${lower}`,
          target: `color_${upper}`,
        }),
      );
    }
  });

  it('every edge weight is within 0..1 and every edge id is unique', () => {
    for (const s of canonStates) {
      const g = all(s);
      for (const e of g.edges) {
        expect(e.weight, e.id).toBeGreaterThanOrEqual(0);
        expect(e.weight, e.id).toBeLessThanOrEqual(1);
        expect(Number.isFinite(e.value), e.id).toBe(true);
      }
      expect(new Set(g.edges.map((e) => e.id)).size).toBe(g.edges.length);
    }
  });
});

describe('buildGraph: filters', () => {
  it('omitting a node type removes those nodes and every edge touching them', () => {
    const g = buildGraph(fixtureState(), { nodeTypes: ['faction', 'location'], edgeTypes: EDGE_TYPES });
    expect(nodesOf(g, 'npc')).toEqual([]);
    expect(nodesOf(g, 'color')).toEqual([]);
    expect(edgesOf(g, 'lives_in')).toEqual([]);
    expect(edgesOf(g, 'serves')).toEqual([]);
    expect(edgesOf(g, 'controls').length).toBeGreaterThan(0);
    expectNoDanglingEdges(g);
  });

  it('omitting an edge type removes only those edges', () => {
    const full = all(fixtureState());
    const g = buildGraph(fixtureState(), { nodeTypes: NODE_TYPES, edgeTypes: ['controls'] });
    expect(g.nodes).toEqual(full.nodes);
    expect(g.edges).toEqual(edgesOf(full, 'controls'));
  });

  it('the default view hides NPCs', () => {
    const g = buildGraph(canon0, DEFAULT_FILTERS);
    expect(nodesOf(g, 'npc')).toEqual([]);
    expect(nodesOf(g, 'faction')).toHaveLength(7);
  });

  it('never returns dangling edges, for every filter combination over canon states', () => {
    const subsets = <T>(xs: readonly T[]): T[][] =>
      xs.reduce<T[][]>((acc, x) => [...acc, ...acc.map((s) => [...s, x])], [[]]);
    const nodeCombos = subsets(NODE_TYPES);
    // A few edge combos per node combo keeps this fast while covering each edge type alone and all together.
    const edgeCombos: EdgeType[][] = [[...EDGE_TYPES], [], ...EDGE_TYPES.map((t) => [t])];
    for (const s of canonStates) {
      for (const nodeTypes of nodeCombos) {
        for (const edgeTypes of edgeCombos) {
          const filters: GraphFilters = { nodeTypes, edgeTypes };
          const g = buildGraph(s, filters);
          expect(g.nodes.every((n) => nodeTypes.includes(n.type))).toBe(true);
          expect(g.edges.every((e) => edgeTypes.includes(e.type))).toBe(true);
          expectNoDanglingEdges(g);
        }
      }
    }
  });
});

describe('buildGraph: determinism', () => {
  it('is deterministic and sorted by id', () => {
    const s = canonStates[2] ?? canon0;
    const a = all(s);
    expect(all(JSON.parse(JSON.stringify(s)) as GameState)).toEqual(a);
    const sortedIds = (xs: readonly { id: string }[]): string[] =>
      xs.map((x) => x.id).sort((p, q) => (p < q ? -1 : p > q ? 1 : 0));
    expect(a.nodes.map((n) => n.id)).toEqual(sortedIds(a.nodes));
    expect(a.edges.map((e) => e.id)).toEqual(sortedIds(a.edges));
  });

  it('does not mutate the state', () => {
    const s = fixtureState();
    const before = JSON.parse(JSON.stringify(s)) as GameState;
    all(s);
    expect(s).toEqual(before);
  });
});

describe('diffGraph', () => {
  it('an identical graph has no changes', () => {
    const g = all(canon0);
    expect(diffGraph(g, all(canon0))).toEqual({
      addedNodes: [],
      removedNodes: [],
      changedNodes: [],
      addedEdges: [],
      removedEdges: [],
      changedEdges: [],
    });
  });

  it('reports added, removed and changed ids', () => {
    const prev = all(fixtureState());
    const next = all(
      fixtureState((d) => {
        d.world.conflicts.push(war());
        const n = d.npcs.npc_adrius;
        if (n) n.alive = false;
        const l = d.world.locations.loc_luna;
        if (l) l.unrest = 90;
      }),
    );
    const diff = diffGraph(prev, next);
    expect(diff.addedEdges).toEqual(['at_war:cfl_1']);
    expect(diff.removedNodes).toEqual(['npc_adrius']);
    expect(diff.removedEdges).toEqual(['lives_in:npc_adrius:loc_lykos', 'member_of:npc_adrius:fac_augustus']);
    expect(diff.changedNodes).toEqual(['loc_luna']);
    expect(diff.addedNodes).toEqual([]);
    expect(diff.changedEdges).toEqual([]);
  });

  it('between consecutive canon seasons reports only real changes, with ids that exist', () => {
    let state = canon0;
    for (let t = 0; t < 12; t++) {
      const next = runWorld(state, 1);
      const a = all(state);
      const b = all(next);
      const diff = diffGraph(a, b);
      const ids = (g: Graph, kind: 'nodes' | 'edges') => new Set(g[kind].map((x) => x.id));
      const [an, bn, ae, be] = [ids(a, 'nodes'), ids(b, 'nodes'), ids(a, 'edges'), ids(b, 'edges')];
      for (const id of diff.addedNodes) expect(!an.has(id) && bn.has(id)).toBe(true);
      for (const id of diff.removedNodes) expect(an.has(id) && !bn.has(id)).toBe(true);
      for (const id of diff.addedEdges) expect(!ae.has(id) && be.has(id)).toBe(true);
      for (const id of diff.removedEdges) expect(ae.has(id) && !be.has(id)).toBe(true);
      const changedN = new Set(diff.changedNodes);
      for (const n of b.nodes) {
        if (!an.has(n.id)) continue;
        expect(changedN.has(n.id), n.id).toBe(JSON.stringify(n) !== JSON.stringify(node(a, n.id)));
      }
      const changedE = new Set(diff.changedEdges);
      for (const e of b.edges) {
        if (!ae.has(e.id)) continue;
        expect(changedE.has(e.id), e.id).toBe(JSON.stringify(e) !== JSON.stringify(edge(a, e.id)));
      }
      state = next;
    }
  });
});
