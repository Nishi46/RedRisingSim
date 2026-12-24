// A hand-built moment for viewer tests: the Sons in revolt at Lykos while Augustus fights the Rim, Julii holding
// Olympia and Cydonia, Bellona landless, and Telemanus landless too (Augustus took Elysium). Built from the canon opening world, not from a run, so engine tuning never moves it.

import { produce } from 'immer';
import { canonContent } from '../../src/content';
import { newGame, type EventId, type FacId, type GameState, type LocId } from '../../src/sim';
import { createWorldStore, type WorldStore } from '../../src/viewer/worldStore';
import { ev } from '../viewer/selectors-fixtures';

export const CRISIS_SEASON = 125;
/** The battle at Lykos: it refs the Sons, Augustus and Lykos, and the Rim war that stripped the garrison. */
export const CRISIS_BATTLE: EventId = 'we_00003';

const start = newGame({ seed: 42, content: canonContent });

function hold(d: GameState, loc: LocId, holder: FacId): void {
  const l = d.world.locations[loc];
  if (!l) throw new Error(`no ${loc}`);
  l.controller = holder;
}

export const crisisState = (mutate?: (d: GameState) => void): GameState =>
  produce(start, (d) => {
    d.turn = CRISIS_SEASON;
    hold(d, 'loc_olympia', 'fac_julii');
    hold(d, 'loc_cydonia', 'fac_julii');
    hold(d, 'loc_elysium', 'fac_augustus');
    const lykos = d.world.locations.loc_lykos;
    if (lykos) lykos.unrest = 100;
    d.world.ledger = { quota: 100, produced: 50, shipped: 35, shortfall: 65 };
    d.chronicle = [
      ev(1, 122, 'war_declared', ['fac_augustus', 'fac_rim', 'loc_rim']),
      ev(2, 123, 'revolt', ['loc_lykos', 'fac_augustus', 'fac_sons']),
      ev(3, 124, 'battle', ['fac_sons', 'fac_augustus', 'loc_lykos', 'fac_rim', 'loc_rim'], [1, 2]),
    ];
    const conflict = { defenderLossStreak: 1 };
    d.world.conflicts = [
      {
        ...conflict,
        id: 'cfl_122_fac_augustus',
        kind: 'war',
        attacker: 'fac_augustus',
        defender: 'fac_rim',
        target: 'loc_rim',
        startedTurn: 122,
        origin: 'we_00001',
      },
      {
        ...conflict,
        id: 'cfl_123_loc_lykos',
        kind: 'revolt',
        attacker: 'fac_sons',
        defender: 'fac_augustus',
        target: 'loc_lykos',
        startedTurn: 123,
        origin: 'we_00002',
      },
    ];
    mutate?.(d);
  });

/** The same moment after House Raa has fallen and its seat has passed to the Sovereign. */
export const rimFallenState = (): GameState =>
  crisisState((d) => {
    const rim = d.world.factions.fac_rim;
    if (rim) rim.alive = false;
    hold(d, 'loc_rim', 'fac_sovereign');
    d.world.conflicts = d.world.conflicts.filter((c) => c.kind === 'revolt');
    d.chronicle.push(
      ev(4, 124, 'house_fall', ['fac_rim']),
      ev(5, 124, 'control_change', ['fac_sovereign', 'fac_rim', 'loc_rim'], [4], { tags: ['escheat'] }),
    );
  });

/** A store whose cursor stands on `state` at CRISIS_SEASON; every earlier season shows the opening world. */
export function storeAt(state: GameState): WorldStore {
  const store = createWorldStore({ content: canonContent, seed: 42, maxSeasons: CRISIS_SEASON });
  store.setState({ history: [...Array.from({ length: CRISIS_SEASON }, () => start), state], cursor: CRISIS_SEASON });
  return store;
}
