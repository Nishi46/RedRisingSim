// What differs between the world on screen and the one it is compared with, for the Compare tab and its timeline mark.

import type { GameState } from '../../../sim';
import { compareWorlds, type WorldDifferences } from '../../selectors';
import { currentState, type Crash, type WorldViewerState } from '../../worldStore';

export type Differences = { k: 'found'; found: WorldDifferences } | { k: 'crash'; crash: Crash };

/** The last pair compared: the tab and the mark ask about the same one, once a season. */
let last: { here: GameState; there: GameState | null; result: Differences } | null = null;

function between(here: GameState, there: GameState): Differences {
  if (last?.here !== here || last.there !== there) {
    last = { here, there, result: { k: 'found', found: compareWorlds(here, there) } };
  }
  return last.result;
}

/** Null when the tab is closed (nothing is worked out then) or there is no other world. */
export function differencesOf(s: WorldViewerState): Differences | null {
  const other = s.view.tab === 'compare' ? s.otherWorld() : null;
  if (!other) return null;
  if (other.state) return between(currentState(s), other.state);
  if (last?.result.k !== 'crash' || last.result.crash !== other.crash) {
    last = { here: currentState(s), there: null, result: { k: 'crash', crash: other.crash } };
  }
  return last.result;
}

/** Where the two part, as the timeline marks it. */
export function partingMark(s: WorldViewerState): { turn: number; text: string } | null {
  const d = differencesOf(s);
  const parted = d?.k === 'found' ? d.found.parted : null;
  return parted && { turn: parted.turn, text: parted.here?.text ?? `In the other world: ${parted.there?.text ?? ''}` };
}
