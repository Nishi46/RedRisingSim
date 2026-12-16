// NPCs (ARCHITECTURE.md §7.5): aging, natural death, births, and succession. Runs last in the tick, so it also replaces
// leaders killed earlier this season by war or revolt.

import { findCause, emit } from '../chronicle';
import {
  BIRTH_CHANCE_PER_MISSING,
  DEATH_AGE_START,
  DEATH_CHANCE_PER_YEAR,
  ELDER_AGE,
  INHERIT_TRAIT_CHANCE,
  LOW_COLORS,
  NEWBORN_AMBITION,
  NEWBORN_LOYALTY,
  PARENT_AGE_MAX,
  PARENT_AGE_MIN,
  SEASONS_PER_YEAR,
  SUCCESSION_MIN_AGE,
  TEMPERAMENT_SHIFT_CHANCE,
  TRAIT_TEMPERAMENT,
} from '../constants';
import { drawNewName, familyOf } from '../names';
import { rngFor } from '../rng';
import {
  TRAITS,
  type EventId,
  type FacId,
  type Faction,
  type GameState,
  type Npc,
  type NpcId,
  type Temperament,
  type Trait,
} from '../types';
import { fallHouse } from './fall';
import { getNpc, livingFactions, sortedIds } from './helpers';

export function annualDeathChance(age: number): number {
  return Math.max(0, age - DEATH_AGE_START) * DEATH_CHANCE_PER_YEAR;
}

export function temperamentFromTraits(traits: readonly Trait[]): Temperament | null {
  for (const t of traits) {
    const temperament = TRAIT_TEMPERAMENT[t];
    if (temperament) return temperament;
  }
  return null;
}

/**
 * The heir: the living adult member with the highest ambition, ties to the lowest id. Houses and the throne are Gold
 * and take only a Gold heir (their Gray soldiers and Copper clerks serve them, they don't inherit them); the
 * rebellion can be led by anyone.
 */
export function pickSuccessor(state: Pick<GameState, 'npcs' | 'world'>, faction: FacId): Npc | null {
  const goldOnly = state.world.factions[faction]?.kind !== 'rebellion';
  let best: Npc | null = null;
  for (const id of sortedIds(state.npcs)) {
    const n = getNpc(state, id);
    if (!n.alive || n.faction !== faction || n.age < SUCCESSION_MIN_AGE) continue;
    if (goldOnly && n.color !== 'gold') continue;
    if (!best || n.ambition > best.ambition) best = n;
  }
  return best;
}

/** Thrones and rebellions endure without an heir; only houses fall for want of one. */
const canFall = (f: Faction): boolean => f.kind === 'house';

function ageAndDie(draft: GameState): void {
  if (draft.turn <= 0 || draft.turn % SEASONS_PER_YEAR !== 0) return;
  for (const id of sortedIds(draft.npcs)) {
    const npc = getNpc(draft, id);
    if (!npc.alive) continue;
    npc.age += 1;
    if (!rngFor(draft, 'npcs', id).chance(annualDeathChance(npc.age))) continue;
    npc.alive = false;
    const faction = npc.faction ? draft.world.factions[npc.faction] : undefined;
    const role = faction?.alive && faction.leader === id ? `, head of ${faction.name},` : '';
    emit(draft, {
      type: 'npc_death',
      text: `${npc.name}${role} died of old age at ${String(npc.age)}.`,
      refs: npc.faction ? [id, npc.faction] : [id],
      deltas: [{ entity: id, field: 'alive', from: 1, to: 0 }],
      tags: ['natural'],
    });
  }
}

/** Marks people born during the run, as against those the world started with. */
export const BORN_TAG = 'born';

/**
 * The line a person belongs to, or null if none is kept up: a fallen faction's people, and the unaffiliated Golds,
 * who are the Institute's students and don't settle there.
 */
function lineOf(draft: GameState, npc: Npc): string | null {
  if (npc.faction) return draft.world.factions[npc.faction]?.alive ? `${npc.faction}:${npc.color}` : null;
  return LOW_COLORS.includes(npc.color) ? `${npc.location}:${npc.color}` : null;
}

/** Once a year, lines short of young people may have a child, if someone is left to be its parent. */
function births(draft: GameState): void {
  if (draft.turn <= 0 || draft.turn % SEASONS_PER_YEAR !== 0) return;
  const lines = new Map<string, { founders: number; /** Under ELDER_AGE. */ living: number; parents: Npc[] }>();
  let born = 0;
  for (const id of sortedIds(draft.npcs)) {
    const npc = getNpc(draft, id);
    const founder = !npc.tags.includes(BORN_TAG);
    if (!founder) born += 1;
    const key = lineOf(draft, npc);
    if (!key) continue;
    const line = lines.get(key) ?? { founders: 0, living: 0, parents: [] };
    lines.set(key, line);
    if (founder) line.founders += 1;
    if (!npc.alive) continue;
    if (npc.age < ELDER_AGE) line.living += 1;
    if (npc.age >= PARENT_AGE_MIN && npc.age <= PARENT_AGE_MAX) line.parents.push(npc);
  }

  const names = new Set(Object.values(draft.npcs).map((n) => n.name));
  for (const [key, { founders, living, parents }] of lines) {
    const rng = rngFor(draft, 'npcs', `birth:${key}`);
    if (parents.length === 0 || !rng.chance((founders - living) * BIRTH_CHANCE_PER_MISSING)) continue;
    const parent = rng.pick(parents);
    const table = draft.names[parent.color];
    if (!table) continue; // no names for this Color: the content doesn't follow its families
    born += 1;
    const id: NpcId = `npc_born_${String(born).padStart(4, '0')}`;
    const name = drawNewName(table, rng, names, familyOf(parent.name, table));
    names.add(name);
    const trait =
      parent.traits.length > 0 && rng.chance(INHERIT_TRAIT_CHANCE) ? rng.pick(parent.traits) : rng.pick(TRAITS);
    draft.npcs[id] = {
      id,
      name,
      color: parent.color,
      age: 0,
      alive: true,
      faction: parent.faction,
      location: parent.location,
      traits: [trait],
      loyalty: rng.int(...NEWBORN_LOYALTY),
      ambition: rng.int(...NEWBORN_AMBITION),
      opinionOfPlayer: 0,
      knowsSecret: false,
      tags: [BORN_TAG],
    };
    // Only a possible heir is news.
    const faction = parent.faction ? draft.world.factions[parent.faction] : undefined;
    if (!faction || faction.kind === 'rebellion' || parent.color !== 'gold') continue;
    emit(draft, {
      type: 'birth',
      text: `${name} was born to ${parent.name} of ${faction.name}.`,
      refs: [id, parent.id, faction.id],
    });
  }
}

function succeed(draft: GameState, faction: Faction): void {
  const oldId = faction.leader;
  const old = draft.npcs[oldId];
  if (old?.alive) return;
  const cause: EventId | null = old ? findCause(draft, oldId, 'npc_death') : null;
  const oldRefs = old ? [oldId] : [];
  const oldName = old?.name ?? 'its lord';

  const heir = pickSuccessor(draft, faction.id);
  if (!heir) {
    if (!canFall(faction)) return; // the throne and the Sons hold on leaderless; a later ticket can raise a new leader
    fallHouse(draft, faction.id, {
      text: `With ${oldName} dead and no heir of age, ${faction.name} fell.`,
      causes: [cause],
      refs: oldRefs,
      tags: ['no-heir'],
    });
    return;
  }

  faction.leader = heir.id;
  const suggested = temperamentFromTraits(heir.traits);
  const shift =
    suggested !== null &&
    suggested !== faction.temperament &&
    rngFor(draft, 'npcs', `${heir.id}:temperament`).chance(TEMPERAMENT_SHIFT_CHANCE);
  if (shift) faction.temperament = suggested;
  const kin = faction.kind === 'house' ? 'the house' : faction.kind === 'throne' ? 'the throne' : 'the rebellion';
  emit(draft, {
    type: 'succession',
    text: `${heir.name} succeeded ${oldName} at the head of ${faction.name}${shift ? `, and ${kin} turns ${suggested}` : ''}.`,
    refs: [faction.id, ...oldRefs, heir.id],
    causes: [cause],
    tags: shift ? [`temperament:${suggested}`] : [],
  });
}

export function npcsTick(draft: GameState): void {
  ageAndDie(draft);
  births(draft);
  for (const faction of livingFactions(draft.world)) succeed(draft, faction);
}
