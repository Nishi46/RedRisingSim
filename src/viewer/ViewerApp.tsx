// The Living World Viewer's shell (ARCHITECTURE.md §10, viewer.md § Layout): timeline on top, Lenses rail, the
// centre cell with its tabs, the Inspector, and the Chronicle / Why dock. Cinematic mode leaves the timeline and the
// view. Everything reads one world store.

import { useEffect } from 'react';
import { startPlayback } from './playback';
import { Dock } from './panels/Dock';
import { Inspector } from './panels/Inspector';
import { Rail } from './panels/Rail';
import { Timeline } from './panels/Timeline';
import { StoreProvider, useViewer } from './StoreContext';
import { WorldsStage } from './WorldsStage';
import type { ViewerTab, WorldStore } from './worldStore';

const TABS: readonly (readonly [ViewerTab, string])[] = [
  ['worlds', 'The Worlds'],
  ['ledgers', 'Ledgers'],
  ['society', 'The Society'],
  ['fate', 'Hand of Fate'],
];

function Tabs() {
  const tab = useViewer((s) => s.view.tab);
  const setTab = useViewer((s) => s.setTab);
  return (
    <div
      className="relative z-10 col-start-2 row-start-2 mr-2 flex self-start justify-self-end"
      role="tablist"
      aria-label="Views"
    >
      {TABS.map(([id, label]) => (
        <button
          key={id}
          role="tab"
          aria-selected={tab === id}
          className={`border-b px-3 py-1.5 font-display text-xs font-semibold tracking-[0.12em] uppercase ${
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

function Shell() {
  const cinematic = useViewer((s) => s.view.cinematic);
  return (
    <div
      className={`grid h-full gap-1.5 p-1.5 ${
        cinematic ? 'grid-cols-[1fr] grid-rows-[64px_1fr]' : 'grid-cols-[236px_1fr_356px] grid-rows-[64px_1fr_246px]'
      }`}
    >
      <Timeline />
      {!cinematic && <Rail />}
      <WorldsStage />
      {!cinematic && <Tabs />}
      {!cinematic && <Inspector />}
      {!cinematic && <Dock />}
    </div>
  );
}

export interface ViewerAppProps {
  store: WorldStore;
  /** Run the playback timer (off in tests, which tick the store by hand). */
  playback?: boolean;
}

export function ViewerApp({ store, playback = true }: ViewerAppProps) {
  useEffect(() => (playback ? startPlayback(store) : undefined), [store, playback]);
  return (
    <StoreProvider store={store}>
      <Shell />
    </StoreProvider>
  );
}
