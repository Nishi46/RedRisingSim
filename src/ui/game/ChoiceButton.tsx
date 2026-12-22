// One choice on a card (game.md § The card): the key cap, the label, the odds as outlined words. A disabled choice
// stays focusable (aria-disabled), shows an empty key cap, and carries its reason as its accessible description.

import type { ChoiceView } from '../../sim';
import { CHOICE } from './useCardKeys';

export type ChoiceLook = 'rest' | 'chosen' | 'faded';

export interface ChoiceButtonProps {
  /** 0-based; the key cap shows index + 1. */
  index: number;
  choice: ChoiceView;
  look: ChoiceLook;
  /** Every choice is locked while the engine has crashed. */
  locked?: boolean;
  /** Unique per card, for the reason's id. */
  idPrefix: string;
  onPress: (index: number) => void;
}

export function ChoiceButton({ index, choice, look, locked = false, idPrefix, onPress }: ChoiceButtonProps) {
  const disabled = !choice.enabled || locked;
  const reasonId = `${idPrefix}-why-${String(index)}`;
  const reason = !choice.enabled ? choice.reason : undefined;
  const name = [choice.label, ...choice.odds].join(', ');
  return (
    <button
      type="button"
      className="game-choice"
      data-look={look}
      {...{ [CHOICE]: '' }}
      aria-label={name}
      aria-disabled={disabled || undefined}
      aria-describedby={reason ? reasonId : undefined}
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
