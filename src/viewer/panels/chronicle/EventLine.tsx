// One event of the world on screen as a line to press, in the Books and Compare tabs: it picks the event, and the Why
// panel explains it.

import { seasonLabel, type WorldEvent } from '../../../sim';
import { NARROW, matches } from '../../responsive';
import { useViewer } from '../../StoreContext';
import { currentState } from '../../worldStore';
import { WHY_TITLE_ID } from '../books/focus';
import { HandTag, useHand } from './HandTag';

export function EventLine({ event }: { event: WorldEvent }) {
  const current = useViewer((s) => s.event === event.id);
  const startYear = useViewer((s) => currentState(s).startYear);
  const select = useViewer((s) => s.select);
  const hand = useHand();
  return (
    <button
      type="button"
      aria-current={current ? 'true' : undefined}
      className={`block w-full content-start px-2 py-0.5 text-left text-[12.5px] text-text-muted hover:text-text ${
        current ? 'bg-accent/7 shadow-[inset_2px_0_var(--color-accent)]' : 'hover:bg-glass-raised'
      }`}
      onClick={() => {
        select({ kind: 'event', id: event.id });
        // In one column the Why panel is out of sight: go there, and it offers the way back.
        if (matches(NARROW)) document.getElementById(WHY_TITLE_ID)?.focus();
      }}
    >
      <span className="font-mono text-[11px] text-text-faint">{seasonLabel(event.turn, startYear)}</span>{' '}
      <HandTag hand={hand.get(event.id)} />
      {event.text}
    </button>
  );
}
