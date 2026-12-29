// Games in Act 4, over the canon world and the real cards, for the game screen's tests and the browser's (e2e/act4.spec.ts):
// the morning after the Strike on either side, and any later beat with the map as the test sets it.

import { produce } from 'immer';
import { canonContent, lykosRed } from '../../src/content';
import { events } from '../../src/content/events';
import { advance, buildRegistry, getPending, newGame, startGame, type GameState, type LocId } from '../../src/sim';
import {
  ACT_STARTED_FLAG,
  actStartedFlag,
  HOUSE_FLAG,
  PATRON_FLAG,
  RISING_THEATRE,
  TRUST_FLAG,
} from '../../src/sim/constants';

export const registry = buildRegistry(events);
export type Mutate = (d: GameState) => void;
export type Side = 'rising' | 'gold';

/** The last beat of Act 3 waiting, with stats that never miss a roll. */
export function strikeEve(mutate?: Mutate, player = lykosRed): GameState {
  return startGame(
    produce(newGame({ seed: 42, content: canonContent, player }), (d) => {
      d.act = 3;
      d.turn = 40;
      for (let beat = 1; beat <= 6; beat++) d.flags[`a3.beat${String(beat)}`] = true;
      Object.assign(d.flags, {
        [ACT_STARTED_FLAG]: 25,
        [actStartedFlag(2)]: 12,
        [actStartedFlag(3)]: 25,
        [HOUSE_FLAG]: 'mars',
        [PATRON_FLAG]: 'fac_augustus',
        [TRUST_FLAG]: 2,
      });
      if (d.player) {
        d.player.location = 'loc_agea';
        d.player.presentedColor = 'gold';
        d.player.stats = { might: 20, cunning: 20, bearing: 20, lore: 20 };
        Object.assign(d.player, { health: 80, morale: 70, exposure: 40, command: 50 });
      }
      mutate?.(d);
    }),
    registry,
  );
}

/** Takes the waiting card's first open choice whose label matches. */
export function pick(state: GameState, label: RegExp): GameState {
  const choices = getPending(state, registry)?.choices ?? [];
  const choice = choices.findIndex((c) => c.enabled && label.test(c.label));
  if (choice < 0) throw new Error(`no open choice ${String(label)} among: ${choices.map((c) => c.label).join(' | ')}`);
  return advance(state, { choice }, registry);
}

export const STRIKE: Record<Side, RegExp> = { rising: /^Turn your soldiers/, gold: /^Keep the power you built/ };

/** The morning after, waiting: the first card of Act 4. */
export const morningAfter = (side: Side, player = lykosRed): GameState =>
  pick(strikeEve(undefined, player), STRIKE[side]);

/** Hands the nine places out: these to the Sons, the rest of what they held to House Augustus; nobody is fighting. */
export const sonsHold =
  (...sons: LocId[]): Mutate =>
  (d) => {
    d.world.conflicts = [];
    for (const id of RISING_THEATRE) {
      const l = d.world.locations[id];
      if (!l) continue;
      if (sons.includes(id)) l.controller = 'fac_sons';
      else if (l.controller === 'fac_sons') l.controller = 'fac_augustus';
    }
  };

/** Beat `beat` (2 to 8, 8 being the reading of the map) waiting, `mutate` having set the map first. */
export function atBeat(side: Side, beat: number, mutate?: Mutate, player = lykosRed): GameState {
  return startGame(
    produce(morningAfter(side, player), (d) => {
      d.pending = null;
      d.turn += 2 * beat;
      for (let b = 1; b < beat; b++) d.flags[`a4.beat${String(b)}`] = true;
      mutate?.(d);
    }),
    registry,
  );
}

/** The text of a save holding this game, as the browser stores it. */
export const saveText = (state: GameState, choices: number[] = []): string =>
  JSON.stringify({ version: state.version, savedAt: '2026-12-22T14:31:00.000Z', state, choices });
