// The marks on the scrubber (viewer.md § Timeline): house falls and revolts above the line, wars below it, and
// interventions in a lane of their own at the bottom. A click jumps to the season where the event is in the chronicle.
//
// The marks are a toolbar: one tab stop after the slider, then ←/→, Home and End move between them.

import { memo, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { GameState } from '../../../sim';
import { isYours, notableEvents, timelineMarks, type MarkKind } from '../../selectors';
import { useViewer } from '../../StoreContext';
import type { WorldViewerState } from '../../worldStore';
import { partingMark } from '../compare/differences';
import { describeIntervention } from '../fate/rules';

/** The width of a mark, in px (.scrubber-mark). Marks of one kind closer than this are merged. */
const MARK_PITCH = 12;
/** Until the line is measured (first paint, jsdom). */
const FALLBACK_WIDTH = 480;

// Each kind has its own shape, drawn in a 10 × 10 box.
const GLYPHS: Record<MarkKind, ReactNode> = {
  // A standard lowered, as on the map: tilted 20°.
  house_fall: <path d="M2 1 H8 V9 L5 6.5 L2 9 Z" fill="currentColor" transform="rotate(20 5 5)" />,
  // Rising.
  revolt: <path d="M5 1 L9 9 H1 Z" fill="currentColor" />,
  // Crossed blades.
  war_declared: <path d="M1.5 1.5 L8.5 8.5 M8.5 1.5 L1.5 8.5" stroke="currentColor" strokeWidth="2" />,
  yours: <circle cx="5" cy="5" r="3.5" fill="currentColor" />,
  intervention: <path d="M5 1 L9 5 L5 9 L1 5 Z" fill="none" stroke="currentColor" strokeWidth="1.5" />,
  // One line that becomes two.
  parted: <path d="M5 9.5 V5.5 L1.5 1 M5 5.5 L8.5 1" fill="none" stroke="currentColor" strokeWidth="1.8" />,
};

/** The chronicle is cumulative, so the latest computed state holds every event. */
const latest = (s: WorldViewerState): GameState | undefined => s.history[s.history.length - 1];

export const ScrubberMarks = memo(function ScrubberMarks() {
  // Events keep their identity from one season to the next, so while the world plays these stay shallow-equal, and
  // this component sits still, until a season adds a mark.
  const events = useViewer(
    useShallow((s) => {
      const state = latest(s);
      return state ? notableEvents(state) : [];
    }),
  );
  const yours = useViewer(useShallow((s) => (s.run ? (latest(s)?.chronicle.filter(isYours) ?? []) : [])));
  const log = useViewer((s) => s.interventions);
  const described = useViewer(
    useShallow((s) => {
      const state = latest(s);
      return state ? s.interventions.map((i) => describeIntervention(state, i.action)) : [];
    }),
  );
  const parted = useViewer(useShallow(partingMark));
  const startYear = useViewer((s) => latest(s)?.startYear ?? 0);
  const maxSeasons = useViewer((s) => s.maxSeasons);
  const scrubTo = useViewer((s) => s.scrubTo);

  const scale = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(FALLBACK_WIDTH);
  useLayoutEffect(() => {
    const el = scale.current;
    if (!el) return undefined;
    const measure = () => {
      if (el.clientWidth > 0) setWidth(el.clientWidth);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => {
      observer.disconnect();
    };
  }, []);

  const bucket = Math.max(1, Math.ceil((MARK_PITCH * maxSeasons) / width));
  const marks = useMemo(
    () =>
      timelineMarks({
        events,
        interventions: log.map((i, n) => ({ turn: i.turn, text: described[n] ?? '' })),
        yours,
        parted,
        startYear,
        maxSeasons,
        bucket,
      }),
    [events, log, described, yours, parted, startYear, maxSeasons, bucket],
  );

  // The mark that holds the tab stop: the last one focused, or the first.
  const [current, setCurrent] = useState<string | null>(null);
  const tabStop = marks.some((m) => m.id === current) ? current : marks[0]?.id;

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.shiftKey) return; // Shift+←/→ jump seasons (timelineKeys.ts)
    const all = Array.from(e.currentTarget.querySelectorAll('button'));
    const i = all.findIndex((b) => b === document.activeElement);
    const to = { ArrowLeft: Math.max(0, i - 1), ArrowRight: i + 1, Home: 0, End: all.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    all[Math.min(to, all.length - 1)]?.focus();
  };

  return (
    <div
      ref={scale}
      className="scrubber-scale"
      {...(marks.length > 0 && { role: 'toolbar', 'aria-label': 'Marks on the timeline', onKeyDown })}
    >
      {marks.map((m) => (
        <button
          key={m.id}
          type="button"
          className="scrubber-mark"
          data-kind={m.kind}
          style={{ left: `${String((m.at / Math.max(maxSeasons, 1)) * 100)}%` }}
          aria-label={m.label}
          title={m.label}
          tabIndex={m.id === tabStop ? 0 : -1}
          onFocus={() => {
            setCurrent(m.id);
          }}
          onClick={() => {
            scrubTo(m.land);
          }}
        >
          <svg width="9" height="9" viewBox="0 0 10 10" aria-hidden="true">
            {GLYPHS[m.kind]}
          </svg>
        </button>
      ))}
    </div>
  );
});
