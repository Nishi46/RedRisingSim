// The card (game.md § The card): the story and its choices. Pressing a choice shows it gold for 150 ms while the
// others fade, then hands it to the store; from the first press on, every further click, key and repeat is ignored.

import { useEffect, useId, useRef, useState } from 'react';
import type { PendingView } from '../../sim';
import { ChoiceButton } from './ChoiceButton';
import { useFocusOn } from './focus';
import { paragraphs } from './format';
import { actSurface, Surface } from './Surface';
import { CARD_FOCUS, useCardKeys } from './useCardKeys';

/** How long the chosen choice shows before the result replaces the card (game.md § Motion). */
export const PRESS_MS = 150;

export interface EventCardProps {
  card: PendingView;
  /** "Winter 738". */
  season: string;
  act: number;
  /** The store is resolving a choice. */
  busy: boolean;
  /** The engine crashed: every choice is locked. */
  locked?: boolean;
  /** The menu's setting: single-key shortcuts on. */
  numberKeys: boolean;
  /** Something else holds the keyboard (the menu, a sheet). */
  keysBlocked?: boolean;
  /** 0 hands the choice over at once (reduced motion). */
  pressMs?: number;
  onChoose: (index: number) => void;
}

export function EventCard({
  card,
  season,
  act,
  busy,
  locked = false,
  numberKeys,
  keysBlocked = false,
  pressMs = PRESS_MS,
  onChoose,
}: EventCardProps) {
  const id = useId();
  const root = useRef<HTMLElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const [pressed, setPressed] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const idle = !busy && !locked && pressed === null;

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  useFocusOn(title, card);

  const press = (i: number) => {
    if (!idle || card.choices[i]?.enabled !== true) return;
    setPressed(i);
    if (pressMs <= 0) {
      onChoose(i);
      return;
    }
    timer.current = setTimeout(() => {
      timer.current = null;
      onChoose(i);
    }, pressMs);
  };

  useCardKeys({ root, enabled: numberKeys && !keysBlocked && idle, onNumber: press });

  return (
    <article ref={root} className="game-card panel" aria-labelledby={`${id}-title`} aria-busy={busy || undefined}>
      <Surface kind={actSurface(act)} />
      <div className="game-card-in">
        <span className="eyebrow" aria-hidden="true">
          Fatum · {season}
        </span>
        <h1 ref={title} id={`${id}-title`} className="game-card-title" tabIndex={-1} {...{ [CARD_FOCUS]: '' }}>
          {card.title}
        </h1>
        {paragraphs(card.text).map((p, i) => (
          <p key={i} className="game-story">
            {p}
          </p>
        ))}
        <ol className="game-choices" aria-label="Your choices">
          {card.choices.map((c, i) => (
            <li key={i}>
              <ChoiceButton
                index={i}
                choice={c}
                look={pressed === null ? 'rest' : pressed === i ? 'chosen' : 'faded'}
                locked={locked}
                idPrefix={id}
                onPress={press}
              />
            </li>
          ))}
        </ol>
        {numberKeys && card.choices.length > 0 && (
          <p className="game-hint" aria-hidden="true">
            Press 1–{card.choices.length} to choose
          </p>
        )}
      </div>
    </article>
  );
}

/** Before the first card: startGame can run the world a few seasons first (game.md § Loading and crash). */
export function CardSkeleton({ act }: { act: number }) {
  return (
    <article className="game-card panel" aria-busy="true" aria-label="Loading the first card">
      <Surface kind={actSurface(act)} />
      <div className="game-card-in">
        <span className="eyebrow" aria-hidden="true">
          Fatum · …
        </span>
        <div className="game-skel" data-title="" />
        <div className="game-skel" />
        <div className="game-skel" />
        <div className="game-skel" data-short="" />
        <p className="game-quiet mt-5">The mine wakes…</p>
      </div>
    </article>
  );
}
