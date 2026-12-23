// State types (ARCHITECTURE.md §4): the world, and the game layer on top of it (player, pending card, story memory).
// The event content schema is in events/dsl.ts.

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
  /** What this NPC remembers the player did, oldest first (ticket 7.1); game layer only. Unset means nothing. */
  memories?: Memory[];
}

/** The kinds of thing an NPC remembers of the player. */
export type MemoryKind = 'saved' | 'betrayed' | 'spared' | 'wronged' | 'owed' | 'witnessed';

/** One thing an NPC remembers: what kind, when, from which card, and a note in the player's words. */
export interface Memory {
  kind: MemoryKind;
  turn: number;
  /** The EventDef id of the card that made the memory. */
  event: string;
  /** Second person, past tense, no sentence case or full stop: "you pulled her from the cave-in". */
  note: string;
}

// ---- Content definitions: what src/content provides to newGame({ seed, content }). ----

export type FactionDef = Omit<Faction, 'alive'>;

/** Runtime-only fields (alive, opinionOfPlayer, knowsSecret) are filled in by worldgen. */
export type NpcDef = Omit<Npc, 'alive' | 'opinionOfPlayer' | 'knowsSecret' | 'memories'>;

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
  | 'intervention'
  // game layer: a line of the player's own story, or a change the player made to the world
  | 'story'
  // game layer: exposure crossed SUSPICION_EXPOSURE while the player passes (ticket 5.1)
  | 'suspicion';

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

// ---- Game layer (ARCHITECTURE.md §4, §8, §9). Empty in world-only mode. ----

export const STAT_KEYS = ['might', 'cunning', 'bearing', 'lore'] as const;
export type StatKey = (typeof STAT_KEYS)[number];

/** The meters that end the game at 0 (health, morale) or at 100 (exposure). */
/** 'command' (Act 3): forces loyal to the player personally, 0..100; read as 0 while unset (Player.command). */
export type PlayerMeter = 'health' | 'morale' | 'exposure' | 'command';

/** How a game ended. 'quiet' is the player turning away from the fight to live out their life: an ending, not a defeat. */
export type EndStatus = 'dead' | 'exposed' | 'broken' | 'quiet' | 'won';
export type GameStatus = 'playing' | EndStatus;

export type Act = 1 | 2 | 3;

/** What a story flag can hold. */
export type FlagValue = boolean | number | string;

export interface Player {
  name: string;
  trueColor: 'red';
  /** 'red' until the Carving. */
  presentedColor: Color;
  /** 1..10 each. */
  stats: Record<StatKey, number>;
  /** 0..100 each. */
  health: number;
  morale: number;
  exposure: number;
  location: LocId;
  /** -100..100 per faction; a faction with no entry counts as 0. */
  reputation: Partial<Record<FacId, number>>;
  /**
   * Places the player has left, each as it was that season (oldest first), for the World tab's "Where you've been".
   * Optional so saves from before ticket 5.6 load unchanged: missing means nowhere yet.
   */
  left?: LeftPlace[];
  /** Act 3's command meter, 0..100. Optional so older saves load; missing means 0 (ticket 6.1). */
  command?: number;
}

/** A place as the player left it: a copy of the location and that season's He-3 ledger. */
export interface LeftPlace {
  turn: number;
  place: Location;
  ledger: SeasonLedger;
}

/**
 * Who the player starts as, given to newGame. Today always an original Red; playing as an existing NPC (Darrow) is a
 * planned later option.
 */
export interface PlayerDef {
  /** Drawn from the Red names as "<given> of <place>" when left out. */
  name?: string;
  location: LocId;
  /** STAT_MIN..STAT_MAX each. */
  stats: Record<StatKey, number>;
  health: number;
  morale: number;
  reputation?: Partial<Record<FacId, number>>;
  /** Starting opinions of the player (OPINION_MIN..OPINION_MAX), e.g. their own family's. Every other NPC starts at 0. */
  opinions?: Partial<Record<NpcId, number>>;
}

/** The event card waiting for the player's choice. Its text and choices are looked up by id in the event registry. */
export interface PendingEvent {
  /** An EventDef id, e.g. 'a1.mine.cave_in'. */
  event: string;
  /** Who plays each role in it, bound when the card was drawn (events/cast.ts). */
  cast: Record<string, NpcId>;
  /** The turn it was drawn. */
  turn: number;
  /**
   * The chronicle events that made it eligible: what its top-level `happened` conditions matched ([] for most cards).
   * Chronicle lines the card writes cite them, so a world reaction links back to the world.
   */
  causes: EventId[];
}

/**
 * What the last resolved card did, rendered for the UI: kept in the state (not returned beside it) so the state stays
 * the only output of advance(), plain JSON, and a reloaded save can still show the last result.
 */
export interface CardResult {
  /** The EventDef id of the card that was resolved. */
  event: string;
  /** The index of the choice taken. */
  choice: number;
  /** The turn it was resolved. */
  turn: number;
  /** The choice's resultText (if any), then each roll's pass or fail text in the order they happened. */
  texts: string[];
  /** An `end` effect's text, if the card ended the game that way. */
  endText: string | null;
}

export interface EventRecord {
  lastFired: number;
  count: number;
}

export interface GameState {
  /** Save schema version. */
  version: number;
  seed: number;
  /** 1 turn = 1 season; turn 0 is spring of startYear. */
  turn: number;
  startYear: number;
  act: Act;
  status: GameStatus;
  world: World;
  npcs: Record<NpcId, Npc>;
  /** Name tables from the content, for children born during the run. */
  names: Partial<Record<Color, NameTable>>;
  chronicle: WorldEvent[];
  causeIndex: CauseIndex;
  /** Next event sequence number, for stable ids. */
  nextEventSeq: number;
  /** null in world-only mode. */
  player: Player | null;
  pending: PendingEvent | null;
  /** Cards drawn so far this season, 0..CARDS_PER_SEASON_MAX; a chained card doesn't count (it's the same scene). */
  seasonCards: number;
  /** The last resolved card's rendered texts; null before the first choice and in world-only mode. */
  lastResult: CardResult | null;
  /** Keyed by EventDef id; a card counts as fired when it is drawn. */
  eventHistory: Record<string, EventRecord>;
  /** Story memory, e.g. 'a1.beat2': true. */
  flags: Record<string, FlagValue>;
}
