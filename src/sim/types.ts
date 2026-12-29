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
  /** A disputed succession under way (Phase 6): the house takes no action until it ends. Unset means none. */
  dispute?: Dispute;
  /** Its head is a regent, holding the seat until the heir comes of age. Unset means the head rules by right. */
  regency?: Regency;
}

export interface Regency {
  /** The child the seat is held for. */
  heir: NpcId;
  since: number;
  /** The regency event. */
  event: EventId;
}

/** A rival's claim against the head who just inherited: it ends DISPUTE_SEASONS after `since`. */
export interface Dispute {
  claimant: NpcId;
  since: number;
  /** The succession_disputed event. */
  event: EventId;
  /** The claimant is the heir a regent wouldn't yield to: the edge in the final roll is theirs. */
  rightful?: true;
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
  /** They pass for somebody else, under the name in `name`. The rest of the record stays true (src/sim/events/mask.ts). */
  mask?: Mask;
}

/** What somebody who passes shows the world, and which parts of their record nobody can see. */
export interface Mask {
  /** The Color they pass as. */
  color: Color;
  hiddenTags: string[];
  hiddenFaction: FacId;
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
  /** The lanes between places: war campaigns march along them, He-3 ships along them (Phase 6). Left out: none. */
  lanes?: Lane[];
  /** What canon mode pushes toward (docs/CANON_MODE.md). Only newGame({ canon: true }) uses it. */
  canon?: CanonBook;
}

// ---- Canon mode (docs/CANON_MODE.md): content, copied into the state of a world that follows the books. Plain JSON. ----

export interface CanonBook {
  beats: CanonBeat[];
  /** The last turn each character is needed alive: until it is over, the world's chances of killing them are cut. */
  shields: Partial<Record<NpcId, number>>;
}

/** Something that happens in the books, and how the world is pushed toward it. */
export interface CanonBeat {
  /** Also its tag: the events that carry it out are tagged 'canon' and 'canon:<id>'. */
  id: string;
  title: string;
  /** The window, in turns, both ends included. */
  from: number;
  until: number;
  /**
   * In a game this beat needs people who are in the player's class at the Institute, which graduates later than the
   * books have it. It waits for that: the window is then these seasons, counted from the start of Act 3.
   */
  afterClass?: [from: number, until: number];
  /** The chance that it comes by the end of a window in which it stays possible. */
  chance: number;
  /** Beats that must have come first, by a push or by themselves. In a game, those the story owns don't count. */
  after?: string[];
  /** What the world must still allow; all of them. */
  needs: CanonNeed[];
  /** Runs in a game too: in anyone's, or in one player's only. Left out: the player's own story covers it, or takes its place. */
  inGame?: true | InOneGame;
  does: CanonDeed[];
  /** What the chronicle says of it, besides the events its deeds write. A beat with no line has at least one of those. */
  line?: { type: WorldEventType; text: string; refs: EntityId[] };
  /** Earlier events that led to it, looked up in the cause index; those of the beats in `after` are added. */
  causes?: { entity: EntityId; type: WorldEventType }[];
  /**
   * How it looks when the world gets there by itself: an event like each of these. Left out: it can't. `since` leaves
   * out anything earlier; `by` is who did it (an event's first ref), for events that name both sides.
   */
  alike?: { type: WorldEventType; refs: EntityId[]; since?: number; by?: EntityId }[];
  /** Choices of the houses that lead there: they score higher from `steerFrom` (default `from`) until it comes. */
  steer?: { fac: FacId; action: FactionAction; target?: EntityId }[];
  steerFrom?: number;
}

/** A beat that runs in the game of one player only, and what is different about it there. */
export interface InOneGame {
  playing: NpcId;
  /** It is due every season once this flag is set, whatever the beat's window; until then the story covers it. */
  flag?: string;
  /** If this beat came later than its own window, the window of the one that trails it opens the season after, as long as ever. */
  trails?: string;
  /** These replace the beat's own. */
  chance?: number;
  needs?: CanonNeed[];
  does?: CanonDeed[];
  line?: NonNullable<CanonBeat['line']>;
  /** What the player hasn't found out yet (mask.ts): that these events are this beat, or with 'unheard' the events too. */
  secret?: 'beat' | 'unheard';
}

export type CanonNeed =
  | { k: 'alive'; npc: NpcId }
  | { k: 'anyAlive'; npcs: NpcId[] }
  | { k: 'dead'; npc: NpcId }
  /** It hasn't fallen, and somebody living leads it. */
  | { k: 'standing'; fac: FacId }
  | { k: 'member'; npc: NpcId; fac: FacId }
  | { k: 'leads'; npc: NpcId; fac: FacId }
  /** It holds this place, or any place at all. */
  | { k: 'holds'; fac: FacId; loc?: LocId }
  | { k: 'atWar'; a: FacId; b: FacId }
  | { k: 'tagged'; npc: NpcId; tag: string }
  /** The game is in this act. */
  | { k: 'act'; is: Act };

export type CanonDeed = CanonAct | CanonShift;

/** A deed that writes its own event. */
export type CanonAct =
  /** Skipped if they are already dead. A head's seat passes at the end of the season, as after any death. */
  | { k: 'kill'; npc: NpcId; text: string; at?: LocId }
  /** `a` attacks `b`, where it would choose to by itself, or `b` attacks `a` if it can't. Skipped if already at war. */
  | { k: 'war'; a: FacId; b: FacId; text?: string }
  /** Seats them at the head of `fac`; `text` ends without its full stop. */
  | { k: 'seat'; npc: NpcId; fac: FacId; text: string }
  /** Starts Act 4's rising, with no player in it. */
  | { k: 'rising' };

/** A deed that only moves numbers, written as deltas on the beat's first event. */
export type CanonShift =
  | { k: 'loc'; loc: LocId; field: 'unrest' | 'oppression' | 'resentment'; d: number }
  | { k: 'cells'; loc: LocId; d: number }
  | { k: 'relation'; a: FacId; b: FacId; d: number }
  | { k: 'reserve'; fac: FacId; d: number }
  | { k: 'npc'; npc: NpcId; faction?: FacId | null; location?: LocId; tags?: string[] };

/** A way between two places, both directions: Mars's surface roads, the orbit lift to Phobos, the deep lanes. */
export interface Lane {
  a: LocId;
  b: LocId;
  kind: 'surface' | 'orbit' | 'deep';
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
  // war campaigns (Phase 6): a war that took its target marches on along a lane to the defender's next place
  | 'campaign_advance'
  // trade routes (Phase 6): a He-3 route from a mine to the hub is cut, or runs again
  | 'route_cut'
  | 'route_restored'
  // npcs
  | 'npc_death'
  | 'birth'
  | 'succession'
  // disputed successions (Phase 6): a rival contests the heir, and later wins the seat or is driven out
  | 'succession_disputed'
  | 'dispute_ended'
  // regencies (Phase 6): a seat held for a child; regency_ended only when the last heir is gone, else a succession
  | 'regency'
  | 'regency_ended'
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
  /**
   * Set once a war has taken its first target and marched on (Phase 6, ticket 8.1): the places it has taken in order,
   * the turn of the last advance (war weariness counts from it) and that campaign_advance event. Unset in older saves.
   */
  campaign?: { taken: LocId[]; since: number; advance: EventId };
}

export type FactionAction =
  | 'invest'
  | 'ally'
  | 'scheme'
  | 'attack'
  | 'petition'
  | 'crackdown'
  // a house closes a place it holds to a rival's He-3 (Phase 6, ticket 8.2)
  | 'blockade'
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
  /**
   * Trade routes (Phase 6): He-3 lost on the roads this season (detours and cut routes, before the hub's disruption)
   * and the tolls paid to the houses it passed through. Unset when no mine has a lane route to the hub.
   */
  lostOnRoute?: number;
  tolls?: number;
}

/** How a mine's He-3 reaches the hub this season (ARCHITECTURE.md §7.1, trade routes). */
export type RouteStatus = 'open' | 'detour' | 'cut';

/** A mine's He-3 route to the shipping hub (world.routes). */
export interface RouteState {
  /** The places in order, mine first and hub last: the way taken (the usual way when cut). */
  path: LocId[];
  status: RouteStatus;
  /** The turn the route took this status. */
  since: number;
  /** Places on the usual way that are blocked now, sorted by id ([] when open). */
  blocked: LocId[];
  /** The route_cut event of the cut in force, while status is 'cut'. */
  cutEvent?: EventId;
}

/** A house's blockade: `at` (a place it holds) is closed to `against`'s He-3 until turn `until` (exclusive). */
export interface Blockade {
  by: FacId;
  against: FacId;
  at: LocId;
  until: number;
  /** The route_cut the blockade wrote. */
  event: EventId;
}

/** The rising of Act 4. */
export interface Rising {
  /** The turn it began. */
  since: number;
  /** The chronicle event that began it: the cause of the Sons' first march. */
  origin: EventId;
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
  /** The lanes between places, sorted by (a, b) with a < b; unset in saves from before Phase 6 (read via lanesOf). */
  lanes?: Lane[];
  /** Sons of Ares cell strength per location, compared against the garrison for revolts. */
  sonsCells: Partial<Record<LocId, number>>;
  /** Each mine's He-3 route to the hub, by mine id; unset until the first economy tick of a world with lanes. */
  routes?: Partial<Record<LocId, RouteState>>;
  /** Blockades in force, in the order they were made; unset in saves from before Phase 6. */
  blockades?: Blockade[];
  lieRevealed: boolean;
  /**
   * Act 4's war (ticket A4.1): while set, the Sons of Ares are an army that marches, recruits and holds land. Only the
   * 'rising' effect and canon mode set it, so a free world with no player never has one.
   */
  rising?: Rising;
  /** The event that ended the rising for good, once the player has seen the war out: it can't start again. */
  peace?: EventId;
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

/** 5 is the years after the war (docs/EPILOGUE_STORY.md). */
export type Act = 1 | 2 | 3 | 4 | 5;

/** What a story flag can hold. */
export type FlagValue = boolean | number | string;

export interface Player {
  name: string;
  /**
   * The NPC the player is (Darrow), left out for an original character. The world doesn't run that NPC: no card casts
   * them, and neither age nor battle kills them. Their record stays, so the chronicle can still name them.
   */
  npc?: NpcId;
  /** What they were born: 'red', or 'gold' for the heir (docs/GOLD_STORY.md). */
  trueColor: 'red' | 'gold';
  /** The same as trueColor until a Red is Carved. */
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
  /**
   * Everyone a played card cast, sorted, so the People tab lists someone met only on a card. Optional so older saves
   * load; missing means no one yet.
   */
  met?: NpcId[];
}

/** A place as the player left it: a copy of the location and that season's He-3 ledger. */
export interface LeftPlace {
  turn: number;
  place: Location;
  ledger: SeasonLedger;
}

/**
 * Who the player starts as, given to newGame: an original Red, or an existing NPC (Darrow) named by `npc`.
 */
export interface PlayerDef {
  /** Default 'red'. */
  born?: 'red' | 'gold';
  /** People who exist only in this player's game, the player's own record (`npc`) among them (GOLD_STORY.md). */
  household?: Household;
  /** Play this NPC: the player takes their name and starts where they live. */
  npc?: NpcId;
  /** Tags added to NPCs in this player's game only: who their family is, and which role each one plays in the cards. */
  kin?: Partial<Record<NpcId, readonly string[]>>;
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

/** The player's own house: people added at world creation for this player only, so no other world changes. */
export interface Household {
  /** The seed picks the family name from these; none may be a name the world already uses. */
  names: readonly string[];
  people: readonly HouseholdPerson[];
}

/** Named by the seed: from their Color's table, with the house's name if they are `blood`. */
export interface HouseholdPerson extends Omit<NpcDef, 'name'> {
  blood: boolean;
  /** Names to pick from instead of their Color's own. */
  given?: readonly string[];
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
  /** The place the card is about, picked from the map when it was drawn (EventDef.place). Unset for most cards. */
  place?: LocId;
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
  /** The wording shown each time, in order: 0 is `text`, n is variant n. Only for cards with variants. */
  words?: number[];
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
  /** How the war ended for the player (the 'settle' effect), kept while the years after it are played. */
  ending?: { status: EndStatus; text: string };
  /** Set in canon mode only: the beats this world is pushed toward. */
  canon?: CanonBook;
}
