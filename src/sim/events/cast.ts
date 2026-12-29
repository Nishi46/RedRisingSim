// Casting (ARCHITECTURE.md §8): binds each role of an event card to a living NPC when the card is drawn.
// Roles are filled in sorted role-name order, each from its own seeded stream, so the same state always gives the
// same cast. An NPC plays at most one role per card. A pick is only kept if every required role still left can be
// filled, so an early role never takes the one NPC a later role needed; the card is ineligible (null) only when no
// valid cast exists at all.

import { rngFor } from '../rng';
import type { GameState, NpcId } from '../types';
import type { CastRole, EventDef } from './dsl';
import { regencyRole, seatingOf } from './heads';
import { isSpokenFor, publicFace } from './mask';
import { closestOf, remembersAny } from './memory';

function needsPlayer(role: CastRole): boolean {
  return role.sameLocationAsPlayer === true || role.opinion !== undefined;
}

/** Living NPCs that pass every filter of the role, as the world sees them, and aren't taken, sorted by id; never the one the player is. */
export function castCandidates(state: GameState, role: CastRole, taken: Iterable<NpcId> = []): NpcId[] {
  const player = state.player;
  if (needsPlayer(role) && player === null) {
    throw new Error('A cast role filters on the player (sameLocationAsPlayer or opinion), but there is no player');
  }
  const takenSet = new Set(taken);
  const out: NpcId[] = [];
  for (const id of Object.keys(state.npcs).sort() as NpcId[]) {
    const record = state.npcs[id];
    if (!record?.alive || takenSet.has(id) || player?.npc === id) continue;
    // A card casts whoever they pass for: one that wants a Red never gets somebody the world takes for a Gold.
    const npc = publicFace(record);
    if (role.npc !== undefined && role.npc !== id) continue;
    if (role.npc === undefined && isSpokenFor(state, record)) continue;
    if (role.color && !role.color.includes(npc.color)) continue;
    if (role.tags && !role.tags.every((t) => npc.tags.includes(t))) continue;
    if (role.notTags?.some((t) => npc.tags.includes(t))) continue;
    if (role.faction !== undefined && npc.faction !== role.faction) continue;
    if (role.sameLocationAsPlayer && npc.location !== player?.location) continue;
    if (role.opinion && (npc.opinionOfPlayer < role.opinion[0] || npc.opinionOfPlayer > role.opinion[1])) continue;
    if (role.remembers && !remembersAny(npc, role.remembers)) continue;
    if (role.newHead && seatingOf(state, id, role.newHead) === null) continue;
    if (role.regency && regencyRole(state, role.regency)?.id !== id) continue;
    if (role.age && (npc.age < role.age[0] || npc.age > role.age[1])) continue;
    out.push(id);
  }
  if (!role.closest) return out;
  const id = closestOf(
    out.flatMap((c) => state.npcs[c] ?? []),
    role.remembers,
  );
  return id === null ? [] : [id];
}

/** Can every one of these roles get its own NPC from its candidates, none of them in `taken`? (bipartite matching) */
function canFill(roles: readonly NpcId[][], taken: ReadonlySet<NpcId>): boolean {
  const holder = new Map<NpcId, number>();
  const tryRole = (r: number, seen: Set<NpcId>): boolean => {
    for (const id of roles[r] ?? []) {
      if (taken.has(id) || seen.has(id)) continue;
      seen.add(id);
      const other = holder.get(id);
      if (other === undefined || tryRole(other, seen)) {
        holder.set(id, r);
        return true;
      }
    }
    return false;
  };
  return roles.every((_, r) => tryRole(r, new Set()));
}

/**
 * Who plays each role of the event, or null if a required role can't be filled (the event isn't eligible).
 * An optional role nobody can play is left out. No cast gives {}.
 */
export function castEvent(state: GameState, def: Pick<EventDef, 'id' | 'cast'>): Record<string, NpcId> | null {
  const roles = def.cast ?? {};
  const names = Object.keys(roles).sort();
  const pools = names.map((name) => castCandidates(state, roles[name] ?? {}));
  const required = names.map((name) => roles[name]?.optional !== true);

  const requiredFrom = (i: number): NpcId[][] => pools.filter((_, j) => j >= i && required[j]);
  const taken = new Set<NpcId>();
  if (!canFill(requiredFrom(0), taken)) return null;

  const cast: Record<string, NpcId> = {};
  names.forEach((name, i) => {
    const rest = requiredFrom(i + 1);
    const rng = rngFor(state, 'events', `cast:${def.id}:${name}`);
    const left = (pools[i] ?? []).filter((id) => !taken.has(id));
    // Draw at random; drop a draw that would leave a later required role with nobody, and draw again.
    while (left.length > 0) {
      const id = rng.pick(left);
      taken.add(id);
      if (canFill(rest, taken)) {
        cast[name] = id;
        return;
      }
      taken.delete(id);
      left.splice(left.indexOf(id), 1);
    }
    // Only an optional role can end up here: the matching check above guarantees required ones a pick.
  });
  return cast;
}
