// The top bar (game.md § Top bar): the brand, the season readout with its Roman year, the Tabs button (under 1280 px,
// for the drawer) and the Menu button. The autosave status joins it with saving (ticket 4.5).

import type { Ref } from 'react';
import { roman, yearOf } from './format';

export const MENU_BUTTON_ID = 'game-menu-button';
export const TABS_BUTTON_ID = 'game-tabs-button';

export interface TopBarProps {
  /** "Winter 738"; null before the game has a state. */
  season: string | null;
  act: number | null;
  /** Where the player is. */
  place: string | null;
  menuButton?: Ref<HTMLButtonElement>;
  onMenu: () => void;
  /** The side tabs' drawer (under 1280 px). */
  tabsOpen: boolean;
  /** A side tab has a change since the last card. */
  tabsChanged: boolean;
  onTabs: () => void;
}

export function TopBar({ season, act, place, menuButton, onMenu, tabsOpen, tabsChanged, onTabs }: TopBarProps) {
  const actLabel = act === null ? null : `Act ${roman(act)}`;
  const main = [season && `${season} PCE`, actLabel, place].filter(Boolean).join(' · ');
  return (
    <header className="game-top panel">
      <div className="game-brand">
        <span className="text-accent" aria-hidden="true">
          ▲
        </span>
        <div>
          RED RISING
          <small className="game-brand-latin" aria-hidden="true">
            Fabula
          </small>
          {season && <small className="game-brand-season">{[season, actLabel].filter(Boolean).join(' · ')}</small>}
        </div>
      </div>
      <div className="game-readout">
        <div className="game-readout-main" data-testid="game-season">
          {main}
        </div>
        {season && (
          <div className="game-readout-roman" aria-hidden="true">
            {roman(yearOf(season))}
          </div>
        )}
      </div>
      <span className="sr-only" aria-live="polite">
        {season}
      </span>
      <div className="game-top-right">
        <button
          type="button"
          id={TABS_BUTTON_ID}
          className="btn game-btn game-tabs-btn"
          aria-expanded={tabsOpen}
          aria-label={tabsChanged ? 'Tabs (changed)' : 'Tabs'}
          onClick={onTabs}
        >
          Tabs
          {tabsChanged && <span className="game-dot" aria-hidden="true" />}
        </button>
        <button
          ref={menuButton}
          type="button"
          id={MENU_BUTTON_ID}
          className="btn game-btn game-ghost"
          aria-haspopup="dialog"
          aria-keyshortcuts="Escape"
          onClick={onMenu}
        >
          <span aria-hidden="true">☰</span> Menu
        </button>
      </div>
    </header>
  );
}
