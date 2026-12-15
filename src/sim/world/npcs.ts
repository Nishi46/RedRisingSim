// NPCs (ARCHITECTURE.md §7.5): aging, natural death, and succession. Runs last in the tick, so it also replaces
// leaders killed earlier this season by war or revolt. No births in v0.1.

import { findCause, emit } from '../chronicle';
import {
  DEATH_AGE_START,
  DEATH_CHANCE_PER_YEAR,
  SEASONS_PER_YEAR,
  SUCCESSION_MIN_AGE,
  TEMPERAMENT_SHIFT_CHANCE,
  TRAIT_TEMPERAMENT,
} from '../constants';
import { rngFor } from '../rng';
import type { EventId, FacId, Faction, GameState, Npc, Temperament, Trait } from '../types';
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
  for (const faction of livingFactions(draft.world)) succeed(draft, faction);
}
