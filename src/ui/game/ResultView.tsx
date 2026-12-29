// What your choice did (game.md § The result): it replaces the card in place, under the same strip. Focus moves to
// its heading, so a screen reader reads the payoff first: the result, the changes, your story, then Meanwhile.
// Continue is the next Tab stop, and Enter or Space press it while focus is on the result itself.

import { useId, useRef } from 'react';
import type { Change, ChronEntry, Color, MeanwhileGroup, WarSide } from '../../sim';
import type { ShownResult } from '../../store/gameStore';
import type { Ending } from './endings';
import { useFocusOn } from './focus';
import { numberWord, timePasses } from './format';
import { CountUp } from './motion';
import { trustWord } from './PlayerPanel';
import { actSurface, Surface } from './Surface';
import { StandardGlyph, standardOf } from './side/parts';
import { CARD_FOCUS, useCardKeys } from './useCardKeys';
import { mid, WarRow, type Front } from './war';

const METER_LABEL = { health: 'Health', morale: 'Morale', exposure: 'Exposure', command: 'Command' } as const;

export interface ResultViewProps {
  result: ShownResult;
  /** The season the card was resolved, "Winter 738". */
  season: string;
  act: number;
  /** Where the player is, for "A quiet season in Lykos." */
  place: string;
  /** Act 4: the side whose strip the card wears, and the war row; Meanwhile is then the news of Mars. */
  side?: WarSide | null;
  front?: Front | null;
  /** The Color the player was born, for the strip. */
  born?: Color;
  /** The years after the war: the ending the war gave, whose strip every card wears, and the seasons that passed. */
  after?: Ending | null;
  passed?: number;
  numberKeys: boolean;
  keysBlocked?: boolean;
  busy?: boolean;
  onContinue: () => void;
  /** "+N more in the Chronicle": opens the Chronicle tab. */
  onMoreNews: () => void;
}

export function ResultView({
  result,
  season,
  act,
  place,
  side = null,
  front = null,
  born,
  after = null,
  passed = 0,
  numberKeys,
  keysBlocked = false,
  busy = false,
  onContinue,
  onMoreNews,
}: ResultViewProps) {
  const id = useId();
  const root = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const textIds = result.texts.map((_, i) => `${id}-text-${String(i)}`);
  useFocusOn(heading, result);
  useCardKeys({ root, enabled: numberKeys && !keysBlocked && !busy, onContinue });

  return (
    <section
      ref={root}
      className="game-card panel"
      aria-labelledby={`${id}-title`}
      aria-describedby={textIds.length > 0 ? textIds.join(' ') : undefined}
    >
      <Surface
        kind={after?.surface ?? actSurface(act, side, born)}
        turning={side === 'rising' && result.changes.some((c) => c.k === 'side')}
      />
      {front && <WarRow {...front} />}
      <div className="game-card-in">
        <span className="eyebrow" aria-hidden="true">
          Quod fecisti · {season}
        </span>
        <h1 ref={heading} id={`${id}-title`} className="game-card-title" tabIndex={-1} {...{ [CARD_FOCUS]: '' }}>
          {result.title}
        </h1>
        <p className="game-chosen">You chose: {result.chosen}</p>
        {result.texts.map((t, i) => (
          <p key={i} id={textIds[i]} className="game-story">
            {t}
          </p>
        ))}
        {result.changes.length > 0 && (
          <ul className="game-chips" aria-label="What changed">
            {result.changes.map((c, i) => (
              <ChangeChip key={i} change={c} />
            ))}
          </ul>
        )}
        {result.story.map((line, i) => (
          <p key={i} className="game-yours">
            {line}
          </p>
        ))}
        {after ? (
          passed > 0 && <YearsPass seasons={passed} news={result.meanwhile[0]} onMore={onMoreNews} />
        ) : (
          <Meanwhile groups={result.meanwhile} where={front ? 'on Mars' : `in ${place}`} onMore={onMoreNews} />
        )}
        <div className="game-actions game-continue-row">
          <button type="button" className="btn btn-primary game-continue" disabled={busy} onClick={onContinue}>
            Continue <span aria-hidden="true">⏎</span>
          </button>
        </div>
      </div>
    </section>
  );
}

function ChangeChip({ change }: { change: Change }) {
  if (change.k === 'side') {
    return (
      <>
        <li className="game-chip">
          You are <b className="font-semibold">with the rising</b> now
        </li>
        <li className="game-chip">Exposure is over: everyone knows</li>
      </>
    );
  }
  if (change.k === 'place') {
    return (
      <li className="game-chip">
        {change.location.name} {change.word} · <StandardGlyph mark={standardOf(change.to.mark)} />
        {mid(change.to.name)}
      </li>
    );
  }
  if (change.k === 'death') {
    return (
      <li className="game-chip" data-dead="">
        <s>{change.npc.name}</s> · dead
      </li>
    );
  }
  if (change.k === 'memory') {
    // The kind stays the engine's: the note and the result text already say what happened (game.md § NPC memory).
    return <li className="game-chip">{change.npc.name} will remember that.</li>;
  }
  if (change.k === 'trust') {
    return (
      <li className="game-chip">
        The Sons {trustWord(change.from)} → {trustWord(change.to)}
      </li>
    );
  }
  const label = change.k === 'meter' ? METER_LABEL[change.meter] : change.npc.name;
  return (
    <li className="game-chip">
      {label}{' '}
      <span className="game-num">
        {change.from} → <CountUp from={change.from} to={change.to} />
      </span>
      {change.k === 'opinion' && <> {change.word}</>}
    </li>
  );
}

interface MeanwhileProps {
  groups: MeanwhileGroup[];
  /** "in Lykos", or "on Mars" in Act 4. */
  where: string;
  onMore: () => void;
}

function Meanwhile({ groups, where, onMore }: MeanwhileProps) {
  const [only] = groups;
  const several = groups.length > 1;
  const heading = several
    ? `Meanwhile, ${numberWord(groups.length)} seasons passed`
    : `Meanwhile ${only && where !== 'on Mars' ? `in ${only.place}` : where}`;
  return (
    <div className="game-meanwhile">
      <span className="eyebrow" aria-hidden="true">
        Interea
      </span>
      <h2 className="section-title game-meanwhile-title">{heading}</h2>
      {groups.length === 0 && <p className="game-quiet">A quiet season {where}.</p>}
      {groups.map((g) => (
        <div key={g.turn}>
          {several && (
            <h3 className="game-season-h">
              {g.season} · {g.place}
            </h3>
          )}
          <News group={g} onMore={onMore} />
        </div>
      ))}
    </div>
  );
}

function News({ group, onMore }: { group: MeanwhileGroup; onMore: () => void }) {
  return (
    <>
      <ul className="game-news">
        {group.entries.map((e) => (
          <NewsLine key={e.id} entry={e} />
        ))}
      </ul>
      {group.more > 0 && (
        <p className="game-more">
          <button type="button" className="game-link" onClick={onMore}>
            +{group.more} more in the Chronicle
          </button>
        </p>
      )}
    </>
  );
}

interface YearsPassProps {
  seasons: number;
  news: MeanwhileGroup | undefined;
  onMore: () => void;
}

/** Between two cards of the years after the war: how long it was, and the little that reached you. */
function YearsPass({ seasons, news, onMore }: YearsPassProps) {
  return (
    <div className="game-meanwhile">
      <span className="eyebrow" aria-hidden="true">
        Interea
      </span>
      <h2 className="section-title game-meanwhile-title game-years-pass">{timePasses(seasons)}</h2>
      {news && news.entries.length > 0 ? (
        <News group={news} onMore={onMore} />
      ) : (
        <p className="game-quiet">No news of anyone you know.</p>
      )}
    </div>
  );
}

function NewsLine({ entry }: { entry: ChronEntry }) {
  return (
    <li>
      <span>
        <span className="game-tag" data-tone={entry.tone}>
          {entry.tag}
        </span>
      </span>
      <span>{entry.text}</span>
    </li>
  );
}
