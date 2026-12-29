// The timeline bar (viewer.md § Timeline): brand, seed, transport, speed, scrubber and the season readout.
// The marks on the scrubber are in timeline/ScrubberMarks, the keys in ../timelineKeys.

import { seasonLabel } from '../../sim';
import { canStepBack, currentState, type Speed } from '../worldStore';
import { seasonReadout } from '../format';
import { useViewer } from '../StoreContext';
import { SEASON_ID } from '../timelineKeys';
import { BooksNote } from './FollowBooks';
import { OpenGame } from './OpenGame';
import { SeedControl } from './SeedControl';
import { ScrubberMarks } from './timeline/ScrubberMarks';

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

/** ⏮ / ⏭, drawn: some systems show those characters as colour emoji. */
function EndMark({ first = false }: { first?: boolean }) {
  return (
    <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true" transform={first ? 'scale(-1 1)' : undefined}>
      <path d="M0 1 L7 5 L0 9 Z M8 1 H9.5 V9 H8 Z" fill="currentColor" />
    </svg>
  );
}

export function Timeline() {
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
  const computedShare = maxSeasons > 0 ? (computed / maxSeasons) * 100 : 0;

  return (
    <header className="timeline panel z-20 col-span-full flex items-center gap-3 px-4" aria-label="Timeline">
      <div className="flex items-center gap-2.5 border-r border-hairline pr-3 max-sm:border-r-0">
        <BrandMark />
        <div>
          <h1 className="m-0 font-display text-[17px] leading-5 font-semibold tracking-[0.16em]">RED RISING</h1>
          <span className="eyebrow">Living World</span>
        </div>
      </div>
      {!cinematic && (
        <>
          <SeedControl />
          <OpenGame />
        </>
      )}
      <span className="inline-flex gap-3" role="group" aria-label="Playback">
        {!cinematic && (
          <span className="inline-flex">
            <button
              className="btn px-2.5"
              aria-label="First season"
              title="First season (Home)"
              disabled={!backOk}
              onClick={() => {
                scrubTo(0);
              }}
            >
              <EndMark first />
            </button>
            <button
              className="btn -ml-px"
              aria-label="Step back"
              title="Back a season"
              disabled={!backOk}
              onClick={stepBack}
            >
              ◀
            </button>
          </span>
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
          <span className="inline-flex">
            <button
              className="btn"
              aria-label="Step forward"
              title="On a season"
              disabled={cursor >= maxSeasons}
              onClick={stepForward}
            >
              ▶
            </button>
            <button
              className="btn -ml-px px-2.5"
              aria-label="Last computed season"
              title="Last computed season (End)"
              disabled={cursor >= computed}
              onClick={() => {
                scrubTo(computed);
              }}
            >
              <EndMark />
            </button>
          </span>
        )}
      </span>
      {!cinematic && (
        <>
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
          <div className="scrubber-cell">
            <div className="scrubber-scale" aria-hidden="true">
              <div
                className="scrubber-computed"
                data-testid="computed-seasons"
                style={{ width: `${String(computedShare)}%` }}
              />
            </div>
            <input
              id={SEASON_ID}
              className="scrubber"
              type="range"
              min={0}
              max={maxSeasons}
              step={1}
              value={cursor}
              aria-label="Season"
              aria-valuetext={seasonLabel(cursor, startYear) + ' PCE'}
              title={`${String(computed)} seasons computed`}
              onChange={(e) => {
                scrubTo(Number(e.target.value));
              }}
            />
            <ScrubberMarks />
          </div>
        </>
      )}
      {cinematic && <BooksNote />}
      {/* Wide enough for the longest year (DCCLXXXVIII), so the scrubber doesn't resize under a drag or while playing. */}
      <div
        className={`text-right leading-tight ${cinematic ? '' : 'ml-auto min-w-[200px]'}`}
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
