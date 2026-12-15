// Entity types for the world (ARCHITECTURE.md §4). GameState, RNG and the game layer arrive in ticket 1.2.

export const COLORS = [
  'gold', 'silver', 'white', 'copper', 'blue', 'yellow', 'green',
  'violet', 'orange', 'gray', 'brown', 'pink', 'obsidian', 'red',
] as const;
export type Color = (typeof COLORS)[number];

export const TEMPERAMENTS = ['martial', 'mercantile', 'pious', 'cunning'] as const;
export type Temperament = (typeof TEMPERAMENTS)[number];

export const TRAITS = [
  'brave', 'proud', 'gifted', 'idealistic', 'defiant', 'bitter', 'loyal', 'stoic', 'cheerful',
  'greedy', 'petty', 'cruel', 'patient', 'cunning', 'ruthless', 'zealous', 'brilliant', 'mercenary',
  'kind', 'refined', 'irreverent', 'feral', 'cold', 'curious', 'lethal', 'honorable', 'weary',
  'sociopathic', 'clever', 'compassionate', 'vengeful', 'brutal', 'charming', 'gentle', 'jovial',
  'huge', 'fierce', 'poetic', 'reckless', 'pragmatic', 'devout', 'ambitious', 'timid',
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
  /** Total strength: Σ garrisons of controlled locations + reserve. */
  military: number;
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

/** `military` is derived at worldgen as reserve + Σ garrisons, so content gives only the reserve. */
export type FactionDef = Omit<Faction, 'military' | 'alive'> & { reserve: number };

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
}

export interface WorldContent {
  startYear: number;
  /** He-3 demanded per season by the Sovereign. */
  quota: number;
  factions: FactionDef[];
  locations: Location[];
  relations: RelationDef[];
  npcs: NpcDef[];
  names: Partial<Record<Color, NameTable>>;
  fillers: FillerSpec[];
}
