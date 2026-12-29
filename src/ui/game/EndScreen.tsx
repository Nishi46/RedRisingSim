// The end screen (game.md § End screen). It takes the card column's place; the side tabs stay. The heading and the
// surface follow the ending; then the end text, your story oldest first, this game's seed and replay (copyable, as the
// terminal command), and one left-aligned row of actions with New game the only gold button.

import { useEffect, useRef, useState } from 'react';
import type { EndStatus, EoFate, HeirRun, NpcId, RunSummary, YearsRun } from '../../sim';
import { patronName, SONS_TRUSTED } from './PlayerPanel';
import { copyText } from './clipboard';
import { endingOf } from './endings';
import { useFocusOn } from './focus';
import { paragraphs, yearsLater, yearsLong } from './format';
import { Surface } from './Surface';
import { mid, OUTCOME_WORDS } from './war';
import { FOLLOWS_BOOKS } from './saveCopy';
import { playedAs, replayCommand } from './who';

/** Eo's row in Your run: what the player's choices did, then how it ended. */
function eoWords(eo: EoFate): string {
  const end = eo.alive ? 'alive at the end' : eo.death ? `${eo.death.how}, ${eo.death.season}` : 'dead';
  if (eo.fate === null) return end;
  if (eo.fate === 'silenced') return `you stopped her song · ${end}`;
  return `escaped the gallows${eo.death?.how === 'hanged' ? ' once' : ''} · ${end}`;
}

const TREASON_WORDS: Record<HeirRun['treason'], string> = {
  none: 'none',
  secret: 'still a secret',
  known: 'everyone knows',
};

/** "all alive at the end", or "2 of 3 alive at the end · Wren, your nurse, hanged, Autumn 739". */
function familyWords(family: HeirRun['family']): string {
  const dead = family.filter((r) => !r.alive);
  if (dead.length === 0) return 'all alive at the end';
  const living = family.length - dead.length;
  const count = living === 0 ? 'none' : `${String(living)} of ${String(family.length)}`;
  const lost = dead.map((r) => `${r.npc.name}, ${r.role}, ${r.death ? `${r.death.how}, ${r.death.season}` : 'dead'}`);
  return [`${count} alive at the end`, ...lost].join(' · ');
}

const STRIKE_WORDS = {
  rising: 'struck, and won',
  fallen: 'struck, and failed',
  gold: 'you chose not to strike',
  knifed: 'you chose not to strike',
};
const ROMAN = ['I', 'II', 'III', 'IV'] as const;

type Act4 = NonNullable<RunSummary['act4']>;

/** "the Society, then the rising from Winter 745". */
const sideWords = ({ side, changedSides }: Act4): string =>
  side === 'gold'
    ? 'the Society'
    : changedSides === null
      ? 'the rising'
      : `the Society, then the rising from ${changedSides}`;

/** "Agea, Lykos, Phobos, Yorkton (4 of 9)", "all nine" or "nothing". */
function heldWords({ held }: Act4): string {
  if (held.length === 0) return 'nothing';
  if (held.length >= 9) return 'all nine';
  return `${held.map((h) => mid(h.name)).join(', ')} (${String(held.length)} of 9)`;
}

const HOME_WORDS = { post: 'you took a post', trade: 'you worked with your hands', away: 'where nobody knew you' };
const DOOR_WORDS = { settled: 'it is settled', open: 'it isn’t over' };
const BUILT_WORDS = {
  school: 'a school',
  names: 'a wall, with the names on',
  machine: 'nothing new: the old machinery was kept',
  bread: 'nothing: it went on bread',
};
const KIN_WORDS = { kept: 'you stayed close', apart: 'you lived apart', none: 'nobody was left' };
const TOLD_WORDS = {
  true: 'you told it as it was',
  kind: 'you told it kindly',
  other: 'you said it was somebody else',
};

/** "Cassius au Bellona · it is settled". A knock nobody answered has no name. */
function doorWords({ how, who }: NonNullable<YearsRun['door']>): string {
  if (how === 'nobody') return 'nobody you knew';
  if (who) return `${who.name} · ${DOOR_WORDS[how]}`;
  return how === 'open' ? 'you didn’t open it' : DOOR_WORDS[how];
}

const seasons = (n: number): string => `${String(n)} ${n === 1 ? 'season' : 'seasons'}`;

export interface StoryLine {
  id: string;
  /** "Winter 738". */
  season: string;
  text: string;
}

export interface EndScreenProps {
  status: EndStatus;
  /** What the run came to: its acts, house, placement, exposure and secret-keepers (runSummary). */
  summary: RunSummary;
  endText: string | null;
  /** The last page's own words, when the years after the war were played to it. */
  closing?: string | null;
  /** The player's chronicle, oldest first. */
  story: StoryLine[];
  seed: number;
  /** Who was played: their name, and the NPC they are (null: an original Red). */
  player: { name: string; npc: NpcId | null };
  /** Its world follows the books. */
  canon: boolean;
  /** The replay log, 0-based (the store's). */
  choices: readonly number[];
  /** The season the game ended in. */
  season: string;
  /** The viewer at this seed and season. */
  viewerHref: string;
  onNewGame: () => void;
  onPlayAgain: () => void;
  onTitle: () => void;
}

export function EndScreen(p: EndScreenProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  const end = endingOf(p.status, p.summary, p.player.name);
  useFocusOn(heading, p.status);
  const replay = p.choices.map((c) => String(c + 1));
  const cli = replayCommand({ seed: p.seed, choices: p.choices, npc: p.player.npc, canon: p.canon });
  const count = `${String(p.choices.length)} ${p.choices.length === 1 ? 'choice' : 'choices'}`;
  return (
    <article className="game-card panel" aria-labelledby="game-end-heading" data-ending={p.status}>
      <Surface kind={end.surface} />
      <div className="game-card-in">
        <span className="eyebrow" aria-hidden="true">
          Finis
        </span>
        <h1 ref={heading} id="game-end-heading" className="game-end-h" tabIndex={-1}>
          {end.heading}
          {end.sub && <span className="game-end-sub">{end.sub}</span>}
        </h1>
        {p.endText !== null &&
          paragraphs(p.endText).map((text, i) => (
            <p key={i} className="game-story">
              {text}
            </p>
          ))}
        {p.closing && (
          <>
            <h2 className="section-title">{yearsLater(p.summary.years?.count ?? 0)}</h2>
            {paragraphs(p.closing).map((text, i) => (
              <p key={i} className="game-story">
                {text}
              </p>
            ))}
          </>
        )}
        {p.story.length > 0 && (
          <>
            <h2 className="section-title" id="game-end-story">
              Your story
            </h2>
            <ol className="game-storylist" aria-labelledby="game-end-story">
              {p.story.map((line) => (
                <li key={line.id}>
                  <span className="eyebrow">{line.season}</span>
                  {line.text}
                </li>
              ))}
            </ol>
          </>
        )}
        <YourRun summary={p.summary} />
        <h2 className="section-title">This game</h2>
        <p className="game-gameline">
          <span className="game-num">
            Seed {p.seed}
            {p.canon && ` · ${FOLLOWS_BOOKS}`} · as {playedAs(p.player.name, p.player.npc)} · {count} · {p.season}
          </span>
        </p>
        <div className="game-gameline">
          <span className="game-small text-text-muted">Replay:</span>
          {replay.length > 0 ? (
            <code className="game-code" title={`The terminal command that replays this game: ${cli}`}>
              {replay.join(' · ')}
            </code>
          ) : (
            <span className="game-small text-text-faint">no choices</span>
          )}
          <CopyButton label="Copy seed" text={String(p.seed)} />
          {replay.length > 0 && (
            <CopyButton label="Copy replay" text={cli} title={`The terminal command that replays this game: ${cli}`} />
          )}
        </div>
        <div className="game-actions game-actions-start game-end-actions">
          <button type="button" className="btn btn-primary game-btn" onClick={p.onNewGame}>
            New game
          </button>
          <button type="button" className="btn game-btn" onClick={p.onPlayAgain}>
            Play seed {p.seed} again
          </button>
          <a className="btn game-btn" href={p.viewerHref}>
            Watch this world go on
          </a>
          <button type="button" className="btn game-btn game-ghost" onClick={p.onTitle}>
            Back to title
          </button>
        </div>
      </div>
    </article>
  );
}

/** A ghost Copy button; when the browser refuses, the text is shown selected to copy by hand. */
function CopyButton({ label, text, title }: { label: string; text: string; title?: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'refused'>('idle');
  const field = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (state !== 'refused') return;
    field.current?.focus();
    field.current?.select();
  }, [state]);
  return (
    <>
      <button
        type="button"
        className="btn game-btn game-ghost"
        title={title}
        onClick={() => {
          void copyText(text).then((ok) => {
            setState(ok ? 'copied' : 'refused');
          });
        }}
      >
        {label}
      </button>
      {state === 'copied' && <span className="game-small text-text-muted">Copied.</span>}
      {state === 'refused' && (
        <label className="game-small block w-full text-text-muted">
          The browser didn&apos;t allow copying. Copy it by hand:
          <textarea
            ref={field}
            readOnly
            rows={1}
            className="mt-1 block w-full resize-y rounded-panel border border-hairline bg-space px-2 py-1 font-mono text-xs text-text"
            value={text}
          />
        </label>
      )}
    </>
  );
}

/** The run summary: each act and how long it lasted, then the Institute's facts once Act 2 was reached. */
function YourRun({ summary: s }: { summary: RunSummary }) {
  const keeperWord = (k: RunSummary['keepers'][number]): string =>
    !k.alive ? 'dead' : k.kept ? 'kept it' : 'might talk';
  return (
    <section aria-labelledby="game-end-run">
      <h2 className="section-title" id="game-end-run">
        Your run
      </h2>
      <dl className="game-run">
        {s.acts.map((a) => (
          <div key={a.act} className="game-run-row">
            <dt>Act {ROMAN[a.act - 1] ?? String(a.act)}</dt>
            <dd>
              {a.place.charAt(0).toUpperCase() + a.place.slice(1)} ·{' '}
              <span className="game-num">{seasons(a.seasons)}</span>
              {a.act === 3 && s.patron && ` · served ${patronName(s.patron)}`}
            </dd>
          </div>
        ))}
        {s.eo && (
          <div className="game-run-row">
            <dt>Eo</dt>
            <dd>{eoWords(s.eo)}</dd>
          </div>
        )}
        {s.hangingFaked && (
          <div className="game-run-row">
            <dt>Your own hanging</dt>
            <dd>the Sons faked it</dd>
          </div>
        )}
        {s.heir && s.heir.family.length > 0 && (
          <div className="game-run-row">
            <dt>Your family</dt>
            <dd>{familyWords(s.heir.family)}</dd>
          </div>
        )}
        {s.heir && (
          <div className="game-run-row">
            <dt>Treason</dt>
            <dd>{TREASON_WORDS[s.heir.treason]}</dd>
          </div>
        )}
        {s.house !== null && (
          <div className="game-run-row">
            <dt>Sorted into</dt>
            <dd>House {s.house}</dd>
          </div>
        )}
        {s.ending !== null && (
          <div className="game-run-row">
            <dt>The Strike</dt>
            <dd>{STRIKE_WORDS[s.ending]}</dd>
          </div>
        )}
        {s.act4 && (
          <>
            <div className="game-run-row">
              <dt>Your side</dt>
              <dd>{sideWords(s.act4)}</dd>
            </div>
            <div className="game-run-row">
              <dt>The war</dt>
              <dd>{s.act4.outcome === null ? 'not over when your story ended' : OUTCOME_WORDS[s.act4.outcome]}</dd>
            </div>
            <div className="game-run-row">
              <dt>The Sons held</dt>
              <dd>{heldWords(s.act4)}</dd>
            </div>
          </>
        )}
        {s.command !== null && (
          <div className="game-run-row">
            <dt>Command at the end</dt>
            <dd className="game-num">{s.command} of 100</dd>
          </div>
        )}
        {s.exposure !== null && (
          <div className="game-run-row">
            <dt>Exposure at the end</dt>
            <dd className="game-num">{s.exposure} of 100</dd>
          </div>
        )}
        {(s.sonsGone || s.sonsTrust !== null) && (
          <div className="game-run-row">
            <dt>The Sons</dt>
            <dd>{s.sonsGone ? 'were gone' : (SONS_TRUSTED[s.sonsTrust ?? 0] ?? SONS_TRUSTED[0])}</dd>
          </div>
        )}
        {s.keepers.length > 0 && (
          <div className="game-run-row">
            <dt>Knew your secret</dt>
            <dd>{s.keepers.map((k) => `${k.npc.name}, ${keeperWord(k)}`).join(' · ')}</dd>
          </div>
        )}
        {s.lost.length > 0 && (
          <div className="game-run-row">
            <dt>Lost</dt>
            <dd>{s.lost.map((r) => r.npc.name).join(' · ')}</dd>
          </div>
        )}
      </dl>
      {s.years && <YearsAfter years={s.years} />}
    </section>
  );
}

/** What the years after the war came to; an answer that never came has no row. */
function YearsAfter({ years: y }: { years: YearsRun }) {
  const home = y.home && [y.home.place?.name, HOME_WORDS[y.home.how]].filter(Boolean).join(' · ');
  const rows: readonly (readonly [label: string, words: string | null])[] = [
    ['How long', yearsLong(y.count)],
    ['Where you lived', home],
    ['Who came to the door', y.door && doorWords(y.door)],
    ['What was built', y.built && BUILT_WORDS[y.built]],
    ['Your own people', y.kin && KIN_WORDS[y.kin]],
    ['The one who asked', y.told && TOLD_WORDS[y.told]],
  ];
  return (
    <>
      <h3 className="section-title" id="game-end-years">
        The years after
      </h3>
      <dl className="game-run" aria-labelledby="game-end-years">
        {rows.map(
          ([label, words]) =>
            words !== null && (
              <div key={label} className="game-run-row">
                <dt>{label}</dt>
                <dd>{words}</dd>
              </div>
            ),
        )}
      </dl>
    </>
  );
}
