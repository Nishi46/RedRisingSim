// A stat's main metric over the whole computed history, with a gold dot at the season under the timeline cursor
// (viewer.md § Inspector). The column is a fixed width so the values beside it stay right-aligned.

export const SPARK_W = 80;
const SPARK_H = 14;
const PAD = 2.5;

export function Sparkline({ values, cursor, label }: { values: readonly number[]; cursor: number; label: string }) {
  if (values.length === 0) return null;
  const max = Math.max(...values);
  const min = Math.min(...values);
  const span = max - min || 1;
  const last = Math.max(values.length - 1, 1);
  const x = (i: number): number => PAD + (i / last) * (SPARK_W - 2 * PAD);
  const y = (v: number): number => PAD + (1 - (v - min) / span) * (SPARK_H - 2 * PAD);
  const points = values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const at = Math.min(Math.max(cursor, 0), values.length - 1);
  return (
    <svg
      role="img"
      aria-label={`${label} over seasons 0 to ${String(values.length - 1)}`}
      width={SPARK_W}
      height={SPARK_H}
      viewBox={`0 0 ${String(SPARK_W)} ${String(SPARK_H)}`}
      className="block"
    >
      <polyline fill="none" className="stroke-text-muted" strokeWidth={1.2} points={points} />
      <circle cx={x(at)} cy={y(values[at] ?? 0)} r={2.5} className="fill-accent" />
    </svg>
  );
}
