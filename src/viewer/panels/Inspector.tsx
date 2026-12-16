// The Inspector (viewer.md § Inspector): explains the selected standard, place, person, Color or event and what it's
// tied to. A picked event shows here only while nothing is selected; the Why panel always has it. Clicking a tie or a recent event only calls the store's select(); the scene flies to the selection.

import { useRef } from 'react';
import { DRAWER, DrawerClose, useDrawerClose } from '../responsive';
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

const PLACE = {
  card: 'absolute! top-2 right-2 z-5 max-h-[calc(100%-64px)] w-[340px] max-w-[calc(100%-16px)]',
  drawer: `${DRAWER} lg:mt-9 lg:mb-11 lg:w-[356px] lg:justify-self-end`,
  column: '[grid-area:inspector]',
} as const;

export interface InspectorProps {
  /** The cinematic card: the same inspector over the view, with a way to dismiss it. */
  floating?: boolean;
  /** Makes it a drawer, for windows with no room for the column. */
  onClose?: (() => void) | undefined;
}

export function Inspector({ floating = false, onClose }: InspectorProps) {
  // Primitives and stable references only, so zustand doesn't re-render on every store change.
  const history = useViewer((s) => s.history);
  const cursor = useViewer((s) => s.cursor);
  const id = useViewer((s) => s.selection?.id);
  const event = useViewer((s) => s.event);
  const select = useViewer((s) => s.select);
  const state = history[cursor];
  const root = useRef<HTMLElement>(null);
  const close = useDrawerClose(root, onClose, 'view');

  let body = <Empty />;
  if (state && id && kindOf(state, id) !== null) {
    body = <EntityView state={state} history={history} cursor={cursor} id={id} onSelect={select} />;
  } else if (state && event) {
    body = <EventView state={state} id={event} onSelect={select} />;
  }

  return (
    <aside
      data-floating={floating || undefined}
      ref={root}
      className={`panel overflow-auto px-4 py-3.5 ${PLACE[floating ? 'card' : close ? 'drawer' : 'column']}`}
      aria-label="Inspector"
      aria-live="polite"
    >
      <span className="eyebrow" aria-hidden="true">
        Inspectio
      </span>
      {floating && (
        <DrawerClose
          label="Clear the selection"
          onClick={() => {
            select(null);
          }}
        />
      )}
      {close && <DrawerClose label="Close the inspector" onClick={close} />}
      {body}
    </aside>
  );
}
