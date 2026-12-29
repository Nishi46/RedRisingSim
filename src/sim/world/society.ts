// Society (ARCHITECTURE.md §7.2): quota pressure and atrocities raise unrest, oppression suppresses it but builds
// hidden resentment, and resentment sets unrest's floor. Riots and revolts fire on thresholds; a revolt opens a
// Conflict that the war system fights out. Runs right after economy, so the ledger and this season's crackdowns
// are already in place.

import { emit, findCauses } from '../chronicle';
import {
  CAUSE_WINDOW,
  K_ATROCITY,
  K_QUOTA,
  K_RESENT,
  K_SUPPRESS,
  LOW_COLORS,
  OPPRESSION_DRIFT,
  OPPRESSION_POLICY,
  RESENT_FLOOR_RATIO,
  REVOLT_SONS_RATIO,
  REVOLT_UNREST,
  RISING_CALM,
  RISING_OPPRESSION,
  RIOT_UNREST,
  SONS_POWER_DIVISOR,
  SONS_POWER_DRIFT,
} from '../constants';
import type { ConflictId, EventId, FacId, GameState, LocId, Location, World } from '../types';
import { clampMeter, getFaction, getLocation, sortedIds, totalPopulation } from './helpers';

const SONS: FacId = 'fac_sons';

/** shortfall ÷ quota at mining locations, else 0. */
export function quotaPressure(world: World, location: Location): number {
  if (location.he3Output <= 0 || world.ledger.quota <= 0) return 0;
  return world.ledger.shortfall / world.ledger.quota;
}

/** Crackdown events this turn whose refs include the location (scans the chronicle tail). */
export function atrocitiesThisTurn(state: Pick<GameState, 'chronicle' | 'turn'>, location: LocId): number {
  let n = 0;
  for (let i = state.chronicle.length - 1; i >= 0; i--) {
    const e = state.chronicle[i];
    if (!e || e.turn !== state.turn) break;
    if (e.type === 'crackdown' && e.refs.includes(location)) n += 1;
  }
  return n;
}

/** Every crackdown at the location within CAUSE_WINDOW seasons, oldest first: the "crackdown ×N" of a revolt. */
export function recentCrackdowns(state: Pick<GameState, 'chronicle' | 'turn'>, location: LocId): EventId[] {
  const out: EventId[] = [];
  for (let i = state.chronicle.length - 1; i >= 0; i--) {
    const e = state.chronicle[i];
    if (!e || state.turn - e.turn > CAUSE_WINDOW) break;
    if (e.type === 'crackdown' && e.refs.includes(location)) out.push(e.id);
  }
  return out.reverse();
}

/** Share of a location's people who are lowColors (0 for an empty location). */
export function lowColorShare(location: Location): number {
  const total = totalPopulation(location);
  if (total <= 0) return 0;
  const low = LOW_COLORS.reduce((sum, c) => sum + (location.population[c] ?? 0), 0);
  return low / total;
}

function sonsCanRevolt(world: World, controller: FacId): boolean {
  const sons = world.factions[SONS];
  return sons !== undefined && sons.alive && controller !== SONS;
}

function updateLocation(draft: GameState, id: LocId): void {
  const world = draft.world;
  const loc = getLocation(world, id);
  const controller = getFaction(world, loc.controller);
  const unrestBefore = loc.unrest;

  // Act 4: a place the rising holds answers to no quota and no master, so its anger ebbs.
  const freed = world.rising !== undefined && controller.kind === 'rebellion';

  // 1–3. unrest from quota pressure and atrocities, suppressed by oppression
  const atrocities = atrocitiesThisTurn(draft, id);
  const pressure = freed ? -RISING_CALM : K_QUOTA * quotaPressure(world, loc);
  let unrest = loc.unrest + pressure + K_ATROCITY * atrocities - K_SUPPRESS * loc.oppression;

  // 4. resentment follows oppression, a generation behind. K_HEAL × concessions goes here once concessions exist.
  const resentment = clampMeter(loc.resentment + K_RESENT * (loc.oppression - loc.resentment));

  // 5. the floor
  unrest = clampMeter(Math.max(unrest, resentment * RESENT_FLOOR_RATIO));
  loc.unrest = unrest;
  loc.resentment = resentment;

  // 6. oppression drifts toward the controller's policy; the rebellion runs no policy until its rising
  if (freed || controller.kind !== 'rebellion') {
    const policy = freed ? RISING_OPPRESSION : OPPRESSION_POLICY[controller.temperament];
    loc.oppression = clampMeter(loc.oppression + OPPRESSION_DRIFT * (policy - loc.oppression));
  }

  // 7. riot on the crossing
  if (!freed && unrestBefore <= RIOT_UNREST && unrest > RIOT_UNREST) {
    emit(draft, {
      type: 'riot',
      text: `Riots broke out in ${loc.name} against ${controller.name}.`,
      refs: [id, controller.id],
      causes: findCauses(draft, id, ['crackdown', 'quota_shortfall', 'recruit', 'lie_revealed']),
      deltas: [{ entity: id, field: 'unrest', from: unrestBefore, to: unrest }],
    });
  }

  // 8. revolt
  const cells = world.sonsCells[id] ?? 0;
  const alreadyContested = world.conflicts.some((c) => c.target === id);
  if (
    unrest > REVOLT_UNREST &&
    cells > loc.garrison * REVOLT_SONS_RATIO &&
    !alreadyContested &&
    sonsCanRevolt(world, controller.id)
  ) {
    const sons = getFaction(world, SONS);
    const origin = emit(draft, {
      type: 'revolt',
      text: `${loc.name} rose in revolt; ${sons.name} took up arms against ${controller.name}.`,
      refs: [id, controller.id, SONS],
      causes: [
        ...recentCrackdowns(draft, id),
        ...findCauses(draft, id, ['quota_shortfall', 'riot', 'recruit', 'lie_revealed']),
      ],
      deltas: [{ entity: id, field: 'unrest', from: unrestBefore, to: unrest }],
    });
    const conflictId: ConflictId = `cfl_${String(draft.turn)}_${id}`;
    world.conflicts.push({
      id: conflictId,
      kind: 'revolt',
      attacker: SONS,
      defender: controller.id,
      target: id,
      startedTurn: draft.turn,
      defenderLossStreak: 0,
      origin,
    });
  }
}

/** Sons power drifts toward Σ resentment × lowColor share ÷ SONS_POWER_DIVISOR, capped at 100. */
function driftSonsPower(world: World): void {
  const sons = world.factions[SONS];
  if (!sons?.alive) return;
  const pressure = sortedIds(world.locations).reduce((sum, id) => {
    const l = getLocation(world, id);
    return sum + l.resentment * lowColorShare(l);
  }, 0);
  const target = Math.min(100, pressure / SONS_POWER_DIVISOR);
  sons.power = clampMeter(sons.power + SONS_POWER_DRIFT * (target - sons.power));
}

export function societyTick(draft: GameState): void {
  for (const id of sortedIds(draft.world.locations)) updateLocation(draft, id);
  driftSonsPower(draft.world);
}
