// The Inspector (viewer.md § Inspector): explains the selected standard, place, person, Color or event and what it's
// tied to. Clicking a tie or a recent event only calls the store's select(); the scene flies to the selection.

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

export function Inspector() {
  // Primitives and stable references only, so zustand doesn't re-render on every store change.
  const history = useViewer((s) => s.history);
  const cursor = useViewer((s) => s.cursor);
  const kind = useViewer((s) => s.selection?.kind);
  const id = useViewer((s) => s.selection?.id);
  const select = useViewer((s) => s.select);
  const state = history[cursor];

  let body = <Empty />;
  if (state && id && kind === 'event') {
    body = <EventView state={state} id={id} onSelect={select} />;
  } else if (state && id && kind === 'node' && kindOf(state, id) !== null) {
    body = <EntityView state={state} history={history} cursor={cursor} id={id} onSelect={select} />;
  }

  return (
    <aside
      className="panel col-start-3 row-start-2 overflow-auto px-4 py-3.5"
      aria-label="Inspector"
      aria-live="polite"
    >
      <span className="eyebrow" aria-hidden="true">
        Inspectio
      </span>
      {body}
    </aside>
  );
}
