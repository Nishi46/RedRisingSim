// The frame every Ledgers chart shares: title, the SVG in a fixed viewBox, the season axis, the gold cursor at the
// timeline's season, a faint hover line, click-to-scrub, and the readout pinned under the chart. The readout shows
// the cursor season, or the hovered season while the pointer is over the chart.

import { useState, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react';
import { useViewer } from '../../StoreContext';
import { VIEW_H, VIEW_W, turnTicks, xScale, type Margin, type XScale } from './frame';

export interface ChartFrameProps {
  title: string;
  /** What the chart shows, for screen readers. */
  description: string;
  lastTurn: number;
  margin: Margin;
  band?: boolean;
  controls?: ReactNode;
  /** The plot itself, drawn with the frame's x scale. */
  children: (x: XScale) => ReactNode;
  /** The values at `turn`, as list items. */
  readout: (turn: number) => ReactNode;
  /** The label of a season, e.g. "Summer 768". */
  labelOf: (turn: number) => string;
}

export function ChartFrame({
  title,
  description,
  lastTurn,
  margin,
  band = false,
  controls,
  children,
  readout,
  labelOf,
}: ChartFrameProps) {
  const cursor = useViewer((s) => s.cursor);
  const scrubTo = useViewer((s) => s.scrubTo);
  const [hover, setHover] = useState<number | null>(null);
  const x = xScale(lastTurn, margin, band);
  const shown = Math.min(hover ?? cursor, lastTurn);
  const bottom = VIEW_H - margin.bottom;

  const turnAtEvent = (e: MouseEvent<SVGSVGElement>): number => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return cursor;
    return x.turnAt(((e.clientX - rect.left) / rect.width) * VIEW_W);
  };
  const onKey = (e: KeyboardEvent<SVGSVGElement>) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      scrubTo(cursor + (e.key === 'ArrowLeft' ? -1 : 1));
    }
  };

  return (
    <figure className="m-0 flex min-w-0 flex-col border border-hairline bg-glass px-3 pt-2.5 pb-2" aria-label={title}>
      <figcaption className="flex items-center justify-between gap-2">
        <h3 className="m-0 font-display text-xs font-semibold tracking-[0.1em] text-text-muted uppercase">{title}</h3>
        {controls}
      </figcaption>
      <svg
        role="img"
        aria-label={`${description} Click to go to a season.`}
        viewBox={`0 0 ${String(VIEW_W)} ${String(VIEW_H)}`}
        className="mt-1 block h-auto w-full cursor-crosshair"
        tabIndex={0}
        onClick={(e) => {
          scrubTo(turnAtEvent(e));
        }}
        onMouseMove={(e) => {
          setHover(turnAtEvent(e));
        }}
        onMouseLeave={() => {
          setHover(null);
        }}
        onKeyDown={onKey}
      >
        <line
          x1={margin.left}
          x2={VIEW_W - margin.right}
          y1={bottom}
          y2={bottom}
          stroke="var(--color-hairline)"
          strokeWidth={1}
        />
        {turnTicks(lastTurn).map((t) => (
          <text
            key={t}
            x={x.x(t)}
            y={bottom + 14}
            textAnchor="middle"
            fontSize={9}
            fill="var(--color-text-faint)"
            className="font-mono"
          >
            {t}
          </text>
        ))}
        {children(x)}
        {hover !== null && hover !== cursor && (
          <line
            x1={x.x(hover)}
            x2={x.x(hover)}
            y1={margin.top}
            y2={bottom}
            stroke="var(--color-text-faint)"
            strokeWidth={1}
            strokeDasharray="2 3"
            pointerEvents="none"
          />
        )}
        {cursor <= lastTurn && (
          <line
            data-testid="chart-cursor"
            data-turn={cursor}
            x1={x.x(cursor)}
            x2={x.x(cursor)}
            y1={margin.top - 4}
            y2={bottom}
            stroke="var(--color-accent)"
            strokeWidth={1.5}
            pointerEvents="none"
          />
        )}
      </svg>
      <ul
        className="m-0 mt-1 flex list-none flex-wrap gap-x-3 gap-y-0.5 p-0 text-[11.5px] text-text-muted"
        aria-label={`Values at ${labelOf(shown)}`}
      >
        <li className="font-mono text-text-faint" aria-hidden="true">
          {hover !== null ? 'Hover' : 'Cursor'} · {labelOf(shown)}
        </li>
        {readout(shown)}
      </ul>
    </figure>
  );
}

/** One readout entry: a swatch, a name and a mono value. `data-value` holds the number shown. */
export function ReadoutItem({
  id,
  swatch,
  name,
  value,
  note,
}: {
  id: string;
  swatch?: ReactNode;
  name: string;
  value: string;
  note?: string;
}) {
  return (
    <li data-key={id} className="flex items-center gap-1.5">
      {swatch}
      <span>{name}</span>
      <span data-value className="font-mono text-text tabular-nums">
        {value}
      </span>
      {note && <span className="text-text-faint italic">{note}</span>}
    </li>
  );
}

/** A short stroke sample in a legend, drawn with the same style as the line it names. */
export function LineSwatch({ stroke, dash, double }: { stroke: string; dash?: string; double?: boolean }) {
  return (
    <svg width={22} height={8} aria-hidden="true" className="shrink-0">
      <line x1={1} x2={21} y1={4} y2={4} stroke={stroke} strokeWidth={double ? 3.5 : 2} strokeDasharray={dash} />
      {double && <line x1={1} x2={21} y1={4} y2={4} stroke="var(--color-glass-raised)" strokeWidth={1.2} />}
    </svg>
  );
}

/** Three value ticks (0, half, max) with faint gridlines, on the left or right edge of the plot. */
export function YAxis({
  max,
  y,
  margin,
  side = 'left',
  format = (v: number) => String(Math.round(v)),
}: {
  max: number;
  y: (v: number) => number;
  margin: Margin;
  side?: 'left' | 'right';
  format?: (v: number) => string;
}) {
  const left = side === 'left';
  const edge = left ? margin.left : VIEW_W - margin.right;
  return (
    <g aria-hidden="true">
      {[0, max / 2, max].map((v) => (
        <g key={v}>
          {left && (
            <line
              x1={margin.left}
              x2={VIEW_W - margin.right}
              y1={y(v)}
              y2={y(v)}
              stroke="var(--color-hairline)"
              strokeWidth={0.5}
            />
          )}
          <text
            x={left ? edge - 5 : edge + 5}
            y={y(v) + 3}
            textAnchor={left ? 'end' : 'start'}
            fontSize={9}
            fill="var(--color-text-faint)"
            className="font-mono"
          >
            {format(v)}
          </text>
        </g>
      ))}
    </g>
  );
}
