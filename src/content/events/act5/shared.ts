import { beatFlag, EPILOGUE_STEP, FATE_FLAG } from '../../../sim/constants';
import type { Condition, Effect } from '../../../sim/events/dsl';
import type { FlagValue } from '../../../sim/types';

// What every file of the years after the war shares (docs/EPILOGUE_STORY.md).
//
// Each card lets EPILOGUE_STEP seasons (two years) pass, so beat N comes at (N - 1) * EPILOGUE_STEP and there is never a
// year without one. A 'world' card may follow a beat in the same season: that is how the small pool comes (SMALL_FLAG).
// The spine draws the first eligible card in id order: versions are lettered in the order they are tried, and the
// last, 'z' (fallback.ts), needs nobody and no place.
//
// Flags a beat sets, and later beats and the end screen read, are in src/sim/constants.ts with what each can hold.

export { beatFlag, BUILT_FLAG, DOOR_FLAG, DOOR_TAG, HOME_FLAG, KIN_FLAG, TOLD_FLAG } from '../../../sim/constants';
/** How many of the small cards have come; two at most. */
export const SMALL_FLAG = 'a5.small';
export const SMALL_MAX = 2;

export const flag = (f: string): Condition => ({ k: 'flag', flag: f });
export const flagIs = (f: string, v: FlagValue): Condition => ({ k: 'flag', flag: f, op: '==', v });
export const not = (c: Condition): Condition => ({ k: 'not', c });
export const set = (f: string, v: FlagValue = true): Effect => ({ k: 'flag', flag: f, v });

/** You died in the war's last battle: there is one closing page, and no beats. */
export const DIED: Condition = flagIs(FATE_FLAG, 'died');
/** Beat n's gate: you lived, the one before it is done, this one isn't, and its year has come. */
export const gate = (n: number): Condition[] => [
  not(DIED),
  ...(n > 1 ? [flag(beatFlag(n - 1))] : []),
  // The last page closes the game, so it has no flag of its own.
  ...(n < 6 ? [not(flag(beatFlag(n)))] : []),
  { k: 'actTurn', op: '>=', v: (n - 1) * EPILOGUE_STEP },
];
/** A small card's gate: one after beat 2, another after beat 4, so a game sees SMALL_MAX. */
export const smallGate: Condition[] = [
  not(DIED),
  {
    k: 'any',
    of: [
      { k: 'all', of: [flag(beatFlag(2)), not(flag(SMALL_FLAG))] },
      { k: 'all', of: [flag(beatFlag(4)), not({ k: 'flag', flag: SMALL_FLAG, op: '>=', v: SMALL_MAX })] },
    ],
  },
];
export const tookSmall: Effect = { k: 'bump', flag: SMALL_FLAG, d: 1, min: 0, max: SMALL_MAX };

/** On the first beat, and nowhere else: the ending the war gave you, word for word. */
export const STORY_ENDS = 'Let the story end here';
