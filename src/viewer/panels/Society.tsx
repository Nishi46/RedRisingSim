// The Society tab (viewer.md § The Society): the rail's ziggurat at full size. Each step shows its population, where
// those people live (a mini bar per place) and a trend sparkline. Log or linear fills; follows the timeline cursor.

import { useMemo, useState } from 'react';
import { COLORS } from '../../sim';
import { formatPopulation, sparkline } from '../selectors';
import { useViewer } from '../StoreContext';
import { ColorTrend } from './society/ColorTrend';
import { StepButton, Ziggurat } from './society/Pyramid';
import { colorHomes, colorLabel, pyramidSteps, type PyramidScale } from './society/steps';

const SCALES: readonly (readonly [PyramidScale, string])[] = [
  ['log', 'Log'],
  ['linear', 'Linear'],
];

export function Society() {
  const history = useViewer((s) => s.history);
  const cursor = useViewer((s) => s.cursor);
  const state = history[cursor];
  const [scale, setScale] = useState<PyramidScale>('log');
  const steps = useMemo(() => (state ? pyramidSteps(state, scale) : []), [state, scale]);
  const trends = useMemo(
    () => new Map(COLORS.map((c) => [c, sparkline(history, `color_${c}`, 'population')])),
    [history],
  );

  return (
    <section
      className="absolute inset-0 overflow-auto px-6 pt-14 pb-6 max-lg:px-3 max-lg:pt-3 max-lg:pb-16"
      aria-label="The Society"
    >
      <span className="eyebrow" aria-hidden="true">
        Ordo
      </span>
      <div className="flex items-center justify-between">
        <h2 className="panel-title">The Society</h2>
        <div role="group" aria-label="Scale" className="flex gap-1">
          {SCALES.map(([id, label]) => (
            <button
              key={id}
              className="btn px-2 py-0.5 text-[11px]"
              aria-pressed={scale === id}
              onClick={() => {
                setScale(id);
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <p className="empty mt-0">
        The fourteen Colors by population at the cursor season, fills on a {scale} scale. Click a Color to inspect it.
      </p>
      {state && (
        <Ziggurat
          steps={steps}
          className="mt-2"
          renderStep={(step, width) => {
            const name = colorLabel(step.color);
            const homes = colorHomes(state, step.color);
            const top = Math.max(1, ...homes.map((h) => h.population));
            return (
              <div
                key={step.color}
                className="flex items-center gap-3 max-lg:my-1 max-lg:flex-wrap max-lg:justify-center"
                style={{ width }}
              >
                <StepButton step={step} className="h-7 min-w-40 flex-1 text-[12.5px]">
                  <span className="relative font-mono text-[12px] text-text tabular-nums">
                    {formatPopulation(step.population)}
                  </span>
                </StepButton>
                <ul
                  aria-label={`Where the ${name}s live`}
                  className="m-0 flex w-64 list-none max-lg:w-auto lg:shrink-0 flex-wrap gap-x-2 gap-y-0.5 p-0 text-[10px] text-text-muted"
                >
                  {homes.length === 0 && <li className="text-text-faint italic">no one</li>}
                  {homes.map((h) => (
                    <li
                      key={h.id}
                      className="flex items-center gap-1"
                      title={`${h.name}: ${formatPopulation(h.population)}`}
                    >
                      <span className="max-w-16 truncate">{h.name}</span>
                      <span
                        aria-hidden="true"
                        className="inline-block h-1.5 bg-text-muted/60"
                        style={{ width: `${String(Math.max(1, Math.round((h.population / top) * 24)))}px` }}
                      />
                      <span className="font-mono tabular-nums">{formatPopulation(h.population)}</span>
                    </li>
                  ))}
                </ul>
                <ColorTrend
                  values={trends.get(step.color) ?? []}
                  cursor={cursor}
                  label={`${name} population over the computed seasons`}
                />
              </div>
            );
          }}
        />
      )}
    </section>
  );
}
