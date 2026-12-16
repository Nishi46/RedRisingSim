// Chart 4: the Sons of Ares' strength. Cells (summed over every place) on the left axis as a shaded line, and the
// rebellion's power (0..100) on the right axis as a dashed line.

import { useMemo } from 'react';
import { factionSeries, sparkline, unrestHeatmap } from '../../selectors';
import { useViewer } from '../../StoreContext';
import { ChartFrame, LineSwatch, ReadoutItem, YAxis } from './ChartFrame';
import { PLOT_MARGIN, VIEW_H, linePath, niceMax, yScale } from './frame';

const POWER_MAX = 100;

export function SonsChart() {
  const history = useViewer((s) => s.history);
  const last = history[history.length - 1];
  const sonsId = last
    ? Object.values(last.world.factions)
        .filter((f) => f.kind === 'rebellion')
        .map((f) => f.id)
        .sort()[0]
    : undefined;
  const power = useMemo(() => factionSeries(history, 'power'), [history]);
  // Cells per place come from the location sparklines; the chart sums them.
  const cells = useMemo(() => {
    const total = history.map(() => 0);
    for (const loc of unrestHeatmap(history).locations)
      sparkline(history, loc.id, 'sonsCells').forEach((v, t) => {
        total[t] = (total[t] ?? 0) + v;
      });
    return total;
  }, [history]);
  const lastTurn = history.length - 1;
  const cellMax = niceMax(Math.max(0, ...cells));
  const yCells = yScale(cellMax, PLOT_MARGIN);
  const yPower = yScale(POWER_MAX, PLOT_MARGIN);
  const labelOf = (t: number) => power[t]?.label ?? '';
  const powerAt = (t: number) => (sonsId ? power[t]?.[sonsId] : undefined);

  return (
    <ChartFrame
      title="The Sons' strength"
      description="The Sons of Ares' cells across the Society (left axis) and their power (right axis), by season."
      lastTurn={lastTurn}
      margin={PLOT_MARGIN}
      labelOf={labelOf}
      readout={(t) => (
        <>
          <ReadoutItem
            id="cells"
            swatch={<LineSwatch stroke="var(--color-sons)" />}
            name="Cells (left axis)"
            value={(cells[t] ?? 0).toFixed(1)}
          />
          <ReadoutItem
            id="power"
            swatch={<LineSwatch stroke="var(--color-text)" dash="5 3" />}
            name="Power (right axis)"
            value={powerAt(t) === undefined ? '—' : String(Math.round(powerAt(t) ?? 0))}
          />
        </>
      )}
    >
      {(x) => {
        const cellLine = cells.map((v, t) => [x.x(t), yCells(v)] as const);
        const base = VIEW_H - PLOT_MARGIN.bottom;
        const area =
          cellLine.length > 1
            ? `${linePath(cellLine)}L${x.x(lastTurn).toFixed(1)} ${String(base)}L${x.x(0).toFixed(1)} ${String(base)}Z`
            : '';
        const powerLine = power.map((r) => {
          const v = sonsId ? r[sonsId] : undefined;
          return v === undefined ? null : ([x.x(r.turn), yPower(v)] as const);
        });
        return (
          <>
            <YAxis max={cellMax} y={yCells} margin={PLOT_MARGIN} />
            <YAxis max={POWER_MAX} y={yPower} margin={PLOT_MARGIN} side="right" />
            {area && <path d={area} fill="var(--color-sons)" opacity={0.15} />}
            <path d={linePath(cellLine)} fill="none" stroke="var(--color-sons)" strokeWidth={1.75} />
            <path
              d={linePath(powerLine)}
              fill="none"
              stroke="var(--color-text)"
              strokeWidth={1.5}
              strokeDasharray="5 3"
            />
          </>
        );
      }}
    </ChartFrame>
  );
}
