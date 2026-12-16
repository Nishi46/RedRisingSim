// Geometry shared by the Ledgers charts. Every chart draws in one fixed viewBox and scales uniformly to its cell, so
// it needs no ResizeObserver and lays out the same in jsdom. Pure, so it is testable without a DOM.

export const VIEW_W = 560;
export const VIEW_H = 220;

export interface Margin {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/** Line charts: room on the right for the direct labels at each line's end. */
export const PLOT_MARGIN: Margin = { top: 10, right: 84, bottom: 22, left: 40 };
/** The heatmap: room on the left for the place names. */
export const HEAT_MARGIN: Margin = { top: 10, right: 12, bottom: 22, left: 92 };

/**
 * Season → x. A line chart spans 0..lastTurn edge to edge; a band chart (the heatmap) gives each season a column and
 * puts the season at its centre.
 */
export interface XScale {
  x: (turn: number) => number;
  /** x (in viewBox units) → the nearest season, clamped to 0..lastTurn. */
  turnAt: (x: number) => number;
  /** Column width (band charts); 0 for line charts. */
  band: number;
}

export function xScale(lastTurn: number, margin: Margin, band = false): XScale {
  const left = margin.left;
  const width = VIEW_W - margin.left - margin.right;
  const clampTurn = (t: number) => Math.min(lastTurn, Math.max(0, Math.round(t)));
  if (band) {
    const col = width / (lastTurn + 1);
    return { x: (t) => left + (t + 0.5) * col, turnAt: (x) => clampTurn((x - left) / col - 0.5), band: col };
  }
  const span = Math.max(lastTurn, 1);
  return { x: (t) => left + (t / span) * width, turnAt: (x) => clampTurn(((x - left) / width) * span), band: 0 };
}

/** Value → y over 0..max, bottom to top. */
export function yScale(max: number, margin: Margin): (v: number) => number {
  const height = VIEW_H - margin.top - margin.bottom;
  return (v) => margin.top + height - (Math.max(0, v) / max) * height;
}

/** A round axis maximum ≥ v (1, 2, 2.5 or 5 × 10ⁿ). */
export function niceMax(v: number): number {
  if (!(v > 0)) return 1;
  const mag = 10 ** Math.floor(Math.log10(v));
  for (const step of [1, 2, 2.5, 5, 10]) if (step * mag >= v) return step * mag;
  return 10 * mag;
}

/** An SVG path through the points, breaking wherever a value is missing. */
export function linePath(points: readonly (readonly [number, number] | null)[]): string {
  let d = '';
  let pen = false;
  for (const p of points) {
    if (!p) {
      pen = false;
      continue;
    }
    d += `${pen ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
    pen = true;
  }
  return d;
}

/** Up to five evenly spread season ticks, on whole years (4 seasons) where the range allows. */
export function turnTicks(lastTurn: number): number[] {
  if (lastTurn <= 0) return [0];
  const raw = lastTurn / 4;
  const step = raw >= 4 ? Math.ceil(raw / 4) * 4 : Math.max(1, Math.ceil(raw));
  const ticks: number[] = [];
  for (let t = 0; t <= lastTurn; t += step) ticks.push(t);
  return ticks;
}

const HEAT_STOPS = [0, 25, 50, 75, 100] as const;

/** Unrest 0..100 → a colour on the heat scale, mixed between the two nearest --heat-* tokens. */
export function heatColor(v: number): string {
  const u = Math.min(100, Math.max(0, v));
  for (let i = 1; i < HEAT_STOPS.length; i++) {
    const hi = HEAT_STOPS[i] ?? 100;
    const lo = HEAT_STOPS[i - 1] ?? 0;
    if (u <= hi) {
      const lowWeight = Math.round(((hi - u) / (hi - lo)) * 100);
      return `color-mix(in oklch, var(--color-heat-${String(lo)}) ${String(lowWeight)}%, var(--color-heat-${String(hi)}))`;
    }
  }
  return 'var(--color-heat-100)';
}

/** Readout numbers: whole, tabular. */
export const whole = (n: number | undefined): string => (n === undefined ? '—' : String(Math.round(n)));
