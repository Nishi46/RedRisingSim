// The side tabs (game.md § Side tabs, § Accessibility): an ARIA tablist of World · Houses · People · Chronicle. Arrow
// keys move between tabs (roving tabindex, the focused tab opens), Home and End jump to the ends. A dot marks a tab
// with a change since the last card, and "(changed)" joins its accessible name; opening the tab clears it (setTab).
//
// SideTabs is the connected entry point: the game screen drops it into the side column, the drawer and the mobile
// sheets, so it fits any width down to a 360 px sheet.

import { useId, useRef, type KeyboardEvent, type ReactNode } from 'react';
import type { SideTab } from '../../../sim';
import { useGame, useGameStore } from '../GameStoreContext';
import { ChronicleTab } from './ChronicleTab';
import { HousesTab } from './HousesTab';
import { PeopleTab } from './PeopleTab';
import { WorldTab } from './WorldTab';

export const TABS: readonly (readonly [SideTab, string])[] = [
  ['world', 'World'],
  ['houses', 'Houses'],
  ['people', 'People'],
  ['chronicle', 'Chronicle'],
];

export interface SideTabsViewProps {
  tab: SideTab;
  changed: readonly SideTab[];
  onSelect: (tab: SideTab) => void;
  /** The open tab's panel. */
  children: ReactNode;
}

export function SideTabsView({ tab, changed, onSelect, children }: SideTabsViewProps) {
  const id = useId();
  const refs = useRef(new Map<SideTab, HTMLButtonElement>());

  const open = (next: SideTab) => {
    onSelect(next);
    refs.current.get(next)?.focus();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const at = TABS.findIndex(([k]) => k === tab);
    const step: Record<string, number> = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: TABS.length - 1 };
    const target = step[e.key];
    if (target === undefined) return;
    e.preventDefault();
    const next = TABS[(target + TABS.length) % TABS.length];
    if (next) open(next[0]);
  };

  return (
    <div className="min-w-0">
      <div
        role="tablist"
        aria-label="Where you stand"
        onKeyDown={onKeyDown}
        className="mb-3 flex gap-0.5 border-b border-hairline"
      >
        {TABS.map(([key, label]) => {
          const selected = key === tab;
          const dot = !selected && changed.includes(key);
          return (
            <button
              key={key}
              ref={(el) => {
                if (el) refs.current.set(key, el);
                else refs.current.delete(key);
              }}
              type="button"
              role="tab"
              id={`${id}-tab-${key}`}
              aria-controls={`${id}-panel`}
              aria-selected={selected}
              aria-label={dot ? `${label} (changed)` : undefined}
              tabIndex={selected ? 0 : -1}
              onClick={() => {
                if (!selected) onSelect(key);
              }}
              className={`relative min-h-11 flex-1 border-0 border-b-2 bg-transparent px-1 pt-2 pb-1.5 font-display text-xs font-semibold tracking-[0.12em] uppercase max-md:min-h-12 ${
                selected ? 'border-accent text-text' : 'border-transparent text-text-muted'
              }`}
            >
              {label}
              {dot && (
                <span
                  aria-hidden="true"
                  data-testid={`dot-${key}`}
                  className="absolute top-[9px] right-0.5 size-[5px] rounded-full bg-accent motion-safe:animate-[pulse_600ms_ease-in-out_1]"
                />
              )}
            </button>
          );
        })}
      </div>
      <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-tab-${tab}`} tabIndex={0}>
        {children}
      </div>
    </div>
  );
}

const PANELS: Record<SideTab, () => ReactNode> = {
  world: () => <WorldTab />,
  houses: () => <HousesTab />,
  people: () => <PeopleTab />,
  chronicle: () => <ChronicleTab />,
};

export function SideTabs() {
  const tab = useGame((s) => s.tab);
  const changed = useGame((s) => s.changedTabs);
  const store = useGameStore();
  const hasGame = useGame((s) => s.game !== null);
  if (!hasGame) return null;
  return (
    <SideTabsView
      tab={tab}
      changed={changed}
      onSelect={(t) => {
        store.getState().setTab(t);
      }}
    >
      {PANELS[tab]()}
    </SideTabsView>
  );
}
