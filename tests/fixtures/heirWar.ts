// The heir's Act 4 (docs/GOLD_STORY.md, ticket G.6) from states made by hand: a canon world run forward by itself to a
// season when Act 4 could begin, what Acts 1-3 hand over set as the seed says, and then the same bridge as the Strike's
// (TO_WAR in act3/spine.ts). `over` lets a test fix any of it.

import { produce } from 'immer';
import { canonContent, heir } from '../../src/content';
import { SIDE_FLAG, type Side } from '../../src/content/events/act4/shared';
import {
  FOUND_DID_FLAG,
  FOUND_FLAG,
  MATCH_FLAG,
  MATCH_TAG,
  NURSE_GONE,
  PRICE_FLAG,
  SONS_FLAG,
} from '../../src/content/events/heir/shared';
import { advanceWorld, newGame } from '../../src/sim';
import {
  ACT_STARTED_FLAG,
  actStartedFlag,
  HELD_TAG,
  HOUSE_FLAG,
  PATRON_FLAG,
  PLAYER_FAMILY_TAG,
  TREASON_FLAG,
  TRUST_FLAG,
} from '../../src/sim/constants';
import type { Effect } from '../../src/sim/events/dsl';
import { applyEffects, newResolution } from '../../src/sim/events/effects';
import type { GameState, NpcId, PlayerDef } from '../../src/sim/types';

export const PARENT_ID: NpcId = 'npc_heir_parent';
export const SIBLING_ID: NpcId = 'npc_heir_sibling';
export const NURSE_ID: NpcId = 'npc_heir_nurse';

export type Kin = 'alive' | 'dead' | 'hostage';
export interface Handover {
  guilty: boolean;
  withSons: boolean;
  doubt: number;
  found: 'titus' | 'darrow' | 'none';
  foundDid: 'kept' | 'used' | 'given';
  match: 'married' | 'promised' | 'refused' | null;
  price: 'stopped' | 'signed' | 'let';
  car: 'truth' | 'duty' | 'doubt';
  parent: Kin;
  sibling: Kin;
  nurse: Kin;
  /** What the family think of the heir when it comes out: low enough and they swear them away. Unset: as they were. */
  regard?: number;
}

const nth = <T>(of: readonly T[], seed: number, salt: number): T => {
  const h = Math.imul(seed * 31 + salt * 977 + 7, 0x9e3779b1) >>> 0;
  return of[(h >>> 8) % of.length] as T;
};
const KIN: readonly Kin[] = ['alive', 'alive', 'alive', 'alive', 'dead', 'hostage'];

export const handoverOf = (seed: number, side: Side): Handover => {
  const guilty = side === 'rising' || nth([true, true, false], seed, 1);
  return {
    guilty,
    withSons: guilty && nth([true, true, false], seed, 2),
    doubt: nth([0, 1, 2, 3, 4], seed, 3),
    found: nth(['titus', 'darrow', 'none'] as const, seed, 4),
    foundDid: nth(['kept', 'used', 'given'] as const, seed, 5),
    match: nth(['married', 'promised', 'refused', null] as const, seed, 6),
    price: nth(['stopped', 'signed', 'let'] as const, seed, 7),
    car: nth(['truth', 'duty', 'doubt'] as const, seed, 8),
    parent: nth(KIN, seed, 9),
    sibling: nth(KIN, seed, 10),
    nurse: nth(KIN, seed, 11),
  };
};

const fac = (id: 'fac_sons' | 'patron', field: 'reserve' | 'power', d: number): Effect => ({
  k: 'force',
  fac: id,
  field,
  d,
});
/** What the Strike does to the world when it works, and the bridge on either side (act3/spine.ts). */
export const BRIDGE: Record<Side, Effect[]> = {
  rising: [
    { k: 'loc', loc: 'loc_lykos', field: 'unrest', d: 25 },
    { k: 'loc', loc: 'here', field: 'unrest', d: 20 },
    fac('patron', 'reserve', -10),
    fac('patron', 'power', -10),
    fac('fac_sons', 'reserve', 10),
    fac('fac_sons', 'power', 10),
    { k: 'flag', flag: SIDE_FLAG, v: 'rising' },
    { k: 'setAct', act: 4 },
    { k: 'rising' },
    { k: 'unmask' },
  ],
  gold: [
    { k: 'flag', flag: SIDE_FLAG, v: 'gold' },
    { k: 'setAct', act: 4 },
    { k: 'rising' },
    { k: 'player', field: 'exposure', d: -40 },
    { k: 'player', field: 'morale', d: 30 },
  ],
};

const world = new Map<number, GameState>();
const SEASONS = 36;
/** The canon world with an heir in it, run forward by itself. The people Acts 1-4 are about are kept alive. */
function grownWorld(seed: number, player: PlayerDef): GameState {
  const cached = player === heir ? world.get(seed) : undefined;
  if (cached) return cached;
  let s = newGame({ seed, content: canonContent, player });
  for (let i = 0; i < SEASONS; i++) s = advanceWorld(s);
  if (player === heir) world.set(seed, s);
  return s;
}

/** The morning after, before any card is dealt. */
export function warOf(
  seed: number,
  side: Side,
  over: Partial<Handover> = {},
  edit?: (d: GameState) => void,
  player: PlayerDef = heir,
): GameState {
  const h = { ...handoverOf(seed, side), ...over };
  return produce(grownWorld(seed, player), (d) => {
    const p = d.player;
    if (!p) throw new Error('no player');
    d.act = 3;
    for (let b = 1; b <= 7; b++) d.flags[`a3.beat${String(b)}`] = true;
    Object.assign(d.flags, {
      [ACT_STARTED_FLAG]: d.turn - 14,
      [actStartedFlag(2)]: d.turn - 26,
      [actStartedFlag(3)]: d.turn - 14,
      [HOUSE_FLAG]: 'mars',
      [PATRON_FLAG]: 'fac_augustus',
      [TRUST_FLAG]: 1 + (seed % 3),
      'a3.ending': side,
    });
    p.location = 'loc_agea';
    p.presentedColor = 'gold';
    Object.assign(p, { health: 75, morale: 55, exposure: 60, command: 40 });
    p.stats = { might: 5, cunning: 5, bearing: 6, lore: 5 };
    if (player === heir) {
      Object.assign(d.flags, {
        [SONS_FLAG]: h.withSons ? 'with' : 'apart',
        'h1.sibling': h.car,
        'h1.sibling_doubt': h.doubt,
        [FOUND_FLAG]: h.found,
        [PRICE_FLAG]: h.price,
        ...(h.found === 'none' ? {} : { [FOUND_DID_FLAG]: h.foundDid }),
        ...(h.guilty ? { [TREASON_FLAG]: true } : {}),
      });
      if (!h.guilty) p.exposure = 40;
      if (h.match) {
        d.flags[MATCH_FLAG] = h.match;
        const match = Object.values(d.npcs).find(
          (n) =>
            n.alive &&
            n.tags.includes('filler') &&
            !n.tags.includes('filler:rim-kin') &&
            n.color === 'gold' &&
            n.age >= 18 &&
            n.age < 45 &&
            !n.tags.some((t) => [PLAYER_FAMILY_TAG, 'carved', 'half-red', 'secret-member', 'mustang'].includes(t)),
        );
        match?.tags.push(MATCH_TAG);
      }
      for (const [id, kin] of [
        [PARENT_ID, h.parent],
        [SIBLING_ID, h.sibling],
        [NURSE_ID, h.nurse],
      ] as const) {
        const n = d.npcs[id];
        if (!n) continue;
        n.alive = kin !== 'dead';
        if (h.regard !== undefined) n.opinionOfPlayer = h.regard;
        if (kin === 'hostage') {
          n.tags.push(HELD_TAG);
          if (id === NURSE_ID) d.flags[NURSE_GONE] = true;
        }
      }
    }
    applyEffects(d, BRIDGE[side], { event: 'a3.spine.07_strike', cast: {} }, newResolution());
    edit?.(d);
  });
}
