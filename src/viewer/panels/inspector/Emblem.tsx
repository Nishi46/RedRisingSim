// The inspector header's mark (viewer.md § Inspector, tokens.md § Standards): a house's standard bordered by its
// temperament, the Sons' torn standard, a place's diamond filled by unrest heat, or a person's or Color's pip.

import type { CSSProperties } from 'react';

const BANNER = 'M4 4 h32 v32 l-16 -9 l-16 9 z';
const BANNER_INNER = 'M7 7 h26 v24 l-13 -7.3 l-13 7.3 z';
const TORN = 'M4 4 h32 l-3 8 l3 6 l-4 7 l2 7 l-14 -6 l-16 9 z';

const TEMPERAMENT_STROKE: Record<string, { stroke: string; dash?: string }> = {
  martial: { stroke: 'var(--color-war)' },
  mercantile: { stroke: 'var(--color-c-silver)', dash: '6 3' },
  pious: { stroke: 'var(--color-c-white)' },
  cunning: { stroke: 'var(--color-c-violet)', dash: '2 3' },
};

/** "House Augustus" → "A", "The Sons of Ares" → "S". */
const initialOf = (name: string): string =>
  name
    .replace(/^(House|The)\s+/i, '')
    .charAt(0)
    .toUpperCase();

export function Standard({
  name,
  temperament,
  rebellion,
  fallen,
}: {
  name: string;
  temperament: string;
  rebellion: boolean;
  fallen: boolean;
}) {
  const style = TEMPERAMENT_STROKE[temperament] ?? { stroke: 'var(--color-text-muted)' };
  const lowered: CSSProperties = fallen ? { opacity: 0.35, transform: 'rotate(20deg)', transformOrigin: '20px 0' } : {};
  return (
    <svg width="40" height="48" viewBox="0 0 40 48" aria-hidden="true" className="shrink-0" style={lowered}>
      <line x1="20" y1="0" x2="20" y2="48" className="stroke-text-muted" />
      {rebellion ? (
        <path d={TORN} className="fill-glass-raised" stroke="var(--color-sons)" strokeWidth={2.5} />
      ) : temperament === 'pious' ? (
        <>
          <path d={BANNER} className="fill-glass-raised" stroke={style.stroke} strokeWidth={1.2} />
          <path d={BANNER_INNER} fill="none" stroke={style.stroke} strokeWidth={1} />
        </>
      ) : (
        <path
          d={BANNER}
          className="fill-glass-raised"
          stroke={style.stroke}
          strokeWidth={2.5}
          strokeDasharray={style.dash}
        />
      )}
      <text x="20" y="25" textAnchor="middle" className="fill-text font-display text-[13px] font-semibold">
        {initialOf(name)}
      </text>
    </svg>
  );
}

/** Unrest 0–100 → the nearest heat token. */
export function heatVar(unrest: number): string {
  const steps = [0, 25, 50, 75, 100];
  const nearest = steps.reduce((best, s) => (Math.abs(s - unrest) < Math.abs(best - unrest) ? s : best), 0);
  return `var(--color-heat-${String(nearest)})`;
}

export function PlaceDiamond({ unrest }: { unrest: number }) {
  return (
    <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden="true" className="shrink-0">
      <rect
        x="10"
        y="10"
        width="20"
        height="20"
        transform="rotate(45 20 20)"
        fill={heatVar(unrest)}
        stroke="var(--color-ring)"
        strokeWidth={1.5}
      />
    </svg>
  );
}

// tokens.md: the Obsidian, Brown and Red pips are below 3:1 on glass, so they are always ringed.
const RINGED = new Set(['obsidian', 'brown', 'red']);

export function Pip({ color }: { color: string }) {
  return (
    <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden="true" className="shrink-0">
      <rect
        x="13"
        y="13"
        width="14"
        height="14"
        transform="rotate(45 20 20)"
        fill={`var(--color-c-${color})`}
        stroke={RINGED.has(color) ? 'var(--color-ring)' : 'none'}
        strokeWidth={1.2}
      />
    </svg>
  );
}
