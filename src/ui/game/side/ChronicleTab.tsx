// The Chronicle tab (Chronica; game.md § Side tabs): what has been written, newest season first, filtered to your own
// story, the place you are, or everywhere you could have heard of. Tags as in the viewer.

import { useMemo } from 'react';
import { chronicleView, visibleWorld, type ChronFilter, type ChronSeason } from '../../../sim';
import { useGame, useGameStore } from '../GameStoreContext';
import { Eyebrow, Tag } from './parts';

export interface ChronicleTabViewProps {
  seasons: readonly ChronSeason[];
  filter: ChronFilter;
  onFilter: (filter: ChronFilter) => void;
  /** The place you are: the middle filter's label. */
  hereName: string;
  /** True while nothing at all is written (the first card), whatever the filter. */
  nothingYet: boolean;
}

export const EMPTY_COPY = 'Nothing is written yet. Your story starts on Laurel day.';
export const FILTERED_EMPTY_COPY = 'Nothing here yet. Try Everywhere.';

export function ChronicleTabView({ seasons, filter, onFilter, hereName, nothingYet }: ChronicleTabViewProps) {
  const options: readonly (readonly [ChronFilter, string])[] = [
    ['yours', 'Your story'],
    ['here', hereName],
    ['all', 'Everywhere'],
  ];
  const empty = nothingYet ? EMPTY_COPY : seasons.length === 0 ? FILTERED_EMPTY_COPY : null;
  return (
    <div>
      <Eyebrow>Chronica</Eyebrow>
      <div
        role="group"
        aria-label="Show"
        className="mt-1 mb-3 inline-flex flex-wrap rounded-panel border border-hairline"
      >
        {options.map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-pressed={filter === key}
            onClick={() => {
              onFilter(key);
            }}
            className={`min-h-11 border-0 px-3 py-1.5 text-xs font-medium max-md:min-h-12 ${
              filter === key
                ? 'bg-glass-raised text-text shadow-[inset_0_-2px_0_var(--color-accent)]'
                : 'bg-transparent text-text-muted'
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      {empty ? (
        <p className="m-0 rounded-panel border border-dashed border-hairline px-2 py-6 text-[13px] leading-5 text-text-muted italic">
          {empty}
        </p>
      ) : (
        seasons.map((s) => (
          <section key={s.turn} aria-label={s.season}>
            <h4 className="mt-3 mb-1 font-mono text-[10px] leading-[14px] font-medium tracking-[0.18em] text-text-faint uppercase">
              {s.season}
            </h4>
            <ul className="m-0 list-none p-0">
              {s.entries.map((e) => (
                <li key={e.id} className="my-1 grid grid-cols-[86px_1fr] items-baseline gap-2">
                  <span>
                    <Tag tone={e.tone}>{e.tag}</Tag>
                  </span>
                  <span>{e.text}</span>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}

export function ChronicleTab() {
  const game = useGame((s) => s.game);
  const filter = useGame((s) => s.chronFilter);
  const store = useGameStore();
  const view = useMemo(
    () =>
      game
        ? {
            seasons: chronicleView(game, filter),
            hereName: visibleWorld(game).here.location.name,
            nothingYet: chronicleView(game, 'all').length === 0,
          }
        : null,
    [game, filter],
  );
  if (!view) return null;
  return (
    <ChronicleTabView
      seasons={view.seasons}
      filter={filter}
      onFilter={(f) => {
        store.getState().setChronFilter(f);
      }}
      hereName={view.hereName}
      nothingYet={view.nothingYet}
    />
  );
}
