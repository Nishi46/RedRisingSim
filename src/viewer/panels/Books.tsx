// The Books tab (viewer.md § The books): what happens in the novels and what became of each beat in this world, as of
// the season on the timeline. It works on a free world too, so one seed's two histories can be held against one list.

import { useMemo } from 'react';
import { seasonLabel, type CanonStatus } from '../../sim';
import { NARROW, matches } from '../responsive';
import { booksSoFar, booksTally, STATUS_WORDS } from '../selectors';
import { useViewer } from '../StoreContext';
import { currentState } from '../worldStore';
import { BOOKS_ID, WHY_TITLE_ID } from './books/focus';
import { HandTag, useHand } from './chronicle/HandTag';

/** One shape per status; the words beside it carry the meaning. */
function Mark({ status }: { status: CanonStatus }) {
  return (
    <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true" className="shrink-0" fill="none">
      {status === 'yours' && <circle cx="5" cy="5" r="3.5" fill="currentColor" />}
      {status === 'missed' && <path d="M1.5 1.5 L8.5 8.5 M8.5 1.5 L1.5 8.5" stroke="currentColor" strokeWidth="1.5" />}
      {status === 'otherwise' && <path d="M5 0.7 V9.3 L0.7 5 Z" fill="currentColor" />}
      {(status === 'happened' || status === 'otherwise' || status === 'waiting') && (
        <path
          d="M5 0.7 L9.3 5 L5 9.3 L0.7 5 Z"
          stroke="currentColor"
          fill={status === 'happened' ? 'currentColor' : 'none'}
        />
      )}
    </svg>
  );
}

const STATUS_TONE: Record<CanonStatus, string> = {
  happened: 'text-text',
  otherwise: 'text-text',
  missed: 'text-text-muted',
  waiting: 'text-text-faint',
  yours: 'text-text-muted',
};

const kindOfWorld = (follows: boolean, played: boolean): string => {
  if (played) return follows ? 'Your game follows the books.' : "Your game isn't following the books.";
  return follows
    ? 'This world follows the books. It is nudged, not scripted: a beat can come late, differently, or never.'
    : "This world isn't following the books. Whatever came here, it reached by itself, so it counts as another way.";
};

export function Books() {
  const state = useViewer(currentState);
  const book = useViewer((s) => s.book);
  const played = useViewer((s) => s.run !== null);
  const picked = useViewer((s) => s.event);
  const select = useViewer((s) => s.select);
  const hand = useHand();
  const progress = useMemo(() => booksSoFar(state, book), [state, book]);
  const events = useMemo(() => {
    const wanted = new Set(progress.flatMap((p) => p.events));
    return new Map(state.chronicle.filter((e) => wanted.has(e.id)).map((e) => [e.id, e]));
  }, [state, progress]);

  const open = (id: string) => {
    select({ kind: 'event', id });
    // In one column the Why panel is out of sight: go there, and it offers the way back.
    if (matches(NARROW)) document.getElementById(WHY_TITLE_ID)?.focus();
  };

  // From 1024 px it starts below the tabs, so the rows don't scroll under them.
  return (
    <section
      id={BOOKS_ID}
      className="absolute inset-0 overflow-auto px-6 pt-5 pb-12 lg:top-9 -outline-offset-2 max-lg:px-3 max-lg:pt-3 max-lg:pb-16"
      aria-label="The books so far"
      // Before any beat has an event there is nothing in it to focus, and it may still need scrolling.
      tabIndex={0}
    >
      <span className="eyebrow" aria-hidden="true">
        Libri
      </span>
      <h2 className="panel-title">The books so far</h2>
      {progress.length === 0 ? (
        <p className="empty m-0">There are no books to compare this world with.</p>
      ) : (
        <>
          <p className="empty m-0">{kindOfWorld(state.canon !== undefined, played)}</p>
          <p role="status" className="mt-1 mb-3 font-mono text-xs text-text">
            {booksTally(progress, state.turn)}
          </p>
          <ol aria-label="The books so far" className="m-0 list-none border-t border-hairline p-0">
            {progress.map(({ beat, status, events: ids }) => (
              <li
                key={beat.id}
                data-status={status}
                className="grid gap-x-4 border-b border-hairline py-1.5 sm:grid-cols-[168px_minmax(0,1fr)]"
              >
                <span className={`flex items-center gap-2 self-start text-xs leading-5 ${STATUS_TONE[status]}`}>
                  <Mark status={status} />
                  {STATUS_WORDS[status]}
                  <span className="sr-only">: </span>
                </span>
                <div className="min-w-0">
                  <p className={`m-0 ${ids.length > 0 ? 'text-text' : 'text-text-muted'}`}>{beat.title}</p>
                  {ids.map((id) => {
                    const event = events.get(id);
                    if (!event) return null;
                    const current = id === picked;
                    return (
                      <button
                        key={id}
                        type="button"
                        aria-current={current ? 'true' : undefined}
                        className={`block w-full px-2 py-0.5 text-left text-[12.5px] text-text-muted hover:text-text ${
                          current ? 'bg-accent/7 shadow-[inset_2px_0_var(--color-accent)]' : 'hover:bg-glass-raised'
                        }`}
                        onClick={() => {
                          open(id);
                        }}
                      >
                        <span className="font-mono text-[11px] text-text-faint">
                          {seasonLabel(event.turn, state.startYear)}
                        </span>{' '}
                        <HandTag hand={hand.get(id)} />
                        {event.text}
                      </button>
                    );
                  })}
                </div>
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}
