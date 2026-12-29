import { WAR_ENDING_FLAG } from '../../../sim/constants';
import type { CastRole, ChoiceDef, Condition, Effect } from '../../../sim/events/dsl';
import { onSide } from '../act4/shared';
import { beatFlag, set } from '../act5/shared';
import { HEIR_ENDING_FLAG, type HeirEnding } from './act4Shared';
import { MATCH_TAG, any, flagIs, not } from './shared';

// Where the war left the heir (ticket E.3, docs/EPILOGUE_STORY.md). The endings of act4Endings.ts put them in one of six
// places, and every beat after the first is written for some of these.

export const SPINE5 = { act: 5, kind: 'spine', unique: true } as const;

export const both = (...of: Condition[]): Condition => ({ k: 'all', of });
export const endIs = (o: 'freed' | 'truce' | 'crushed'): Condition => flagIs(WAR_ENDING_FLAG, o);
export const ending = (e: HeirEnding): Condition => flagIs(HEIR_ENDING_FLAG, e);
const RISING = onSide('rising');
export const GOLD = onSide('gold');

/** On the upper floor for good, with a Gray on the stairs. */
export const GUARDED = both(RISING, endIs('truce'), ending('house'));
/** Under another name, among people who know it: the rising was crushed. */
export const HIDDEN = both(RISING, endIs('crushed'));
/** Nine years in the tally office at Lykos, by sentence of a court of Reds. */
export const TALLY = both(GOLD, endIs('freed'), ending('free'));
/** Got away on the ship. */
export const ON_LUNA = both(GOLD, endIs('freed'), any(ending('house'), ending('last')));
/** Still a Gold among Golds, on whatever part of Mars is theirs. */
export const SOCIETY = both(GOLD, not(endIs('freed')));
/** At large among the free. */
export const AMONG_REDS = both(RISING, not(endIs('crushed')), not(GUARDED));

export const MATCHED: CastRole = { color: ['gold'], tags: [MATCH_TAG], notTags: ['held-by-the-board', 'carved'] };

/** One answer to beat n: it is done, `flag` is `v`, and whatever else. */
export const answer = (
  n: number,
  flag: string,
  v: string,
  label: string,
  resultText: string,
  more: Effect[] = [],
): ChoiceDef => ({ label, effects: [set(beatFlag(n)), set(flag, v), ...more], resultText });
