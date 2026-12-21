// A small, hand-checkable world for system tests: four factions, four locations, a few NPCs.
// Use fixtureState(draft => { ... }) to tweak it, and runSystem(state, system) to apply a system immutably.

import { produce } from 'immer';
import { SAVE_VERSION } from '../../src/sim/constants';
import type { Faction, FacId, GameState, Location, Npc } from '../../src/sim/types';

const faction = (f: Omit<Faction, 'alive'>): Faction => ({ ...f, alive: true });

const location = (l: Partial<Location> & Pick<Location, 'id' | 'name' | 'controller'>): Location => ({
  population: { brown: 100 },
  unrest: 20,
  oppression: 40,
  resentment: 20,
  he3Output: 0,
  garrison: 10,
  homeOf: l.controller,
  ...l,
});

const npc = (n: Partial<Npc> & Pick<Npc, 'id' | 'name' | 'faction' | 'location'>): Npc => ({
  color: 'gold',
  age: 40,
  alive: true,
  traits: [],
  loyalty: 70,
  ambition: 50,
  opinionOfPlayer: 0,
  knowsSecret: false,
  tags: [],
  ...n,
});

function relations(pairs: [FacId, FacId, number][]): GameState['world']['relations'] {
  const out: GameState['world']['relations'] = {};
  for (const [a, b, v] of pairs) {
    (out[a] ??= {})[b] = v;
    (out[b] ??= {})[a] = v;
  }
  return out;
}

export function baseState(): GameState {
  return {
    version: SAVE_VERSION,
    seed: 1,
    turn: 0,
    startYear: 737,
    act: 1,
    status: 'playing',
    world: {
      quota: 100,
      factions: {
        fac_sovereign: faction({
          id: 'fac_sovereign',
          name: 'The Sovereign',
          kind: 'throne',
          temperament: 'cunning',
          power: 75,
          wealth: 500,
          reserve: 40,
          leader: 'npc_octavia',
        }),
        fac_augustus: faction({
          id: 'fac_augustus',
          name: 'House Augustus',
          kind: 'house',
          temperament: 'cunning',
          power: 65,
          wealth: 300,
          reserve: 40,
          leader: 'npc_nero',
        }),
        fac_bellona: faction({
          id: 'fac_bellona',
          name: 'House Bellona',
          kind: 'house',
          temperament: 'martial',
          power: 55,
          wealth: 220,
          reserve: 45,
          leader: 'npc_tiberius',
        }),
        fac_sons: faction({
          id: 'fac_sons',
          name: 'The Sons of Ares',
          kind: 'rebellion',
          temperament: 'cunning',
          power: 5,
          wealth: 30,
          reserve: 6,
          leader: 'npc_fitchner',
        }),
      },
      locations: {
        loc_lykos: location({
          id: 'loc_lykos',
          name: 'Lykos',
          controller: 'fac_augustus',
          population: { red: 900, gray: 5 },
          unrest: 40,
          oppression: 60,
          resentment: 55,
          he3Output: 100,
          garrison: 15,
        }),
        loc_phobos: location({ id: 'loc_phobos', name: 'Phobos', controller: 'fac_sovereign', garrison: 10 }),
        loc_olympia: location({ id: 'loc_olympia', name: 'Olympia', controller: 'fac_bellona', garrison: 30 }),
        loc_luna: location({ id: 'loc_luna', name: 'Luna', controller: 'fac_sovereign', garrison: 50 }),
      },
      relations: relations([
        ['fac_sovereign', 'fac_augustus', -15],
        ['fac_sovereign', 'fac_bellona', 20],
        ['fac_sovereign', 'fac_sons', -100],
        ['fac_augustus', 'fac_bellona', -80],
        ['fac_augustus', 'fac_sons', -90],
        ['fac_bellona', 'fac_sons', -90],
      ]),
      conflicts: [],
      disruption: {},
      sonsCells: { loc_lykos: 3 },
      lieRevealed: false,
      yearsShort: 0,
      ledger: { quota: 100, produced: 0, shipped: 0, shortfall: 0 },
      decisions: {},
    },
    npcs: {
      npc_octavia: npc({
        id: 'npc_octavia',
        name: 'Octavia au Lune',
        faction: 'fac_sovereign',
        location: 'loc_luna',
        age: 75,
        ambition: 80,
      }),
      npc_nero: npc({
        id: 'npc_nero',
        name: 'Nero au Augustus',
        faction: 'fac_augustus',
        location: 'loc_lykos',
        age: 68,
        ambition: 85,
      }),
      npc_adrius: npc({
        id: 'npc_adrius',
        name: 'Adrius au Augustus',
        faction: 'fac_augustus',
        location: 'loc_lykos',
        age: 16,
        ambition: 100,
        loyalty: 15,
      }),
      npc_tiberius: npc({
        id: 'npc_tiberius',
        name: 'Tiberius au Bellona',
        faction: 'fac_bellona',
        location: 'loc_olympia',
        age: 62,
        ambition: 75,
      }),
      npc_fitchner: npc({
        id: 'npc_fitchner',
        name: 'Fitchner au Barca',
        faction: 'fac_sons',
        location: 'loc_luna',
        age: 45,
      }),
      npc_darrow: npc({
        id: 'npc_darrow',
        name: 'Darrow',
        color: 'red',
        faction: null,
        location: 'loc_lykos',
        age: 16,
      }),
    },
    names: {
      gold: { given: ['Lucius', 'Livia', 'Gaius', 'Marcia'], particle: 'au', family: ['Falthe', 'Votum'] },
      red: { given: ['Tam', 'Orla', 'Bran'] },
    },
    chronicle: [],
    causeIndex: {},
    nextEventSeq: 1,
    player: null,
    pending: null,
    seasonCards: 0,
    lastResult: null,
    eventHistory: {},
    flags: {},
  };
}

export function fixtureState(mutate?: (draft: GameState) => void): GameState {
  return mutate ? produce(baseState(), mutate) : baseState();
}

/** Applies a (draft) => void system immutably, the way tick.ts will. */
export function runSystem(state: GameState, system: (draft: GameState) => void): GameState {
  return produce(state, system);
}
