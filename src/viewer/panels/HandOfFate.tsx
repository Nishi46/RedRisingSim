// The Hand of Fate tab (viewer.md § Hand of Fate): sandbox interventions. One form per kind, then the scheduled list,
// each removable. Applying one adds it to the store's input log, which recomputes the history after its season.

import { useCallback, useMemo, useState } from 'react';
import { seasonLabel, type Intervention } from '../../sim';
import { useViewer, useWorldStore } from '../StoreContext';
import { KillForm, OppressionForm, QuotaForm, TemperamentForm, WarForm, type FateContext } from './fate/forms';
import { describeIntervention } from './fate/rules';

export function HandOfFate() {
  const history = useViewer((s) => s.history);
  const cursor = useViewer((s) => s.cursor);
  const maxSeasons = useViewer((s) => s.maxSeasons);
  const interventions = useViewer((s) => s.interventions);
  const run = useViewer((s) => s.run);
  const addIntervention = useViewer((s) => s.addIntervention);
  const removeIntervention = useViewer((s) => s.removeIntervention);
  const [status, setStatus] = useState('');
  const store = useWorldStore();
  /** Read after the change: the engine may have thrown on the way, and then the banner has the rest. */
  const say = useCallback(
    (what: string) => {
      setStatus(`${what} · ${store.getState().crash ? 'the world crashed while recomputing' : 'history recomputed'}.`);
    },
    [store],
  );

  // Names never change, so the latest computed state names everything that has ever existed in it.
  const latest = history[history.length - 1];
  const startYear = latest?.startYear ?? 0;
  const label = (turn: number) => seasonLabel(turn, startYear);

  const ctx = useMemo<FateContext>(
    () => ({
      history,
      cursor,
      maxSeasons,
      played: run && { lastTurn: run.lastTurn, season: seasonLabel(run.lastTurn, startYear) },
      apply: (turn: number, action: Intervention) => {
        addIntervention(turn, action);
        if (latest) {
          const when = seasonLabel(turn, latest.startYear);
          say(`${describeIntervention(latest, action)} at ${when}`);
        }
      },
    }),
    [history, cursor, maxSeasons, run, startYear, addIntervention, latest, say],
  );

  const scheduled = useMemo(
    () =>
      latest
        ? interventions.map((iv, index) => ({
            index,
            turn: iv.turn,
            text: describeIntervention(latest, iv.action),
          }))
        : [],
    [interventions, latest],
  );

  return (
    <section
      className="absolute inset-0 overflow-auto px-6 pt-14 pb-6 max-lg:px-3 max-lg:pt-3 max-lg:pb-16"
      aria-label="Hand of Fate"
    >
      <span className="eyebrow" aria-hidden="true">
        Manus Fati
      </span>
      <h2 className="panel-title">Hand of Fate</h2>
      <p className="empty mt-0 mb-3">
        A hand from outside the story. Change one thing at a season and watch the history that follows.
      </p>

      <div className="grid grid-cols-[repeat(auto-fill,minmax(18rem,1fr))] gap-3">
        <KillForm ctx={ctx} />
        <WarForm ctx={ctx} />
        <QuotaForm ctx={ctx} />
        <TemperamentForm ctx={ctx} />
        <OppressionForm ctx={ctx} />
      </div>

      <p role="status" className="m-0 mt-3 min-h-4 font-mono text-[11.5px] text-text-muted">
        {status}
      </p>

      <h3 className="section-title" id="fate-scheduled">
        Scheduled
      </h3>
      {scheduled.length === 0 ? (
        <p className="empty m-0">No interventions yet. The world runs as it would on its own.</p>
      ) : (
        <ul aria-label="Scheduled interventions" className="m-0 flex list-none flex-col gap-1 p-0">
          {scheduled.map(({ index, turn, text }) => (
            <li
              key={index}
              className="flex items-center gap-x-3 border-b border-hairline py-1.5 text-[12.5px] last:border-b-0 max-sm:flex-wrap"
            >
              <span className="w-40 shrink-0 font-mono text-[11.5px] text-text-muted">
                Season {turn} · {label(turn)}
              </span>
              <span className="min-w-0 flex-1">{text}</span>
              <button
                type="button"
                className="btn px-2 py-0.5"
                aria-label={`Remove: ${text} at ${label(turn)}`}
                title="Remove"
                onClick={() => {
                  removeIntervention(index);
                  say(`Removed: ${text} at ${label(turn)}`);
                }}
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
