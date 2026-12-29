import { DARROW_CLASS_FLAG, TREASON_FLAG } from '../../../sim/constants';
import type { CastRole, Condition, Effect } from '../../../sim/events/dsl';
import type { MemoryKind } from '../../../sim/types';
import { flag, notFlag, set } from '../act1/spine';

// Small builders and roles for the heir's cards (docs/GOLD_STORY.md). The family and the nurse are always "they": the
// seed names them, and nothing in the world says more.

export const opinion = (role: string, d: number): Effect => ({ k: 'opinion', role, d });
export const rep = (fac: 'fac_sons' | 'fac_augustus', d: number): Effect => ({ k: 'rep', fac, d });
export const remember = (role: string, kind: MemoryKind, note: string): Effect => ({ k: 'remember', role, kind, note });
export const reveal = (role: string): Effect => ({ k: 'reveal', role });
export const chain = (event: string): Effect => ({ k: 'chain', event });
export const personal = (text: string): Effect => ({ k: 'chronicle', text });
export const not = (c: Condition): Condition => ({ k: 'not', c });
export const any = (...of: Condition[]): Condition => ({ k: 'any', of });
export const alive = (role: string): Condition => ({ k: 'cast', role, field: 'alive', op: '==', v: true });
export const flagIs = (f: string, v: string): Condition => ({ k: 'flag', flag: f, op: '==', v });
export const lykos = (field: 'unrest' | 'oppression' | 'resentment', d: number): Effect => ({
  k: 'loc',
  loc: 'loc_lykos',
  field,
  d,
});

/**
 * Exposure is only ever at stake once there is a secret, so a rise is written `treason(d)` on the choice that commits
 * it, or `exposure(d)` on a card or choice that needs GUILTY. tests/content/heirAct1.test.ts holds the cards to it.
 */
export const exposure = (d: number): Effect => ({ k: 'player', field: 'exposure', d });
export const treason = (d: number): Effect[] => [set(TREASON_FLAG), exposure(d)];
export const GUILTY: Condition = flag(TREASON_FLAG);

/** What the house owes, in loans. Act 2's classmates know the number. */
const DEBT_MAX = 6;
export const debt = (d: number): Effect => ({ k: 'bump', flag: 'h1.debt', d, min: 0, max: DEBT_MAX });
export const owesAtLeast = (v: number): Condition => ({ k: 'flag', flag: 'h1.debt', op: '>=', v });
/** How much the sibling has begun to doubt, from what you say in front of them. */
const DOUBT_MAX = 4;
export const doubt = (d: number): Effect => ({ k: 'bump', flag: 'h1.sibling_doubt', d, min: 0, max: DOUBT_MAX });

export const PARENT: CastRole = { color: ['gold'], tags: ['parent', 'heir-house'] };
export const YOUNGER: CastRole = { color: ['gold'], tags: ['younger-sibling', 'heir-house'] };
export const NURSE: CastRole = { color: ['brown'], tags: ['nurse'] };
/** The nurse is alive but the Board has them, by the heir's word. */
export const NURSE_GONE = 'h1.nurse_gone';
export const nurseAtHome: Condition = notFlag(NURSE_GONE);
/** One of the clans of Lykos: the generated ones, so no scene here takes a person the books need. */
export const DIGGER: CastRole = { color: ['red'], tags: ['clan'] };
export const AGEA_CLERK: CastRole = { color: ['copper'], tags: ['administrator'], sameLocationAsPlayer: true };

/** Lykos is still Augustus's, so the house still keeps its books. */
export const lykosHeld: Condition = { k: 'holds', fac: 'fac_augustus', among: ['loc_lykos'], op: '>=', v: 1 };
const RISING_WITHIN = 2;
const roseLately = (type: 'riot' | 'revolt'): Condition => ({
  k: 'happened',
  type,
  at: 'loc_lykos',
  within: RISING_WITHIN,
});
/** Nobody takes a child down there now. */
export const lykosUnsafe: Condition = any(not(lykosHeld), roseLately('riot'), roseLately('revolt'));

// ---- What one act hands the next (docs/GOLD_STORY.md, "Between the acts") ----

/** Where the heir stands with the Sons now: 'with' them, or 'apart' (never asked, helped once, refused). Any act may change it. */
export const SONS_FLAG = 'h.sons';
export const withSons: Condition = flagIs(SONS_FLAG, 'with');
export const apartFromSons: Condition = not(withSons);

/** What the sibling has come to think, from everything said in front of them: doubt() moves it in every act. */
export const siblingDoubts: Condition = { k: 'flag', flag: 'h1.sibling_doubt', op: '>=', v: 2 };

/** Who the heir found out to be a Carved Red in their class ('titus', 'darrow' or 'none'), and what they did with it. */
export const FOUND_FLAG = 'h2.found';
/** 'kept' it, 'used' it, or 'given' them up. Unset when nobody was found. */
export const FOUND_DID_FLAG = 'h2.found_did';
/** Darrow is in the class under his Gold face. Nothing may say what he is until FOUND_FLAG is 'darrow'. */
export const darrowInClass: Condition = flag(DARROW_CLASS_FLAG);

/** The arranged match of Act 3: 'married', 'promised' or 'refused'; the match has the tag MATCH_TAG. */
export const MATCH_FLAG = 'h3.match';
export const MATCH_TAG = 'h3-match';
/** Act 3's price: the heir 'stopped' their sibling from signing, 'signed' in their place, or 'let' them. */
export const PRICE_FLAG = 'h3.price';
