// The war for Mars (game.md § The war for Mars): the first section of the World tab in Act 4. A 3 × 3 map of who holds
// the nine places, the fighting as a list, and what is still missing for Mars to be freed. It is news everyone hears,
// so it is exact, and it never says how strong anyone is or who is winning a battle.

import { useId } from 'react';
import type { LocId, WarOutcome, WarView } from '../../../sim';
import { listed, mid, OUTCOME_WORDS } from '../war';
import { ROW, SectionTitle, StandardGlyph, standardOf } from './parts';

/** The ten lanes between the nine places, in the map's own units (each plate is 2 × 2, centred on odd numbers). */
const LANES: readonly (readonly [x1: number, y1: number, x2: number, y2: number, lift?: true])[] = [
  [1, 1, 1, 3], // Lykos, Yorkton
  [3, 1, 3, 3, true], // Phobos, Agea
  [5, 1, 5, 3], // The Institute, Olympia
  [1, 3, 3, 3], // Yorkton, Agea
  [3, 3, 5, 3], // Agea, Olympia
  [1, 3, 1, 5], // Yorkton, Elysium
  [3, 3, 1, 5], // Agea, Elysium
  [3, 3, 3, 5], // Agea, Hellas
  [5, 3, 3, 5], // Olympia, Hellas
  [5, 3, 5, 5], // Olympia, Cydonia
];

const ENDED: Record<WarOutcome, readonly [lead: string, words: string]> = {
  freed: ['It ended with', 'Mars free'],
  truce: ['It ended in', 'a truce'],
  crushed: ['It ended with', 'the rising crushed'],
};
/** "Any two more": it never counts past what is needed. */
const MORE_NEEDED = 2;

function Now({ war }: { war: WarView }) {
  if (war.phase === 'stopped') return <>It was not over when your story ended.</>;
  const [lead, words] =
    war.phase === 'over' || war.phase === 'peace'
      ? ENDED[war.outcome]
      : ['If it ended this season:', OUTCOME_WORDS[war.outcome]];
  return (
    <>
      {lead} <b>{words}</b>.
    </>
  );
}

function Need({ label, met, words }: { label: string; met: boolean; words: string }) {
  return (
    <li className={ROW}>
      <span>
        <i className="game-sq game-need-sq" data-on={met || undefined} aria-hidden="true" />
        {label}
      </span>
      <span className={`game-small ${met ? '' : 'text-text-muted'}`}>{words}</span>
    </li>
  );
}

export interface WarSectionProps {
  war: WarView;
  /** Places that changed hands in the result on screen; none once it is left. */
  changed: ReadonlySet<LocId>;
}

export function WarSection({ war, changed }: WarSectionProps) {
  const id = useId();
  const peace = war.phase === 'peace';
  const more = Math.min(war.more, MORE_NEEDED);
  return (
    <section aria-labelledby={id}>
      <SectionTitle first id={id}>
        {peace ? 'Mars after the war' : 'The war for Mars'}
      </SectionTitle>
      <p className="game-war-now">
        {peace && (
          <>
            <Now war={war} />{' '}
          </>
        )}
        The Sons hold {war.held} of 9. {!peace && <Now war={war} />}
      </p>
      <div className="game-warmap">
        <svg viewBox="0 0 6 6" preserveAspectRatio="none" aria-hidden="true">
          {LANES.map(([x1, y1, x2, y2, lift]) => (
            <line
              key={`${String(x1)}${String(y1)}${String(x2)}${String(y2)}`}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              data-lift={lift}
            />
          ))}
        </svg>
        <ul aria-label="Who holds the nine places">
          {war.places.map((p) => {
            const moved = changed.has(p.location.id);
            const name = `${p.location.name}, held by ${mid(p.holder.name)}`;
            return (
              <li
                key={p.location.id}
                className="game-place"
                data-sons={p.sons || undefined}
                data-fought={p.fought || undefined}
                data-changed={moved || undefined}
                title={name}
              >
                <span className="sr-only">
                  {name}
                  {p.here && ', where you are'}
                  {moved && ', changed hands'}
                  {p.fought && ', fought over'}
                </span>
                <span className="game-place-in" aria-hidden="true">
                  <StandardGlyph mark={standardOf(p.holder.mark)} />
                  <b>
                    {p.location.name}
                    {p.here && ' · you'}
                  </b>
                  <span className="game-place-holder">{p.holder.short}</span>
                  {moved && <span className="game-place-mark">changed hands</span>}
                  {p.fought && <span className="game-place-mark">fought over</span>}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
      {war.sincePeace.length > 0 && (
        <p className="game-since">Changed hands since the peace: {listed(war.sincePeace)}.</p>
      )}
      {(!peace || war.fights.length > 0) && (
        <ul className="game-fights" aria-label="Where they are fighting">
          {war.fights.map((f) => (
            <li key={`${f.location.id} ${f.kind} ${f.attacker.id}`}>
              <b>{f.location.name}</b> ·{' '}
              {f.kind === 'revolt'
                ? `in revolt against ${mid(f.holder.name)}`
                : `${mid(f.attacker.name)} against ${mid(f.holder.name)}`}
            </li>
          ))}
          {war.fights.length === 0 && (
            <li>No one is fighting over any of them{war.phase === 'on' ? ' this season' : ''}.</li>
          )}
        </ul>
      )}
      {war.phase === 'on' && (
        <>
          <p className="game-need">At the last battle, Mars is freed if the Sons hold:</p>
          <ul className="m-0 list-none p-0">
            <Need label="Agea" met={war.agea} words={war.agea ? 'held' : 'not held'} />
            <Need label="Phobos" met={war.phobos} words={war.phobos ? 'held' : 'not held'} />
            <Need
              label="Any two more"
              met={more >= MORE_NEEDED}
              words={`${String(more)} of ${String(MORE_NEEDED)} held`}
            />
          </ul>
          <p className="game-need-rest">If they hold nothing, the rising is crushed. Anything else is a truce.</p>
        </>
      )}
    </section>
  );
}
