// Public API of the engine. The viewer and scripts import from here, never from deeper paths.

export { advanceWorld, newGame, runWorld, type NewGameInput } from './advance';
export { causeTree, findCause, type CauseTree } from './chronicle';
export { militaryOf, seasonLabel, sortedIds } from './world/helpers';
export { pickSuccessor } from './world/npcs';
export { canonProgress, type CanonProgress, type CanonStatus } from './world/canon';
export type * from './types';
export { COLORS, STAT_KEYS, TEMPERAMENTS, TRAITS } from './types';
export type * from './events/dsl';
export { advance, getPending, startGame, type ChoiceView, type OddsWord, type PendingView } from './events/advance';
export { replayRun } from './events/replay';
export { asSeen, knowsAll } from './events/mask';
export { cardLines, parseChoice, statusLine, turnLines } from './events/transcript';
export { buildRegistry, type EventRegistry } from './events/registry';
export { lintEvents, lintWorldOf, type LintResult, type LintWorld } from './events/lint';
export {
  DARROW_NPC,
  EPILOGUE_ACT,
  HEIR_NPC,
  PATRON_FLAG,
  REVOLT_UNREST,
  RIOT_UNREST,
  SAVE_VERSION,
  SEASONS_PER_YEAR,
  SHIPPING_HUB,
  SOVEREIGN_TITHE,
} from './constants';
export * from './selectors';
