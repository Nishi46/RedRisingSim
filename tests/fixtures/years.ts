// Games in the years after the war (Act 5), for the game screen's tests and the browser's (e2e/epilogue.spec.ts): the
// first card waiting, and a game played to its last page. They lean on the flags of docs/EPILOGUE_STORY.md, never on the
// words of its cards.

import { produce } from 'immer';
import { lykosRed } from '../../src/content';
import type { GameState, LocId, NpcId, WorldEvent } from '../../src/sim';
import {
  beatFlag,
  BUILT_FLAG,
  DOOR_FLAG,
  DOOR_TAG,
  EPILOGUE_STEP,
  HOME_FLAG,
  KIN_FLAG,
  TOLD_FLAG,
} from '../../src/sim/constants';
import { atBeat, pick, sonsHold, type Mutate, type Side } from './act4';

/** The war's last card on each side, with its map, and a choice that lives or dies. */
export const WARS = {
  freed: ['rising', sonsHold('loc_lykos', 'loc_yorkton', 'loc_agea', 'loc_phobos'), /^Give it to the clans/],
  border: ['rising', sonsHold('loc_lykos'), /^Sign it$/],
  underground: ['rising', sonsHold(), /^Go back underground/],
  died: ['rising', sonsHold(), /^Stay with the ones/],
  fled: ['gold', sonsHold('loc_lykos', 'loc_yorkton', 'loc_agea', 'loc_phobos'), /^Take the place on the ship/],
  signed: ['gold', sonsHold('loc_lykos', 'loc_institute'), /^Sign where/],
} as const satisfies Record<string, readonly [Side, Mutate, RegExp]>;
export type War = keyof typeof WARS;

export const lastBattle = (war: War, player = lykosRed): GameState => atBeat(WARS[war][0], 8, WARS[war][1], player);
/** The first card after the war, waiting (the dead: their only one). */
export const firstYear = (war: War, player = lykosRed): GameState => pick(lastBattle(war, player), WARS[war][2]);

export const CLOSING = 'You bring the chair in.';
/** Ten years later: every beat played and answered, and the last page's words. `edit` changes any of it. */
export const lastPage = (war: War, edit?: Mutate, player = lykosRed): GameState =>
  produce(firstYear(war, player), (d) => {
    d.turn += 5 * EPILOGUE_STEP;
    d.pending = null;
    d.status = d.ending?.status ?? 'won';
    for (let n = 1; n < 6; n++) d.flags[beatFlag(n)] = true;
    Object.assign(d.flags, {
      [HOME_FLAG]: 'post',
      [DOOR_FLAG]: 'settled',
      [BUILT_FLAG]: 'school',
      [KIN_FLAG]: 'kept',
      [TOLD_FLAG]: 'true',
    });
    d.npcs.npc_cassius?.tags.push(DOOR_TAG);
    d.lastResult = { event: 't.last', choice: 0, turn: d.turn, texts: [], endText: CLOSING };
    edit?.(d);
  });

/** Writes an event of the years into the chronicle; returns it for its id. */
export function happened(d: GameState, e: Pick<WorldEvent, 'type' | 'text' | 'refs'>, turn = d.turn): void {
  d.chronicle.push({
    id: `we_9${String(d.chronicle.length)}`,
    turn,
    scope: 'world',
    causes: [],
    deltas: [],
    tags: [],
    ...e,
  });
}
/** A place changes hands, in the world and in the chronicle. */
export function seized(d: GameState, by: `fac_${string}`, loc: LocId, turn = d.turn): void {
  const l = d.world.locations[loc];
  if (!l) throw new Error(`no ${loc}`);
  happened(d, { type: 'control_change', text: `${by} seized ${loc}.`, refs: [by, l.controller, loc] }, turn);
  l.controller = by;
}
export const kill = (d: GameState, id: NpcId): void => {
  const n = d.npcs[id];
  if (!n) throw new Error(`no ${id}`);
  n.alive = false;
  happened(d, { type: 'npc_death', text: `${n.name} died of old age.`, refs: [id] });
};
