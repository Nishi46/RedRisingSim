// World state types (ARCHITECTURE.md §4). The game layer (player, pending events, flags) arrives in Phase 3.

export const COLORS = [
  'gold',
  'silver',
  'white',
  'copper',
  'blue',
  'yellow',
  'green',
  'violet',
  'orange',
  'gray',
  'brown',
  'pink',
  'obsidian',
  'red',
] as const;
export type Color = (typeof COLORS)[number];

export const TEMPERAMENTS = ['martial', 'mercantile', 'pious', 'cunning'] as const;
export type Temperament = (typeof TEMPERAMENTS)[number];

export const TRAITS = [
  'brave',
  'proud',
  'gifted',
  'idealistic',
  'defiant',
  'bitter',
  'loyal',
  'stoic',
  'cheerful',
  'greedy',
  'petty',
  'cruel',
  'patient',
  'cunning',
  'ruthless',
  'zealous',
  'brilliant',
  'mercenary',
  'kind',
  'refined',
  'irreverent',
  'feral',
  'cold',
  'curious',
  'lethal',
  'honorable',
  'weary',
  'sociopathic',
  'clever',
  'compassionate',
  'vengeful',
  'brutal',
  'charming',
  'gentle',
  'jovial',
  'huge',
  'fierce',
  'poetic',
  'reckless',
  'pragmatic',
  'devout',
  'ambitious',
  'timid',
] as const;
export type Trait = (typeof TRAITS)[number];

export type NpcId = `npc_${string}`;
export type FacId = `fac_${string}`;
export type LocId = `loc_${string}`;
export type EntityId = NpcId | FacId | LocId;

export type FactionKind = 'throne' | 'house' | 'rebellion';

export interface Location {
  id: LocId;
  name: string;
  controller: FacId;
  /** Who held it when the story began: their birthright, whoever holds it now. */
  homeOf: FacId;
  /** Thousands of people, by Color. */
  population: Partial<Record<Color, number>>;
  /** 0..100: visible anger. */
  unrest: number;
  /** 0..100: enforcement level. */
  oppression: number;
  /** 0..100: hidden; builds under oppression and raises unrest's floor. */
  resentment: number;
  /** He-3 per season; 0 for non-mining locations. */
  he3Output: number;
  /** Military strength stationed here; counts toward the controller's military. */
  garrison: number;
}

export interface Faction {
  id: FacId;
  name: string;
  kind: FactionKind;
  temperament: Temperament;
  /** 0..100: political standing. */
  power: number;
  /** Unbounded, ≥ 0. */
  wealth: number;
  /** Mobile strength (field armies, fleets). Total military = reserve + Σ garrisons it controls: see militaryOf(). */
  reserve: number;
  leader: NpcId;
  alive: boolean;
}

export interface Npc {
  id: NpcId;
  name: string;
  color: Color;
  age: number;
  alive: boolean;
  faction: FacId | null;
  location: LocId;
  traits: Trait[];
  /** 0..100 */
  loyalty: number;
  /** 0..100 */
  ambition: number;
  /** -100..100; game layer only. */
  opinionOfPlayer: number;
  /** Knows the player is Red-born; game layer only. */
  knowsSecret: boolean;
  /** e.g. 'family', 'sons-cell', 'secret-member', '542nd-class'. */
  tags: string[];
}

// ---- Content definitions: what src/content provides to newGame({ seed, content }). ----

export type FactionDef = Omit<Faction, 'alive'>;

/** Runtime-only fields (alive, opinionOfPlayer, knowsSecret) are filled in by worldgen. */
export type NpcDef = Omit<Npc, 'alive' | 'opinionOfPlayer' | 'knowsSecret'>;

/** One entry per unordered faction pair; relations are symmetric, -100..100. */
export interface RelationDef {
  a: FacId;
  b: FacId;
  value: number;
}

export interface NameTable {
  given: string[];
  /** Name particle between given and family name, e.g. 'au' for Gold, 'ti' for Gray. */
  particle?: string;
  /** Gold/Silver/Copper/Blue family names; omitted for Colors without family names. */
  family?: string[];
}

/** A group of generated NPCs that worldgen creates from the name tables (ticket 1.3). */
export interface FillerSpec {
  id: string;
  color: Color;
  count: number;
  location: LocId;
  faction: FacId | null;
  ageRange: [min: number, max: number];
  tags: string[];
  /** A fixed family name for a house's kin ("au Raa"); otherwise one is drawn from the Color's table. */
  family?: string;
}

/** What content says about a place; its first controller becomes `homeOf`. */
export type LocationDef = Omit<Location, 'homeOf'>;

export interface WorldContent {
  startYear: number;
  /** He-3 demanded per season by the Sovereign. */
  quota: number;
  factions: FactionDef[];
  locations: LocationDef[];
  relations: RelationDef[];
  npcs: NpcDef[];
  names: Partial<Record<Color, NameTable>>;
  fillers: FillerSpec[];
  /** Starting Sons of Ares cell strength per location. */
  sonsCells: Partial<Record<LocId, number>>;
}

// ---- Runtime state ----

export type EventId = `we_${string}`;
export type ConflictId = `cfl_${string}`;

export type WorldEventType =
  // economy
  | 'quota_shortfall'
  | 'quota_raised'
  | 'quota_lowered'
  // society
  | 'crackdown'
  | 'riot'
  | 'revolt'
  // faction AI
  | 'invest'
  | 'alliance'
  | 'scheme'
  | 'scheme_exposed'
  | 'petition'
  | 'arbitration'
  | 'house_punished'
  | 'knights_sent'
  | 'recruit'
  | 'sabotage'
  | 'infiltrate'
  | 'lie_revealed'
  // war
  | 'war_declared'
  | 'battle'
  | 'control_change'
  | 'peace'
  | 'house_fall'
  // npcs
  | 'npc_death'
  | 'birth'
  | 'succession'
  // viewer (Phase 2)
  | 'intervention';

/** A number that changed, recorded on the event that changed it. */
export interface Delta {
  entity: EntityId;
  field: string;
  from: number;
  to: number;
}

/** A notable change in world history (ARCHITECTURE.md §4, §7.6). */
export interface WorldEvent {
  id: EventId;
  turn: number;
  type: WorldEventType;
  scope: 'world' | 'player';
  /** "House Bellona seized Yorkton" */
  text: string;
  /** Every entity involved: these highlight in the graph. */
  refs: EntityId[];
  /** Ids of earlier events that led to this one. */
  causes: EventId[];
  deltas: Delta[];
  tags: string[];
}

export interface Conflict {
  id: ConflictId;
  kind: 'war' | 'revolt';
  attacker: FacId;
  defender: FacId;
  /** The location being fought over. */
  target: LocId;
  startedTurn: number;
  /** Consecutive battles the defender has lost; at CAPTURE_STREAK the target changes hands. */
  defenderLossStreak: number;
  /** The war_declared or revolt event that started it. */
  origin: EventId;
}

export type FactionAction =
  | 'invest'
  | 'ally'
  | 'scheme'
  | 'attack'
  | 'petition'
  | 'crackdown'
  // the Sovereign
  | 'raiseQuota'
  | 'arbitrate'
  | 'punishHouse'
  | 'sendKnights'
  | 'grantLand'
  // the Sons of Ares
  | 'recruit'
  | 'sabotage'
  | 'riot'
  | 'reveal'
  | 'idle';

export interface ScoredOption {
  action: FactionAction;
  target: EntityId | null;
  utility: number;
}

/** Why a faction did what it did this season: the Inspector's "AI reasoning" (ARCHITECTURE.md §7.6). */
export interface FactionDecision {
  turn: number;
  chosen: ScoredOption;
  /** The best alternatives, highest first (up to 3, excluding the chosen one). */
  alternatives: ScoredOption[];
  /** The inputs that drove the winning utility, e.g. { relation: -72, militaryRatio: 1.4 }. */
  inputs: Record<string, number>;
  /** The event the action produced, if any. */
  event: EventId | null;
}

/** Last season's He-3 accounting, kept for society (quota pressure) and the viewer's dashboards. */
export interface SeasonLedger {
  quota: number;
  produced: number;
  shipped: number;
  shortfall: number;
}

export interface World {
  /** He-3 demanded per season by the Sovereign. */
  quota: number;
  /** Yearly reckonings in a row that the quota has been missed. */
  yearsShort: number;
  locations: Record<LocId, Location>;
  factions: Record<FacId, Faction>;
  /** Symmetric, -100..100; relations[a][b] === relations[b][a]; no self entries. */
  relations: Record<FacId, Record<FacId, number>>;
  conflicts: Conflict[];
  /** 0..1 per location: how much shipping through it is disrupted (war, sabotage). Decays each season. */
  disruption: Partial<Record<LocId, number>>;
  /** Sons of Ares cell strength per location, compared against the garrison for revolts. */
  sonsCells: Partial<Record<LocId, number>>;
  lieRevealed: boolean;
  ledger: SeasonLedger;
  /** Each faction's latest decision. */
  decisions: Partial<Record<FacId, FactionDecision>>;
}

/** Where to find the latest event of each type per entity, for linking causes (ARCHITECTURE.md §7.6). */
export type CauseIndex = Partial<Record<EntityId, Partial<Record<WorldEventType, { id: EventId; turn: number }>>>>;

/**
 * A sandbox "what if" applied at the start of a season (ARCHITECTURE.md §10.2). It is part of the input, so the same
 * seed plus the same interventions always gives the same history. Each one is recorded as a root `intervention` event.
 */
export type Intervention =
  | { kind: 'setQuota'; quota: number }
  | { kind: 'killNpc'; npc: NpcId }
  | { kind: 'forceWar'; attacker: FacId; defender: FacId; target: LocId }
  | { kind: 'setTemperament'; faction: FacId; temperament: Temperament }
  | { kind: 'setOppression'; location: LocId; oppression: number };

/** An intervention scheduled for the start of season `turn`. */
export interface ScheduledIntervention {
  turn: number;
  action: Intervention;
}

export interface GameState {
  /** Save schema version. */
  version: number;
  seed: number;
  /** 1 turn = 1 season; turn 0 is spring of startYear. */
  turn: number;
  startYear: number;
  world: World;
  npcs: Record<NpcId, Npc>;
  /** Name tables from the content, for children born during the run. */
  names: Partial<Record<Color, NameTable>>;
  chronicle: WorldEvent[];
  causeIndex: CauseIndex;
  /** Next event sequence number, for stable ids. */
  nextEventSeq: number;
}
