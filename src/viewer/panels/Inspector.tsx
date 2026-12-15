// The Inspector (viewer.md § Inspector). Ticket 2.11 fills it from the selectors; until then it shows its empty state.

export function Inspector() {
  return (
    <aside
      className="panel col-start-3 row-start-2 overflow-auto px-4 py-3.5"
      aria-label="Inspector"
      aria-live="polite"
    >
      <span className="eyebrow" aria-hidden="true">
        Inspectio
      </span>
      <h2 className="panel-title">Nothing selected</h2>
      <p className="empty">Select a standard, a place or a world to see what it is and what it&apos;s tied to.</p>
    </aside>
  );
}
