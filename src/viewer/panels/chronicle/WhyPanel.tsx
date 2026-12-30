// Why did this happen? (viewer.md § Chronicle and Why): for the selected event, a one-line chain in gold mono and
// the indented cause tree on a gold lineage line. Every row selects its event. A cause already shown higher up says
// "(see above)" and isn't expanded again; the trace stops at DEPTH_STEP levels until "show deeper" is clicked.

import { useMemo, useState } from 'react';
import { seasonLabel, type GameState } from '../../../sim';
import { beatBehind, causeSummary, traceCauses } from '../../selectors';
import { NARROW, useMediaQuery } from '../../responsive';
import { useViewer } from '../../StoreContext';
import { currentState } from '../../worldStore';
import { backToList, BOOKS_ID, COMPARE_ID, WHY_TITLE_ID } from '../books/focus';
import { HandTag, useHand } from './HandTag';

export const DEPTH_STEP = 12;
const INDENT_PX = 14;

function WhyTrace({ state, eventId, onPick }: { state: GameState; eventId: string; onPick: (id: string) => void }) {
  const [limit, setLimit] = useState(DEPTH_STEP);
  const rows = useMemo(() => traceCauses(state, eventId, limit), [state, eventId, limit]);
  const hand = useHand();
  const summary = useMemo(() => causeSummary(state, eventId), [state, eventId]);

  if (rows.length === 0) {
    return <p className="empty">That event hasn&apos;t happened yet at this season.</p>;
  }
  const picked = rows[0]?.event;
  const beat = picked ? beatBehind(state, picked) : null;
  const cut = rows.some((r) => r.depth === limit && !r.repeated && r.event.causes.length > 0);

  return (
    <>
      <p className="mb-2 border border-hairline bg-accent/5 px-2.5 py-1.5 font-mono text-xs font-medium text-accent">
        {summary}
      </p>
      {beat && <p className="mb-2 text-[12.5px] text-text">The books had a hand in this: {beat.title}.</p>}
      <ul aria-label="Cause tree" className="m-0 list-none p-0">
        {rows.map(({ event, depth, repeated }, i) => (
          <li key={i} className="border-l border-hairline-strong" style={{ marginLeft: depth * INDENT_PX }}>
            <button
              type="button"
              aria-current={depth === 0 ? 'true' : undefined}
              className="w-full py-0.5 pl-2.5 text-left text-[12.5px] text-text hover:bg-glass-raised"
              onClick={() => {
                onPick(event.id);
              }}
            >
              {depth > 0 && (
                <span className="font-mono text-accent" aria-hidden="true">
                  ←{' '}
                </span>
              )}
              <span className={`font-mono text-[11px] ${depth === 0 ? 'font-semibold text-text' : 'text-text-faint'}`}>
                {event.id}
              </span>{' '}
              <span className="font-mono text-[11px] text-text-faint">{seasonLabel(event.turn, state.startYear)}</span>{' '}
              <HandTag hand={hand.get(event.id)} />
              {event.text}
              {repeated && (
                <>
                  {' '}
                  <span className="text-text-faint">(see above)</span>
                </>
              )}
            </button>
          </li>
        ))}
      </ul>
      {rows.length === 1 && !beat && (
        <p className="empty mt-2">A root event: nothing earlier in the chronicle caused it.</p>
      )}
      {cut && (
        <button
          type="button"
          className="mt-2 font-mono text-[11px] text-accent underline"
          onClick={() => {
            setLimit((l) => l + DEPTH_STEP);
          }}
        >
          Show deeper
        </button>
      )}
    </>
  );
}

export function WhyPanel() {
  const state = useViewer(currentState);
  const eventId = useViewer((s) => s.event);
  const select = useViewer((s) => s.select);
  const clearEvent = useViewer((s) => s.clearEvent);
  const tab = useViewer((s) => s.view.tab);
  const back = tab === 'books' ? BOOKS_ID : tab === 'compare' ? COMPARE_ID : null;
  const narrow = useMediaQuery(NARROW);

  return (
    <section className="panel overflow-auto px-4 py-3" aria-label="Why did this happen?">
      <span className="eyebrow" aria-hidden="true">
        Causae
      </span>
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="panel-title" id={WHY_TITLE_ID} tabIndex={-1}>
          Why did this happen?
        </h2>
        {eventId !== null && (
          <button
            type="button"
            className="px-1 text-text-muted hover:text-accent"
            aria-label="Clear the picked event"
            onClick={clearEvent}
          >
            ✕
          </button>
        )}
      </div>
      {back !== null && narrow && eventId !== null && (
        <button
          type="button"
          className="btn mb-2"
          onClick={() => {
            backToList(back);
          }}
        >
          {back === BOOKS_ID ? 'Back to the books' : 'Back to the comparison'}
        </button>
      )}
      {eventId === null ? (
        <p className="empty">Pick a chronicle entry to see why it happened.</p>
      ) : (
        <WhyTrace
          key={eventId}
          state={state}
          eventId={eventId}
          onPick={(id) => {
            select({ kind: 'event', id });
          }}
        />
      )}
    </section>
  );
}
