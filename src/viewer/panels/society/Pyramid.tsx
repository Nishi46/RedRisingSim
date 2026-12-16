// The Society as a stepped ziggurat (viewer.md § Rail: Lenses and the Society): the fourteen Colors, Gold at the apex
// and Red at the base, in three tiers of growing width. Each step is a button that selects its Color.

import type { CSSProperties, ReactNode } from 'react';
import { useViewer } from '../../StoreContext';
import { RINGED, TIERS, TIER_LABEL, colorLabel, formatShare, type PyramidStep } from './steps';

/** The tier widths of the ziggurat, as a share of the pyramid's width. */
const TIER_WIDTH = { high: '58%', mid: '80%', low: '100%' } as const;

export function ColorPip({ color }: { color: PyramidStep['color'] }) {
  return (
    <i
      aria-hidden="true"
      className={`relative inline-block size-[7px] shrink-0 rotate-45 ${RINGED.has(color) ? 'outline outline-1 outline-ring' : ''}`}
      style={{ background: `var(--color-c-${color})` }}
    />
  );
}

export interface StepProps {
  step: PyramidStep;
  /** Extra content after the name (the population on the Society tab). */
  children?: ReactNode;
  className?: string;
  style?: CSSProperties;
}

/** One step: the translucent fill, the pip, the name and the population share. */
export function StepButton({ step, children, className = '', style }: StepProps) {
  const id = `color_${step.color}`;
  const selected = useViewer((s) => s.selection?.id === id);
  const select = useViewer((s) => s.select);
  const name = colorLabel(step.color);
  const share = formatShare(step.share);
  return (
    <button
      type="button"
      data-color={step.color}
      aria-pressed={selected}
      title={`${name}: ${share} of the population`}
      style={style}
      className={`relative flex items-center gap-1.5 overflow-hidden border px-1.5 text-left transition-colors ${
        selected ? 'border-accent' : 'border-hairline hover:border-hairline-strong'
      } ${className}`}
      onClick={() => {
        select({ kind: 'node', id });
      }}
    >
      <span
        aria-hidden="true"
        data-fill={step.fill.toFixed(3)}
        className="absolute inset-y-0 left-0 opacity-20"
        style={{ width: `${(step.fill * 100).toFixed(1)}%`, background: `var(--color-c-${step.color})` }}
      />
      <ColorPip color={step.color} />
      <span className="relative flex-1 truncate">{name}</span>
      {children}
      <span className="relative font-mono text-[10.5px] text-text-muted tabular-nums">{share}</span>
    </button>
  );
}

/** The ziggurat, tier by tier. `renderStep` draws each step (the rail and the Society tab differ). */
export function Ziggurat({
  steps,
  renderStep,
  className = '',
}: {
  steps: PyramidStep[];
  renderStep: (step: PyramidStep, width: string) => ReactNode;
  className?: string;
}) {
  return (
    <div
      role="group"
      aria-label="The fourteen Colors, Gold at the top"
      className={`flex flex-col items-center gap-0.5 ${className}`}
    >
      {TIERS.map((tier) => (
        <div key={tier} className="contents">
          <p className="m-0 mt-1 text-[11px] text-text-faint italic">{TIER_LABEL[tier]}</p>
          {steps.filter((s) => s.tier === tier).map((s) => renderStep(s, TIER_WIDTH[tier]))}
        </div>
      ))}
    </div>
  );
}
