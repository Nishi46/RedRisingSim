// A game played over again from its choices: every season of it, for the viewer to show. Pure, like advance(): the same
// start and choices always give the same seasons.

import type { GameState } from '../types';
import { advance, startGame } from './advance';
import type { EventRegistry } from './registry';

/**
 * The run's seasons, by turn: `initial` first, then each season as it started, and last the season the run stands in
 * now, with everything the choices did in it. Throws when a choice can't be taken, as advance() does.
 */
export function replayRun(initial: GameState, choices: readonly number[], events: EventRegistry): GameState[] {
  const seasons: GameState[] = [initial];
  const note = (s: GameState): void => {
    seasons[s.turn] = s;
  };
  let state = startGame(initial, events, note);
  for (const choice of choices) state = advance(state, { choice }, events, note);
  note(state);
  return seasons;
}
