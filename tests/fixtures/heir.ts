// A Gold's game in Act 1 (docs/GOLD_STORY.md) as a save, for the browser's tests (e2e/heir.spec.ts): no card is waiting,
// so what the screens show doesn't hang on which cards there are.

import { produce } from 'immer';
import { canonContent, heir } from '../../src/content';
import { newGame, type GameState } from '../../src/sim';

export const heirGame = (mutate?: (d: GameState) => void, name = 'Portia'): GameState =>
  produce(newGame({ seed: 42, content: canonContent, player: { ...heir, name } }), (d) => {
    d.turn = 7;
    mutate?.(d);
  });

export const heirSave = (state: GameState): string =>
  JSON.stringify({ version: state.version, savedAt: '2026-12-24T10:00:00.000Z', state, choices: [] });
