// The strip over the timeline while a played game is open (viewer.md § Your game in the viewer): whose it is, which
// seasons are theirs, and the way to the same world without them. Also says why a linked game couldn't be opened.

import { useState } from 'react';
import { seasonLabel } from '../../sim';
import { useViewer } from '../StoreContext';

const STRIP =
  'm-1.5 mb-0 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-panel border border-hairline-strong bg-glass-raised px-4 py-2';

export function RunStrip({ notice }: { notice?: string | undefined }) {
  const run = useViewer((s) => s.run);
  const cursor = useViewer((s) => s.cursor);
  const startYear = useViewer((s) => s.history[0]?.startYear ?? 0);
  const scrubTo = useViewer((s) => s.scrubTo);
  const closeRun = useViewer((s) => s.closeRun);
  const [dismissed, setDismissed] = useState(false);

  if (!run) {
    if (notice === undefined || dismissed) return null;
    return (
      <div className={STRIP} role="status">
        <p className="m-0 mr-auto text-[13px]">{notice}</p>
        <button
          type="button"
          className="btn"
          onClick={() => {
            setDismissed(true);
          }}
        >
          Dismiss
        </button>
      </div>
    );
  }
  return (
    <section className={STRIP} aria-label="Your game">
      <p className="m-0 mr-auto text-[13px]">
        <b className="font-semibold">{run.name}</b>{' '}
        <span className="text-text-muted">
          · {seasonLabel(0, startYear)} to {seasonLabel(run.lastTurn, startYear)} ·{' '}
          {cursor > run.lastTurn
            ? 'Your game stopped before this season. The world goes on without you.'
            : 'Your story is marked YOU.'}
        </span>
      </p>
      {cursor !== run.lastTurn && (
        <button
          type="button"
          className="btn"
          onClick={() => {
            scrubTo(run.lastTurn);
          }}
        >
          Your last season
        </button>
      )}
      <button type="button" className="btn" title="The same season, as if you had never lived" onClick={closeRun}>
        See it without you
      </button>
    </section>
  );
}
