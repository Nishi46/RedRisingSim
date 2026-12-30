// The Compare tab (viewer.md § Two worlds): one seed's two histories on the season on the timeline, where they parted and
// what is different now. The store works the other world out (worldStore.otherWorld).

import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { seasonLabel, type WorldEvent } from '../../sim';
import { visibleFrom, type Head, type WorldDifferences } from '../selectors';
import { useViewer } from '../StoreContext';
import { comparisonOf, comparisons, currentState, followsBooks, type Comparison } from '../worldStore';
import { useShallow } from 'zustand/react/shallow';
import { COMPARE_ID } from './books/focus';
import { EventLine } from './chronicle/EventLine';
import { differencesOf } from './compare/differences';

type Sides = readonly [here: string, there: string];

const CHOICE: Record<Comparison, string> = {
  untouched: 'Your interventions',
  unplayed: 'Your life',
  books: 'The books',
};

const sidesOf = (kind: Comparison, follows: boolean): Sides => {
  if (kind === 'unplayed') return ['Your game', 'Without you'];
  if (kind === 'untouched') return ['With your interventions', 'Untouched'];
  return follows ? ['Follows the books', 'Free world'] : ['Free world', 'Follows the books'];
};

const COLUMNS = 'grid gap-x-4 lg:grid-cols-[168px_minmax(0,1fr)_minmax(0,1fr)]';
const ROW = `${COLUMNS} border-b border-hairline py-1.5`;

/** One side of a row. Its world is named in front of it where the columns stack, and always for a screen reader. */
function Side({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="min-w-0 text-text">
      <span className="text-[11px] text-text-faint lg:sr-only">{name}: </span>
      {children}
    </div>
  );
}

interface Row {
  id: string;
  name: string;
  differs: boolean;
  here: ReactNode;
  there: ReactNode;
}

function Rows({ label, rows, sides }: { label: string; rows: readonly Row[]; sides: Sides }) {
  return (
    <Part title={label}>
      <ul aria-label={label} className="m-0 list-none border-t border-hairline p-0">
        {rows.map((r) => (
          <li key={r.id} className={ROW} data-differs={r.differs}>
            <span className={r.differs ? 'text-text' : 'text-text-muted'}>{r.name}</span>
            {r.differs ? (
              <>
                <Side name={sides[0]}>{r.here}</Side>
                <Side name={sides[1]}>{r.there}</Side>
              </>
            ) : (
              <span className="text-text-muted lg:col-span-2">{r.here} in both</span>
            )}
          </li>
        ))}
      </ul>
    </Part>
  );
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="section-title">{title}</h3>
      {children}
    </section>
  );
}

/** Two lists of events side by side. Only this world's can be pressed: the other's causes aren't on screen. */
function Events({
  here,
  there,
  sides,
  none,
  startYear,
}: {
  here: readonly WorldEvent[];
  there: readonly WorldEvent[];
  sides: Sides;
  none: string;
  startYear: number;
}) {
  const nothing = <p className="m-0 text-[12.5px] text-text-muted">{none}</p>;
  return (
    <div className={`${COLUMNS} gap-y-3`}>
      <span className="max-lg:hidden" />
      <div className="min-w-0">
        <h4 className="m-0 text-xs font-semibold text-text">{sides[0]}</h4>
        {here.length === 0 ? (
          nothing
        ) : (
          <div className="-mx-2">
            {here.map((e) => (
              <EventLine key={e.id} event={e} />
            ))}
          </div>
        )}
      </div>
      <div className="min-w-0">
        <h4 className="m-0 text-xs font-semibold text-text">{sides[1]}</h4>
        {there.length === 0
          ? nothing
          : there.map((e) => (
              <p key={e.id} className="m-0 py-0.5 text-[12.5px] text-text-muted">
                <span className="font-mono text-[11px] text-text-faint">{seasonLabel(e.turn, startYear)}</span> {e.text}
              </p>
            ))}
      </div>
    </div>
  );
}

const plural = (n: number, one: string, many: string) => `${String(n)} ${n === 1 ? one : many}`;

function tally({ parted, places, powers, people }: WorldDifferences, startYear: number): string {
  const count = (rows: readonly { differs: boolean }[]) => rows.filter((r) => r.differs).length;
  const lives = people.here.length + people.there.length + people.others;
  const differ = `${String(count(places))} of ${String(places.length)} places, ${String(count(powers))} of ${String(powers.length)} powers`;
  return `Parted in ${seasonLabel(parted?.turn ?? 0, startYear)} · differ: ${differ} · ${plural(lives, 'person', 'people')} alive in only one`;
}

function Found({ found, sides, startYear, turn }: Shown) {
  const scrubTo = useViewer((s) => s.scrubTo);
  const maxSeasons = useViewer((s) => s.maxSeasons);
  const { parted, places, powers, people, news } = found;
  if (!parted) {
    return (
      <p className="empty m-0 mt-3">
        Not parted yet. So far these two are the same, event for event.{turn === 0 && ' Press Play.'}
      </p>
    );
  }
  const seat = ({ head, since }: Head) => (
    <>
      {head ?? 'Fallen'}
      {since !== null && <span className="text-text-muted"> since {seasonLabel(since, startYear)}</span>}
    </>
  );
  const names = (list: WorldDifferences['people']['here']) =>
    list.length === 0 ? (
      <span className="text-text-muted">Nobody</span>
    ) : (
      <ul className="m-0 inline list-none p-0">
        {list.map((n, i) => (
          <li key={n.id} className="inline">
            {n.name}
            {i < list.length - 1 && ', '}
          </li>
        ))}
      </ul>
    );
  return (
    <>
      <p className="mt-3 mb-0 font-mono text-xs text-text">{tally(found, startYear)}</p>
      <Part title="Where they part">
        <p className="empty m-0 mb-2 flex flex-wrap items-center gap-x-3 gap-y-2">
          <button
            type="button"
            className="btn"
            onClick={() => {
              scrubTo(visibleFrom(parted.turn, maxSeasons));
            }}
          >
            Go to {seasonLabel(parted.turn, startYear)}
          </button>
          {parted.here && <span>Pick an event under “{sides[0]}” to see why it happened.</span>}
        </p>
        <Events
          here={parted.here ? [parted.here] : []}
          there={parted.there ? [parted.there] : []}
          none="Nothing the other world doesn't have."
          sides={sides}
          startYear={startYear}
        />
      </Part>
      <div>
        <div
          aria-hidden="true"
          className={`${ROW} sticky -top-5 z-1 mt-5 bg-space text-xs font-semibold max-lg:hidden`}
        >
          <span />
          <span>{sides[0]}</span>
          <span>{sides[1]}</span>
        </div>
        <Rows label="The map" rows={places} sides={sides} />
        <Rows
          label="The powers"
          rows={powers.map((p) => ({
            ...p,
            here: p.differs ? seat(p.here) : (p.here.head ?? 'Fallen'),
            there: seat(p.there),
          }))}
          sides={sides}
        />
        <Part title="The living and the dead">
          <div className={`${ROW} border-t`}>
            <span className="text-text-muted">Alive in only one</span>
            <Side name={sides[0]}>{names(people.here)}</Side>
            <Side name={sides[1]}>{names(people.there)}</Side>
          </div>
          {people.others > 0 && (
            <p className="empty m-0 mt-1.5">
              {plural(people.others, 'other', 'others')}, unnamed or born since, alive in only one of the two.
            </p>
          )}
        </Part>
      </div>
      {turn > 0 && (
        <Part title={`The news of ${seasonLabel(turn - 1, startYear)}`}>
          <Events here={news.here} there={news.there} none="Nothing of its own." sides={sides} startYear={startYear} />
          {news.same > 0 && (
            <p className="empty m-0 mt-1.5">{plural(news.same, 'event', 'events')} the same in both.</p>
          )}
        </Part>
      )}
    </>
  );
}

interface Shown {
  found: WorldDifferences;
  sides: Sides;
  startYear: number;
  turn: number;
}

export function Compare() {
  const seed = useViewer((s) => s.seed);
  const turn = useViewer((s) => s.cursor);
  const startYear = useViewer((s) => currentState(s).startYear);
  const kinds = useViewer(useShallow(comparisons));
  const kind = useViewer(comparisonOf);
  const follows = useViewer(followsBooks);
  const touched = useViewer((s) => s.interventions.length > 0);
  const compareWith = useViewer((s) => s.compareWith);
  const setFollowBooks = useViewer((s) => s.setFollowBooks);
  const closeRun = useViewer((s) => s.closeRun);
  const differences = useViewer(differencesOf);
  const sides = kind && sidesOf(kind, follows);
  const panel = useRef<HTMLElement>(null);
  const focused = useRef<Element | null>(null);
  // The news changes every season: when the focused line goes with it, the focus stays in the panel.
  useLayoutEffect(() => {
    if (focused.current?.isConnected === false && document.activeElement === document.body) {
      panel.current?.focus({ preventScroll: true });
    }
  });
  return (
    <section
      id={COMPARE_ID}
      ref={panel}
      onFocus={(e) => {
        focused.current = e.target;
      }}
      className="absolute inset-0 overflow-auto px-6 pt-5 pb-12 -outline-offset-2 max-lg:px-3 max-lg:pt-3 max-lg:pb-16 lg:top-9"
      aria-label="Two worlds"
      tabIndex={0}
    >
      <span className="eyebrow" aria-hidden="true">
        Comparatio
      </span>
      <h2 className="panel-title">Two worlds of seed {seed}</h2>
      {!sides || !differences ? (
        <p className="empty m-0">There is no other world to hold this one against.</p>
      ) : (
        <>
          <p className="empty m-0" role="status">
            On screen: <b className="font-semibold text-text">{sides[0]}</b>. Held against:{' '}
            <b className="font-semibold text-text">{sides[1]}</b>.
          </p>
          {(kinds.length > 1 || !touched) && (
            <div className="mt-2 flex flex-wrap gap-2">
              {kinds.length > 1 && (
                <div role="group" aria-label="What to compare" className="flex flex-wrap gap-2">
                  {kinds.map((k) => (
                    <button
                      key={k}
                      type="button"
                      className="btn"
                      aria-pressed={k === kind}
                      onClick={() => {
                        compareWith(k);
                      }}
                    >
                      {CHOICE[k]}
                    </button>
                  ))}
                </div>
              )}
              {!touched && (
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    if (kind === 'unplayed') {
                      closeRun();
                      panel.current?.focus({ preventScroll: true }); // the button now means another world
                    } else setFollowBooks(!follows);
                  }}
                >
                  {kind === 'unplayed' ? 'See it without you' : 'Put the other on screen'}
                </button>
              )}
            </div>
          )}
          {differences.k === 'crash' ? (
            <p className="mt-3 mb-0 text-war" role="alert">
              The other world broke at {seasonLabel(differences.crash.turn, startYear)}, so it can&apos;t be compared
              from that season on: {differences.crash.message}
            </p>
          ) : (
            <Found found={differences.found} sides={sides} startYear={startYear} turn={turn} />
          )}
        </>
      )}
    </section>
  );
}
