// "Open" beside the seed (viewer.md § Your game in the viewer): the player's saved games, or a save file. Opening one
// replays it, so its whole history is on the timeline.

import { useEffect, useRef, useState } from 'react';
import type { OpenResult, RunOption, RunSource } from '../runs';
import { useRuns, useViewer } from '../StoreContext';

function Games({ runs, onDone }: { runs: RunSource; onDone: () => void }) {
  const openRun = useViewer((s) => s.openRun);
  const interventions = useViewer((s) => s.interventions.length);
  const [games] = useState<RunOption[]>(() => runs.list());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const first = useRef<HTMLButtonElement>(null);
  const file = useRef<HTMLInputElement>(null);

  useEffect(() => {
    first.current?.focus();
  }, []);

  const take = async (start: () => Promise<OpenResult>) => {
    if (busy) return;
    const pressed = document.activeElement;
    setBusy(true);
    setError(null);
    const result = await start();
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      if (document.activeElement === document.body && pressed instanceof HTMLElement) pressed.focus();
      return;
    }
    openRun(result.run);
    onDone();
  };

  return (
    <div
      id="open-game"
      role="dialog"
      aria-label="Open a game"
      className="panel bg-space! absolute! top-full left-0 z-30 mt-2 flex w-[340px] shadow-pop flex-col gap-2 px-4 py-3 max-lg:right-0 max-lg:w-auto"
    >
      <h2 className="section-title mt-0">Your games</h2>
      {games.length === 0 && <p className="empty m-0">No saved games in this browser.</p>}
      {games.map((g, i) => (
        <button
          key={g.slot}
          ref={i === 0 ? first : undefined}
          type="button"
          className="btn text-left"
          aria-disabled={busy}
          onClick={() => {
            void take(() => runs.open(g.slot));
          }}
        >
          {g.label}
          <span className="block text-xs text-text-muted">{g.note}</span>
        </button>
      ))}
      <button
        ref={games.length === 0 ? first : undefined}
        type="button"
        className="btn self-start"
        aria-disabled={busy}
        onClick={() => {
          if (!busy) file.current?.click();
        }}
      >
        Open a file…
      </button>
      <input
        ref={file}
        type="file"
        accept=".json,application/json"
        className="hidden"
        aria-label="Save file"
        tabIndex={-1}
        onChange={(e) => {
          const picked = e.currentTarget.files?.[0];
          e.currentTarget.value = ''; // so picking the same file again counts
          if (picked) void take(() => runs.openFile(picked));
        }}
      />
      {interventions > 0 && (
        <p className="m-0 text-xs text-text-muted">
          Opening a game discards {interventions} {interventions === 1 ? 'intervention' : 'interventions'}.
        </p>
      )}
      <p role="status" className="m-0 text-xs text-text-muted">
        {busy ? 'Replaying your game…' : ''}
      </p>
      {error !== null && (
        <p role="alert" className="m-0 text-xs text-war">
          {error}
        </p>
      )}
    </div>
  );
}

export function OpenGame() {
  const runs = useRuns();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return undefined;
    const outside = (e: PointerEvent) => {
      if (e.target instanceof Node && !box.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    return () => {
      document.removeEventListener('pointerdown', outside);
    };
  }, [open]);

  if (!runs) return null;
  const close = () => {
    setOpen(false);
    button.current?.focus();
  };
  return (
    <div
      ref={box}
      className="relative max-lg:static" // narrow: the panel hangs from the whole timeline
      onBlur={(e) => {
        // Tabbing on closes it; the file chooser and the page losing focus (no relatedTarget) don't.
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(e) => {
        if (e.key !== 'Escape' || !open || e.defaultPrevented) return; // a drawer may have used it
        e.stopPropagation();
        close();
      }}
    >
      <button
        ref={button}
        type="button"
        className="btn"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? 'open-game' : undefined}
        title="Open one of your games"
        onClick={() => {
          setOpen(!open);
        }}
      >
        Open
      </button>
      {open && <Games runs={runs} onDone={close} />}
    </div>
  );
}
