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
  TRUST_FLAG,
  CLAN_TAG,
  CLANS,
  DARROW_NPC,
  DEATH_WORDS,
  EO_LIVES_FLAG,
  EO_NPC,
  EO_SILENCED_FLAG,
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
  ROLE_BY_TAG,
  UNREST_QUIET_BELOW,
  UNREST_UNEASY_BELOW,
} from './constants';
import { requirePlayer } from './events/conditions';
import type {
  Color,
  EventId,
  FacId,
  Faction,
  GameState,
  LocId,
  Location,
  Memory,
  MemoryKind,
  Npc,
  NpcId,
  Player,
  SeasonLedger,
  StatKey,
  WorldEvent,
  WorldEventType,
} from './types';
import { seasonLabel, sortedIds } from './world/helpers';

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
  /** True from the Carving on: the badge shows presentedColor with "born Red, a secret" under it. */
  passing: boolean;
  /** Clan or affiliation line under the name, e.g. "Clan Omicron"; null when none. */
  affiliation: string | null;
  location: NamedRef<LocId>;
  act: number;
  health: number;
  morale: number;
  /** Shown only from Act 2 (null in Act 1). */
  exposure: number | null;
  /** Act 3's command meter, 0..100; null before Act 3. */
  command: number | null;
  /** Whom the player serves in Act 3 (the flag PATRON_FLAG); null before the Oath. */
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

/** A change chip under a result: a meter, or a known person's fate. */
export type Change =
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
  return { id, name, mark: { initial: initialOf(name), temperament: f?.temperament ?? '', kind: f?.kind ?? '' } };
}

function newEvents(before: GameState, after: GameState): WorldEvent[] {
  return after.chronicle.slice(before.chronicle.length);
}

/** Written into the player's story: a card's chronicle line, or a death or change a card caused. */
const isStoryEvent = (e: WorldEvent): boolean => e.type === 'story' || e.scope === 'player';

const npcsTagged = (state: GameState, tag: string): Npc[] =>
  sortedIds(state.npcs).flatMap((id) => {
    const n = state.npcs[id];
    return n?.tags.includes(tag) ? [n] : [];
  });

const round1 = (v: number): number => Math.round(v * 10) / 10;

// ---- You ----

export function playerView(state: GameState): PlayerView {
  const p: Player = requirePlayer(state, 'playerView');
  const clan = playerClanTag(state);
  const passing = p.presentedColor !== p.trueColor;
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
    passing,
    // Once passing as another Color, the clan is part of the secret.
    affiliation: !passing && clan !== null ? (CLANS[clan]?.name ?? null) : null,
    location: locRef(state, p.location),
    act: state.act,
    health: p.health,
    morale: p.morale,
    exposure: state.act >= 2 ? p.exposure : null,
    command: state.act >= 3 ? (p.command ?? 0) : null,
    patron: patronOf(state),
    sonsTrust: sonsTrustOf(state),
    sonsGone: sonsGoneIn(state),
    stats: { ...p.stats },
    reputation,
  };
}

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

/** "House Augustus" → "A", "The Sons of Ares" → "S" (as the viewer's standards). */
function initialOf(name: string): string {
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
      initial: initialOf(f.name),
    }));
}

// ---- People ----

const GROUP_ORDER: Record<PersonRow['group'], number> = { family: 0, clan: 1, others: 2 };

const colorName = (c: Color): string => c.charAt(0).toUpperCase() + c.slice(1);

function roleOf(state: GameState, npc: Npc, group: PersonRow['group'], clan: string | null): string {
  const clanName = clan !== null ? (CLANS[clan]?.name ?? 'the clan') : 'the clan';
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
export function peopleView(state: GameState): PersonRow[] {
  requirePlayer(state, 'peopleView');
  const { ids, clan } = knownIds(state);
  const rows: PersonRow[] = [];
  for (const id of ids) {
    const npc = state.npcs[id];
    if (!npc || id === state.player?.npc) continue;
    const group: PersonRow['group'] = npc.tags.includes(PLAYER_FAMILY_TAG)
      ? 'family'
      : npc.tags.includes(CLAN_TAG) || (clan !== null && npc.tags.includes(clan))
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
export function chronicleView(state: GameState, filter: ChronFilter): ChronSeason[] {
  const p = requirePlayer(state, 'chronicleView');
  const keep = (e: WorldEvent): boolean =>
    filter === 'all' ? true : filter === 'yours' ? isStoryEvent(e) : e.refs.includes(p.location);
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
    .filter((e) => e.type === 'story')
    .map((e) => e.text);
}

/** World news between two states from where the player was or is, grouped by season (oldest first), 4 lines each. */
export function meanwhile(before: GameState, after: GameState): MeanwhileGroup[] {
  const places = [before.player?.location, after.player?.location].filter(
    (l, i, all): l is LocId => l !== undefined && all.indexOf(l) === i,
  );
  const groups: (MeanwhileGroup & { all: ChronEntry[]; at: Set<LocId> })[] = [];
  for (const e of newEvents(before, after)) {
    if (e.type === 'story') continue;
    const at = places.filter((l) => e.refs.includes(l));
    if (at.length === 0) continue;
    let g = groups[groups.length - 1];
    if (g?.turn !== e.turn) {
      g = {
        turn: e.turn,
        season: seasonLabel(e.turn, after.startYear),
        place: '',
        entries: [],
        more: 0,
        all: [],
        at: new Set(),
      };
      groups.push(g);
    }
    g.all.push(entry(e));
    for (const l of at) g.at.add(l);
  }
  return groups.map(({ turn, season, all, at }) => ({
    turn,
    season,
    place: places
      .filter((l) => at.has(l))
      .map((l) => locRef(after, l).name)
      .join(' and '),
    entries: all.slice(0, MEANWHILE_MAX_LINES),
    more: Math.max(0, all.length - MEANWHILE_MAX_LINES),
  }));
}

/**
 * Meter changes (exposure from Act 2, command from Act 3), a move on the Sons' trust ladder, then known people who
 * died, then opinion changes of known people (the people as known after), then the living known people who remember
 * something new (one each, the newest), each in People order.
 */
export function resultChanges(before: GameState, after: GameState): Change[] {
  const a = requirePlayer(before, 'resultChanges');
  const b = requirePlayer(after, 'resultChanges');
  const changes: Change[] = [];
  const meters =
    after.act >= 3
      ? (['health', 'morale', 'exposure', 'command'] as const)
      : after.act >= 2
        ? (['health', 'morale', 'exposure'] as const)
        : (['health', 'morale'] as const);
  for (const meter of meters) {
    const from = a[meter] ?? 0;
    const to = b[meter] ?? 0;
    if (from !== to) changes.push({ k: 'meter', meter, from, to });
  }
  const trustFrom = before.flags[TRUST_FLAG];
  const trustTo = after.flags[TRUST_FLAG];
  if (typeof trustFrom === 'number' && typeof trustTo === 'number' && trustFrom !== trustTo && !sonsGoneIn(after))
    changes.push({ k: 'trust', from: trustFrom, to: trustTo });
  const people = peopleView(after);
  for (const row of people) {
    if (!row.alive && before.npcs[row.npc.id]?.alive === true) changes.push({ k: 'death', npc: row.npc });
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
 * (its band or numbers) or any rumour's band or holder changed; Houses when a house's power word, wars or reputation
 * changed (or a house appeared or fell); People when a known person's opinion, life or memories changed (or someone
 * new became known); Chronicle when anything new was written.
 */
export function changedTabs(before: GameState, after: GameState): SideTab[] {
  const changed = new Set<SideTab>();
  const wa = visibleWorld(before);
  const wb = visibleWorld(after);
  if (!same(wa.here, wb.here) || !same(wa.rumours, wb.rumours)) changed.add('world');
  if (!same(housesView(before), housesView(after))) changed.add('houses');
  const pa = new Map(peopleView(before).map((r) => [r.npc.id, r]));
  const pb = peopleView(after);
  const moved = (r: PersonRow): boolean => {
    const was = pa.get(r.npc.id);
    return was?.opinion !== r.opinion || was.alive !== r.alive || !same(was.memories, r.memories);
  };
  if (pb.some(moved)) {
    changed.add('people');
  }
  if (after.chronicle.length > before.chronicle.length) changed.add('chronicle');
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
  return state.act >= 3 && state.world.factions.fac_sons?.alive === false;
}

function sonsTrustOf(state: GameState): number | null {
  const v = state.flags[TRUST_FLAG];
  return state.act >= 3 && typeof v === 'number' ? v : null;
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
  /** Exposure at the end, from Act 2 on; null in Act 1. */
  exposure: number | null;
  /** Whom the player served in Act 3, or null if they never swore. */
  patron: Patron | null;
  /** How the Strike went (ENDING_FLAG): 'rising', 'gold', 'fallen', 'knifed', or null if it never came. */
  ending: 'rising' | 'gold' | 'fallen' | 'knifed' | null;
  /** Command at the end, from Act 3 on; null before. */
  command: number | null;
  /** The Sons' trust at the end, from Act 3 on; null before. */
  sonsTrust: number | null;
  /** The Sons of Ares were destroyed by the end of Act 3. */
  sonsGone: boolean;
  /** Everyone who knew the player was born Red: the living first, then by id. `kept` means alive and fond enough. */
  keepers: { npc: NamedRef<NpcId>; alive: boolean; kept: boolean }[];
  /** The known people who died during the game (the People tab's dead), without Eo when `eo` tells of her. */
  lost: PersonRow[];
  /** Eo's fate when the player was Darrow; null for an original Red. */
  eo: EoFate | null;
  /** Darrow was hanged and the Sons faked it, and the game went on long enough for him to learn it. */
  hangingFaked: boolean;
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

export function runSummary(state: GameState): RunSummary {
  const p = requirePlayer(state, 'runSummary');
  const act2From = state.act >= 2 ? actStart(state, 2) : null;
  const act3From = state.act >= 3 ? actStart(state, 3) : null;
  const acts: RunSummary['acts'] = [{ act: 1, place: ACT_PLACES[1], seasons: act2From ?? state.turn }];
  if (act2From !== null) acts.push({ act: 2, place: ACT_PLACES[2], seasons: (act3From ?? state.turn) - act2From });
  if (act3From !== null) acts.push({ act: 3, place: ACT_PLACES[3], seasons: state.turn - act3From });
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
    .filter((n): n is Npc => n?.knowsSecret === true)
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
    exposure: state.act >= 2 ? p.exposure : null,
    keepers,
    lost: peopleView(state).filter((r) => !r.alive && !(eo !== null && r.npc.id === EO_NPC)),
    eo,
    hangingFaked: hangingFakedIn(state),
    patron: patronOf(state),
    ending: endingOf(state),
    command: state.act >= 3 ? (p.command ?? 0) : null,
    sonsTrust: sonsTrustOf(state),
    sonsGone: sonsGoneIn(state),
  };
}
