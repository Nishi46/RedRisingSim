// One choice on a card (game.md § The card): the key cap, the label, the odds as outlined words. A disabled choice
// stays focusable (aria-disabled), shows an empty key cap, and carries its reason as its accessible description. In Act 4 a choice can carry a note the same way.

import type { CardChoice } from '../../sim';
import { CHOICE } from './useCardKeys';
import { placeNoteWords } from './war';

export type ChoiceLook = 'rest' | 'chosen' | 'faded';

export interface ChoiceButtonProps {
  /** 0-based; the key cap shows index + 1. */
  index: number;
  choice: CardChoice;
  look: ChoiceLook;
  /** Every choice is locked while the engine has crashed. */
  locked?: boolean;
  /** Unique per card, for the reason's id. */
  idPrefix: string;
  /** The heading of the ending "Let the story end here" leads to. */
  endsWith: string;
  /** That choice's confirm: whether it is open, and its id. */
  asking?: boolean;
  confirmId?: string;
  onPress: (index: number) => void;
}

/** The line under a choice's label in Act 4: what its place, its ending or its change of sides means. */
function noteOf(choice: CardChoice, endsWith: string): string | null {
  if (choice.endsStory) return `This is an ending: “${endsWith}”`;
  if (choice.joinsRising) return 'You join the rising. This is the only time you can change sides.';
  return choice.place ? placeNoteWords(choice.place) : null;
}

export function ChoiceButton({
  index,
  choice,
  look,
  locked = false,
  idPrefix,
  endsWith,
  asking = false,
  confirmId,
  onPress,
}: ChoiceButtonProps) {
  const disabled = !choice.enabled || locked;
  const reasonId = `${idPrefix}-why-${String(index)}`;
  const reason = !choice.enabled ? choice.reason : undefined;
  const note = choice.enabled ? noteOf(choice, endsWith) : null;
  const name = [choice.label, ...choice.odds, ...(choice.endsStory ? ['ends the game'] : [])].join(', ');
  return (
    <button
      type="button"
      className="game-choice"
      data-look={look}
      data-ends={choice.endsStory || undefined}
      {...{ [CHOICE]: '' }}
      aria-label={name}
      aria-disabled={disabled || undefined}
      aria-describedby={reason || note ? reasonId : undefined}
      {...(choice.endsStory ? { 'aria-expanded': asking, 'aria-controls': asking ? confirmId : undefined } : {})}
      onClick={() => {
        if (!disabled) onPress(index);
      }}
    >
      <span className="game-key" aria-hidden="true">
        {index + 1}
      </span>
      <span>
        <span className="game-choice-label">{choice.label}</span>
        {reason && (
          <span className="game-why" id={reasonId}>
            {reason}
          </span>
        )}
        {note && (
          <span className="game-note" id={reasonId}>
            {note}
          </span>
        )}
      </span>
      <span className="game-odds">
        {choice.odds.map((o, i) => (
          <span key={i} className="game-tag" data-odds={o}>
            {o}
          </span>
        ))}
      </span>
    </button>
  );
}
