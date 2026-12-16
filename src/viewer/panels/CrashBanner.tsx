// The engine threw (viewer.md § States, "Error"): says where, hands over a repro, and offers the way back. It sits
// above the timeline in every mode, and covers nothing.

import { useEffect, useRef, useState } from 'react';
import { useViewer } from '../StoreContext';
import { canStepBack, crashRepro } from '../worldStore';

async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text); // missing outside https and localhost, and it can be refused
    return true;
  } catch {
    return false;
  }
}

export function CrashBanner() {
  const crash = useViewer((s) => s.crash);
  const seed = useViewer((s) => s.seed);
  const repro = useViewer(crashRepro);
  const backOk = useViewer(canStepBack);
  const stepBack = useViewer((s) => s.stepBack);
  const [tried, setTried] = useState<{ repro: string; ok: boolean } | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const outcome = tried?.repro === repro ? tried : null; // a later crash starts over
  const byHand = outcome?.ok === false;

  useEffect(() => {
    if (!byHand) return;
    field.current?.focus();
    field.current?.select();
  }, [byHand]);

  if (!crash || repro === null) return null;
  return (
    <div
      role="alert"
      className="m-1.5 mb-0 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-panel border border-war bg-glass-raised px-4 py-2"
    >
      <p className="m-0 mr-auto font-medium text-war">
        The world crashed at season {crash.turn} (seed {seed})
      </p>
      {outcome?.ok && <span className="text-xs text-text-muted">Copied.</span>}
      <button
        type="button"
        className="btn"
        onClick={() => {
          void copy(repro).then((ok) => {
            setTried({ repro, ok });
          });
        }}
      >
        Copy repro
      </button>
      <button type="button" className="btn" disabled={!backOk} onClick={stepBack}>
        Go back one season
      </button>
      {byHand && (
        <label className="w-full text-xs text-text-muted">
          The browser didn&apos;t allow copying. Copy it by hand:
          <textarea
            ref={field}
            readOnly
            rows={6}
            className="mt-1 block w-full resize-y rounded-panel border border-hairline bg-space px-2 py-1 font-mono text-xs text-text"
            value={repro}
          />
        </label>
      )}
    </div>
  );
}
