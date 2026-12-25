// The Lenses rail (viewer.md § Rail): the Lenses, then the Society pyramid. Below 1440 px it collapses to its pyramid
// icon, which opens it as a drawer (a bottom sheet below 1024 px).

import { useRef } from 'react';
import { DrawerClose, DRAWER, useDrawerClose } from '../responsive';
import { LENSES, LENS_LABELS } from '../scene/types';
import { useViewer } from '../StoreContext';
import { RailPyramid } from './society/RailPyramid';

const RAIL_ID = 'rail';

export function RailToggle({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  return (
    <div className="panel [grid-area:rail]">
      <button
        type="button"
        id="rail-toggle"
        className="grid h-10 w-full place-items-center text-text-muted hover:text-accent aria-expanded:text-accent"
        aria-label="Lenses and the Society"
        title="Lenses and the Society"
        aria-expanded={open}
        aria-controls={open ? RAIL_ID : undefined}
        onClick={onToggle}
      >
        <svg width="20" height="18" viewBox="0 0 20 18" aria-hidden="true" fill="currentColor">
          <path d="M7 1h6v4H7zM4 7h12v4H4zM1 13h18v4H1z" />
        </svg>
      </button>
    </div>
  );
}

/** `onClose` makes it a drawer. */
export function Rail({ onClose }: { onClose?: (() => void) | undefined }) {
  const root = useRef<HTMLElement>(null);
  const close = useDrawerClose(root, onClose, 'rail-toggle');
  const lenses = useViewer((s) => s.view.lenses);
  const toggleLens = useViewer((s) => s.toggleLens);
  return (
    <aside
      id={RAIL_ID}
      ref={root}
      className={`panel overflow-auto px-4 py-3.5 ${close ? `${DRAWER} lg:w-[260px]` : '[grid-area:rail]'}`}
      aria-label="Lenses"
    >
      <span className="eyebrow" aria-hidden="true">
        Specula
      </span>
      {close && <DrawerClose label="Close the lenses" onClick={close} />}
      <h2 className="panel-title">Lenses</h2>
      {LENSES.map((lens) => (
        <label key={lens} className="my-1 flex items-center gap-2 text-xs max-lg:my-0 max-lg:min-h-11">
          <input
            type="checkbox"
            className="accent-accent"
            checked={lenses.includes(lens)}
            onChange={() => {
              toggleLens(lens);
            }}
          />
          {LENS_LABELS[lens]}
        </label>
      ))}
      <h3 className="section-title">The Society</h3>
      <RailPyramid />
      <h3 className="section-title">Navigate</h3>
      <p className="my-1 text-[11.5px] text-text-muted">
        <kbd className="kbd">Esc</kbd> up · <kbd className="kbd">F</kbd> cinematic · <kbd className="kbd">H</kbd> the
        system
      </p>
      <p className="my-1 text-[11.5px] text-text-muted">
        <kbd className="kbd">Space</kbd> play · <kbd className="kbd">Shift</kbd>
        <kbd className="kbd">←</kbd>
        <kbd className="kbd">→</kbd> ten seasons · <kbd className="kbd">Home</kbd> <kbd className="kbd">End</kbd> first,
        last
      </p>
      <p className="my-1 text-[11px] text-text-faint">
        Keys work in the Worlds view and on the timeline, where <kbd className="kbd">←</kbd>{' '}
        <kbd className="kbd">→</kbd> step a season.
      </p>
    </aside>
  );
}
