// Gives every panel the one world store. Panels read slices with useViewer(selector), so a panel re-renders only
// when its slice changes.

import { createContext, useContext, type ReactNode } from 'react';
import { useStore } from 'zustand';
import type { WorldStore, WorldViewerState } from './worldStore';

const StoreContext = createContext<WorldStore | null>(null);

export function StoreProvider({ store, children }: { store: WorldStore; children: ReactNode }) {
  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}

export function useWorldStore(): WorldStore {
  const store = useContext(StoreContext);
  if (!store) throw new Error('useWorldStore must be used inside <StoreProvider>');
  return store;
}

export function useViewer<T>(selector: (s: WorldViewerState) => T): T {
  return useStore(useWorldStore(), selector);
}
