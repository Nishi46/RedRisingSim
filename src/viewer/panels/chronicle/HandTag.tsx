// YOU / FROM YOU before a chronicle line in the player's own game (viewer.md § Your game in the viewer).

import { useMemo } from 'react';
import type { EventId } from '../../../sim';
import { playerHand, type Hand } from '../../selectors';
import { useViewer } from '../../StoreContext';
import { currentState } from '../../worldStore';

const NOBODY: ReadonlyMap<EventId, Hand> = new Map();

/** Whose doing each event is, in a played game; empty in a world without a player. */
export function useHand(): ReadonlyMap<EventId, Hand> {
  const played = useViewer((s) => s.run !== null);
  const state = useViewer(currentState);
  return useMemo(() => (played ? playerHand(state) : NOBODY), [played, state]);
}

export function HandTag({ hand }: { hand: Hand | undefined }) {
  if (hand === undefined) return null;
  return (
    <>
      <span className="font-mono text-[9.5px] font-semibold tracking-[0.08em] text-accent uppercase">
        {hand === 'you' ? 'You' : 'From you'}
      </span>{' '}
    </>
  );
}
