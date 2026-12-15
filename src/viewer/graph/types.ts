// The world as a graph (ARCHITECTURE.md §10.1): plain data the Cytoscape view consumes directly.
// Node ids reuse engine ids (fac_*, loc_*, npc_*) and `color_<name>` for Colors, so selection and chronicle refs
// map straight onto nodes.

import type { Color, ConflictId, FacId, FactionKind, LocId, Temperament } from '../../sim';

export type NodeType = 'color' | 'faction' | 'location' | 'npc';

export type EdgeType = 'relation' | 'controls' | 'at_war' | 'he3_flow' | 'member_of' | 'leads' | 'lives_in' | 'serves';

export const NODE_TYPES: readonly NodeType[] = ['color', 'faction', 'location', 'npc'];

export const EDGE_TYPES: readonly EdgeType[] = [
  'relation',
  'controls',
  'at_war',
  'he3_flow',
  'member_of',
  'leads',
  'lives_in',
  'serves',
];

export interface GraphFilters {
  nodeTypes: readonly NodeType[];
  edgeTypes: readonly EdgeType[];
}

/** Everything shown. */
export const ALL_FILTERS: GraphFilters = { nodeTypes: NODE_TYPES, edgeTypes: EDGE_TYPES };

/** The viewer's starting view: NPCs are hidden by default (§10.1), so their edges are too. */
export const DEFAULT_FILTERS: GraphFilters = {
  nodeTypes: ['color', 'faction', 'location'],
  edgeTypes: EDGE_TYPES,
};

/** `color_<name>`: the node id of a Color. */
export type ColorNodeId = `color_${Color}`;

export type ColorTier = 'high' | 'mid' | 'low';

interface NodeBase {
  label: string;
  /** Normalised 0..1 magnitude; the UI maps it to pixels. */
  size: number;
}

export interface ColorNode extends NodeBase {
  id: ColorNodeId;
  type: 'color';
  color: Color;
  /** 0 = Gold (top) … 13 = Red (bottom), the order COLORS lists them. */
  rank: number;
  tier: ColorTier;
  /** Thousands, summed over every location. */
  population: number;
}

export interface FactionNode extends NodeBase {
  id: FacId;
  type: 'faction';
  kind: FactionKind;
  temperament: Temperament;
  /** Fallen factions stay as nodes (drawn faded). */
  alive: boolean;
  /** 0..100 */
  power: number;
  wealth: number;
}

export interface LocationNode extends NodeBase {
  id: LocId;
  type: 'location';
  controller: FacId;
  /** 0..100 */
  unrest: number;
  /** Thousands, all Colors. */
  population: number;
  he3Output: number;
}

export interface NpcNode extends NodeBase {
  id: `npc_${string}`;
  type: 'npc';
  color: Color;
  faction: FacId | null;
  location: LocId;
}

export type GraphNode = ColorNode | FactionNode | LocationNode | NpcNode;

export interface GraphEdge {
  /** Stable and deterministic, e.g. `relation:fac_a:fac_b` (endpoints sorted for undirected types). */
  id: string;
  type: EdgeType;
  source: string;
  target: string;
  /** 0..1, for width. */
  weight: number;
  /** The raw quantity: relation −100..100, He-3 volume, loyalty, garrison, loss streak … (see buildGraph). */
  value: number;
  /** The conflict behind an at_war edge (look up kind/target in state); null for every other type. */
  conflict: ConflictId | null;
}

export interface Graph {
  /** Sorted by id. */
  nodes: readonly GraphNode[];
  /** Sorted by id. */
  edges: readonly GraphEdge[];
}

/** What changed between two graphs, as sorted id lists. */
export interface GraphDiff {
  addedNodes: string[];
  removedNodes: string[];
  changedNodes: string[];
  addedEdges: string[];
  removedEdges: string[];
  changedEdges: string[];
}
