// A Color's population over the computed seasons, with a gold dot at the timeline's season.

import { linePath } from '../ledgers/frame';

const W = 96;
const H = 22;
const PAD = 3;

export function ColorTrend({ values, cursor, label }: { values: number[]; cursor: number; label: string }) {
  const last = Math.max(1, values.length - 1);
  const max = Math.max(...values, 0);
  const min = Math.min(...values, max);
  const span = max - min || 1;
  const x = (t: number) => PAD + (t / last) * (W - 2 * PAD);
  const y = (v: number) => H - PAD - ((v - min) / span) * (H - 2 * PAD);
  const at = values[cursor];
  return (
    <svg width={W} height={H} role="img" aria-label={label} className="shrink-0">
      <path
        d={linePath(values.map((v, t) => [x(t), y(v)] as const))}
        fill="none"
        stroke="var(--color-text-muted)"
        strokeWidth={1.25}
      />
      {at !== undefined && (
        <circle
          data-testid="sparkline-cursor"
          data-turn={cursor}
          cx={x(cursor)}
          cy={y(at)}
          r={2.5}
          fill="var(--color-accent)"
        />
      )}
    </svg>
  );
}
