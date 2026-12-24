// The player's story in the chronicle of their own game: the entries their cards wrote (the engine tags each with its
// card, 'event:<id>') and the world events that have one of those among their causes, at any depth.

import type { EventId, GameState, WorldEvent } from '../../sim';

export type Hand = 'you' | 'from-you';

const CARD_TAG = 'event:';

export const isYours = (e: Pick<WorldEvent, 'tags'>): boolean => e.tags.some((t) => t.startsWith(CARD_TAG));

/** Causes always point back in the chronicle, so one pass finds every consequence. Empty for a world with no player. */
export function playerHand(state: Pick<GameState, 'chronicle'>): ReadonlyMap<EventId, Hand> {
  const hand = new Map<EventId, Hand>();
  for (const e of state.chronicle) {
    if (isYours(e)) hand.set(e.id, 'you');
    else if (e.causes.some((c) => hand.has(c))) hand.set(e.id, 'from-you');
  }
  return hand;
}
