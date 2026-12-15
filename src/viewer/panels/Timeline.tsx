// The timeline bar (viewer.md § Timeline): brand, seed, transport, speed, scrubber and the season readout.
// Seed changes, scrubber marks and keyboard shortcuts beyond the native controls arrive with later tickets.

import { seasonLabel } from '../../sim';
import { canStepBack, currentState, type Speed } from '../worldStore';
import { seasonReadout } from '../format';
import { useViewer } from '../StoreContext';

const SPEEDS: readonly Speed[] = [1, 4, 16];

function BrandMark() {
  // Original glyph: a stepped triangle (the Society) with a Red at its heart. Not a canon sigil.
  return (
    <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
      <path d="M13 2 L24 22 H2 Z" fill="none" stroke="var(--color-accent)" strokeWidth="1.5" />
      <path d="M13 9 L19 20 H7 Z" fill="none" stroke="var(--color-accent)" strokeWidth="1" opacity="0.6" />
      <circle cx="13" cy="16" r="1.8" fill="var(--color-sons)" />
    </svg>
  );
}

export function Timeline() {
  const seed = useViewer((s) => s.seed);
  const cursor = useViewer((s) => s.cursor);
  const maxSeasons = useViewer((s) => s.maxSeasons);
  const playing = useViewer((s) => s.playing);
  const speed = useViewer((s) => s.speed);
  const computed = useViewer((s) => s.history.length - 1);
  const startYear = useViewer((s) => currentState(s).startYear);
  const backOk = useViewer(canStepBack);
  const cinematic = useViewer((s) => s.view.cinematic);
  const { stepBack, stepForward, togglePlay, setSpeed, scrubTo } = useViewer((s) => s);

  const readout = seasonReadout(cursor, startYear, maxSeasons);
  const done = maxSeasons > 0 ? (cursor / maxSeasons) * 100 : 0;

  return (
    <header className="panel col-span-full flex items-center gap-3 px-4" aria-label="Timeline">
      <div className="flex items-center gap-2.5 border-r border-hairline pr-3">
        <BrandMark />
        <div>
          <h1 className="m-0 font-display text-[17px] leading-5 font-semibold tracking-[0.16em]">RED RISING</h1>
          <span className="eyebrow">Living World</span>
        </div>
      </div>
      {!cinematic && (
        <>
          <span className="eyebrow">Seed</span>
          <span className="px-1.5 font-mono">{seed}</span>
          <button className="btn" aria-label="Step back" disabled={!backOk} onClick={stepBack}>
            ◀
          </button>
        </>
      )}
      <button
        className="btn btn-primary"
        aria-label={playing ? 'Pause' : 'Play'}
        aria-pressed={playing}
        onClick={togglePlay}
      >
        {playing ? '❚❚ Pause' : '▶ Play'}
      </button>
      {!cinematic && (
        <>
          <button className="btn" aria-label="Step forward" disabled={cursor >= maxSeasons} onClick={stepForward}>
            ▶
          </button>
          <span className="inline-flex" role="group" aria-label="Speed">
            {SPEEDS.map((sp, i) => (
              <button
                key={sp}
                className={`btn ${i ? '-ml-px' : ''}`}
                aria-pressed={speed === sp}
                onClick={() => {
                  setSpeed(sp);
                }}
              >
                {sp}×
              </button>
            ))}
          </span>
          <input
            className="scrubber flex-1"
            type="range"
            min={0}
            max={maxSeasons}
            step={1}
            value={cursor}
            aria-label="Season"
            aria-valuetext={seasonLabel(cursor, startYear) + ' PCE'}
            title={`${String(computed)} seasons computed`}
            style={{ ['--done' as string]: `${String(done)}%` }}
            onChange={(e) => {
              scrubTo(Number(e.target.value));
            }}
          />
        </>
      )}
      <div
        className={`text-right leading-tight ${cinematic ? '' : 'ml-auto'}`}
        data-testid="season-readout"
        aria-live="polite"
      >
        <b className="block font-display text-base font-semibold tracking-[0.08em]">{readout.season}</b>
        <span className="font-mono text-[11px] text-text-faint">
          {readout.roman} · {readout.position}
        </span>
      </div>
    </header>
  );
}
