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
      <span className="mr-0.5 inline-block rounded-panel border border-current px-1 font-mono text-[9.5px] leading-3.5 font-semibold tracking-[0.08em] text-event uppercase">
        {hand === 'you' ? 'You' : 'From you'}
        <span className="sr-only">:</span>
      </span>{' '}
    </>
  );
}
