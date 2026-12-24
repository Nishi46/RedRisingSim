// The chronicle's rows, windowed: every row is equally tall (24 px, or two lines on 44 px below 1024 px), so only the rows inside the scroll viewport (plus a
// little overscan) are rendered, however long the chronicle grows. Without a measured viewport (jsdom, first paint)
// it renders the first FALLBACK_ROWS.

import { useLayoutEffect, useRef, useState } from 'react';
import { seasonLabel, type EventId, type WorldEvent } from '../../../sim';
import type { Hand } from '../../selectors';
import { NARROW, useMediaQuery } from '../../responsive';
import { EventTag } from './EventTag';
import { HandTag } from './HandTag';

const ROW_HEIGHT = 24;
const NARROW_ROW_HEIGHT = 44;
export const FALLBACK_ROWS = 40;
const OVERSCAN = 8;

export interface ChronicleListProps {
  events: readonly WorldEvent[];
  startYear: number;
  selectedId: string | null;
  /** Whose doing each event is, in a played game. */
  hand: ReadonlyMap<EventId, Hand>;
  onPick: (id: string) => void;
}

export function ChronicleList({ events, startYear, selectedId, hand, onPick }: ChronicleListProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewport, setViewport] = useState(0);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const measure = () => {
      setViewport(el.clientHeight);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => {
      observer.disconnect();
    };
  }, []);

  const rowHeight = useMediaQuery(NARROW) ? NARROW_ROW_HEIGHT : ROW_HEIGHT;
  const measured = viewport > 0;
  const start = measured ? Math.max(0, Math.floor(scrollTop / rowHeight) - OVERSCAN) : 0;
  const count = measured ? Math.ceil(viewport / rowHeight) + 2 * OVERSCAN : FALLBACK_ROWS;
  const end = Math.min(events.length, start + count);
  const shown = events.slice(start, end);

  return (
    <div
      ref={ref}
      className="min-h-0 flex-1 overflow-auto"
      onScroll={(e) => {
        setScrollTop(e.currentTarget.scrollTop);
      }}
    >
      <ul
        aria-label="Chronicle events"
        className="relative m-0 list-none p-0"
        style={{ height: events.length * rowHeight }}
      >
        {shown.map((event, i) => {
          const selected = event.id === selectedId;
          return (
            <li key={event.id} className="absolute inset-x-0" style={{ top: (start + i) * rowHeight }}>
              <button
                type="button"
                aria-current={selected ? 'true' : undefined}
                title={event.text}
                className={`grid h-6 w-full grid-cols-[84px_64px_84px_1fr] items-center gap-2 px-1.5 text-left text-[12.5px] text-text max-lg:h-11 max-lg:grid-cols-[84px_64px_1fr] max-lg:content-center max-lg:gap-y-0.5 ${
                  selected ? 'bg-accent/7 shadow-[inset_2px_0_var(--color-accent)]' : 'hover:bg-glass-raised'
                }`}
                onClick={() => {
                  onPick(event.id);
                }}
              >
                <EventTag type={event.type} />
                <span className="font-mono text-[11px] text-text-faint">{event.id}</span>
                <span className="font-mono text-[11px] text-text-faint">{seasonLabel(event.turn, startYear)}</span>
                <span className="truncate max-lg:col-span-full">
                  <HandTag hand={hand.get(event.id)} />
                  {event.text}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
