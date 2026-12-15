// Public entry points for running the world (ARCHITECTURE.md §6). Pure: same input, same output.

import type { GameState, Intervention } from './types';
import { worldTick } from './world/tick';

export { newGame, type NewGameInput } from './worldgen';

/** World-only mode: one season passes with no player. `interventions` apply at the start of this season. */
export function advanceWorld(state: GameState, interventions: readonly Intervention[] = []): GameState {
  return worldTick(state, interventions);
}

/** Advances `seasons` seasons and returns the final state. */
export function runWorld(state: GameState, seasons: number): GameState {
  let s = state;
  for (let i = 0; i < seasons; i++) s = advanceWorld(s);
  return s;
}
