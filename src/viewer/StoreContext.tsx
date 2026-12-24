// Gives every panel the one world store. Panels read slices with useViewer(selector), so a panel re-renders only
// when its slice changes.

import { createContext, useContext, type ReactNode } from 'react';
import { useStore } from 'zustand';
import type { RunSource } from './runs';
import type { WorldStore, WorldViewerState } from './worldStore';

const StoreContext = createContext<WorldStore | null>(null);
const RunsContext = createContext<RunSource | null>(null);

export function StoreProvider({
  store,
  runs = null,
  children,
}: {
  store: WorldStore;
  runs?: RunSource | null;
  children: ReactNode;
}) {
  return (
    <StoreContext.Provider value={store}>
      <RunsContext.Provider value={runs}>{children}</RunsContext.Provider>
    </StoreContext.Provider>
  );
}

/** Where the player's games come from, or null where the viewer runs without any (most tests). */
export const useRuns = (): RunSource | null => useContext(RunsContext);

export function useWorldStore(): WorldStore {
  const store = useContext(StoreContext);
  if (!store) throw new Error('useWorldStore must be used inside <StoreProvider>');
  return store;
}

export function useViewer<T>(selector: (s: WorldViewerState) => T): T {
  return useStore(useWorldStore(), selector);
}
