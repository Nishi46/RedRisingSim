// The Inspector (viewer.md § Inspector): explains the selected standard, place, person, Color or event and what it's
// tied to. A picked event shows here only while nothing is selected; the Why panel always has it. Clicking a tie or a recent event only calls the store's select(); the scene flies to the selection.

import { kindOf } from '../selectors';
import { useViewer } from '../StoreContext';
import { EntityView } from './inspector/EntityView';
import { EventView } from './inspector/EventView';

function Empty() {
  return (
    <>
      <h2 className="panel-title">Nothing selected</h2>
      <p className="empty">Select a standard, a place or a world to see what it is and what it&apos;s tied to.</p>
    </>
  );
}

/** `floating` is the cinematic card: the same inspector over the view, with a way to dismiss it. */
export function Inspector({ floating = false }: { floating?: boolean }) {
  // Primitives and stable references only, so zustand doesn't re-render on every store change.
  const history = useViewer((s) => s.history);
  const cursor = useViewer((s) => s.cursor);
  const id = useViewer((s) => s.selection?.id);
  const event = useViewer((s) => s.event);
  const select = useViewer((s) => s.select);
  const state = history[cursor];

  let body = <Empty />;
  if (state && id && kindOf(state, id) !== null) {
    body = <EntityView state={state} history={history} cursor={cursor} id={id} onSelect={select} />;
  } else if (state && event) {
    body = <EventView state={state} id={event} onSelect={select} />;
  }

  return (
    <aside
      data-floating={floating || undefined}
      className={
        floating
          ? 'panel absolute! top-2 right-2 z-5 max-h-[calc(100%-64px)] w-[340px] max-w-[calc(100%-16px)] overflow-auto max-lg:[&_button]:min-h-11 px-4 py-3.5'
          : 'panel col-start-3 row-start-2 overflow-auto px-4 py-3.5'
      }
      aria-label="Inspector"
      aria-live="polite"
    >
      <span className="eyebrow" aria-hidden="true">
        Inspectio
      </span>
      {floating && (
        <button
          type="button"
          className="absolute top-2 right-2 grid size-8 place-items-center text-text-muted hover:text-accent max-lg:size-11"
          aria-label="Clear the selection"
          onClick={() => {
            select(null);
          }}
        >
          ✕
        </button>
      )}
      {body}
    </aside>
  );
}
