// The card's single-key shortcuts (game.md § Accessibility, WCAG 2.1.4). 1–9 take a choice and Enter or Space
// continue, but only while focus is on the card or result itself: the article, its heading, a choice (number keys
// only), or nowhere yet. On a tab, a link, the Menu button, inside the menu or a sheet, or in a text field they do
// nothing, so Enter on a tab stays a tab. Key repeats are ignored, so a held key can't take a choice twice.

import { useEffect, useRef, type RefObject } from 'react';

/** Put on a card's or result's heading: focus there counts as focus on the card. */
export const CARD_FOCUS = 'data-card-focus';
/** Put on each choice button: number keys work while a choice has focus (Enter there is the button's own). */
export const CHOICE = 'data-choice';

export interface CardKeys {
  /** The card's article or the result's region. */
  root: RefObject<HTMLElement | null>;
  /** False when the setting is off, while busy, or while something else holds the keyboard. */
  enabled: boolean;
  /** A number key: the 0-based choice it names. */
  onNumber?: (index: number) => void;
  onContinue?: () => void;
}

const TYPING = 'input, select, textarea, [contenteditable="true"]';

/** Where focus is, as the shortcuts see it: 'none' (nowhere yet), 'card', 'choice', or 'elsewhere'. */
function focusOn(root: HTMLElement | null): 'none' | 'card' | 'choice' | 'elsewhere' {
  const at = document.activeElement;
  if (!at || at === document.body || at === document.documentElement) return 'none';
  if (!root?.contains(at)) return 'elsewhere';
  if (at === root || at.hasAttribute(CARD_FOCUS)) return 'card';
  if (at.hasAttribute(CHOICE)) return 'choice';
  return 'elsewhere';
}

export function useCardKeys({ root, enabled, onNumber, onContinue }: CardKeys) {
  const latest = useRef({ onNumber, onContinue });
  useEffect(() => {
    latest.current = { onNumber, onContinue };
  });

  useEffect(() => {
    if (!enabled) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.target instanceof Element && e.target.closest(TYPING)) return;
      const at = focusOn(root.current);
      const { onNumber: choose, onContinue: next } = latest.current;
      if (choose && /^[1-9]$/.test(e.key) && at !== 'elsewhere') {
        e.preventDefault();
        choose(Number(e.key) - 1);
      } else if (next && (e.key === 'Enter' || e.key === ' ') && (at === 'none' || at === 'card')) {
        e.preventDefault();
        next();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
    };
  }, [enabled, root]);
}
