// Derived views for the game UI (ARCHITECTURE.md §10b): pure functions of GameState, so components never compute game
// logic. Fog of war is a selector, not separate state: the player sees exact numbers only where they are, and rumour
// words everywhere else. Every word the UI shows about the world (an unrest band, an opinion word) is decided here.
//
// CONTRACT for Phase 4 (tickets 4.2–4.4). The types are fixed; ticket 4.2 implements the functions. Change a type only
// together with every component that reads it.

import { playerClanTag } from './events/clan';
import {
  ACT_PLACES,
  ACT_STARTED_FLAG,
  actStartedFlag,
  ENDING_FLAG,
  PATRON_FLAG,
  TREASON_FLAG,
  TRUST_FLAG,
  CLAN_TAG,
  CLANS,
  DARROW_NPC,
  DEATH_WORDS,
  EO_LIVES_FLAG,
  EO_NPC,
  EO_SILENCED_FLAG,
  FATE_FLAG,
  beatFlag,
  BUILT_FLAG,
  DOOR_FLAG,
  DOOR_TAG,
  EPILOGUE_ACT,
  HOME_FLAG,
  KIN_FLAG,
  TOLD_FLAG,
  YEARS_NEWS_MAX_LINES,
  HANGED_FLAG,
  HOUSE_FLAG,
  KEEPER_SAFE_OPINION,
  MEANWHILE_MAX_LINES,
  OPINION_COLD_MAX,
  OPINION_DEVOTED_MIN,
  OPINION_HOSTILE_MAX,
  OPINION_WARM_MIN,
  PLAYER_FAMILY_TAG,
  POWER_WORDS,
  REPUTATION_DISTRUSTED_MAX,
  REPUTATION_HUNTED_MAX,
  REPUTATION_KNOWN_MIN,
  REPUTATION_TRUSTED_MIN,
  RIOT_UNREST,
  SEASONS_PER_YEAR,
  RISING_FREED_KEYS,
  RISING_FREED_OTHERS,
  ROLE_BY_TAG,
  SIDE_FLAG,
  TURNED_FLAG,
  UNREST_QUIET_BELOW,
  UNREST_UNEASY_BELOW,
  WAR_ENDING_FLAG,
  FAMILY_SPARED_FLAG,
  FAMILY_TAG_PREFIX,
  HEIR_ENDINGS,
  HEIR_ENDING_FLAG,
  type HeirEnding,
} from './constants';
import { getPending, type ChoiceView, type PendingView } from './events/advance';
import { requirePlayer, resolveLoc } from './events/conditions';
import type { ChoiceDef, Effect, LocRef, PlacePick, RisingOutcome } from './events/dsl';
import { isPassing, isUnmasked } from './events/exposure';
import { asSeen, newsHeard } from './events/mask';
import { lookupEvent, type EventRegistry } from './events/registry';
import type {
  Color,
  EventId,
  FacId,
  Faction,
  GameState,
  Lane,
  LocId,
  Location,
  Memory,
  MemoryKind,
  Npc,
  NpcId,
  Player,
  SeasonLedger,
  StatKey,
  World,
  WorldEvent,
  WorldEventType,
} from './types';
import { seasonLabel, sortedIds } from './world/helpers';
import { lanesOf } from './world/lanes';
import { heldPlaces, inTheatre, marchTargets, threatenedPlaces } from './world/rising';

/**
 * How a place feels from far off, from its unrest: 0–24 quiet, 25–49 uneasy, 50 to below RIOT_UNREST restless, else
 * rioting (cut-offs UNREST_QUIET_BELOW, UNREST_UNEASY_BELOW); an active revolt there is 'in revolt'.
 */
export type UnrestBand = 'quiet' | 'uneasy' | 'restless' | 'rioting' | 'in revolt';

/** An NPC's opinion of the player as a word: ≥ 60 devoted, 20..59 warm, −19..19 neutral, −59..−20 cold, ≤ −60 hostile. */
export type OpinionWord = 'devoted' | 'warm' | 'neutral' | 'cold' | 'hostile';

/** A house's power as a rumour word. */
export type PowerWord = 'mighty' | 'strong' | 'middling' | 'weak' | 'broken';

export type SideTab = 'world' | 'houses' | 'people' | 'chronicle';

/** The Chronicle filter: the player's own story, their location, or everything they could have heard of. */
export type ChronFilter = 'yours' | 'here' | 'all';

export interface NamedRef<Id extends string = string> {
  id: Id;
  name: string;
}

/** What a faction's standard glyph needs (the viewer's banner styles). */
export interface FactionMark {
  initial: string;
  temperament: string;
  kind: string;
}

/** A place's holder, with its standard. */
export type ControllerRef = NamedRef<FacId> & { mark: FactionMark };

/** Which side of Act 4's war the player is on. */
export type WarSide = 'rising' | 'gold';
export type WarOutcome = RisingOutcome;

/** A holder on the war map. `short` is its plate's name: "Augustus", "Sovereign", "Sons of Ares". */
export type HolderRef = ControllerRef & { short: string };

export interface ReputationRow {
  faction: NamedRef<FacId>;
  /** −100..100. */
  value: number;
  /** "a name", "noticed", "trusted", "hunted"… decided by the selector. */
  word: string;
}

export interface PlayerView {
  name: string;
  trueColor: Color;
  presentedColor: Color;
  /**
   * There is a secret, and it isn't out: for a Red from the Carving on, "born Red, a secret" under presentedColor; for
   * a Gold (trueColor 'gold') from their first treason on, what they did.
   */
  passing: boolean;
  /** The side in Act 4's war; null when this game has no Act 4. Kept when it ended at the morning after. */
  side: WarSide | null;
  /** Everyone knows: the rising side, the mask taken off, or found out. For a Red in Act 4; for a Gold in any act. */
  secretOut: boolean;
  /** On the Gold side, the patron has fallen or was the Sons: "serving the Society". */
  servingFallen: boolean;
  /** The standard on the side line: the Sons', the patron's, or the throne's. Null before Act 4 and once `side` lies. */
  standard: FactionMark | null;
  /** Clan or affiliation line under the name, e.g. "Clan Omicron", or a Gold's "House Valerii"; null when none. */
  affiliation: string | null;
  location: NamedRef<LocId>;
  /** They died in the war's last battle, and the one page after it is on the screen: there is nothing to measure. */
  dead: boolean;
  /** They went where nobody knows them after the war, and no card has said where: `location` is where they left. */
  away: boolean;
  act: number;
  health: number;
  morale: number;
  /** Shown only from Act 2 (null in Act 1; for a Gold, from their first treason in any act), and only while there is a secret left to lose, or it has just been lost. */
  exposure: number | null;
  /** Act 3's command meter, 0..100; null before Act 3. */
  command: number | null;
  /** Whom the player serves from Act 3 (the flag PATRON_FLAG); null before the Oath and once the secret is out. */
  patron: Patron | null;
  /** The Sons' trust ladder in Act 3, 0..TRUST_MAX; null before the Oath. */
  sonsTrust: number | null;
  /** In Act 3, the Sons of Ares have been destroyed: there is no ladder to stand on. */
  sonsGone: boolean;
  stats: Record<StatKey, number>;
  /** Only factions with a nonzero reputation, sorted by |value| descending, then id. */
  reputation: ReputationRow[];
}

/** The place the player is at: exact numbers. */
export interface HereView {
  location: NamedRef<LocId>;
  controller: ControllerRef;
  unrest: number;
  band: UnrestBand;
  oppression: number;
  garrison: number;
  /** This season's He-3 for a mining place: the Society's ledger, as the mine hears it; null elsewhere. */
  /** `route` is set only where the player is, and only when the road to Phobos is not open (trade routes, ticket 8.2). */
  /** shipped is null before the first season, when nothing has shipped yet. */
  he3: { shipped: number | null; quota: number; short: boolean; route?: 'detour' | 'cut' } | null;
}

export interface RumourRow {
  location: NamedRef<LocId>;
  controller: ControllerRef;
  band: UnrestBand;
}

export interface VisibleWorld {
  here: HereView;
  /** Places the player has been but left, frozen as of when they left, newest first (the player's `left`). */
  been: (HereView & { asOfTurn: number })[];
  /** Every other place, sorted by location id. */
  rumours: RumourRow[];
}

export interface HouseRow {
  faction: NamedRef<FacId>;
  kind: string;
  temperament: string;
  power: PowerWord;
  /** Wars and revolts the world knows of, as short phrases: "at war with House Bellona over Olympia". */
  conflicts: string[];
  /** The player's reputation with this house; 0 when none. */
  reputation: number;
  /** The same word as PlayerView's reputation rows ('unknown' at 0). */
  reputationWord: string;
  /** Names of the places it holds, sorted. */
  holds: string[];
  /** False for a fallen house: it stays listed (struck), since the world knows of its fall. */
  alive: boolean;
  /** For the standard glyph: the house's initial and temperament (the viewer's banner styles). */
  initial: string;
}

export interface PersonRow {
  npc: NamedRef<NpcId>;
  color: Color;
  /** "your mother", "the clan's elder", "from Lambda": from tags and the cards that cast them. */
  role: string;
  group: 'family' | 'clan' | 'others';
  alive: boolean;
  /** For the dead: how and when, e.g. "hanged · Winter 738"; null while alive. */
  death: string | null;
  opinion: number;
  word: OpinionWord;
  /** What they remember you did (ticket 7.3), newest first; kept for the dead. Empty when nothing. */
  memories: PersonMemory[];
}

/** One memory as the player sees it: the note in their own words and the season it was made. */
export interface PersonMemory {
  kind: MemoryKind;
  turn: number;
  /** "Winter 738". */
  season: string;
  /** "you pulled her from the cave-in": lower case, no full stop. */
  note: string;
}

export interface ChronEntry {
  id: EventId;
  /** The viewer's tag label for this event type ("shortfall", "crackdown", "you"…). */
  tag: string;
  /** The viewer's tag class / colour family, e.g. 'he3' | 'war' | 'sons' | 'ally' | 'story' | 'neutral'. */
  tone: string;
  text: string;
}

export interface ChronSeason {
  turn: number;
  /** "Winter 738". */
  season: string;
  entries: ChronEntry[];
}

/** One group of Meanwhile: a season's news from where the player was or is, at most 4 lines. */
export interface MeanwhileGroup {
  turn: number;
  season: string;
  place: string;
  entries: ChronEntry[];
  /** How many more lines that season had, past the 4 shown. */
  more: number;
}

/** The war for Mars (Act 4): news everyone hears, so exact everywhere. It never says how strong anyone is there. */
export interface WarView {
  /** 'over': the last beat read the map. 'stopped': the game ended before it. 'peace': the years after it. */
  phase: 'on' | 'over' | 'stopped' | 'peace';
  /** The nine places, in map order. */
  places: { location: NamedRef<LocId>; holder: HolderRef; sons: boolean; fought: boolean; here: boolean }[];
  /** How many the Sons hold. */
  held: number;
  /** In map order; none, and no place `fought`, once the war is over. */
  fights: { location: NamedRef<LocId>; kind: 'war' | 'revolt'; attacker: NamedRef<FacId>; holder: NamedRef<FacId> }[];
  agea: boolean;
  phobos: boolean;
  /** Held places other than Agea and Phobos. */
  more: number;
  /** What the map gives now, or gave when it was read. */
  outcome: WarOutcome;
  /** In the years after the war: the places whose holder isn't who the peace left there, in map order. */
  sincePeace: NamedRef<LocId>[];
}

/** Who holds the place a card or a choice is about, and how the player's side would get there. */
export interface PlaceNote {
  location: NamedRef<LocId>;
  holder: HolderRef;
  fought: boolean;
  /** A neighbour held by the side that marches; null on a card, and when there is none. */
  from: { location: NamedRef<LocId>; lane: Lane['kind'] } | null;
  /** The choice's label names the place, so its note says "it". */
  named: boolean;
}

/** A choice as the game screen shows it. */
export interface CardChoice extends ChoiceView {
  /** The place the choice sends people against, in Act 4. */
  place: PlaceNote | null;
  /** "Let the story end here": it ends the game with the war still ahead. */
  endsStory: boolean;
  /** The one change of sides. */
  joinsRising: boolean;
}

/** The waiting card as the game screen shows it. */
export interface CardView extends PendingView {
  place: PlaceNote | null;
  choices: CardChoice[];
}

/** A change chip under a result: a meter, or a known person's fate. */
export type Change =
  /** The player joined the rising (at the Strike, or by changing sides), so exposure is over too. */
  | { k: 'side'; to: 'rising' }
  /** One of the nine places changed hands; the word is the player's side's. */
  | {
      k: 'place';
      location: NamedRef<LocId>;
      to: HolderRef;
      word: 'taken' | 'lost' | 'taken back' | 'changed hands';
    }
  | { k: 'meter'; meter: 'health' | 'morale' | 'exposure' | 'command'; from: number; to: number }
  | { k: 'death'; npc: NamedRef<NpcId> }
  | { k: 'opinion'; npc: NamedRef<NpcId>; from: number; to: number; word: OpinionWord }
  /** A move on Act 3's Sons' trust ladder (TRUST_FLAG), rung to rung. */
  | { k: 'trust'; from: number; to: number }
  /** A living known person remembers something new (made or replaced, ticket 7.3): the newest of the choice. */
  | { k: 'memory'; npc: NamedRef<NpcId>; kind: MemoryKind; note: string };

// ---- words ----

export function unrestBand(state: GameState, location: Location): UnrestBand {
  if (state.world.conflicts.some((c) => c.kind === 'revolt' && c.target === location.id)) return 'in revolt';
  const u = location.unrest;
  if (u < UNREST_QUIET_BELOW) return 'quiet';
  if (u < UNREST_UNEASY_BELOW) return 'uneasy';
  if (u < RIOT_UNREST) return 'restless';
  return 'rioting';
}

export function opinionWord(opinion: number): OpinionWord {
  if (opinion >= OPINION_DEVOTED_MIN) return 'devoted';
  if (opinion >= OPINION_WARM_MIN) return 'warm';
  if (opinion <= OPINION_HOSTILE_MAX) return 'hostile';
  if (opinion <= OPINION_COLD_MAX) return 'cold';
  return 'neutral';
}

export function powerWord(power: number): PowerWord {
  return POWER_WORDS.find((p) => power >= p.min)?.word ?? 'broken';
}

export function reputationWord(value: number): string {
  if (value >= REPUTATION_TRUSTED_MIN) return 'trusted';
  if (value >= REPUTATION_KNOWN_MIN) return 'a name';
  if (value > 0) return 'noticed';
  if (value <= REPUTATION_HUNTED_MAX) return 'hunted';
  if (value <= REPUTATION_DISTRUSTED_MAX) return 'distrusted';
  if (value < 0) return 'watched';
  return 'unknown';
}

/** The viewer's event tags (src/viewer/panels/chronicle/EventTag.tsx), lower-cased, with the game's tones. */
const TAGS: Record<WorldEventType, readonly [tag: string, tone: string]> = {
  quota_shortfall: ['shortfall', 'he3'],
  quota_raised: ['quota', 'he3'],
  quota_lowered: ['quota', 'he3'],
  crackdown: ['crackdown', 'neutral'],
  riot: ['riot', 'sons'],
  revolt: ['revolt', 'sons'],
  invest: ['invest', 'neutral'],
  alliance: ['alliance', 'ally'],
  scheme: ['scheme', 'neutral'],
  scheme_exposed: ['exposed', 'neutral'],
  petition: ['petition', 'neutral'],
  arbitration: ['arbitration', 'neutral'],
  house_punished: ['punished', 'neutral'],
  knights_sent: ['knights', 'neutral'],
  recruit: ['recruit', 'sons'],
  sabotage: ['sabotage', 'sons'],
  infiltrate: ['infiltrate', 'sons'],
  lie_revealed: ['lie broken', 'sons'],
  war_declared: ['war', 'war'],
  battle: ['battle', 'war'],
  control_change: ['land', 'war'],
  peace: ['peace', 'ally'],
  house_fall: ['fallen', 'war'],
  campaign_advance: ['campaign', 'war'],
  route_cut: ['route cut', 'he3'],
  route_restored: ['route open', 'he3'],
  npc_death: ['death', 'neutral'],
  birth: ['birth', 'neutral'],
  succession: ['succession', 'neutral'],
  succession_disputed: ['disputed', 'neutral'],
  dispute_ended: ['dispute', 'neutral'],
  regency: ['regent', 'neutral'],
  regency_ended: ['regent', 'neutral'],
  intervention: ['hand of fate', 'neutral'],
  story: ['you', 'story'],
  suspicion: ['suspicion', 'story'],
};

function entry(e: WorldEvent): ChronEntry {
  const [tag, tone] = TAGS[e.type];
  return { id: e.id, tag, tone, text: e.text };
}

// ---- lookups ----

function named<Id extends string>(id: Id, name: string | undefined): NamedRef<Id> {
  return { id, name: name ?? id };
}

function locRef(state: GameState, id: LocId): NamedRef<LocId> {
  return named(id, state.world.locations[id]?.name);
}

function facRef(state: GameState, id: FacId): NamedRef<FacId> {
  return named(id, state.world.factions[id]?.name);
}

function controllerRef(state: GameState, id: FacId): ControllerRef {
  const f = state.world.factions[id];
  const name = f?.name ?? id;
  return { id, name, mark: markOf(state, id) };
}

function markOf(state: GameState, id: FacId): FactionMark {
  const f = state.world.factions[id];
  return { initial: initialOf(f?.name ?? id, f?.kind), temperament: f?.temperament ?? '', kind: f?.kind ?? '' };
}

/** A faction as the war map's plate names it: no leading "The" or "House", no closing part in brackets. */
const shortName = (name: string): string => name.replace(/^(House|The)\s+/i, '').replace(/\s*\([^)]*\)$/, '');

function holderRef(state: GameState, id: FacId): HolderRef {
  const c = controllerRef(state, id);
  return { ...c, short: shortName(c.name) };
}

function newEvents(before: GameState, after: GameState): WorldEvent[] {
  return newsHeard(before, after);
}

/** Written into the player's story: a card's chronicle line, or a death or change a card caused. */
const isStoryEvent = (e: WorldEvent): boolean => e.type === 'story' || e.scope === 'player';
/** The engine's note of a number a card moved ('Unrest rose at Lykos.'): kept for the chronicle, but not a story line. */
const isBookkeeping = (e: WorldEvent): boolean => e.type === 'story' && e.deltas.length > 0;

const npcsTagged = (state: GameState, tag: string): Npc[] =>
  sortedIds(state.npcs).flatMap((id) => {
    const n = state.npcs[id];
    return n?.tags.includes(tag) ? [n] : [];
  });

const round1 = (v: number): number => Math.round(v * 10) / 10;

// ---- Act 4: sides ----

/**
 * The state as the war's last card left the screen: Act 4's, though the engine has begun Act 5. For that card's result,
 * and for the end of a game that played none of the years after: whoever died, or stopped on their first card.
 */
export const asWarsEnd = (state: GameState): GameState => (state.act === EPILOGUE_ACT ? { ...state, act: 4 } : state);

/** The state its screens go by: Act 4's again once a game has ended without any of the years after the war. */
const told = (state: GameState): GameState =>
  state.status !== 'playing' && state.flags[beatFlag(1)] !== true ? asWarsEnd(state) : state;

/** The act a save or a screen names: Act 4 for a game that ended without the years after it. */
export const actShown = (state: GameState): number => told(state).act;

/** The years after the war are being played, or were. */
const inYears = (state: GameState): boolean => told(state).act === EPILOGUE_ACT;

/** Whole years since the peace, while they are played and at their end; null in any other game. */
export function yearsAfter(state: GameState): number | null {
  if (!inYears(state)) return null;
  return Math.floor((state.turn - (actStart(state, EPILOGUE_ACT) ?? state.turn)) / SEASONS_PER_YEAR);
}

/** Beat 1's 'away', until a card moves them to a place on the map. */
const isAway = (state: GameState): boolean => {
  const since = inYears(state) && state.flags[HOME_FLAG] === 'away' ? actStart(state, EPILOGUE_ACT) : null;
  if (since === null) return false;
  // The flight to Luna is the war's last card's, in the season the first year starts in.
  const onLuna = state.flags[FATE_FLAG] === 'fled' && state.player?.location === LUNA;
  return !(state.player?.left ?? []).some((l) => l.turn > since || (l.turn === since && !onLuna));
};

/** Who held each place when the guns stopped: the holders now, with every change since taken back. */
function heldAtPeace(state: GameState): Partial<Record<LocId, FacId>> {
  const { world, chronicle } = state;
  const held: Partial<Record<LocId, FacId>> = {};
  for (const l of warPlaces(world)) held[l.id] = l.controller;
  for (let i = chronicle.length - 1; i >= 0 && chronicle[i]?.id !== world.peace; i--) {
    const e = chronicle[i];
    if (!world.peace || e?.type !== 'control_change') continue;
    // Every change of hands names its new holder first, then the old one.
    const [, was] = e.refs;
    const place = e.refs.find((r): r is LocId => r in held);
    if (place && was?.startsWith('fac_')) held[place] = was as FacId;
  }
  return held;
}

/**
 * The state that goes with a result on the screen: the war's last card (`settles`) is still Act 4's, and a card that ended
 * the years after the war keeps its own look until the end screen.
 */
export const behindResult = (state: GameState, settles: boolean): GameState =>
  settles ? asWarsEnd(state) : state.act === EPILOGUE_ACT ? { ...state, status: 'playing' } : state;

const LUNA: LocId = 'loc_luna';
const SONS: FacId = 'fac_sons';
const THRONE: FacId = 'fac_sovereign';

/** The player's side in Act 4, or null: games saved before it, and Acts 1 to 3, have none. */
function sideOf(state: GameState): WarSide | null {
  if (state.act < 4) return null;
  const v = state.flags[SIDE_FLAG];
  return v === 'rising' || v === 'gold' ? v : null;
}

/**
 * The player took "Let the story end here" on the morning after, so the game has Act 3's ending. It is Act 4's only win
 * without a reading of the map: every other one sets WAR_ENDING_FLAG first.
 */
const stoppedEarly = (state: GameState): boolean =>
  sideOf(state) !== null && state.status === 'won' && warEnding(state) === null;

/** How the last beat read the map, or null while it hasn't. */
function warEnding(state: GameState): WarOutcome | null {
  const v = state.flags[WAR_ENDING_FLAG];
  return v === 'freed' || v === 'truce' || v === 'crushed' ? v : null;
}

/** The player was born Gold (the heir, docs/GOLD_STORY.md): their secret is what they did, not what they are. */
const bornGold = (state: GameState): boolean => state.player?.trueColor === 'gold';

/** The whole Society knows the player's secret: read for a Red only in Act 4, for a Gold in any act. */
const secretOutIn = (state: GameState): boolean => {
  const side = sideOf(state);
  return (side !== null || bornGold(state)) && (side === 'rising' || isUnmasked(state) || state.status === 'exposed');
};

/** Where the heir's Act 1 is played: their house is at Agea. */
const HEIR_HOME: LocId = 'loc_agea';
/** What stands between a Gold's first name and their house's. */
const GOLD_PARTICLE = ' au ';

/** "House Valerii": the name the player's Gold relatives carry, living or dead; null when there are none. */
function houseOf(state: GameState): string | null {
  const kin = npcsTagged(state, PLAYER_FAMILY_TAG).find((n) => n.color === 'gold' && n.name.includes(GOLD_PARTICLE));
  return kin ? `House ${kin.name.slice(kin.name.indexOf(GOLD_PARTICLE) + GOLD_PARTICLE.length)}` : null;
}

// ---- You ----

export function playerView(now: GameState): PlayerView {
  const state = told(now);
  const p: Player = requirePlayer(state, 'playerView');
  const clan = playerClanTag(state);
  const years = inYears(state);
  // Nobody has a side, a patron or an army in the years after the war.
  const side = years ? null : sideOf(state);
  const secretOut = secretOutIn(state);
  const patron = secretOut || years ? null : patronOf(state);
  const servingFallen =
    side === 'gold' &&
    !secretOut &&
    (patron === null ||
      patron.kind === 'sons' ||
      (patron.kind === 'house' && state.world.factions[patron.fac]?.alive !== true));
  const reputation = (Object.keys(p.reputation) as FacId[])
    .flatMap((id): ReputationRow[] => {
      const value = p.reputation[id] ?? 0;
      return value === 0 || !state.world.factions[id]
        ? []
        : [{ faction: facRef(state, id), value, word: reputationWord(value) }];
    })
    .sort(
      (a, b) =>
        Math.abs(b.value) - Math.abs(a.value) ||
        (a.faction.id < b.faction.id ? -1 : a.faction.id > b.faction.id ? 1 : 0),
    );
  return {
    name: p.name,
    trueColor: p.trueColor,
    presentedColor: p.presentedColor,
    // Nobody looks for it after the war (so the engine's isPassing is false there), but it is still a secret.
    passing: isPassing(asWarsEnd(state)) && !secretOut,
    side,
    secretOut,
    servingFallen,
    standard:
      side === 'rising'
        ? markOf(state, SONS)
        : side === 'gold' && !secretOut
          ? markOf(state, patron?.kind === 'house' && !servingFallen ? patron.fac : THRONE)
          : null,
    // Once passing as another Color, the clan is part of the secret.
    affiliation: bornGold(state)
      ? houseOf(state)
      : p.presentedColor === p.trueColor && clan !== null
        ? (CLANS[clan]?.name ?? null)
        : null,
    location: locRef(state, p.location),
    dead: years && state.ending?.status === 'dead',
    away: isAway(state),
    act: state.act,
    health: p.health,
    morale: p.morale,
    exposure: exposureOf(state),
    command: state.act >= 3 && !years ? (p.command ?? 0) : null,
    patron,
    sonsTrust: sonsTrustOf(state),
    sonsGone: sonsGoneIn(state),
    stats: { ...p.stats },
    reputation,
  };
}

/** Exposure from Act 2 on, or for a Gold from their first treason on; null once everyone knows by the player's own doing, for then it means nothing, and in the years after the war, when nobody is looking. */
const exposureOf = (state: GameState): number | null =>
  !inYears(state) &&
  (bornGold(state) ? state.flags[TREASON_FLAG] === true : state.act >= 2) &&
  sideOf(state) !== 'rising' &&
  !isUnmasked(state)
    ? (state.player?.exposure ?? 0)
    : null;

// ---- World (fog of war) ----

function hereView(state: GameState, loc: Location, ledger: SeasonLedger = state.world.ledger, live = false): HereView {
  const route = live ? state.world.routes?.[loc.id]?.status : undefined;
  return {
    location: { id: loc.id, name: loc.name },
    controller: controllerRef(state, loc.controller),
    unrest: Math.round(loc.unrest),
    band: unrestBand(state, loc),
    oppression: Math.round(loc.oppression),
    garrison: Math.round(loc.garrison),
    he3:
      loc.he3Output > 0
        ? {
            shipped: live && state.turn === 0 ? null : round1(ledger.shipped),
            quota: round1(ledger.quota),
            short: ledger.shortfall > 0,
            ...(route === 'detour' || route === 'cut' ? { route } : {}),
          }
        : null,
  };
}

/**
 * What the player knows of the world: exact numbers where they are, the same frozen as of the season they left for
 * places they've been (which leave the rumours), and rumour words everywhere else.
 */
export function visibleWorld(state: GameState): VisibleWorld {
  const p = requirePlayer(state, 'visibleWorld');
  const here = state.world.locations[p.location];
  if (!here) throw new Error(`visibleWorld: the player is at unknown location ${p.location}`);
  const leftIds = new Set((p.left ?? []).map((l) => l.place.id));
  const rumours = sortedIds(state.world.locations)
    .filter((id) => id !== p.location && !leftIds.has(id))
    .flatMap((id): RumourRow[] => {
      const loc = state.world.locations[id];
      return loc
        ? [
            {
              location: { id, name: loc.name },
              controller: controllerRef(state, loc.controller),
              band: unrestBand(state, loc),
            },
          ]
        : [];
    });
  const been = (p.left ?? [])
    .filter((l) => l.place.id !== p.location)
    .map((l) => ({ ...hereView(state, l.place, l.ledger), asOfTurn: l.turn }))
    .reverse();
  return { here: hereView(state, here, state.world.ledger, true), been, rumours };
}

// ---- Houses ----

const KIND_ORDER: Record<Faction['kind'], number> = { throne: 0, house: 1, rebellion: 2 };

/** The throne's standard carries L, for House Lune: S is the Sons', and the war map sets the two side by side. */
const THRONE_INITIAL = 'L';

/** "House Augustus" → "A", "The Sons of Ares" → "S" (as the viewer's standards). */
function initialOf(name: string, kind?: Faction['kind']): string {
  if (kind === 'throne') return THRONE_INITIAL;
  return name
    .replace(/^(House|The)\s+/i, '')
    .charAt(0)
    .toUpperCase();
}

/** "A", "A and B", "A, B and C". */
const listed = (names: string[]): string =>
  names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1] ?? ''}`;

function conflictsOf(state: GameState, f: Faction): string[] {
  return state.world.conflicts.flatMap((c) => {
    if (c.attacker !== f.id && c.defender !== f.id) return [];
    const other = facRef(state, c.attacker === f.id ? c.defender : c.attacker).name;
    const target = locRef(state, c.target).name;
    if (c.kind === 'war') {
      const taken = (c.campaign?.taken ?? []).map((id) => locRef(state, id).name);
      const tail = taken.length > 0 ? `, having taken ${listed(taken)}` : '';
      return [`at war with ${other} over ${target}${tail}`];
    }
    return [c.attacker === f.id ? `in revolt at ${target}` : `facing revolt at ${target}`];
  });
}

/**
 * Every power, throne first, then houses, then rebellions, each by id. Fallen houses stay (alive false): the world
 * knows of a fall. A rebellion is listed only once the player has dealings with it (a reputation entry, even 0 after a
 * betrayal).
 */
export function housesView(state: GameState): HouseRow[] {
  const p = requirePlayer(state, 'housesView');
  return sortedIds(state.world.factions)
    .flatMap((id) => {
      const f = state.world.factions[id];
      return f ? [f] : [];
    })
    .filter((f) => f.kind !== 'rebellion' || p.reputation[f.id] !== undefined)
    .sort((a, b) => KIND_ORDER[a.kind] - KIND_ORDER[b.kind] || (a.id < b.id ? -1 : 1))
    .map((f) => ({
      faction: { id: f.id, name: f.name },
      kind: f.kind,
      temperament: f.temperament,
      power: powerWord(f.power),
      conflicts: conflictsOf(state, f),
      reputation: p.reputation[f.id] ?? 0,
      reputationWord: reputationWord(p.reputation[f.id] ?? 0),
      holds: sortedIds(state.world.locations)
        .flatMap((id) => {
          const l = state.world.locations[id];
          return l?.controller === f.id ? [l.name] : [];
        })
        .sort(),
      alive: f.alive,
      initial: initialOf(f.name, f.kind),
    }));
}

// ---- The war for Mars (Act 4, ticket A4.5) ----

/** The nine places as the 3 × 3 map reads, row by row: every lane between them runs between neighbours. */
const WAR_MAP: readonly LocId[] = [
  'loc_lykos',
  'loc_phobos',
  'loc_institute',
  'loc_yorkton',
  'loc_agea',
  'loc_olympia',
  'loc_elysium',
  'loc_hellas',
  'loc_cydonia',
];

/** The places of the map this world has, in map order. */
const warPlaces = (world: World): Location[] => WAR_MAP.flatMap((id) => world.locations[id] ?? []);

const isFought = (world: World, loc: Location): boolean =>
  world.conflicts.some((c) => c.target === loc.id && c.attacker !== loc.controller);

/** The war as the news tells it, or null when the game has none: before Act 4, or stopped on the morning after. */
export function warView(now: GameState): WarView | null {
  const state = told(now);
  const { world } = state;
  if (sideOf(state) === null || stoppedEarly(state)) return null;
  const read = warEnding(state);
  const years = inYears(state);
  const gone = isAway(state) || (years && state.ending?.status === 'dead');
  // Houses can still fight over a place of the nine in the years after.
  const over = read !== null && !years;
  const places = warPlaces(world).map((l) => ({
    location: locRef(state, l.id),
    holder: holderRef(state, l.controller),
    sons: l.controller === SONS,
    fought: !over && isFought(world, l),
    here: state.player?.location === l.id && !gone,
  }));
  const fights = over
    ? []
    : warPlaces(world).flatMap((l) =>
        world.conflicts
          .filter((c) => c.target === l.id && c.attacker !== l.controller)
          .map((c) => ({
            location: locRef(state, l.id),
            kind: c.kind,
            attacker: facRef(state, c.attacker),
            holder: facRef(state, l.controller),
          }))
          .sort(
            (a, b) =>
              Number(a.kind === 'revolt') - Number(b.kind === 'revolt') ||
              (a.attacker.name < b.attacker.name ? -1 : a.attacker.name > b.attacker.name ? 1 : 0),
          ),
      );
  const atPeace = years ? heldAtPeace(state) : {};
  const held = places.filter((p) => p.sons).map((p) => p.location.id);
  const more = held.filter((id) => !RISING_FREED_KEYS.includes(id)).length;
  const freed = RISING_FREED_KEYS.every((id) => held.includes(id)) && more >= RISING_FREED_OTHERS;
  return {
    phase: years ? 'peace' : over ? 'over' : state.status === 'playing' ? 'on' : 'stopped',
    places,
    held: held.length,
    fights,
    agea: held.includes('loc_agea'),
    phobos: held.includes('loc_phobos'),
    more,
    outcome: read ?? (freed ? 'freed' : held.length > 0 ? 'truce' : 'crushed'),
    sincePeace: years ? places.filter((p) => atPeace[p.location.id] !== p.holder.id).map((p) => p.location) : [],
  };
}

/** Where a march on `target` would set out from: a neighbour the Sons hold, or on the Gold side the patron, else any. */
function marchFrom(state: GameState, side: WarSide, target: LocId): PlaceNote['from'] {
  const { world } = state;
  const near = warPlaces(world).flatMap((l) => {
    const lane = lanesOf(world).find((x) => (x.a === l.id && x.b === target) || (x.b === l.id && x.a === target));
    return lane ? [{ holder: l.controller, from: { location: locRef(state, l.id), lane: lane.kind } }] : [];
  });
  if (side === 'rising') return near.find((n) => n.holder === SONS)?.from ?? null;
  const patron = patronOf(state);
  const own = patron?.kind === 'house' ? patron.fac : patron?.kind === 'fleet' ? THRONE : null;
  const golds = near.filter((n) => n.holder !== SONS);
  return (golds.find((n) => n.holder === own) ?? golds[0])?.from ?? null;
}

function placeNote(state: GameState, id: LocId): PlaceNote | null {
  const l = inTheatre(id) ? state.world.locations[id] : undefined;
  if (!l) return null;
  return {
    location: locRef(state, id),
    holder: holderRef(state, l.controller),
    fought: isFought(state.world, l),
    from: null,
    named: true,
  };
}

const PICKS: Readonly<Record<PlacePick['pick'], (world: World) => LocId[]>> = {
  march: marchTargets,
  threatened: threatenedPlaces,
  held: heldPlaces,
};

/** The first place these effects send people against, looking into rolls and at the card a chain leads to; else null. */
function targetOf(
  state: GameState,
  effects: readonly Effect[],
  card: LocId | undefined,
  events: EventRegistry,
): LocId | null {
  const at = (ref: LocRef): LocId | null => resolveLoc(state, ref, card, 'a choice note');
  for (const e of effects) {
    let found: LocId | null = null;
    if (e.k === 'march') found = at(e.on);
    else if (e.k === 'take') found = at(e.loc);
    else if (e.k === 'war' && e.op === 'start' && e.target !== 'contested') found = at(e.target);
    else if (e.k === 'roll') found = targetOf(state, [...e.pass, ...e.fail], card, events);
    else if (e.k === 'chain') {
      const place = events[e.event]?.place;
      found = place ? (PICKS[place.pick](state.world)[place.rank ?? 0] ?? null) : null;
    }
    if (found !== null) return found;
  }
  return null;
}

/** A choice's place: one the other side holds, that the choice goes for or leads on to. */
function choicePlace(
  state: GameState,
  side: WarSide,
  choice: ChoiceDef,
  label: string,
  events: EventRegistry,
): PlaceNote | null {
  const target = targetOf(state, choice.effects, state.pending?.place, events);
  const note = target === null ? null : placeNote(state, target);
  if (note === null || (note.holder.id === SONS) === (side === 'rising')) return null;
  return {
    ...note,
    from: marchFrom(state, side, note.location.id),
    named: label.toLowerCase().includes(note.location.name.toLowerCase()),
  };
}

/** The choice tag of "Let the story end here" (src/content/events/act4/opening.ts). */
const ENDS_STORY_TAG = 'endsStory';

/** The same choice on the first card after the war: it closes the game with the ending the war gave, word for word. */
const stopsAtOnce = (state: GameState, choice: ChoiceDef): boolean =>
  state.ending?.status !== 'dead' &&
  state.flags[beatFlag(1)] !== true &&
  choice.effects.some((e) => e.k === 'close' && e.text === undefined);

const joinsRising = (choice: ChoiceDef): boolean =>
  choice.effects.some((e) => e.k === 'flag' && e.flag === TURNED_FLAG && e.v === true);

/** The waiting card for the game screen: getPending's, with what Act 4 says about its places and its last ways out. */
export function cardView(state: GameState, events: EventRegistry): CardView | null {
  const view = getPending(state, events);
  if (view === null) return null;
  const def = lookupEvent(events, view.event, 'cardView: the pending card');
  const years = inYears(state);
  const side = years ? null : sideOf(state);
  const place = state.pending?.place;
  return {
    ...view,
    place: side === null || place === undefined ? null : placeNote(state, place),
    choices: view.choices.map((c, i) => {
      const choice = def.choices[i];
      return {
        ...c,
        place: side === null || !choice ? null : choicePlace(state, side, choice, c.label, events),
        endsStory: years
          ? choice !== undefined && stopsAtOnce(state, choice)
          : side !== null && choice?.tags?.includes(ENDS_STORY_TAG) === true,
        joinsRising: side === 'gold' && choice !== undefined && joinsRising(choice),
      };
    }),
  };
}

/** The nine places whose holder differs between two states, in map order, in the words of the side the player is on. */
function placeChanges(before: GameState, after: GameState): Change[] {
  const side = sideOf(after);
  // The Strike opens the war: its own result is still Act 3's.
  if (side === null || sideOf(before) === null) return [];
  return warPlaces(after.world).flatMap((l): Change[] => {
    const was = before.world.locations[l.id]?.controller;
    if (was === undefined || was === l.controller) return [];
    const word =
      l.controller === SONS
        ? side === 'rising'
          ? 'taken'
          : 'lost'
        : was === SONS
          ? side === 'rising'
            ? 'lost'
            : 'taken back'
          : 'changed hands';
    return [{ k: 'place', location: locRef(after, l.id), to: holderRef(after, l.controller), word }];
  });
}

// ---- People ----

const GROUP_ORDER: Record<PersonRow['group'], number> = { family: 0, clan: 1, others: 2 };

const colorName = (c: Color): string => c.charAt(0).toUpperCase() + c.slice(1);

/** For somebody whose mask the player has seen through: what they are, and that it goes no further. */
const beneath = (npc: Npc): string => `a Carved Red of Lykos${npc.alive ? ', and only you know' : ''}`;

function roleOf(state: GameState, npc: Npc, group: PersonRow['group'], clan: string | null): string {
  const clanName = clan !== null ? (CLANS[clan]?.name ?? 'the clan') : 'the clan';
  // The heir's parent is whoever the seed made them, so there is no "mother" or "father" to say.
  if (bornGold(state) && npc.tags.includes('parent')) return 'your parent';
  if (npc.mask) return beneath(npc);
  const byTag = ROLE_BY_TAG.find(([tag]) => npc.tags.includes(tag));
  if (byTag) return byTag[1].replace('{clan}', clanName);
  if (group === 'family') return 'your kin';
  if (group === 'clan') return clan !== null && npc.tags.includes(clan) ? `of ${clanName}` : 'of your clan';
  const otherClan = Object.keys(CLANS).find((t) => npc.tags.includes(t));
  if (otherClan !== undefined) return `from ${CLANS[otherClan]?.place ?? otherClan}`;
  return `a ${colorName(npc.color)} of ${locRef(state, npc.location).name}`;
}

/** How a person died and in which season, from the chronicle; null when it never recorded the death. */
export interface Death {
  how: string;
  season: string;
}

function deathOf(state: GameState, npc: Npc): Death | null {
  let death: WorldEvent | undefined;
  for (const e of state.chronicle) if (e.type === 'npc_death' && e.refs.includes(npc.id)) death = e;
  if (!death) return null;
  const text = death.text;
  const how = DEATH_WORDS.find(([match]) => text.includes(match))?.[1] ?? 'died';
  return { how, season: seasonLabel(death.turn, state.startYear) };
}

/** The People tab's words for it: "hanged · Winter 738". */
function deathText(state: GameState, npc: Npc): string {
  const death = deathOf(state, npc);
  return death ? `${death.how} · ${death.season}` : 'dead';
}

/**
 * The ids of everyone the player knows: their family, their named clan, anyone in their story, and anyone met on a
 * card (cast on a played card, or on the card showing now).
 */
function knownIds(state: GameState): { ids: Set<NpcId>; clan: string | null } {
  const clan = playerClanTag(state);
  const ids = new Set<NpcId>(npcsTagged(state, PLAYER_FAMILY_TAG).map((n) => n.id));
  if (clan !== null) for (const n of npcsTagged(state, clan)) ids.add(n.id);
  const met = [...(state.player?.met ?? []), ...Object.values(state.pending?.cast ?? {})];
  for (const id of met) if (state.npcs[id]) ids.add(id);
  for (const e of state.chronicle) {
    if (!isStoryEvent(e)) continue;
    for (const r of e.refs) if (r.startsWith('npc_') && state.npcs[r as NpcId]) ids.add(r as NpcId);
  }
  return { ids, clan };
}

/** Family first, then clan, then others; within a group the living before the dead, then by name. */
export function peopleView(truth: GameState): PersonRow[] {
  requirePlayer(truth, 'peopleView');
  const state = asSeen(truth);
  const { ids, clan } = knownIds(state);
  const hasClan = !bornGold(state);
  const rows: PersonRow[] = [];
  for (const id of ids) {
    const npc = state.npcs[id];
    if (!npc || id === state.player?.npc) continue;
    const group: PersonRow['group'] = npc.tags.includes(PLAYER_FAMILY_TAG)
      ? 'family'
      : hasClan && (npc.tags.includes(CLAN_TAG) || (clan !== null && npc.tags.includes(clan)))
        ? 'clan'
        : 'others';
    rows.push({
      npc: { id, name: npc.name },
      color: npc.color,
      role: roleOf(state, npc, group, clan),
      group,
      alive: npc.alive,
      death: npc.alive ? null : deathText(state, npc),
      opinion: npc.opinionOfPlayer,
      word: opinionWord(npc.opinionOfPlayer),
      memories: (npc.memories ?? [])
        .map((m) => ({ kind: m.kind, turn: m.turn, season: seasonLabel(m.turn, state.startYear), note: m.note }))
        .reverse(),
    });
  }
  return rows.sort(
    (a, b) =>
      GROUP_ORDER[a.group] - GROUP_ORDER[b.group] ||
      Number(b.alive) - Number(a.alive) ||
      (a.npc.name < b.npc.name ? -1 : a.npc.name > b.npc.name ? 1 : 0) ||
      (a.npc.id < b.npc.id ? -1 : 1),
  );
}

// ---- Chronicle ----

/**
 * Newest season first; within a season, chronicle order. 'yours' is the player's story (story lines and what their
 * cards did), 'here' is everything touching where they are now, 'all' is the whole chronicle.
 */
export function chronicleView(truth: GameState, filter: ChronFilter): ChronSeason[] {
  const state = asSeen(truth);
  const p = requirePlayer(state, 'chronicleView');
  const keep = (e: WorldEvent): boolean =>
    filter === 'all' ? true : filter === 'yours' ? isStoryEvent(e) && !isBookkeeping(e) : e.refs.includes(p.location);
  const seasons: ChronSeason[] = [];
  for (const e of state.chronicle) {
    if (!keep(e)) continue;
    let season = seasons[seasons.length - 1];
    if (season?.turn !== e.turn) {
      season = { turn: e.turn, season: seasonLabel(e.turn, state.startYear), entries: [] };
      seasons.push(season);
    }
    season.entries.push(entry(e));
  }
  return seasons.reverse();
}

/** The story lines (type 'story') written between two states, oldest first. */
export function storySince(before: GameState, after: GameState): string[] {
  return newEvents(before, after)
    .filter((e) => e.type === 'story' && !isBookkeeping(e))
    .map((e) => e.text);
}

/** Fighting, as Meanwhile tells it from the rest of Mars in Act 4. */
const FIGHTING: ReadonlySet<WorldEventType> = new Set([
  'war_declared',
  'battle',
  'campaign_advance',
  'revolt',
  'control_change',
  'peace',
]);

/**
 * World news between two states, grouped by season (oldest first), 4 lines each: from where the player was or is, in
 * chronicle order. In Act 4 it is the news of Mars: places changing hands first, then where the player is, then the
 * other fighting.
 */
export function meanwhile(before: GameState, after: GameState): MeanwhileGroup[] {
  if (before.act === EPILOGUE_ACT) return yearsNews(before, after);
  const places = [before.player?.location, after.player?.location].filter(
    (l, i, all): l is LocId => l !== undefined && all.indexOf(l) === i,
  );
  const war = sideOf(before) !== null && warView(after) !== null;
  /** Where a line comes in its season, or null for news the player doesn't hear. */
  const rank = (e: WorldEvent): number | null => {
    const near = places.some((l) => e.refs.includes(l));
    if (!war) return near ? 0 : null;
    const onMars = WAR_MAP.some((l) => e.refs.includes(l));
    if (onMars && e.type === 'control_change') return 0;
    if (near) return 1;
    return onMars && FIGHTING.has(e.type) ? 2 : null;
  };
  const groups: { turn: number; news: { rank: number; event: WorldEvent }[] }[] = [];
  for (const event of newEvents(before, after)) {
    const r = event.type === 'story' ? null : rank(event);
    if (r === null) continue;
    let g = groups[groups.length - 1];
    if (g?.turn !== event.turn) {
      g = { turn: event.turn, news: [] };
      groups.push(g);
    }
    g.news.push({ rank: r, event });
  }
  return groups.map(({ turn, news }) => ({
    turn,
    season: seasonLabel(turn, after.startYear),
    place: war
      ? 'Mars'
      : places
          .filter((l) => news.some((n) => n.event.refs.includes(l)))
          .map((l) => locRef(after, l).name)
          .join(' and '),
    entries: news
      .sort((a, b) => a.rank - b.rank)
      .slice(0, MEANWHILE_MAX_LINES)
      .map((n) => entry(n.event)),
    more: Math.max(0, news.length - MEANWHILE_MAX_LINES),
  }));
}

/** News of the years after the war that is always told, by how much it matters: people first, then the place. */
const YEARS_NEWS: Partial<Record<WorldEventType, number>> = {
  npc_death: 0,
  birth: 2,
  control_change: 3,
  house_fall: 3,
  succession: 4,
  regency: 4,
};

/**
 * What an Act 5 card's seasons brought, as one group: deaths and births among people the player knows (their family and
 * whoever they have met before the rest of the clan), the nine places that changed hands, houses that fell, and each
 * house's latest head. YEARS_NEWS_MAX_LINES of them, the ones that matter most, oldest first. None if no time passed.
 */
function yearsNews(before: GameState, after: GameState): MeanwhileGroup[] {
  if (after.turn === before.turn) return [];
  const seen = asSeen(after);
  const { ids } = knownIds(seen);
  const close = new Set<string>([...npcsTagged(seen, PLAYER_FAMILY_TAG).map((n) => n.id), ...(seen.player?.met ?? [])]);
  const known = (e: WorldEvent): NpcId[] => e.refs.filter((r): r is NpcId => ids.has(r as NpcId));
  const news = newEvents(before, after);
  const moved = new Set(
    warPlaces(after.world).flatMap((l) => (before.world.locations[l.id]?.controller === l.controller ? [] : [l.id])),
  );
  /** Only the last word on a place, or on who leads a house. */
  const latest = new Map<string, EventId>();
  const subject = (e: WorldEvent): string | undefined =>
    e.type === 'control_change'
      ? e.refs.find((r) => moved.has(r as LocId))
      : e.type === 'succession' || e.type === 'regency'
        ? e.refs[0]
        : undefined;
  for (const e of news) {
    const of = subject(e);
    if (of !== undefined) latest.set(of, e.id);
  }
  const rank = (e: WorldEvent): number | null => {
    const base = YEARS_NEWS[e.type];
    if (base === undefined) return null;
    if (e.type === 'npc_death') {
      // A death names whoever died first.
      const [dead] = e.refs;
      return !ids.has(dead as NpcId) ? null : close.has(dead ?? '') ? base : base + 1;
    }
    if (e.type === 'birth') return known(e).length > 0 ? base : null;
    if (e.type === 'house_fall') return base;
    return latest.get(subject(e) ?? '') === e.id ? base : null;
  };
  const chosen = news.flatMap((event, at) => {
    const r = rank(event);
    return r === null ? [] : [{ r, at, event }];
  });
  const shown = [...chosen]
    .sort((a, b) => a.r - b.r || a.at - b.at)
    .slice(0, YEARS_NEWS_MAX_LINES)
    .sort((a, b) => a.at - b.at);
  return [
    {
      turn: after.turn,
      season: seasonLabel(after.turn, after.startYear),
      place: '',
      entries: shown.map((n) => entry(n.event)),
      more: chosen.length - shown.length,
    },
  ];
}

/**
 * In Act 4 first joining the rising and the places that changed hands; then meter changes (exposure while it is shown, command from Act 3), a move on the Sons' trust ladder, then known people who
 * died, then opinion changes of known people (the people as known after), then the living known people who remember
 * something new (one each, the newest), each in People order.
 */
export function resultChanges(before: GameState, now: GameState): Change[] {
  const years = before.act === EPILOGUE_ACT;
  // The war's last card has a result of Act 4's.
  const after = years ? now : asWarsEnd(now);
  const a = requirePlayer(before, 'resultChanges');
  const b = requirePlayer(after, 'resultChanges');
  const changes: Change[] = [];
  if (sideOf(after) === 'rising' && sideOf(before) !== 'rising') changes.push({ k: 'side', to: 'rising' });
  // In the years after the war, places and deaths are in the news, and the meters of the war are over.
  if (!years) changes.push(...placeChanges(before, after));
  const meters =
    after.act >= 3 && !years
      ? (['health', 'morale', 'exposure', 'command'] as const)
      : (['health', 'morale', 'exposure'] as const);
  for (const meter of meters) {
    if (meter === 'exposure' && (years || exposureOf(after) === null)) continue;
    const from = a[meter] ?? 0;
    const to = b[meter] ?? 0;
    if (from !== to) changes.push({ k: 'meter', meter, from, to });
  }
  const trustFrom = before.flags[TRUST_FLAG];
  const trustTo = after.flags[TRUST_FLAG];
  if (
    typeof trustFrom === 'number' &&
    typeof trustTo === 'number' &&
    trustFrom !== trustTo &&
    !sonsGoneIn(after) &&
    !years
  )
    changes.push({ k: 'trust', from: trustFrom, to: trustTo });
  const people = peopleView(after);
  for (const row of people) {
    if (!years && !row.alive && before.npcs[row.npc.id]?.alive === true) changes.push({ k: 'death', npc: row.npc });
  }
  for (const row of people) {
    const was = before.npcs[row.npc.id]?.opinionOfPlayer;
    if (was !== undefined && was !== row.opinion)
      changes.push({ k: 'opinion', npc: row.npc, from: was, to: row.opinion, word: row.word });
  }
  for (const row of people) {
    const made = newMemories(before.npcs[row.npc.id], after.npcs[row.npc.id]);
    const newest = made[made.length - 1];
    if (row.alive && newest) changes.push({ k: 'memory', npc: row.npc, kind: newest.kind, note: newest.note });
  }
  return changes;
}

/** The memories in `after` that `before` did not hold as they are (made, or replaced by the same card and kind). */
function newMemories(before: Npc | undefined, after: Npc | undefined): Memory[] {
  const old = new Set((before?.memories ?? []).map((m) => JSON.stringify(m)));
  return (after?.memories ?? []).filter((m) => !old.has(JSON.stringify(m)));
}

const SIDE_TABS: readonly SideTab[] = ['world', 'houses', 'people', 'chronicle'];

const same = (x: unknown, y: unknown): boolean => JSON.stringify(x) === JSON.stringify(y);

/**
 * Which side tabs changed in a way the player would notice, in tab order: World when where they are moved or changed
 * (its band or numbers), any rumour's band or holder changed, or in Act 4 any of the nine places changed holder or
 * started or stopped being fought over; Houses when a house's power word, wars or reputation
 * changed (or a house appeared or fell); People when a known person's opinion, life or memories changed (or someone
 * new became known); Chronicle when anything new was written.
 */
export function changedTabs(before: GameState, after: GameState): SideTab[] {
  const changed = new Set<SideTab>();
  const wa = visibleWorld(before);
  const wb = visibleWorld(after);
  if (!same(wa.here, wb.here) || !same(wa.rumours, wb.rumours)) changed.add('world');
  const front = (s: GameState) => warView(s)?.places.map((p) => [p.location.id, p.holder.id, p.fought]);
  const [fa, fb] = [front(before), front(after)];
  if (fa !== undefined && fb !== undefined && !same(fa, fb)) changed.add('world');
  if (!same(housesView(before), housesView(after))) changed.add('houses');
  const pa = new Map(peopleView(before).map((r) => [r.npc.id, r]));
  const pb = peopleView(after);
  const moved = (r: PersonRow): boolean => {
    const was = pa.get(r.npc.id);
    return (
      was?.opinion !== r.opinion || was.alive !== r.alive || was.color !== r.color || !same(was.memories, r.memories)
    );
  };
  if (pb.some(moved)) {
    changed.add('people');
  }
  if (newEvents(before, after).length > 0) changed.add('chronicle');
  return SIDE_TABS.filter((t) => changed.has(t));
}

// ---------------------------------------------------------------------------------------------------------------
// The run summary (the end screen, ticket 5.5)

export type Placement = { kind: 'house'; fac: FacId; name: string } | { kind: 'sons' } | { kind: 'fleet' };
/** Whom the player serves in Act 3: the fleet is the Sovereign's (PATRON_FLAG 'fac_sovereign'). */
export type Patron = Placement;

/** The Act 3 patron from PATRON_FLAG, or null before the Oath. */
function patronOf(state: GameState): Patron | null {
  if (state.act < 3) return null;
  const v = state.flags[PATRON_FLAG];
  if (v === 'sons') return { kind: 'sons' };
  if (v === 'fac_sovereign') return { kind: 'fleet' };
  if (typeof v !== 'string' || !state.world.factions[v as FacId]) return null;
  return { kind: 'house', fac: v as FacId, name: facRef(state, v as FacId).name };
}

function sonsGoneIn(state: GameState): boolean {
  return state.act >= 3 && !inYears(state) && state.world.factions.fac_sons?.alive === false;
}

function sonsTrustOf(state: GameState): number | null {
  const v = state.flags[TRUST_FLAG];
  return state.act >= 3 && !inYears(state) && typeof v === 'number' ? v : null;
}

/** The turn an act began: its own flag, else (older saves) the shared ACT_STARTED_FLAG if it is the current act. */
function actStart(state: GameState, act: number): number | null {
  const own = state.flags[actStartedFlag(act)];
  if (typeof own === 'number') return own;
  const shared = state.flags[ACT_STARTED_FLAG];
  return state.act === act && typeof shared === 'number' ? shared : null;
}

export interface RunSummary {
  /** Each act reached, with where it was played and how many seasons it lasted. */
  acts: { act: number; place: string; seasons: number }[];
  /** The Institute house the first trial sorted the player into ("Mars"), or null before the sorting. */
  house: string | null;
  /** Where Act 2's Placement sent the player, or null if it never came. */
  placement: Placement | null;
  /** Exposure at the end, from Act 2 on; null in Act 1, on the rising side and after the mask came off. */
  exposure: number | null;
  /** Whom the player served in Act 3, or null if they never swore. */
  patron: Patron | null;
  /** How the Strike went (ENDING_FLAG): 'rising', 'gold', 'fallen', 'knifed', or null if it never came. */
  ending: 'rising' | 'gold' | 'fallen' | 'knifed' | null;
  /** The Sons' knife came at the Strike, and missed. */
  knifeMissed: boolean;
  /** The war for Mars; null for a game without Act 4, and for one stopped on the morning after. */
  act4: {
    side: WarSide;
    /** The season the player changed sides, "Winter 745"; null if they never did. */
    changedSides: string | null;
    /** How the last beat read the map; null when the game ended before it. */
    outcome: WarOutcome | null;
    /** The living endings that need their own heading. */
    fate: 'underground' | 'fled' | 'unmasked' | null;
    /** What the Sons held at the end, by name. */
    held: NamedRef<LocId>[];
  } | null;
  /** The years after the war; null unless some of them were played. Command, exposure and trust are null with them. */
  years: YearsRun | null;
  /** Command at the end, from Act 3 on; null before. */
  command: number | null;
  /** The Sons' trust at the end, from Act 3 on; null before. */
  sonsTrust: number | null;
  /** The Sons of Ares were destroyed by the end of Act 3. */
  sonsGone: boolean;
  /** Everyone who knew the player's secret: the living first, then by id. `kept` means alive and fond enough. */
  keepers: { npc: NamedRef<NpcId>; alive: boolean; kept: boolean }[];
  /** The known people who died during the game (the People tab's dead), without those `eo` or `heir` tells of. */
  lost: PersonRow[];
  /** Eo's fate when the player was Darrow; null for an original Red. */
  eo: EoFate | null;
  /** Darrow was hanged and the Sons faked it, and the game went on long enough for him to learn it. */
  hangingFaked: boolean;
  /** What became of the heir's house and secret; absent for the Reds. */
  heir?: HeirRun;
}

/** What the years after the war came to, from the flags their cards set; null for what never came. */
export interface YearsRun {
  count: number;
  /** `place` is null when nobody could say where that is. */
  home: { place: NamedRef<LocId> | null; how: 'post' | 'trade' | 'away' } | null;
  door: { how: 'settled' | 'open' | 'nobody'; who: NamedRef<NpcId> | null } | null;
  built: 'school' | 'names' | 'machine' | 'bread' | null;
  kin: 'kept' | 'apart' | 'none' | null;
  told: 'true' | 'kind' | 'other' | null;
}

function yearsRunOf(state: GameState): YearsRun | null {
  const count = yearsAfter(state);
  if (count === null) return null;
  const answer = <T extends string>(flag: string, of: readonly T[]): T | null =>
    of.find((v) => v === state.flags[flag]) ?? null;
  const how = answer(HOME_FLAG, ['post', 'trade', 'away'] as const);
  const door = answer(DOOR_FLAG, ['settled', 'open', 'nobody'] as const);
  const [who] = npcsTagged(asSeen(state), DOOR_TAG);
  return {
    count,
    home: how && {
      place: isAway(state) ? null : locRef(state, requirePlayer(state, 'yearsRunOf').location),
      how,
    },
    door: door && { how: door, who: who && door !== 'nobody' ? named(who.id, who.name) : null },
    built: answer(BUILT_FLAG, ['school', 'names', 'machine', 'bread'] as const),
    kin: answer(KIN_FLAG, ['kept', 'apart', 'none'] as const),
    told: answer(TOLD_FLAG, ['true', 'kind', 'other'] as const),
  };
}

/**
 * The end screen's text, and after the last page of the years its own words as well: `text` is then still the ending the
 * war gave.
 */
export function endWords(state: GameState): { text: string | null; closing: string | null } {
  const last = state.lastResult?.endText ?? null;
  const kept = state.ending?.text;
  if (yearsAfter(state) === null || kept === undefined) return { text: last, closing: null };
  return { text: kept, closing: last === kept ? null : last };
}

export interface HeirRun {
  /** 'none': they never did anything to hide. 'known': it came out. */
  treason: 'none' | 'secret' | 'known';
  /** A relative by blood is alive at the end, so the house goes on (their nurse is family, but not of the house). */
  houseLives: boolean;
  /** They confessed in time: it came out, and nobody else paid for it. */
  spared: boolean;
  /** What became of them after the war; null when the map was never read. */
  end: HeirEnding | null;
  /** Everyone in their family, in the People tab's order, with how the dead died. */
  family: (Pick<PersonRow, 'npc' | 'role' | 'alive'> & { death: Death | null })[];
}

function heirRunOf(state: GameState, family: readonly PersonRow[]): HeirRun {
  return {
    treason: state.flags[TREASON_FLAG] !== true ? 'none' : secretOutIn(state) ? 'known' : 'secret',
    houseLives: family.some((r) => r.alive && r.color === 'gold'),
    // A house sent for earlier has paid already, whatever is confessed afterwards.
    spared:
      state.flags[FAMILY_SPARED_FLAG] === true &&
      !state.chronicle.some((e) => e.tags.includes(`${FAMILY_TAG_PREFIX}answer`)),
    end: HEIR_ENDINGS.find((e) => e === state.flags[HEIR_ENDING_FLAG]) ?? null,
    family: family.map(({ npc, role, alive }) => {
      const record = state.npcs[npc.id];
      return { npc, role, alive, death: alive || !record ? null : deathOf(state, record) };
    }),
  };
}

export interface EoFate {
  /** What Act 1's song came to if she outlived it: 'silenced' when the player stopped her; null when she didn't, or it never came. */
  fate: 'escaped' | 'silenced' | null;
  /** Whether she is alive at the end: the world can still take her after Act 1. */
  alive: boolean;
  death: Death | null;
}

function eoFateOf(state: GameState): EoFate | null {
  const eo = state.npcs[EO_NPC];
  if (state.player?.npc !== DARROW_NPC || !eo) return null;
  return {
    fate: state.flags[EO_SILENCED_FLAG] === true ? 'silenced' : state.flags[EO_LIVES_FLAG] === true ? 'escaped' : null,
    alive: eo.alive,
    death: eo.alive ? null : deathOf(state, eo),
  };
}

/** A game that ended dead or broken in Act 1 may have stopped at the gallows, before the player learned of the fake. */
function hangingFakedIn(state: GameState): boolean {
  if (state.player?.npc !== DARROW_NPC || state.flags[HANGED_FLAG] !== true) return false;
  return !(state.act === 1 && (state.status === 'dead' || state.status === 'broken'));
}

const PLACED_FLAG = 'a2.placed';
const ENDINGS = ['rising', 'gold', 'fallen', 'knifed'] as const;

function endingOf(state: GameState): RunSummary['ending'] {
  const v = state.flags[ENDING_FLAG];
  return ENDINGS.find((e) => e === v) ?? null;
}

/** Set by the Strike when the Sons' knife missed (KNIFE_FLAG in src/content/events/act3/spine.ts). */
const KNIFE_MISSED_FLAG = 'a3.knife_missed';

/** Saves finished before Act 4 have no flag: there, keeping power with no trust left always meant the knife. */
const knifeMissedIn = (state: GameState): boolean =>
  state.flags[KNIFE_MISSED_FLAG] === true ||
  (sideOf(state) === null && endingOf(state) === 'gold' && sonsTrustOf(state) === 0);

/** Every version of beat 5's card has an id that starts so; the change of sides is only ever made on one. */
const OFFER_CARDS = /^[ah]4\.spine\.05_/;

/** The season of the change of sides, or null. */
function changedSidesIn(state: GameState): string | null {
  if (state.flags[TURNED_FLAG] !== true) return null;
  const turns = Object.entries(state.eventHistory).flatMap(([id, r]) => (OFFER_CARDS.test(id) ? [r.lastFired] : []));
  return seasonLabel(turns.length > 0 ? Math.max(...turns) : state.turn, state.startYear);
}

const FATES = ['underground', 'fled', 'unmasked'] as const;
/** For sorting: "The Institute" goes under I. */
const byName = (a: NamedRef, b: NamedRef): number => {
  const [x, y] = [shortName(a.name), shortName(b.name)];
  return x < y ? -1 : x > y ? 1 : 0;
};

function act4Of(state: GameState): RunSummary['act4'] {
  const side = sideOf(state);
  const war = warView(state);
  if (side === null || war === null) return null;
  const atPeace = heldAtPeace(state);
  return {
    side,
    changedSides: changedSidesIn(state),
    outcome: warEnding(state),
    fate: FATES.find((f) => f === state.flags[FATE_FLAG]) ?? null,
    held: war.places
      .filter((p) => atPeace[p.location.id] === SONS)
      .map((p) => p.location)
      .sort(byName),
  };
}

export function runSummary(now: GameState): RunSummary {
  const state = told(now);
  const p = requirePlayer(state, 'runSummary');
  const act2From = state.act >= 2 ? actStart(state, 2) : null;
  const act3From = state.act >= 3 ? actStart(state, 3) : null;
  const act4From = state.act >= 4 ? actStart(state, 4) : null;
  const act5From = state.act >= EPILOGUE_ACT ? actStart(state, EPILOGUE_ACT) : null;
  const act4 = act4Of(state);
  const gold = bornGold(state);
  const people = peopleView(state);
  const family = people.filter((r) => r.group === 'family');
  const acts: RunSummary['acts'] = [
    { act: 1, place: gold ? locRef(state, HEIR_HOME).name : ACT_PLACES[1], seasons: act2From ?? state.turn },
  ];
  if (act2From !== null) acts.push({ act: 2, place: ACT_PLACES[2], seasons: (act3From ?? state.turn) - act2From });
  if (act3From !== null) acts.push({ act: 3, place: ACT_PLACES[3], seasons: (act4From ?? state.turn) - act3From });
  if (act4 !== null && act4From !== null)
    acts.push({ act: 4, place: ACT_PLACES[4], seasons: (act5From ?? state.turn) - act4From });
  const house = state.flags[HOUSE_FLAG];
  const placed = state.flags[PLACED_FLAG];
  let placement: Placement | null = null;
  if (placed === 'sons' || placed === 'fleet') placement = { kind: placed };
  else if (typeof placed === 'string') {
    const fac = placed as FacId;
    placement = { kind: 'house', fac, name: state.world.factions[fac]?.name ?? fac };
  }
  const eo = eoFateOf(state);
  const keepers = sortedIds(state.npcs)
    .map((id) => state.npcs[id])
    .filter((n): n is Npc => n?.knowsSecret === true && (!gold || state.flags[TREASON_FLAG] === true))
    .map((n) => ({
      npc: named(n.id, n.name),
      alive: n.alive,
      kept: n.alive && n.opinionOfPlayer >= KEEPER_SAFE_OPINION,
    }))
    .sort((a, b) => Number(b.alive) - Number(a.alive));
  return {
    acts,
    house: typeof house === 'string' && house.length > 0 ? house.charAt(0).toUpperCase() + house.slice(1) : null,
    placement,
    exposure: exposureOf(state),
    knifeMissed: knifeMissedIn(state),
    act4,
    keepers,
    lost: people.filter((r) => !r.alive && !(eo !== null && r.npc.id === EO_NPC) && !(gold && r.group === 'family')),
    eo,
    hangingFaked: hangingFakedIn(state),
    patron: patronOf(state),
    ending: endingOf(state),
    years: yearsRunOf(state),
    command: state.act >= 3 && !inYears(state) ? (p.command ?? 0) : null,
    sonsTrust: sonsTrustOf(state),
    sonsGone: sonsGoneIn(state),
    ...(gold ? { heir: heirRunOf(state, family) } : {}),
  };
}
