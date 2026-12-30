// The Living World Viewer's shell (ARCHITECTURE.md §10, viewer.md § Layout): timeline on top, Lenses rail, the
// centre cell with its tabs, the Inspector, and the Chronicle / Why dock. Cinematic mode leaves the timeline and the
// view. Everything reads one world store.

import { useEffect, useState } from 'react';
import { startPlayback } from './playback';
import { CrashBanner } from './panels/CrashBanner';
import { Dock } from './panels/Dock';
import { Inspector } from './panels/Inspector';
import { Rail, RailToggle } from './panels/Rail';
import { RunStrip } from './panels/RunStrip';
import { Timeline } from './panels/Timeline';
import type { RunSource } from './runs';
import { StoreProvider, useViewer } from './StoreContext';
import { NARROW, useDrawer, useDrawerEsc, useMediaQuery } from './responsive';
import { useTimelineKeys } from './timelineKeys';
import { WorldsStage } from './WorldsStage';
import type { ViewerTab, WorldStore } from './worldStore';

const TABS: readonly (readonly [ViewerTab, string])[] = [
  ['worlds', 'The Worlds'],
  ['ledgers', 'Ledgers'],
  ['society', 'The Society'],
  ['fate', 'Hand of Fate'],
  ['books', 'Books'],
  ['compare', 'Compare'],
];

function Tabs() {
  const tab = useViewer((s) => s.view.tab);
  const setTab = useViewer((s) => s.setTab);
  return (
    <div
      className="relative z-10 flex max-sm:grid max-sm:grid-cols-3 max-lg:[grid-area:tabs] lg:self-start min-[77rem]:mr-2 lg:justify-self-end lg:[grid-area:view]"
      role="tablist"
      aria-label="Views"
    >
      {TABS.map(([id, label]) => (
        <button
          key={id}
          role="tab"
          aria-selected={tab === id}
          className={`border-b px-3 py-1.5 font-display text-xs font-semibold tracking-[0.12em] uppercase max-lg:flex-1 max-sm:px-0 lg:max-[77rem]:px-1 lg:max-[77rem]:tracking-[0.02em] wide:px-1 wide:tracking-[0.06em] max-sm:text-[11px] max-sm:leading-tight max-sm:tracking-[0.06em] ${
            tab === id ? 'border-accent text-text' : 'border-transparent text-text-muted hover:text-text'
          }`}
          onClick={() => {
            setTab(id);
          }}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

/**
 * Below 1440 px the Inspector and the Rail are drawers over the view, and below 1024 px they are bottom sheets
 * (viewer.md § Responsive); the grid itself is .shell in app.css.
 */
function Shell({ notice }: { notice?: string | undefined }) {
  const cinematic = useViewer((s) => s.view.cinematic);
  const selection = useViewer((s) => s.selection);
  const drawers = useDrawer();
  useDrawerEsc();
  useTimelineKeys();
  const narrow = useMediaQuery(NARROW);
  const [railOpen, setRailOpen] = useState(false);
  // Closing the inspector keeps the selection. Every select() makes a new object, so picking anything, even the same
  // thing again, reopens it. A picked event alone doesn't: the Why panel explains it, and a sheet would cover that.
  const [closedFor, setClosedFor] = useState<typeof selection>(null);

  return (
    <div className="flex h-full flex-col">
      <CrashBanner />
      <RunStrip notice={notice} />
      <div className="shell" data-cinematic={cinematic || undefined}>
        <Timeline />
        {!cinematic && drawers && (
          <RailToggle
            open={railOpen}
            onToggle={() => {
              setRailOpen(!railOpen);
              if (narrow && !railOpen) setClosedFor(selection); // two sheets would cover each other
            }}
          />
        )}
        {!cinematic && (!drawers || railOpen) && (
          <Rail
            onClose={
              drawers
                ? () => {
                    setRailOpen(false);
                  }
                : undefined
            }
          />
        )}
        <WorldsStage />
        {!cinematic && <Tabs />}
        {!cinematic && (!drawers || (selection && selection !== closedFor)) && (
          <Inspector
            onClose={
              drawers
                ? () => {
                    setClosedFor(selection);
                  }
                : undefined
            }
          />
        )}
        {!cinematic && <Dock />}
      </div>
    </div>
  );
}

export interface ViewerAppProps {
  store: WorldStore;
  /** Run the playback timer (off in tests, which tick the store by hand). */
  playback?: boolean;
  /** The player's saved games, for Open. */
  runs?: RunSource;
  /** Something to say on arrival: a link to a game that couldn't be opened. */
  notice?: string | undefined;
}

export function ViewerApp({ store, playback = true, runs, notice }: ViewerAppProps) {
  useEffect(() => (playback ? startPlayback(store) : undefined), [store, playback]);
  return (
    <StoreProvider store={store} runs={runs ?? null}>
      <Shell notice={notice} />
    </StoreProvider>
  );
}
