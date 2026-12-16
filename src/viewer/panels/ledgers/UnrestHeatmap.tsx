// Chart 2: unrest as places × seasons on the heat scale. The readout lists every place at the shown season, hottest
// first, so the number is always written next to the colour.

import { useMemo } from 'react';
import { seasonLabel } from '../../../sim';
import { unrestHeatmap } from '../../selectors';
import { useViewer } from '../../StoreContext';
import { ChartFrame, ReadoutItem } from './ChartFrame';
import { HEAT_MARGIN, VIEW_H, heatColor, whole } from './frame';

export function UnrestHeatmap() {
  const history = useViewer((s) => s.history);
  const m = useMemo(() => unrestHeatmap(history), [history]);
  const lastTurn = m.turns.length - 1;
  const rowH = (VIEW_H - HEAT_MARGIN.top - HEAT_MARGIN.bottom) / Math.max(1, m.locations.length);
  const labelOf = (t: number) => {
    const s = history[t];
    return s ? seasonLabel(s.turn, s.startYear) : '';
  };

  return (
    <ChartFrame
      title="Unrest by place"
      description="Unrest in every place, season by season, from calm (dark) to revolt (bright red)."
      lastTurn={lastTurn}
      margin={HEAT_MARGIN}
      band
      controls={
        <span className="flex items-center gap-1.5 font-mono text-[10px] text-text-faint" aria-hidden="true">
          0
          <span
            className="inline-block h-1.5 w-16"
            style={{
              background:
                'linear-gradient(90deg, var(--color-heat-0), var(--color-heat-25), var(--color-heat-50), var(--color-heat-75), var(--color-heat-100))',
            }}
          />
          100
        </span>
      }
      labelOf={labelOf}
      readout={(t) =>
        m.locations
          .map((loc, i) => ({ loc, v: m.values[i]?.[t] ?? 0 }))
          .sort((a, b) => b.v - a.v)
          .map(({ loc, v }) => (
            <ReadoutItem
              key={loc.id}
              id={loc.id}
              swatch={
                <span
                  aria-hidden="true"
                  className="inline-block size-2 rotate-45 outline outline-1 outline-ring"
                  style={{ background: heatColor(v) }}
                />
              }
              name={loc.name}
              value={whole(v)}
            />
          ))
      }
    >
      {(x) => (
        <g shapeRendering="crispEdges">
          {m.locations.map((loc, i) => {
            const top = HEAT_MARGIN.top + i * rowH;
            return (
              <g key={loc.id}>
                <text
                  x={HEAT_MARGIN.left - 6}
                  y={top + rowH / 2 + 3}
                  textAnchor="end"
                  fontSize={9}
                  fill="var(--color-text-muted)"
                >
                  {loc.name}
                </text>
                {(m.values[i] ?? []).map((v, t) => (
                  <rect
                    key={t}
                    x={x.x(t) - x.band / 2}
                    y={top + 0.5}
                    width={x.band + 0.3}
                    height={rowH - 1}
                    fill={heatColor(v)}
                  />
                ))}
              </g>
            );
          })}
        </g>
      )}
    </ChartFrame>
  );
}
