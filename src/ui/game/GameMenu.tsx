// The menu (game.md § Menu), as far as ticket 4.3 goes: the dialog shell, the number-keys setting and Close. Save,
// load, export, import and Back to title are ticket 4.5. Focus goes to the heading on open and stays inside; Esc
// (handled by the screen) and Close shut it, and the screen returns focus to the Menu button.

import { useRef } from 'react';
import { trapTab, useFocusOn } from './focus';

export interface GameMenuProps {
  numberKeys: boolean;
  onNumberKeys: (on: boolean) => void;
  onClose: () => void;
}

export function GameMenu({ numberKeys, onNumberKeys, onClose }: GameMenuProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  useFocusOn(heading, true);
  return (
    <div
      className="game-scrim"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="game-dialog panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="game-menu-heading"
        onKeyDown={trapTab}
      >
        <span className="eyebrow" aria-hidden="true">
          Tabularium
        </span>
        <h2 ref={heading} id="game-menu-heading" className="panel-title" tabIndex={-1}>
          Menu
        </h2>
        <h3 className="section-title">Settings</h3>
        <label className="game-check">
          <input
            type="checkbox"
            checked={numberKeys}
            onChange={(e) => {
              onNumberKeys(e.target.checked);
            }}
          />
          Number keys 1–4 choose, and Enter continues, while the card has focus
        </label>
        <div className="game-actions">
          <button type="button" className="btn game-btn" aria-keyshortcuts="Escape" onClick={onClose}>
            Close{' '}
            <span className="text-text-faint" aria-hidden="true">
              Esc
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
