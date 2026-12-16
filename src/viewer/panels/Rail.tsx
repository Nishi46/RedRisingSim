// The Lenses rail (viewer.md § Rail): the Lenses, then the Society pyramid.

import { LENSES, LENS_LABELS } from '../scene/types';
import { useViewer } from '../StoreContext';
import { RailPyramid } from './society/RailPyramid';

export function Rail() {
  const lenses = useViewer((s) => s.view.lenses);
  const toggleLens = useViewer((s) => s.toggleLens);
  return (
    <aside className="panel col-start-1 row-start-2 overflow-auto px-4 py-3.5" aria-label="Lenses">
      <span className="eyebrow" aria-hidden="true">
        Specula
      </span>
      <h2 className="panel-title">Lenses</h2>
      {LENSES.map((lens) => (
        <label key={lens} className="my-1 flex items-center gap-2 text-xs">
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
      <p className="my-1 text-[11px] text-text-faint">Keys work while focus is in the Worlds view.</p>
    </aside>
  );
}
