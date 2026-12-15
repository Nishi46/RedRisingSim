// The dock under the view: the Chronicle and Why panels (viewer.md § Chronicle and Why). Ticket 2.12 fills them.

export function Dock() {
  return (
    <div className="col-span-full grid min-h-0 grid-cols-2 gap-1.5">
      <section className="panel overflow-auto px-4 py-3" aria-label="Chronicle">
        <span className="eyebrow" aria-hidden="true">
          Chronica
        </span>
        <h2 className="panel-title">The Chronicle</h2>
        <p className="empty">The year is 737 PCE. Press Play.</p>
      </section>
      <section className="panel overflow-auto px-4 py-3" aria-label="Why did this happen?">
        <span className="eyebrow" aria-hidden="true">
          Causae
        </span>
        <h2 className="panel-title">Why did this happen?</h2>
        <p className="empty">Pick a chronicle entry to see why it happened.</p>
      </section>
    </div>
  );
}
