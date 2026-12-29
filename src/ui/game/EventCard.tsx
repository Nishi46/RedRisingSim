// The card (game.md § The card): the story and its choices. Pressing a choice shows it gold for 150 ms while the
// others fade, then hands it to the store; from the first press on, every further click, key and repeat is ignored.
// In Act 4 it also shows the war row, and "Let the story end here" asks every time before it ends the game.

import { useEffect, useId, useRef, useState } from 'react';
import type { CardView, Color, WarSide } from '../../sim';
import { ChoiceButton } from './ChoiceButton';
import { KEPT_POWER, ROSE, type Ending } from './endings';
import { useFocusOn } from './focus';
import { paragraphs } from './format';
import { actSurface, Surface } from './Surface';
import { CARD_FOCUS, CHOICE, useCardKeys } from './useCardKeys';
import { PlaceLine, WarRow, type Front } from './war';

/** How long the chosen choice shows before the result replaces the card (game.md § Motion). */
export const PRESS_MS = 150;

export interface EventCardProps {
  card: CardView;
  /** "Winter 738". */
  season: string;
  act: number;
  /** Act 4: the side whose strip the card wears, and the war row. */
  side?: WarSide | null;
  front?: Front | null;
  /** The Color the player was born, for the strip. */
  born?: Color;
  /** The years after the war: the ending the war gave, whose strip every card wears. */
  after?: Ending | null;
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
  side = null,
  front = null,
  born,
  after = null,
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
  /** "Let the story end here" is asking; Play on is never remembered, so each press asks again. */
  const [asking, setAsking] = useState(false);
  const playOn = useRef<HTMLButtonElement>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  useFocusOn(title, card);

  useEffect(() => {
    if (asking) playOn.current?.focus();
  }, [asking]);
  const stopAsking = () => {
    setAsking(false);
    root.current?.querySelector<HTMLElement>(`[${CHOICE}][data-ends]`)?.focus();
  };
  // Esc closes the question before the screen can take it for the menu, wherever on the screen focus is.
  const askOpen = asking && !keysBlocked;
  useEffect(() => {
    if (!askOpen) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.repeat || e.defaultPrevented) return;
      e.preventDefault();
      stopAsking();
    };
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('keydown', onKey, true);
    };
  }, [askOpen]);

  const press = (i: number) => {
    if (!idle || card.choices[i]?.enabled !== true) return;
    if (card.choices[i].endsStory) {
      setAsking(true);
      playOn.current?.focus();
      return;
    }
    take(i);
  };
  const take = (i: number) => {
    if (!idle) return;
    setAsking(false);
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
      <Surface kind={after?.surface ?? actSurface(act, side, born)} />
      {front && <WarRow {...front} />}
      <div className="game-card-in">
        <span className="eyebrow" aria-hidden="true">
          {after ? 'Post bellum' : 'Fatum'} · {season}
        </span>
        <h1 ref={title} id={`${id}-title`} className="game-card-title" tabIndex={-1} {...{ [CARD_FOCUS]: '' }}>
          {card.title}
        </h1>
        {card.place && <PlaceLine place={card.place} />}
        {paragraphs(card.text).map((p, i) => (
          <p key={i} className="game-story">
            {p}
          </p>
        ))}
        <ol className="game-choices" aria-label="Your choices">
          {card.choices.map((c, i) => (
            <li key={i}>
              {c.endsStory && (
                <span className="game-stop" aria-hidden="true">
                  or stop here
                </span>
              )}
              <ChoiceButton
                index={i}
                choice={c}
                look={pressed === null ? 'rest' : pressed === i ? 'chosen' : 'faded'}
                locked={locked}
                idPrefix={id}
                endsWith={after?.heading ?? (side === 'rising' ? ROSE : KEPT_POWER)}
                asking={asking}
                confirmId={`${id}-end`}
                onPress={press}
              />
              {c.endsStory && asking && (
                <div id={`${id}-end`} className="game-confirm" role="group" aria-labelledby={`${id}-end-q`}>
                  <span className="game-confirm-text">
                    <span id={`${id}-end-q`}>End your story in {season}?</span>{' '}
                    <span id={`${id}-end-cost`}>
                      End it here and you won’t play {after ? 'the years after' : 'the war'}.
                    </span>
                  </span>
                  <button
                    type="button"
                    className="btn game-btn"
                    onClick={() => {
                      take(i);
                    }}
                  >
                    End it here
                  </button>
                  <button
                    ref={playOn}
                    type="button"
                    className="btn game-btn game-ghost"
                    aria-describedby={`${id}-end-cost`}
                    onClick={stopAsking}
                  >
                    Play on
                  </button>
                </div>
              )}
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

export interface CardSkeletonProps {
  act: number;
  side?: WarSide | null;
  front?: Front | null;
  /** The Color the player was born: a Gold's first card comes from a house, not a mine. */
  born?: Color;
  after?: Ending | null;
}

/** Before the first card: startGame can run the world a few seasons first (game.md § Loading and crash). */
export function CardSkeleton({ act, side = null, front = null, born = 'red', after = null }: CardSkeletonProps) {
  return (
    <article
      className="game-card panel"
      aria-busy="true"
      aria-label={front || after ? 'Loading the next card' : 'Loading the first card'}
    >
      <Surface kind={after?.surface ?? actSurface(act, side, born)} />
      {front && <WarRow {...front} />}
      <div className="game-card-in">
        <span className="eyebrow" aria-hidden="true">
          {after ? 'Post bellum' : 'Fatum'} · …
        </span>
        <div className="game-skel" data-title="" />
        <div className="game-skel" />
        <div className="game-skel" />
        <div className="game-skel" data-short="" />
        <p className="game-quiet mt-5">
          {after
            ? 'The years go by…'
            : front
              ? 'Word is on its way from the front…'
              : born === 'gold'
                ? 'The house wakes…'
                : 'The mine wakes…'}
        </p>
      </div>
    </article>
  );
}
