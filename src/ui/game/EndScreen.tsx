// The end screen (game.md § End screen). It takes the card column's place; the side tabs stay. The heading and the
// surface follow the ending; then the end text, your story oldest first, this game's seed and replay (copyable, as the
// CLI's --choices takes it), and one left-aligned row of actions with New game the only gold button.

import { useEffect, useRef, useState } from 'react';
import type { EndStatus } from '../../sim';
import { copyText } from './clipboard';
import { useFocusOn } from './focus';
import { paragraphs } from './format';
import { Surface, type SurfaceKind } from './Surface';

const ENDINGS: Record<EndStatus, { heading: string; sub?: string; surface: SurfaceKind }> = {
  dead: { heading: 'You died.', surface: 'dark' },
  broken: { heading: 'You broke.', surface: 'dark' },
  exposed: { heading: 'You were found out.', surface: 'exposed' },
  quiet: { heading: 'You chose a quiet life.', surface: 'act1' },
  won: { heading: 'You made it.', sub: 'To be continued.', surface: 'act2' },
};

export interface StoryLine {
  id: string;
  /** "Winter 738". */
  season: string;
  text: string;
}

export interface EndScreenProps {
  status: EndStatus;
  endText: string | null;
  /** The player's chronicle, oldest first. */
  story: StoryLine[];
  seed: number;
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
  const end = ENDINGS[p.status];
  useFocusOn(heading, p.status);
  const replay = p.choices.map((c) => String(c + 1));
  const cli = `npm run simulate -- --interactive --seed ${String(p.seed)} --choices ${replay.join(',')}`;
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
        <h2 className="section-title">This game</h2>
        <p className="game-gameline">
          <span className="game-num">
            Seed {p.seed} · {count} · {p.season}
          </span>
        </p>
        <div className="game-gameline">
          <span className="game-small text-text-muted">Replay:</span>
          {replay.length > 0 ? (
            <code className="game-code" title={`Also works in the terminal: ${cli}`}>
              {replay.join(' · ')}
            </code>
          ) : (
            <span className="game-small text-text-faint">no choices</span>
          )}
          <CopyButton label="Copy seed" text={String(p.seed)} />
          {replay.length > 0 && (
            <CopyButton
              label="Copy replay"
              text={replay.join(',')}
              title={`The --choices list for the terminal: ${cli}`}
            />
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
