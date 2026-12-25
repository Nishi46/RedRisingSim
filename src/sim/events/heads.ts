// New heads (ARCHITECTURE.md §8): cards about a house or the throne changing hands. The world decides who inherits or
// seizes a seat (world/npcs.ts); this only reads the chronicle, so a card can cast whoever has just sat down and cite
// the event that seated them.

import { NEW_HEAD_WITHIN } from '../constants';
import type { EventId, FacId, Faction, GameState, NpcId, WorldEvent } from '../types';
import { resolveFac } from './command';
import type { InRegency, NewHead } from './dsl';

const isUsurpation = (e: WorldEvent): boolean => e.type === 'dispute_ended' && e.tags.includes('usurped');

function wanted(state: GameState, f: Faction, of: NewHead['of']): boolean {
  if (of === 'house') return f.kind === 'house' && f.id !== resolveFac(state, 'patron');
  return f.id === resolveFac(state, of);
}

/** The event that seated this NPC at the head of a faction the filter names, or null if none did recently enough. */
export function seatingOf(state: GameState, id: NpcId, filter: NewHead): EventId | null {
  const led = Object.values(state.world.factions).filter(
    (f) => f.alive && f.leader === id && wanted(state, f, filter.of),
  );
  if (led.length === 0) return null;
  const since = state.turn - (filter.within ?? NEW_HEAD_WITHIN);
  for (let i = state.chronicle.length - 1; i >= 0; i--) {
    const e = state.chronicle[i];
    if (!e || e.turn < since) break;
    const usurped = isUsurpation(e);
    if (e.type !== 'succession' && e.type !== 'regency' && !usurped) continue;
    if (!e.refs.includes(id) || !led.some((f) => e.refs.includes(f.id))) continue;
    const how = usurped ? 'usurped' : e.tags.includes('of-age') ? 'of-age' : 'inherited';
    return filter.how === undefined || filter.how === how ? e.id : null;
  }
  return null;
}

/**
 * Who fills this side of a regency the filter names, and the event that began it; null if no such seat is held for a
 * child. The first by faction id, so a card's regent and heir are always of the same seat.
 */
export function regencyRole(state: GameState, filter: InRegency): { id: NpcId; event: EventId } | null {
  for (const fac of Object.keys(state.world.factions).sort() as FacId[]) {
    const f = state.world.factions[fac];
    if (!f?.alive || !f.regency || !wanted(state, f, filter.of)) continue;
    return { id: filter.as === 'regent' ? f.leader : f.regency.heir, event: f.regency.event };
  }
  return null;
}
