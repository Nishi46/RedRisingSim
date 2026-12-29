import {
  FAMILY_ANSWERED_FLAG,
  FAMILY_PAID_TAG,
  FAMILY_RENOUNCED_TAG,
  HELD_TAG,
  RISING_HOME,
  TREASON_TAG,
} from '../../../sim/constants';
import type { CastRole, ChoiceDef, Condition, Effect, EventDef, LocRef } from '../../../sim/events/dsl';
import { act4Finale } from '../act4/finale';
import { act4Opening } from '../act4/opening';
import { flag } from '../act4/shared';
import { CONSCIENCE_TAG, sortForBorn, type GoldVersion } from '../gold';
import { PRICE_FLAG, YOUNGER, any, flagIs } from './shared';

// What the heir's Act 4 files share (docs/GOLD_STORY.md, ticket G.6). The war is the Red's war, so a beat that asks the
// same thing of the map is made from the Red's own card by heirOf(): its gates, place, rolls and effects stay, and only
// the words, the people and what counts as treason change. A balance pass on act4/ therefore moves both.
//
// Flags, besides the a4.* ones every Act 4 card reads:
// - h4.paid: how many letters about the family have come (0-2)
// - h4.sibling: 'crossed' | 'stayed' | 'spared' | 'killed' | 'talked' (beat 6 on the rising side)
// - h4.ending: 'last' | 'free' | 'servant' | 'traitor' | 'house' (HeirEnding), set with a4.ending and a4.fate at the
//   reading of the map, and 'traitor' alone when you own up in the laced tent. Unset if the game ended any other way.
// Tag: h4-crossed, on the sibling who came over to you.

export { HEIR_ENDING_FLAG, type HeirEnding } from '../../../sim/constants';
export const HEIR_SIBLING_FLAG = 'h4.sibling';
export const CROSSED_TAG = 'h4-crossed';

export const SPINE4 = { act: 4, kind: 'spine', unique: true } as const;
export const CONSCIENCE = [CONSCIENCE_TAG];
export const TREASON = [TREASON_TAG];

export const LYKOS_FREE: Condition = { k: 'holds', fac: 'fac_sons', among: [RISING_HOME], op: '>=', v: 1 };
export const AGEA_FREE: Condition = { k: 'holds', fac: 'fac_sons', among: ['loc_agea'], op: '>=', v: 1 };
/** The house has been made to answer for you. */
export const ANSWERED: Condition = flag(FAMILY_ANSWERED_FLAG);
/** Your own name, and not only your family's, is at the bottom of a hanging order. */
export const SIGNED: Condition = any(flagIs('h1.list', 'signed'), flagIs(PRICE_FLAG, 'signed'));

/** The sibling as nobody has punished them, and as the houses have. Whoever the Board holds has no company to lead. */
export const SIBLING_FREE: CastRole = { ...YOUNGER, notTags: [FAMILY_PAID_TAG, FAMILY_RENOUNCED_TAG, HELD_TAG] };
export const SIBLING_PAID: CastRole = { ...YOUNGER, tags: [...(YOUNGER.tags ?? []), FAMILY_PAID_TAG] };
export const SIBLING_RENOUNCED: CastRole = { ...YOUNGER, tags: [...(YOUNGER.tags ?? []), FAMILY_RENOUNCED_TAG] };

export const at = (where: LocRef, field: 'unrest' | 'oppression' | 'resentment', d: number): Effect => ({
  k: 'loc',
  loc: where,
  field,
  d,
});
export const roll = (
  stat: 'might' | 'cunning' | 'bearing' | 'lore',
  dc: number,
  passed: [Effect[], string],
  failed: [Effect[], string],
): Effect => ({ k: 'roll', stat, dc, pass: passed[0], passText: passed[1], fail: failed[0], failText: failed[1] });

const REDS: readonly EventDef[] = [...act4Opening, ...act4Finale];

export interface HeirVersion extends GoldVersion {
  /** Words inside the choices that no other field reaches: a memory, a chronicle line. Each must be there. */
  swap?: readonly (readonly [string, string])[];
  /** Tags the Red's card puts on somebody that this one mustn't. */
  untag?: string;
  /** The new card's id, if it isn't the Red's with h4 for a4. */
  id?: string;
}

/** The heir's version of a Red's spine card, by the Red's id. */
export function heirOf(redId: string, v: HeirVersion = {}): EventDef {
  const red = REDS.find((d) => d.id === redId);
  if (!red) throw new Error(`No Act 4 card ${redId} to make the heir's from`);
  const { swap = [], untag, id = redId.replace(/^a4\./, 'h4.'), ...version } = v;
  const own = sortForBorn([red], { [redId]: version })[1];
  if (!own) throw new Error(`${redId} has no version for a Gold`);
  let choices = JSON.stringify(own.choices).replaceAll('"event":"a4.spine.', '"event":"h4.spine.');
  for (const [from, to] of swap) {
    if (!choices.includes(from)) throw new Error(`${redId}: its choices never say "${from}"`);
    choices = choices.replaceAll(from, to);
  }
  const made = (JSON.parse(choices) as ChoiceDef[]).map((c) => ({
    ...c,
    effects: c.effects.filter((e) => untag === undefined || e.k !== 'npcTag' || e.tag !== untag),
  }));
  return { ...own, id, choices: made };
}
