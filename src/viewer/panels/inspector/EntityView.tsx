// The Inspector's view of one standard, place, person or Color (viewer.md § Inspector): header, stats with the main
// metric's sparkline, why its last move (factions), ties and recent events. Every number comes from the selectors.

import type { GameState } from '../../../sim';
import { seasonLabel } from '../../../sim';
import {
  colorOf,
  connections,
  describeEntity,
  explainDecision,
  recentEvents,
  sparkline,
  type Connection,
  type EntityDescription,
} from '../../selectors';
import type { Selection } from '../../worldStore';
import { Decision } from './Decision';
import { PlaceDiamond, Pip, Standard } from './Emblem';
import { SPARK_W, Sparkline } from './Sparkline';

export const RECENT_EVENTS = 5;

/** The stat row that carries the sparkline, and the sparkline field behind it. */
const MAIN_METRIC: Partial<Record<EntityDescription['kind'], { label: string; field: string }>> = {
  faction: { label: 'Power', field: 'power' },
  location: { label: 'Unrest', field: 'unrest' },
  color: { label: 'Population', field: 'population' },
};

type Tone = 'plain' | 'war' | 'sons' | 'faint';
interface Badge {
  text: string;
  tone: Tone;
}

const TONE_CLASS: Record<Tone, string> = {
  plain: 'border-hairline text-text-muted',
  war: 'border-war text-war',
  sons: 'border-sons text-sons',
  faint: 'border-hairline text-text-faint',
};

const statOf = (d: EntityDescription, label: string): string | undefined =>
  d.stats.find((s) => s.label === label)?.value;

function badgesFor(state: GameState, d: EntityDescription, ties: readonly Connection[]): Badge[] {
  const has = (relation: string): boolean => ties.some((t) => t.relation === relation);
  const out: Badge[] = [];
  if (d.kind === 'faction') {
    out.push({ text: (statOf(d, 'Kind') ?? 'house').toLowerCase(), tone: 'plain' });
    out.push({ text: statOf(d, 'Temperament') ?? '', tone: 'plain' });
    if (has('at war with')) out.push({ text: 'at war', tone: 'war' });
    if (has('in revolt against')) out.push({ text: 'in revolt', tone: 'sons' });
    if (has('facing revolt by')) out.push({ text: 'facing revolt', tone: 'sons' });
    if (statOf(d, 'Alive') === 'no') out.push({ text: 'fallen', tone: 'faint' });
  } else if (d.kind === 'location') {
    out.push({ text: 'place', tone: 'plain' });
    const attackers = ties.filter((t) => t.relation === 'contested by');
    const rebels = attackers.filter((t) => statOf(describeEntity(state, t.otherId) ?? d, 'Kind') === 'Rebellion');
    if (rebels.length > 0) out.push({ text: 'in revolt', tone: 'sons' });
    if (attackers.length > rebels.length) out.push({ text: 'at war', tone: 'war' });
  } else if (d.kind === 'npc') {
    out.push({ text: 'person', tone: 'plain' });
    if (statOf(d, 'Alive') === 'no') out.push({ text: 'dead', tone: 'faint' });
  } else {
    out.push({ text: 'Color', tone: 'plain' });
  }
  return out.filter((b) => b.text !== '');
}

function roleLine(d: EntityDescription, ties: readonly Connection[]): string {
  if (d.kind !== 'faction') return d.subtitle;
  const leader = ties.find((t) => t.relation === 'led by');
  const holdings = Number(statOf(d, 'Holdings') ?? '0');
  const held = holdings === 0 ? 'no holdings' : `holds ${String(holdings)} ${holdings === 1 ? 'place' : 'places'}`;
  return `${leader ? `Led by ${leader.otherName}` : 'Leaderless'} · ${held}`;
}

function Emblem({ d }: { d: EntityDescription }) {
  if (d.kind === 'faction') {
    return (
      <Standard
        name={d.title}
        temperament={statOf(d, 'Temperament') ?? ''}
        rebellion={statOf(d, 'Kind') === 'Rebellion'}
        fallen={statOf(d, 'Alive') === 'no'}
      />
    );
  }
  if (d.kind === 'location') return <PlaceDiamond unrest={Number(statOf(d, 'Unrest') ?? '0')} />;
  const color = d.kind === 'color' ? colorOf(d.id) : (statOf(d, 'Color') ?? '').toLowerCase();
  return <Pip color={color ?? 'gray'} />;
}

const rowButton =
  'block w-full cursor-pointer border-0 bg-transparent px-0 py-0.5 text-left text-[12.5px] text-text-muted hover:text-text';

export function EntityView({
  state,
  history,
  cursor,
  id,
  onSelect,
}: {
  state: GameState;
  history: readonly GameState[];
  cursor: number;
  id: string;
  onSelect: (selection: Selection) => void;
}) {
  const d = describeEntity(state, id);
  if (!d) return null;
  const ties = connections(state, id);
  const badges = badgesFor(state, d, ties);
  const fallen = d.kind === 'faction' && statOf(d, 'Alive') === 'no';
  const main = MAIN_METRIC[d.kind];
  const spark = main ? sparkline(history, id, main.field) : [];
  const decision = d.kind === 'faction' ? explainDecision(state, id) : null;
  const recent = recentEvents(state, id, RECENT_EVENTS);

  return (
    <>
      <div className="mt-1 flex items-start gap-3">
        <Emblem d={d} />
        <div className="min-w-0">
          <h2
            className={`m-0 truncate font-display text-base font-semibold tracking-[0.04em]${fallen ? ' line-through' : ''}`}
            title={d.title}
          >
            {d.title}
          </h2>
          <div className="mb-1.5 mt-0.5 text-xs text-text-muted">{roleLine(d, ties)}</div>
          <ul aria-label="Badges" className="m-0 flex list-none flex-wrap gap-1 p-0">
            {badges.map((b) => (
              <li key={b.text} className={`rounded-full border px-1.75 text-[11px] leading-4.5 ${TONE_CLASS[b.tone]}`}>
                {b.text}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <section aria-label="Stats">
        <dl className="mx-0 mb-0 mt-3 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-0.75">
          {d.stats.map((s) => (
            <div key={s.label} className="contents">
              <dt className="text-text-muted">{s.label}</dt>
              {/* A fixed sparkline slot on every row keeps the values right-aligned in one column. */}
              <dd className="m-0 flex min-w-0 items-center justify-end gap-1.5 text-right font-mono tabular-nums">
                <span className="min-w-0 truncate" title={s.value}>
                  {s.value}
                </span>
                <span className="shrink-0" style={{ width: SPARK_W }}>
                  {main?.label === s.label && <Sparkline values={spark} cursor={cursor} label={s.label} />}
                </span>
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {decision && <Decision decision={decision} />}

      <section aria-label="Ties">
        <h3 className="section-title">Ties</h3>
        {ties.length === 0 ? (
          <p className="empty m-0">No strong ties.</p>
        ) : (
          ties.map((t) => (
            <button
              key={`${t.relation}-${t.otherId}`}
              type="button"
              className={rowButton}
              onClick={() => {
                onSelect({ kind: 'node', id: t.otherId });
              }}
            >
              {t.relation} <b className="font-medium text-text">{t.otherName}</b>
            </button>
          ))
        )}
      </section>

      <section aria-label="Recent events">
        <h3 className="section-title">Recent events</h3>
        {recent.length === 0 ? (
          <p className="empty m-0">Nothing has happened to it yet.</p>
        ) : (
          recent.map((e) => (
            <button
              key={e.id}
              type="button"
              className={rowButton}
              onClick={() => {
                onSelect({ kind: 'event', id: e.id });
              }}
            >
              <span className="font-mono text-[11px] text-text-faint">{seasonLabel(e.turn, state.startYear)}</span>{' '}
              {e.text}
            </button>
          ))
        )}
      </section>
    </>
  );
}
