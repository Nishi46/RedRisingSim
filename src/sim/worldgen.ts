// Builds the starting GameState from injected content (ARCHITECTURE.md §3: sim never imports content). Generated
// filler NPCs come from the 'worldgen' stream, so the same seed always produces the same people.

import { OPINION_MAX, OPINION_MIN, SAVE_VERSION, STAT_MAX, STAT_MIN } from './constants';
import { drawNewName } from './names';
import { rngFor, type Rng } from './rng';
import { normaliseLanes } from './world/lanes';
import {
  STAT_KEYS,
  TRAITS,
  type FacId,
  type Faction,
  type FillerSpec,
  type GameState,
  type Household,
  type LocId,
  type Location,
  type NameTable,
  type Npc,
  type NpcId,
  type Player,
  type PlayerDef,
  type World,
  type WorldContent,
} from './types';

export interface NewGameInput {
  seed: number;
  content: WorldContent;
  /** Game mode: who the player starts as. Left out, the world runs with no player. */
  player?: PlayerDef;
  /** Canon mode (docs/CANON_MODE.md): nudge history toward the books. */
  canon?: boolean;
}

export function newGame({ seed, content, player, canon = false }: NewGameInput): GameState {
  const rng = rngFor({ seed, turn: 0 }, 'worldgen');
  if (canon && !content.canon) throw new Error('newGame: this content has no canon beats to follow');

  const factions: Record<FacId, Faction> = {};
  for (const f of content.factions) factions[f.id] = { ...f, alive: true };

  const locations: Record<LocId, Location> = {};
  for (const l of content.locations) locations[l.id] = { ...l, homeOf: l.controller, population: { ...l.population } };

  const relations: World['relations'] = {};
  for (const { a, b, value } of content.relations) {
    (relations[a] ??= {})[b] = value;
    (relations[b] ??= {})[a] = value;
  }

  const npcs: Record<NpcId, Npc> = {};
  for (const n of content.npcs) {
    npcs[n.id] = {
      ...n,
      traits: [...n.traits],
      tags: [...n.tags],
      alive: true,
      opinionOfPlayer: 0,
      knowsSecret: false,
    };
  }
  const usedNames = new Set(content.npcs.map((n) => n.name));
  // Plain code-unit comparison, not localeCompare: sort order must not depend on the machine's locale.
  for (const spec of [...content.fillers].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))) {
    for (const npc of generateFillers(spec, content.names[spec.color], rng, usedNames)) npcs[npc.id] = npc;
  }
  if (player?.household)
    addHousehold(npcs, player.household, player.npc, player.name, { seed, names: content.names, usedNames });
  if (player?.opinions) setOpinions(npcs, player.opinions);
  if (player?.kin) addKin(npcs, player.kin);

  return {
    version: SAVE_VERSION,
    seed,
    turn: 0,
    startYear: content.startYear,
    act: 1,
    status: 'playing',
    world: {
      quota: content.quota,
      yearsShort: 0,
      locations,
      factions,
      relations,
      conflicts: [],
      lanes: normaliseLanes(content.lanes ?? []),
      disruption: {},
      sonsCells: { ...content.sonsCells },
      lieRevealed: false,
      ledger: { quota: content.quota, produced: 0, shipped: 0, shortfall: 0 },
      decisions: {},
    },
    npcs,
    names: content.names,
    chronicle: [],
    causeIndex: {},
    nextEventSeq: 1,
    player: player ? createPlayer(player, { seed, locations, npcs, names: content.names }) : null,
    pending: null,
    seasonCards: 0,
    lastResult: null,
    eventHistory: {},
    flags: {},
    ...(canon && content.canon ? { canon: content.canon } : {}),
  };
}

/**
 * Adds the player's own house, each person named by the seed. The draws have their own stream, so the rest of the world
 * is the one every other player gets. `given` is the name typed for the player's own record: a bare first name takes
 * the house's name.
 */
function addHousehold(
  npcs: Record<NpcId, Npc>,
  household: Household,
  self: NpcId | undefined,
  given: string | undefined,
  world: { seed: number; names: WorldContent['names']; usedNames: Set<string> },
): void {
  if (household.names.length === 0) throw new Error('The player’s household has no family name to pick');
  const rng = rngFor({ seed: world.seed, turn: 0 }, 'worldgen', 'household');
  const house = rng.pick(household.names);
  // First names too, so a card never shows two people of the house, or the house and a canon character, alike.
  const givenNames = new Set([...world.usedNames].map((n) => n.split(' ')[0]));
  for (const { blood, given: own, ...def } of household.people) {
    if (npcs[def.id]) throw new Error(`The player's household adds ${def.id}, who is already in the world`);
    const table = own ? { ...world.names[def.color], given: [...own] } : world.names[def.color];
    if (!table) throw new Error(`No name table for ${def.id} (${def.color})`);
    const free = table.given.filter((g) => !givenNames.has(g));
    const drawn = drawNewName(
      { ...table, given: free.length > 0 ? free : table.given },
      rng,
      world.usedNames,
      blood ? house : undefined,
    );
    const typed = def.id === self ? given?.trim() : undefined;
    const name = !typed
      ? drawn
      : typed.includes(' ') || !table.particle
        ? typed
        : `${typed} ${table.particle} ${house}`;
    world.usedNames.add(name);
    givenNames.add(name.split(' ')[0]);
    npcs[def.id] = {
      ...def,
      name,
      traits: [...def.traits],
      tags: [...def.tags],
      alive: true,
      opinionOfPlayer: 0,
      knowsSecret: false,
    };
  }
}

/** The player's starting ties: each named NPC's opinion of the player. */
function setOpinions(npcs: Record<NpcId, Npc>, opinions: Partial<Record<NpcId, number>>): void {
  for (const [id, v] of Object.entries(opinions)) {
    const npc = npcs[id as NpcId];
    if (!npc) throw new Error(`The player starts with an opinion from ${id}, who isn't an NPC`);
    if (v === undefined || !Number.isFinite(v) || v < OPINION_MIN || v > OPINION_MAX) {
      throw new Error(
        `${id}'s starting opinion of the player is ${String(v)}; it must be from ${String(OPINION_MIN)} to ${String(OPINION_MAX)}`,
      );
    }
    npc.opinionOfPlayer = v;
  }
}

/** Marks the player's family: each named NPC's role tags, once each. */
function addKin(npcs: Record<NpcId, Npc>, kin: NonNullable<PlayerDef['kin']>): void {
  for (const [id, tags] of Object.entries(kin)) {
    const npc = npcs[id as NpcId];
    if (!npc) throw new Error(`The player's family names ${id}, who isn't an NPC`);
    npc.tags = [...new Set([...npc.tags, ...(tags ?? [])])];
  }
}

/** The player from its definition. The name draw has its own stream, so it never shifts the world's generation. */
function createPlayer(
  def: PlayerDef,
  world: { seed: number; locations: Record<LocId, Location>; npcs: Record<NpcId, Npc>; names: WorldContent['names'] },
): Player {
  const place = world.locations[def.location];
  if (!place) throw new Error(`The player starts at ${def.location}, which isn't a location`);
  for (const stat of STAT_KEYS) {
    const v = def.stats[stat];
    if (!Number.isInteger(v) || v < STAT_MIN || v > STAT_MAX) {
      throw new Error(
        `The player's ${stat} is ${String(v)}; it must be a whole number from ${String(STAT_MIN)} to ${String(STAT_MAX)}`,
      );
    }
  }
  const self = def.npc === undefined ? undefined : world.npcs[def.npc];
  if (def.npc !== undefined && self?.location !== def.location) {
    throw new Error(`The player is ${def.npc}, who isn't an NPC living at ${def.location}`);
  }
  return {
    // A household's record already carries the name typed for the player.
    name: (def.household ? self?.name : undefined) ?? def.name ?? self?.name ?? playerName(world, place.name),
    ...(def.npc === undefined ? {} : { npc: def.npc }),
    trueColor: def.born ?? 'red',
    presentedColor: def.born ?? 'red',
    stats: { ...def.stats },
    health: def.health,
    morale: def.morale,
    exposure: 0,
    location: def.location,
    reputation: { ...def.reputation },
  };
}

function playerName(
  world: { seed: number; npcs: Record<NpcId, Npc>; names: WorldContent['names'] },
  place: string,
): string {
  const table = world.names.red;
  if (!table || table.given.length === 0) throw new Error('No Red name table to name the player from');
  const rng = rngFor({ seed: world.seed, turn: 0 }, 'worldgen', 'player');
  const used = new Set(Object.values(world.npcs).map((n) => n.name));
  const given = new Set(Object.values(world.npcs).map((n) => n.name.split(' ')[0]));
  const free = table.given.filter((g) => !given.has(g) && !used.has(`${g} of ${place}`));
  return `${rng.pick(free.length > 0 ? free : table.given)} of ${place}`;
}

function generateFillers(spec: FillerSpec, table: NameTable | undefined, rng: Rng, usedNames: Set<string>): Npc[] {
  if (!table || table.given.length === 0) throw new Error(`No name table for filler ${spec.id} (${spec.color})`);
  return Array.from({ length: spec.count }, (_, i): Npc => {
    const name = drawNewName(table, rng, usedNames, spec.family);
    usedNames.add(name);
    return {
      id: `npc_f_${spec.id}_${String(i + 1).padStart(2, '0')}`,
      name,
      color: spec.color,
      age: rng.int(spec.ageRange[0], spec.ageRange[1]),
      alive: true,
      faction: spec.faction,
      location: spec.location,
      traits: [rng.pick(TRAITS)],
      loyalty: rng.int(30, 80),
      ambition: rng.int(10, 70),
      opinionOfPlayer: 0,
      knowsSecret: false,
      tags: ['filler', `filler:${spec.id}`, ...spec.tags],
    };
  });
}
