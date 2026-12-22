// The game's root: the title screen until a game starts, then the game screen with its side tabs. The end screen's
// New game goes back to the title with the new-game form open.

import { useState } from 'react';
import type { GameStore } from '../../store/gameStore';
import { GameScreen } from './GameScreen';
import { GameStoreProvider, useGame, useGameStore } from './GameStoreContext';
import { SideTabs } from './side/SideTabs';
import { TitleScreen } from './TitleScreen';

export function GameApp({ store }: { store: GameStore }) {
  return (
    <GameStoreProvider store={store}>
      <GameRoot />
    </GameStoreProvider>
  );
}

function GameRoot() {
  const store = useGameStore();
  const screen = useGame((s) => s.screen);
  const [startNew, setStartNew] = useState(false);
  // The form is only for the trip from the end screen; any later return to the title starts plain.
  if (screen === 'game' && startNew) setStartNew(false);
  if (screen === 'title') return <TitleScreen startWith={startNew ? 'new' : undefined} />;
  return (
    <GameScreen
      side={<SideTabs />}
      onNewGame={() => {
        setStartNew(true);
        store.getState().toTitle();
      }}
    />
  );
}
