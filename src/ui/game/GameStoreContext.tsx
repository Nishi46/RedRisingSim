// Gives every game component the one game store. Components read slices with useGame(selector), so a component
// re-renders only when its slice changes. (CONTRACT for Phase 4: shared by tickets 4.3 and 4.4.)

import { createContext, useContext, type ReactNode } from 'react';
import { useStore } from 'zustand';
import type { GameStore, GameUiState } from '../../store/gameStore';

const GameStoreContext = createContext<GameStore | null>(null);

export function GameStoreProvider({ store, children }: { store: GameStore; children: ReactNode }) {
  return <GameStoreContext.Provider value={store}>{children}</GameStoreContext.Provider>;
}

export function useGameStore(): GameStore {
  const store = useContext(GameStoreContext);
  if (!store) throw new Error('useGameStore must be used inside <GameStoreProvider>');
  return store;
}

export function useGame<T>(selector: (s: GameUiState) => T): T {
  return useStore(useGameStore(), selector);
}
