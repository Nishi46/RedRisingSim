// The top bar (game.md § Top bar): the brand, the season readout with its Roman year, the Tabs button (under 1280 px,
// for the drawer), the autosave status and the Menu button. Under 1024 px the autosave text shrinks to a 6 px dot whose
// accessible name and tooltip carry it; a failed autosave is always visible text that opens the menu.

import type { Ref } from 'react';
import { roman, yearOf } from './format';

export const MENU_BUTTON_ID = 'game-menu-button';
export const TABS_BUTTON_ID = 'game-tabs-button';

/** What the top bar says about the autosave; null before the first one. */
export type AutosaveStatus = { k: 'saved'; season: string } | { k: 'failed' } | null;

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
  autosave?: AutosaveStatus;
}

export function TopBar({
  season,
  act,
  place,
  menuButton,
  onMenu,
  tabsOpen,
  tabsChanged,
  onTabs,
  autosave = null,
}: TopBarProps) {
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
        {/* Keyed by the season, so each new season cross-fades in (game.md § Motion). */}
        <div key={season ?? ''} className="game-readout-main" data-testid="game-season">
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
        <Autosave status={autosave} onFix={onMenu} />
        <button
          type="button"
          id={TABS_BUTTON_ID}
          className="btn game-btn game-tabs-btn"
          aria-expanded={tabsOpen}
          aria-label={tabsChanged ? 'Tabs (changed)' : 'Tabs'}
          onClick={onTabs}
        >
          Tabs
          {tabsChanged && <span key={season ?? ''} className="game-dot" aria-hidden="true" />}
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

function Autosave({ status, onFix }: { status: AutosaveStatus; onFix: () => void }) {
  if (status === null) return null;
  if (status.k === 'failed')
    return (
      <button
        type="button"
        className="game-link game-as-failed"
        title="The autosave failed. Open the menu to save to a slot or export."
        onClick={onFix}
      >
        save failed
      </button>
    );
  const label = `Autosaved · ${status.season}`;
  return (
    <span className="game-autosave">
      <span className="game-as-text">autosaved · {status.season}</span>
      <span className="game-as-dot" role="img" aria-label={label} title={label} />
    </span>
  );
}
