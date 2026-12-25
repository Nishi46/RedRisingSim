// New heads (ARCHITECTURE.md §8): cards about a house or the throne changing hands. The world decides who inherits or
// seizes a seat (world/npcs.ts); this only reads the chronicle, so a card can cast whoever has just sat down and cite
// the event that seated them.

import { NEW_HEAD_WITHIN } from '../constants';
import type { EventId, Faction, GameState, NpcId, WorldEvent } from '../types';
import { resolveFac } from './command';
import type { NewHead } from './dsl';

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
