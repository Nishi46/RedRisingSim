// The chronicle's rows, windowed: every row is ROW_HEIGHT tall, so only the rows inside the scroll viewport (plus a
// little overscan) are rendered, however long the chronicle grows. Without a measured viewport (jsdom, first paint)
// it renders the first FALLBACK_ROWS.

import { useLayoutEffect, useRef, useState } from 'react';
import { seasonLabel, type WorldEvent } from '../../../sim';
import { EventTag } from './EventTag';

export const ROW_HEIGHT = 24;
export const FALLBACK_ROWS = 40;
const OVERSCAN = 8;

export interface ChronicleListProps {
  events: readonly WorldEvent[];
  startYear: number;
  selectedId: string | null;
  onPick: (id: string) => void;
}

export function ChronicleList({ events, startYear, selectedId, onPick }: ChronicleListProps) {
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

  const measured = viewport > 0;
  const start = measured ? Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - OVERSCAN) : 0;
  const count = measured ? Math.ceil(viewport / ROW_HEIGHT) + 2 * OVERSCAN : FALLBACK_ROWS;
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
        style={{ height: events.length * ROW_HEIGHT }}
      >
        {shown.map((event, i) => {
          const selected = event.id === selectedId;
          return (
            <li key={event.id} className="absolute inset-x-0" style={{ top: (start + i) * ROW_HEIGHT }}>
              <button
                type="button"
                aria-current={selected ? 'true' : undefined}
                title={event.text}
                className={`grid h-6 w-full grid-cols-[84px_64px_84px_1fr] items-center gap-2 px-1.5 text-left text-[12.5px] text-text ${
                  selected ? 'bg-accent/7 shadow-[inset_2px_0_var(--color-accent)]' : 'hover:bg-glass-raised'
                }`}
                onClick={() => {
                  onPick(event.id);
                }}
              >
                <EventTag type={event.type} />
                <span className="font-mono text-[11px] text-text-faint">{event.id}</span>
                <span className="font-mono text-[11px] text-text-faint">{seasonLabel(event.turn, startYear)}</span>
                <span className="truncate">{event.text}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
