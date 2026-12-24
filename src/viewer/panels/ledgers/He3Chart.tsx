// Chart 3: He-3 produced, shipped and the quota, with each season's shortfall shaded in --war below the quota line.
// The readout adds what the roads cost that season: He-3 lost to detours and cuts, and the tolls the houses on the way took.

import { useMemo } from 'react';
import { he3Series } from '../../selectors';
import { useViewer } from '../../StoreContext';
import { ChartFrame, LineSwatch, ReadoutItem, YAxis } from './ChartFrame';
import { PLOT_MARGIN, VIEW_W, linePath, niceMax, whole, yScale } from './frame';

const SERIES = [
  { key: 'produced', name: 'Produced', stroke: 'var(--color-he3)', dash: undefined },
  { key: 'shipped', name: 'Shipped', stroke: 'var(--color-he3)', dash: '5 3' },
  { key: 'quota', name: 'Quota', stroke: 'var(--color-text-muted)', dash: '2 3' },
] as const;

export function He3Chart() {
  const history = useViewer((s) => s.history);
  const rows = useMemo(() => he3Series(history), [history]);
  const lastTurn = rows.length - 1;
  const max = niceMax(rows.reduce((m, r) => Math.max(m, r.produced, r.shipped, r.quota), 0));
  const y = yScale(max, PLOT_MARGIN);
  const labelOf = (t: number) => rows[t]?.label ?? '';

  return (
    <ChartFrame
      title="He-3 produced, shipped and quota"
      description="Helium-3 produced and shipped each season against the Sovereign's quota; shortfalls are shaded. The readout adds He-3 lost on the roads and the tolls paid along them."
      lastTurn={lastTurn}
      margin={PLOT_MARGIN}
      labelOf={labelOf}
      readout={(t) => (
        <>
          {SERIES.map((s) => (
            <ReadoutItem
              key={s.key}
              id={s.key}
              swatch={<LineSwatch stroke={s.stroke} dash={s.dash} />}
              name={s.name}
              value={whole(rows[t]?.[s.key])}
            />
          ))}
          <ReadoutItem
            id="shortfall"
            swatch={<span aria-hidden="true" className="inline-block h-2 w-3.5 bg-war/40" />}
            name="Shortfall"
            value={whole(rows[t]?.shortfall)}
          />
          <ReadoutItem
            id="lostOnRoute"
            swatch={<span aria-hidden="true" className="inline-block h-2 w-3.5" />}
            name="Lost on the road"
            value={whole(rows[t]?.lostOnRoute)}
          />
          <ReadoutItem
            id="tolls"
            swatch={<span aria-hidden="true" className="inline-block h-2 w-3.5" />}
            name="Tolls paid (wealth)"
            value={whole(rows[t]?.tolls)}
          />
        </>
      )}
    >
      {(x) => {
        // The shortfall band: from the quota down by the shortfall, season by season.
        const upper = rows.map((r) => `${x.x(r.turn).toFixed(1)} ${y(r.quota).toFixed(1)}`);
        const lower = rows
          .map((r) => `${x.x(r.turn).toFixed(1)} ${y(Math.max(0, r.quota - r.shortfall)).toFixed(1)}`)
          .reverse();
        const ends = SERIES.map((s) => rows.at(-1)?.[s.key]);
        return (
          <>
            <YAxis max={max} y={y} margin={PLOT_MARGIN} />
            {rows.length > 1 && (
              <polygon points={[...upper, ...lower].join(' ')} fill="var(--color-war)" opacity={0.35} />
            )}
            {SERIES.map((s, i) => {
              const end = ends[i];
              return (
                <g key={s.key}>
                  <path
                    d={linePath(rows.map((r) => [x.x(r.turn), y(r[s.key])] as const))}
                    fill="none"
                    stroke={s.stroke}
                    strokeWidth={1.75}
                    strokeDasharray={s.dash}
                  />
                  {end !== undefined && (
                    <text
                      x={VIEW_W - PLOT_MARGIN.right + 4}
                      y={y(end) + 3 + (i - 1) * 9}
                      fontSize={9}
                      fill="var(--color-text-muted)"
                    >
                      {s.name}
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
