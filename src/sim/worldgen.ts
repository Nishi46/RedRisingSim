// Builds the starting GameState from injected content (ARCHITECTURE.md §3: sim never imports content). Generated
// filler NPCs come from the 'worldgen' stream, so the same seed always produces the same people.

import { SAVE_VERSION } from './constants';
import { drawNewName } from './names';
import { rngFor, type Rng } from './rng';
import {
  TRAITS,
  type FacId,
  type Faction,
  type FillerSpec,
  type GameState,
  type LocId,
  type Location,
  type NameTable,
  type Npc,
  type NpcId,
  type World,
  type WorldContent,
} from './types';

export interface NewGameInput {
  seed: number;
  content: WorldContent;
}

export function newGame({ seed, content }: NewGameInput): GameState {
  const rng = rngFor({ seed, turn: 0 }, 'worldgen');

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

  return {
    version: SAVE_VERSION,
    seed,
    turn: 0,
    startYear: content.startYear,
    world: {
      quota: content.quota,
      yearsShort: 0,
      locations,
      factions,
      relations,
      conflicts: [],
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
  };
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
