// The end screen (game.md § End screen). It takes the card column's place; the side tabs stay. The heading and the
// surface follow the ending; then the end text, your story oldest first, this game's seed and replay (copyable, as the
// terminal command), and one left-aligned row of actions with New game the only gold button.

import { useEffect, useRef, useState } from 'react';
import type { EndStatus, EoFate, NpcId, Placement, RunSummary } from '../../sim';
import { patronName, SONS_TRUSTED } from './PlayerPanel';
import { copyText } from './clipboard';
import { useFocusOn } from './focus';
import { paragraphs } from './format';
import { Surface, type SurfaceKind } from './Surface';
import { playedAs, replayCommand } from './who';

const ENDINGS: Record<EndStatus, { heading: string; sub?: string; surface: SurfaceKind }> = {
  dead: { heading: 'You died.', surface: 'dark' },
  broken: { heading: 'You broke.', surface: 'dark' },
  exposed: { heading: 'You were found out.', surface: 'exposed' },
  quiet: { heading: 'You chose a quiet life.', surface: 'act1' },
  won: { heading: 'You made it.', surface: 'act2' },
};

/** A win's heading names where Placement sent the player (Act 2's end). */
function wonHeading(placement: Placement | null): { heading: string; sub?: string } {
  if (placement === null) return { heading: 'You made it.' };
  switch (placement.kind) {
    case 'house':
      return { heading: 'You were placed.', sub: `Peerless Scarred, with ${placement.name}.` };
    case 'fleet':
      return { heading: 'You were placed.', sub: 'Peerless Scarred, in the Sovereign’s fleet.' };
    case 'sons':
      return { heading: 'You made it out.', sub: 'The Sons pulled you back from the Institute.' };
  }
}

/** The Strike's endings (game.md § Act 3 addendum), from runSummary's ending; null when the Strike never came. */
function act3End(status: EndStatus, s: RunSummary): { heading: string; sub?: string; surface: SurfaceKind } | null {
  if (s.ending === 'knifed' && status === 'dead')
    return { heading: 'You died.', sub: 'The Sons’ knife found you.', surface: 'dark' };
  if (s.ending === 'rising' && status === 'won')
    return {
      heading: 'You rose.',
      // At rung 0, or with the Sons destroyed, the player struck without them (the Strike's 'alone' band).
      sub:
        s.sonsTrust === 0 || s.sonsGone
          ? 'The mines are burning, and you lit them alone.'
          : 'The mines are burning, and the Sons have their Gold.',
      surface: 'rising',
    };
  if (s.ending === 'gold' && status === 'won') {
    const where =
      s.patron?.kind === 'house'
        ? `with ${s.patron.name}`
        : s.patron?.kind === 'fleet'
          ? 'in the Sovereign’s fleet'
          : 'still among the Golds';
    // At trust 0 keeping your power is the Sons' knife, survived; a living keeper who might talk can still name you.
    const secret =
      s.sonsTrust === 0
        ? 'The Sons have named you traitor.'
        : s.keepers.some((k) => k.alive && !k.kept)
          ? 'A Red someone may yet name.'
          : 'A Red no one will ever know.';
    return {
      heading: 'You kept your power.',
      sub: `Peerless Scarred, ${where}. ${secret}`,
      surface: 'act3',
    };
  }
  if (s.ending === 'fallen' && status === 'dead')
    return { heading: 'You died.', sub: 'The Strike failed.', surface: 'dark' };
  return null;
}

/** Darrow's subline on the endings that have none of their own, by whether Eo is alive at the end; null for a win. */
function darrowSub(status: EndStatus, eo: EoFate, name: string): string | null {
  switch (status) {
    case 'quiet':
      if (!eo.alive) return 'Without Eo.';
      return eo.fate === 'silenced' ? 'With Eo beside you, and no songs.' : 'With Eo beside you.';
    case 'dead':
      return eo.alive ? 'Eo outlives you.' : 'Eo went before you.';
    case 'broken':
      return eo.alive ? 'Eo is still alive.' : 'Eo was already gone.';
    case 'exposed':
      return `They know you for ${name}.`;
    case 'won':
      return null;
  }
}

/** Eo's row in Your run: what the player's choices did, then how it ended. */
function eoWords(eo: EoFate): string {
  const end = eo.alive ? 'alive at the end' : eo.death ? `${eo.death.how}, ${eo.death.season}` : 'dead';
  if (eo.fate === null) return end;
  if (eo.fate === 'silenced') return `you stopped her song · ${end}`;
  return `escaped the gallows${eo.death?.how === 'hanged' ? ' once' : ''} · ${end}`;
}

const STRIKE_WORDS = {
  rising: 'struck, and won',
  fallen: 'struck, and failed',
  gold: 'you chose not to strike',
  knifed: 'you chose not to strike',
};
const ROMAN = ['I', 'II', 'III'] as const;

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
  /** The player's chronicle, oldest first. */
  story: StoryLine[];
  seed: number;
  /** Who was played: their name, and the NPC they are (null: an original Red). */
  player: { name: string; npc: NpcId | null };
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
  const end: { heading: string; sub?: string; surface: SurfaceKind } =
    act3End(p.status, p.summary) ??
    (p.status === 'won' ? { ...ENDINGS.won, ...wonHeading(p.summary.placement) } : ENDINGS[p.status]);
  useFocusOn(heading, p.status);
  const replay = p.choices.map((c) => String(c + 1));
  const cli = replayCommand({ seed: p.seed, choices: p.choices, npc: p.player.npc });
  const sub = end.sub ?? (p.summary.eo ? darrowSub(p.status, p.summary.eo, p.player.name) : null);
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
          {sub && <span className="game-end-sub">{sub}</span>}
        </h1>
        {p.endText !== null &&
          paragraphs(p.endText).map((text, i) => (
            <p key={i} className="game-story">
              {text}
            </p>
          ))}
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
            Seed {p.seed} · as {playedAs(p.player.name, p.player.npc)} · {count} · {p.season}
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
    </section>
  );
}
