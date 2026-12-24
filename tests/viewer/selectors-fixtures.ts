// Shared data for the viewer selector tests: a hand-built chronicle on the fixture world, and a short canon run.

import { canonContent } from '../../src/content';
import { advanceWorld, newGame, type EventId, type GameState, type WorldEvent } from '../../src/sim';
import { fixtureState } from '../fixtures/world';

export function ev(
  id: number,
  turn: number,
  type: WorldEvent['type'],
  refs: WorldEvent['refs'],
  causes: number[] = [],
  extra: Partial<WorldEvent> = {},
): WorldEvent {
  const eid = (n: number): EventId => `we_${String(n).padStart(5, '0')}`;
  return {
    id: eid(id),
    turn,
    type,
    scope: 'world',
    text: `${type} ${String(id)}`,
    refs,
    causes: causes.map(eid),
    deltas: [],
    tags: [],
    ...extra,
  };
}

/**
 * shortfall(1) ← crackdown(2), crackdown(3), crackdown(4) all caused by 1; riot(5) ← 2;
 * revolt(6) ← 2, 3, 4, 1, 5. A diamond, so 1 appears under several branches.
 */
export function chronicleState(): GameState {
  return fixtureState((d) => {
    d.turn = 6;
    d.chronicle = [
      ev(1, 1, 'quota_shortfall', ['loc_lykos', 'fac_augustus'], [], {
        text: 'Lykos fell short of its quota.',
        tags: ['economy'],
      }),
      ev(2, 2, 'crackdown', ['fac_augustus', 'loc_lykos'], [1], { text: 'House Augustus cracked down on Lykos.' }),
      ev(3, 3, 'crackdown', ['fac_augustus', 'loc_lykos'], [1]),
      ev(4, 4, 'crackdown', ['fac_augustus', 'loc_lykos'], [1]),
      ev(5, 5, 'riot', ['loc_lykos'], [2], { tags: ['unrest'] }),
      ev(6, 6, 'revolt', ['loc_lykos', 'fac_augustus', 'fac_sons'], [2, 3, 4, 1, 5], { text: 'Lykos rose in revolt.' }),
      ev(7, 6, 'invest', ['fac_bellona'], []),
    ];
    d.nextEventSeq = 8;
  });
}

let cached: GameState[] | undefined;

/** Seed 42, 80 seasons of the canon world: history[t].turn === t. */
export function canonHistory(): readonly GameState[] {
  if (!cached) {
    const out: GameState[] = [newGame({ seed: 42, content: canonContent })];
    for (let t = 0; t < 80; t++) out.push(advanceWorld(out[out.length - 1] as GameState));
    cached = out;
  }
  return cached;
}

/** Seed 12, 50 seasons of the canon world, which hold a real Lykos revolt (turn 45) with its crackdowns and shortfalls. */
export const REVOLT_SEED = 12;
let revoltCached: GameState | undefined;
export function canonRevoltState(): GameState {
  if (!revoltCached) {
    let s = newGame({ seed: REVOLT_SEED, content: canonContent });
    for (let t = 0; t < 50; t++) s = advanceWorld(s);
    revoltCached = s;
  }
  return revoltCached;
}

export const lastOf = (h: readonly GameState[]): GameState => h[h.length - 1] as GameState;
