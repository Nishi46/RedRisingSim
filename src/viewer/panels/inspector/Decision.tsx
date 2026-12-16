// "Why its last move" (viewer.md § Inspector): the chosen action with its utility, the runners-up as bars (the
// winner's bar glows gold) and the inputs that drove it.

import type { DecisionExplanation } from '../../selectors';

const fmt = (u: number): string => u.toFixed(2);

function Bar({ text, utility, top, win }: { text: string; utility: number; top: number; win: boolean }) {
  const width = top > 0 ? Math.max(0, Math.min(1, utility / top)) * 100 : 0;
  return (
    <li className="my-0.75 grid grid-cols-[1fr_64px_36px] items-center gap-2 text-xs">
      <span className={win ? 'text-text' : 'text-text-muted'}>{text}</span>
      <span
        aria-hidden="true"
        className={win ? 'h-1 bg-accent shadow-[0_0_6px_rgb(212_175_55/0.5)]' : 'h-1 bg-text-faint'}
        style={{ width: `${width.toFixed(0)}%` }}
      />
      <span className="text-right font-mono tabular-nums">{fmt(utility)}</span>
    </li>
  );
}

export function Decision({ decision }: { decision: DecisionExplanation }) {
  const top = Math.max(decision.utility, ...decision.alternatives.map((a) => a.utility));
  return (
    <section aria-label="Why its last move">
      <h3 className="section-title">Why its last move</h3>
      <p className="mb-1.5 mt-0">
        <b className="font-semibold">{decision.chosen}</b>{' '}
        <span className="font-mono text-[11px] text-text-faint">
          utility {fmt(decision.utility)} · {decision.seasonLabel}
        </span>
      </p>
      <ol aria-label="Options weighed" className="m-0 list-none p-0">
        <Bar text={decision.chosen} utility={decision.utility} top={top} win />
        {decision.alternatives.map((a, i) => (
          <Bar key={`${a.text}-${String(i)}`} text={a.text} utility={a.utility} top={top} win={false} />
        ))}
      </ol>
      {decision.inputs.length > 0 && (
        <p className="mb-0 mt-1.5 text-xs text-text-muted">
          Driven by:{' '}
          {decision.inputs.map((input, i) => (
            <span key={input.label}>
              {i > 0 && ' · '}
              {input.label} <span className="font-mono text-text">{input.value}</span>
            </span>
          ))}
        </p>
      )}
    </section>
  );
}
