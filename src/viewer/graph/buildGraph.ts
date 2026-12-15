// buildGraph(state, filters) → { nodes, edges }: the world as a graph (ARCHITECTURE.md §10.1). Pure and deterministic:
// equal states give identical, id-sorted arrays, so the view can keep node positions between seasons.

import {
  COLORS,
  SHIPPING_HUB,
  SOVEREIGN_TITHE,
  type Color,
  type Faction,
  type FacId,
  type GameState,
  type Location,
} from '../../sim';
// Deep imports, because the index barrel doesn't export these values (`export type *` drops COLORS).
import type {
  ColorNode,
  ColorNodeId,
  ColorTier,
  EdgeType,
  FactionNode,
  Graph,
  GraphDiff,
  GraphEdge,
  GraphFilters,
  GraphNode,
  LocationNode,
  NpcNode,
} from './types';

/** NPC node sizes: faction leaders drawn larger than everyone else. */
const NPC_LEADER_SIZE = 1;
const NPC_SIZE = 0.5;

/**
 * WORLD_BIBLE §3 tiers. Only Gold at the top and Red at the bottom are firm canon; the order within a tier is the fan
 * guides' listing, which is the order of COLORS.
 */
const TIER_OF: Record<Color, ColorTier> = {
  gold: 'high',
  silver: 'high',
  white: 'high',
  copper: 'high',
  blue: 'mid',
  yellow: 'mid',
  green: 'mid',
  violet: 'mid',
  orange: 'mid',
  gray: 'mid',
  brown: 'low',
  pink: 'low',
  obsidian: 'low',
  red: 'low',
};

const byId = (a: { id: string }, b: { id: string }): number => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
const sortedKeys = <K extends string>(record: Partial<Record<K, unknown>>): K[] =>
  (Object.keys(record) as K[]).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
const clamp01 = (v: number): number => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0);
const ratio = (v: number, max: number): number => (max > 0 ? clamp01(v / max) : 0);

export const colorNodeId = (color: Color): ColorNodeId => `color_${color}`;

function locationPopulation(loc: Location): number {
  return sortedKeys(loc.population).reduce((sum, c) => sum + (loc.population[c] ?? 0), 0);
}

function colorNodes(state: GameState): ColorNode[] {
  const locations = sortedKeys(state.world.locations).flatMap((id) => {
    const l = state.world.locations[id];
    return l ? [l] : [];
  });
  const pops = COLORS.map((c) => locations.reduce((sum, l) => sum + (l.population[c] ?? 0), 0));
  const max = Math.max(0, ...pops);
  return COLORS.map((color, rank) => {
    const population = pops[rank] ?? 0;
    return {
      id: colorNodeId(color),
      type: 'color',
      label: color.charAt(0).toUpperCase() + color.slice(1),
      size: ratio(population, max),
      color,
      rank,
      tier: TIER_OF[color],
      population,
    };
  });
}

function factions(state: GameState): Faction[] {
  return sortedKeys(state.world.factions).flatMap((id) => {
    const f = state.world.factions[id];
    return f ? [f] : [];
  });
}

function locations(state: GameState): Location[] {
  return sortedKeys(state.world.locations).flatMap((id) => {
    const l = state.world.locations[id];
    return l ? [l] : [];
  });
}

function factionNode(f: Faction): FactionNode {
  return {
    id: f.id,
    type: 'faction',
    label: f.name,
    size: clamp01(f.power / 100),
    kind: f.kind,
    temperament: f.temperament,
    alive: f.alive,
    power: f.power,
    wealth: f.wealth,
  };
}

function locationNodes(state: GameState): LocationNode[] {
  const locs = locations(state);
  const pops = locs.map(locationPopulation);
  const max = Math.max(0, ...pops);
  return locs.map((l, i) => {
    const population = pops[i] ?? 0;
    return {
      id: l.id,
      type: 'location',
      label: l.name,
      size: ratio(population, max),
      controller: l.controller,
      unrest: l.unrest,
      population,
      he3Output: l.he3Output,
    };
  });
}

function npcNodes(state: GameState): NpcNode[] {
  const leaders = new Set(factions(state).map((f) => f.leader));
  return sortedKeys(state.npcs).flatMap((id) => {
    const n = state.npcs[id];
    if (!n?.alive) return [];
    return [
      {
        id: n.id,
        type: 'npc',
        label: n.name,
        size: leaders.has(n.id) ? NPC_LEADER_SIZE : NPC_SIZE,
        color: n.color,
        faction: n.faction,
        location: n.location,
      },
    ];
  });
}

const edge = (
  type: EdgeType,
  source: string,
  target: string,
  value: number,
  weight: number,
  id = `${type}:${source}:${target}`,
): GraphEdge => ({ id, type, source, target, weight: clamp01(weight), value, conflict: null });

function relationEdges(state: GameState): GraphEdge[] {
  const ids = factions(state).map((f) => f.id);
  const out: GraphEdge[] = [];
  ids.forEach((a, i) => {
    for (const b of ids.slice(i + 1)) {
      const value = state.world.relations[a]?.[b] ?? 0;
      if (value !== 0) out.push(edge('relation', a, b, value, Math.abs(value) / 100));
    }
  });
  return out;
}

function controlsEdges(state: GameState): GraphEdge[] {
  return locations(state).map((l) => edge('controls', l.controller, l.id, l.garrison, 1));
}

function atWarEdges(state: GameState): GraphEdge[] {
  return state.world.conflicts.map((c) => ({
    ...edge('at_war', c.attacker, c.defender, c.defenderLossStreak, 1, `at_war:${c.id}`),
    conflict: c.id,
  }));
}

/**
 * He-3 path: each mine → the shipping hub → the Sovereign (its tithe) and each mine's controller (the rest), mirroring
 * economyTick. Volumes come from last season's ledger; the ledger has no per-mine split, so production is shared
 * between mines by he3Output (economy actually scales each by its unrest, so this is an approximation). Weight is
 * volume / max(quota, produced), so a quota-sized flow is full width.
 */
function he3Edges(state: GameState): GraphEdge[] {
  const { ledger } = state.world;
  const mines = locations(state).filter((l) => l.he3Output > 0);
  if (mines.length === 0 || !state.world.locations[SHIPPING_HUB]) return [];
  const totalOutput = mines.reduce((sum, l) => sum + l.he3Output, 0);
  const scale = Math.max(ledger.quota, ledger.produced);
  const out: GraphEdge[] = [];
  const received: Partial<Record<FacId, number>> = {};

  const sovereign = factions(state).find((f) => f.kind === 'throne' && f.alive);
  const tithe = sovereign ? ledger.shipped * SOVEREIGN_TITHE : 0;
  if (sovereign) received[sovereign.id] = tithe;

  for (const mine of mines) {
    const share = mine.he3Output / totalOutput;
    if (mine.id !== SHIPPING_HUB) {
      const produced = ledger.produced * share;
      out.push(edge('he3_flow', mine.id, SHIPPING_HUB, produced, ratio(produced, scale)));
    }
    const controller = state.world.factions[mine.controller];
    if (controller?.alive) {
      received[controller.id] = (received[controller.id] ?? 0) + (ledger.shipped - tithe) * share;
    }
  }
  for (const fac of sortedKeys(received)) {
    const value = received[fac] ?? 0;
    out.push(edge('he3_flow', SHIPPING_HUB, fac, value, ratio(value, scale)));
  }
  return out;
}

function npcEdges(state: GameState): GraphEdge[] {
  const out: GraphEdge[] = [];
  for (const id of sortedKeys(state.npcs)) {
    const n = state.npcs[id];
    if (!n?.alive) continue;
    if (n.faction) {
      const leads = state.world.factions[n.faction]?.leader === n.id;
      out.push(edge(leads ? 'leads' : 'member_of', n.id, n.faction, n.loyalty, n.loyalty / 100));
    }
    out.push(edge('lives_in', n.id, n.location, 1, 1));
  }
  return out;
}

/** The caste spine: each Color serves the one listed above it in COLORS (Red → Obsidian → … → Silver → Gold). */
function servesEdges(): GraphEdge[] {
  return COLORS.slice(1).map((lower, i) => {
    const upper = COLORS[i] ?? lower;
    return edge('serves', colorNodeId(lower), colorNodeId(upper), 1, 1);
  });
}

const EDGE_BUILDERS: Record<EdgeType, (state: GameState) => GraphEdge[]> = {
  relation: relationEdges,
  controls: controlsEdges,
  at_war: atWarEdges,
  he3_flow: he3Edges,
  member_of: (s) => npcEdges(s).filter((e) => e.type === 'member_of'),
  leads: (s) => npcEdges(s).filter((e) => e.type === 'leads'),
  lives_in: (s) => npcEdges(s).filter((e) => e.type === 'lives_in'),
  serves: servesEdges,
};

export function buildGraph(state: GameState, filters: GraphFilters): Graph {
  const want = new Set(filters.nodeTypes);
  const nodes: GraphNode[] = [
    ...(want.has('color') ? colorNodes(state) : []),
    ...(want.has('faction') ? factions(state).map(factionNode) : []),
    ...(want.has('location') ? locationNodes(state) : []),
    ...(want.has('npc') ? npcNodes(state) : []),
  ].sort(byId);

  const present = new Set<string>(nodes.map((n) => n.id));
  const edgeTypes = [...new Set(filters.edgeTypes)];
  const edges = edgeTypes
    .flatMap((t) => EDGE_BUILDERS[t](state))
    .filter((e) => present.has(e.source) && present.has(e.target))
    .sort(byId);

  return { nodes, edges };
}

function diffById<T extends { id: string }>(prev: readonly T[], next: readonly T[]) {
  const before = new Map(prev.map((x) => [x.id, x]));
  const after = new Map(next.map((x) => [x.id, x]));
  const added = next.filter((x) => !before.has(x.id)).map((x) => x.id);
  const removed = prev.filter((x) => !after.has(x.id)).map((x) => x.id);
  const changed = next
    .filter((x) => {
      const old = before.get(x.id);
      return old !== undefined && !shallowEqual(old, x);
    })
    .map((x) => x.id);
  const sort = (ids: string[]) => ids.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  return { added: sort(added), removed: sort(removed), changed: sort(changed) };
}

function shallowEqual(a: object, b: object): boolean {
  const ka = Object.keys(a);
  if (ka.length !== Object.keys(b).length) return false;
  const ra = a as Record<string, unknown>;
  const rb = b as Record<string, unknown>;
  return ka.every((k) => Object.is(ra[k], rb[k]));
}

/** Ids that were added, removed or changed between two graphs, so the view can patch Cytoscape without re-layout. */
export function diffGraph(prev: Graph, next: Graph): GraphDiff {
  const n = diffById(prev.nodes, next.nodes);
  const e = diffById(prev.edges, next.edges);
  return {
    addedNodes: n.added,
    removedNodes: n.removed,
    changedNodes: n.changed,
    addedEdges: e.added,
    removedEdges: e.removed,
    changedEdges: e.changed,
  };
}
