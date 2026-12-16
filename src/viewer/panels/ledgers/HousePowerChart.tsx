// Chart 1: house power, wealth or military over the computed seasons, one line per house in its temperament style,
// labelled at its end. A fallen house's line stops at its fall with a lowered standard.

import { useMemo, useState } from 'react';
import type { FacId, Faction, GameState } from '../../../sim';
import { factionLegend, factionSeries, type FactionMetric } from '../../selectors';
import { useViewer } from '../../StoreContext';
import { ChartFrame, LineSwatch, ReadoutItem, YAxis } from './ChartFrame';
import { PLOT_MARGIN, VIEW_W, linePath, niceMax, whole, yScale } from './frame';
import { houseStyle, shortName, type LineStyle } from './houseStyle';

const METRICS: readonly (readonly [FactionMetric, string])[] = [
  ['power', 'Power'],
  ['wealth', 'Wealth'],
  ['military', 'Military'],
];

interface House {
  id: FacId;
  name: string;
  style: LineStyle;
  /** The first season the house is fallen, or null. */
  fellAt: number | null;
}

/** Style and fall season per house; temperament and kind come from the latest computed state. */
function houses(history: readonly GameState[]): House[] {
  const last = history[history.length - 1];
  return factionLegend(history).map(({ id, name }) => {
    const f: Faction | undefined = last?.world.factions[id];
    const fellAt = history.findIndex((s) => s.world.factions[id]?.alive === false);
    return { id, name, style: houseStyle(f), fellAt: fellAt < 0 ? null : fellAt };
  });
}

/** Spreads end labels apart vertically so they don't overprint. */
function dodge(ys: number[], gap: number): number[] {
  const order = ys.map((y, i) => [y, i] as const).sort((a, b) => a[0] - b[0]);
  const out = [...ys];
  let prev = -Infinity;
  for (const [y, i] of order) {
    const placed = Math.max(y, prev + gap);
    out[i] = placed;
    prev = placed;
  }
  return out;
}

function StyledPath({ d, style }: { d: string; style: LineStyle }) {
  return (
    <>
      <path
        d={d}
        fill="none"
        stroke={style.stroke}
        strokeWidth={style.double ? 3.2 : 1.75}
        strokeDasharray={style.dash}
        strokeLinejoin="round"
      />
      {style.double && <path d={d} fill="none" stroke="var(--color-glass-raised)" strokeWidth={1.1} />}
    </>
  );
}

/** A lowered standard: the banner on its pole, tilted 20° and dimmed, as on the map (tokens.md § House standards). */
function LoweredStandard({ x, y, style, title }: { x: number; y: number; style: LineStyle; title: string }) {
  return (
    <g data-testid="fallen-mark" transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(20)`} opacity={0.6}>
      <title>{title}</title>
      <line x1={0} y1={0} x2={0} y2={-14} stroke="var(--color-text-muted)" strokeWidth={1} />
      <path d="M0 -14 L10 -14 L7 -11 L10 -8 L0 -8 Z" fill={style.stroke} opacity={0.6} />
    </g>
  );
}

export function HousePowerChart() {
  const history = useViewer((s) => s.history);
  const [metric, setMetric] = useState<FactionMetric>('power');
  const rows = useMemo(() => factionSeries(history, metric), [history, metric]);
  const list = useMemo(() => houses(history), [history]);
  const lastTurn = rows.length - 1;
  const max = useMemo(() => {
    let m = 0;
    for (const r of rows) for (const h of list) m = Math.max(m, r[h.id] ?? 0);
    return niceMax(m);
  }, [rows, list]);
  const y = yScale(max, PLOT_MARGIN);
  const labelOf = (t: number) => rows[t]?.label ?? '';

  const controls = (
    <div role="group" aria-label="Metric" className="flex gap-1">
      {METRICS.map(([id, label]) => (
        <button
          key={id}
          className="btn px-2 py-0.5 text-[11px]"
          aria-pressed={metric === id}
          onClick={() => {
            setMetric(id);
          }}
        >
          {label}
        </button>
      ))}
    </div>
  );

  return (
    <ChartFrame
      title="House power over time"
      description={`The ${metric} of every house, one line each, by season.`}
      lastTurn={lastTurn}
      margin={PLOT_MARGIN}
      controls={controls}
      labelOf={labelOf}
      readout={(t) =>
        list.map((h) => (
          <ReadoutItem
            key={h.id}
            id={h.id}
            swatch={<LineSwatch {...h.style} />}
            name={h.name}
            value={whole(rows[t]?.[h.id])}
            note={h.fellAt !== null && h.fellAt <= t ? 'fallen' : undefined}
          />
        ))
      }
    >
      {(x) => {
        const ends = list.map((h) => {
          const stop = Math.min(h.fellAt ?? lastTurn, lastTurn);
          const v = rows[stop]?.[h.id];
          return { stop, y: v === undefined ? null : y(v) };
        });
        const labelYs = dodge(
          ends.map((e) => e.y ?? 0),
          10,
        );
        return (
          <>
            <YAxis max={max} y={y} margin={PLOT_MARGIN} />
            {list.map((h, i) => {
              const end = ends[i];
              if (!end) return null;
              const pts = rows.slice(0, end.stop + 1).map((r) => {
                const v = r[h.id];
                return v === undefined ? null : ([x.x(r.turn), y(v)] as const);
              });
              const endX = x.x(end.stop);
              return (
                <g key={h.id}>
                  <StyledPath d={linePath(pts)} style={h.style} />
                  {h.fellAt !== null && end.y !== null && (
                    <LoweredStandard
                      x={endX}
                      y={end.y}
                      style={h.style}
                      title={`${h.name} fell in ${labelOf(h.fellAt)}`}
                    />
                  )}
                  {end.y !== null && (
                    <text
                      x={Math.min(endX + 4, VIEW_W - PLOT_MARGIN.right + 4)}
                      y={(labelYs[i] ?? end.y) + 3}
                      fontSize={9}
                      fill="var(--color-text-muted)"
                      textDecoration={h.fellAt !== null ? 'line-through' : undefined}
                    >
                      {shortName(h.name)}
                    </text>
                  )}
                </g>
              );
            })}
          </>
        );
      }}
    </ChartFrame>
  );
}
