// War (ARCHITECTURE.md §7.4). Conflicts are opened elsewhere (faction AI declares wars, society starts revolts); this
// system fights one battle per active conflict per season, moves locations between controllers, makes peace when a
// war drags on, and lets landless, broken houses fall.

import { emit, findCause, findCauses } from '../chronicle';
import {
  BATTLE_DISRUPTION,
  BATTLE_NPC_DEATH,
  BATTLE_POPULATION_LOSS,
  BATTLE_ROLL_MAX,
  BATTLE_ROLL_MIN,
  BATTLE_UNREST,
  CAMPAIGN_MAX_STEPS,
  CAMPAIGN_MILITARY_RATIO,
  CAMPAIGN_RESERVE_MIN,
  CAPTURE_STREAK,
  COMMIT_FRACTION,
  FALL_MILITARY,
  GARRISON_FLOOR,
  LOSER_LOSS_RATE,
  REINFORCE_PER_SEASON,
  REVOLT_EXHAUSTION,
  REVOLT_MILITIA,
  RISING_BREAK_OFF_ODDS,
  RISING_GARRISON_FLOOR,
  RISING_REINFORCE_PER_SEASON,
  SUCCESSION_MIN_AGE,
  PEACE_RELATION_GAIN,
  TEMPERAMENT_BATTLE_BONUS,
  WAR_WEARINESS,
  WINNER_LOSS_RATE,
} from '../constants';
import { rngFor } from '../rng';
import type {
  Color,
  Conflict,
  ConflictId,
  Delta,
  EventId,
  FacId,
  Faction,
  GameState,
  Location,
  Temperament,
} from '../types';
import { canonShield } from './canon';
import { fallHouse } from './fall';
import {
  adjustRelation,
  clamp,
  clampMeter,
  controlledLocations,
  getFaction,
  getLocation,
  livingFactions,
  midSentence,
  militaryOf,
  npcsAt,
} from './helpers';
import { neighbours } from './lanes';
import { commandSway, heldPlaces, inTheatre, isRisingWar, levyFighters } from './rising';
import { supplyFactor } from './supply';

export function battleStrength(committed: number, temperament: Temperament, roll: number): number {
  return committed * (1 + TEMPERAMENT_BATTLE_BONUS[temperament]) * roll;
}

/** "House Bellona" → "House Bellona's"; "The Sons of Ares" → "The Sons of Ares'". */
const possessive = (name: string): string => `${name}${name.endsWith('s') ? "'" : "'s"}`;

export function warTick(draft: GameState): void {
  const world = draft.world;
  const ended = new Set<ConflictId>();
  const sorted = [...world.conflicts].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

  for (const conflict of sorted) {
    if (resolveConflict(draft, conflict)) ended.add(conflict.id);
  }
  world.conflicts = world.conflicts.filter((c) => !ended.has(c.id));

  levyFighters(draft);
  reinforce(draft);
  fallBrokenHouses(draft);
}

/**
 * Houses and the throne top thin garrisons back up from their reserve, a little each season, where no fighting is
 * going on. Without this a garrison broken by one rising stays empty forever and the next rising is a walkover.
 * While Act 4's rising is on the Sons do the same for the places they hold, the thinnest garrison first.
 */
function reinforce(draft: GameState): void {
  const world = draft.world;
  const contested = new Set(world.conflicts.map((c) => c.target));
  for (const faction of livingFactions(world)) {
    const rebels = faction.kind === 'rebellion';
    if (rebels && !world.rising) continue;
    const floor = rebels ? RISING_GARRISON_FLOOR : GARRISON_FLOOR;
    const most = rebels ? RISING_REINFORCE_PER_SEASON : REINFORCE_PER_SEASON;
    const places = rebels
      ? heldPlaces(world).map((id) => getLocation(world, id))
      : controlledLocations(world, faction.id);
    for (const loc of places) {
      if (contested.has(loc.id) || loc.garrison >= floor) continue;
      const sent = Math.min(most, floor - loc.garrison, faction.reserve);
      loc.garrison += sent;
      faction.reserve -= sent;
    }
  }
}

/** Fights this season's battle for one conflict. Returns true if the conflict is over. */
function resolveConflict(draft: GameState, conflict: Conflict): boolean {
  const world = draft.world;
  const attacker = getFaction(world, conflict.attacker);
  const defender = getFaction(world, conflict.defender);
  const target = getLocation(world, conflict.target);

  // 1. A side is gone, or the defender lost the target some other way.
  if (!attacker.alive || !defender.alive) return true;
  if (target.controller !== defender.id) {
    emit(draft, {
      type: 'peace',
      text: `The fighting over ${target.name} ended, for ${midSentence(defender.name)} no longer held it.`,
      refs: [attacker.id, defender.id, target.id],
      causes: [conflict.origin],
    });
    return true;
  }

  // 2. Forces. A rising is local and sudden: the house relieves the garrison from its reserve only if that reserve is
  //    not already away fighting another war, which is how a war elsewhere lets a revolt succeed.
  const revolt = conflict.kind === 'revolt';
  const cellsBefore = world.sonsCells[target.id] ?? 0;
  const distraction = revolt ? otherWar(world.conflicts, conflict, defender.id) : undefined;
  const attackerCommitted = revolt ? cellsBefore : COMMIT_FRACTION * attacker.reserve;
  const defenderCommitted = target.garrison + (distraction ? 0 : COMMIT_FRACTION * defender.reserve);

  // 3. Strength. The player's command sways the rising's war. A war army far from its own land fights short of supply; a rising is fought where its cells live.
  const rng = rngFor(draft, 'war', conflict.id);
  const supply = revolt ? 1 : supplyFactor(world, attacker.id, target.id);
  const attackerStrength =
    supply *
    commandSway(draft, conflict, attacker.id) *
    battleStrength(attackerCommitted, attacker.temperament, rng.range(BATTLE_ROLL_MIN, BATTLE_ROLL_MAX));
  const defenderStrength =
    commandSway(draft, conflict, defender.id) *
    battleStrength(defenderCommitted, defender.temperament, rng.range(BATTLE_ROLL_MIN, BATTLE_ROLL_MAX));
  // Ties go to the defender: holding ground is the default.
  const attackerWon = attackerStrength > defenderStrength;

  // 4. Losses.
  const attackerLoss = attackerCommitted * (attackerWon ? WINNER_LOSS_RATE : LOSER_LOSS_RATE);
  const defenderLoss = defenderCommitted * (attackerWon ? LOSER_LOSS_RATE : WINNER_LOSS_RATE);
  const deltas: Delta[] = [];
  const garrisonBefore = target.garrison;
  const defReserveBefore = defender.reserve;
  const fromGarrison = Math.min(target.garrison, defenderLoss);
  target.garrison = Math.max(0, target.garrison - fromGarrison);
  defender.reserve = Math.max(0, defender.reserve - (defenderLoss - fromGarrison));
  deltas.push({ entity: target.id, field: 'garrison', from: garrisonBefore, to: target.garrison });
  deltas.push({ entity: defender.id, field: 'reserve', from: defReserveBefore, to: defender.reserve });
  if (revolt) {
    world.sonsCells[target.id] = Math.max(0, cellsBefore - attackerLoss);
    deltas.push({ entity: target.id, field: 'sonsCells', from: cellsBefore, to: world.sonsCells[target.id] ?? 0 });
  } else {
    const before = attacker.reserve;
    attacker.reserve = Math.max(0, attacker.reserve - attackerLoss);
    deltas.push({ entity: attacker.id, field: 'reserve', from: before, to: attacker.reserve });
  }

  // 6. Side effects at the target (recorded on the battle).
  const unrestBefore = target.unrest;
  target.unrest = clampMeter(target.unrest + BATTLE_UNREST);
  deltas.push({ entity: target.id, field: 'unrest', from: unrestBefore, to: target.unrest });
  for (const color of Object.keys(target.population).sort() as Color[]) {
    const n = target.population[color] ?? 0;
    target.population[color] = Math.max(0, n * (1 - BATTLE_POPULATION_LOSS));
  }
  const disruptionBefore = world.disruption[target.id] ?? 0;
  world.disruption[target.id] = clamp(disruptionBefore + BATTLE_DISRUPTION, 0, 1);
  deltas.push({ entity: target.id, field: 'disruption', from: disruptionBefore, to: world.disruption[target.id] ?? 0 });

  // 5. The battle event.
  const winner = attackerWon ? attacker : defender;
  const loser = attackerWon ? defender : attacker;
  const text = revolt
    ? attackerWon
      ? `The Sons of Ares rose at ${target.name} and broke ${possessive(midSentence(defender.name))} garrison.`
      : `${possessive(defender.name)} garrison crushed a rising of the Sons of Ares at ${target.name}.`
    : `${possessive(winner.name)} forces ${attackerWon ? 'broke' : 'threw back'} ${midSentence(loser.name)} at ${target.name}.`;
  const battleId = emit(draft, {
    type: 'battle',
    text,
    refs: [attacker.id, defender.id, target.id],
    causes: [conflict.origin, conflict.campaign?.advance, findCause(draft, target.id, 'battle'), distraction?.origin],
    deltas,
    tags: [
      conflict.kind,
      attackerWon ? 'attacker_won' : 'defender_won',
      ...(distraction ? ['defender_distracted'] : []),
      ...(supply < 1 ? ['overstretched'] : []),
    ],
  });

  for (const npc of npcsAt(draft, target.id)) {
    if (npc.age < SUCCESSION_MIN_AGE) continue; // children are kept out of the fighting
    if (!rngFor(draft, 'war', `${conflict.id}:${npc.id}`).chance(BATTLE_NPC_DEATH * canonShield(draft, npc.id)))
      continue;
    npc.alive = false;
    emit(draft, {
      type: 'npc_death',
      text: `${npc.name} fell in the fighting at ${target.name}.`,
      refs: npc.faction ? [npc.id, npc.faction, target.id] : [npc.id, target.id],
      causes: [battleId],
      tags: ['battle'],
    });
  }

  // 7. Streak and capture.
  conflict.defenderLossStreak = attackerWon ? conflict.defenderLossStreak + 1 : 0;
  if (conflict.defenderLossStreak >= CAPTURE_STREAK) {
    const changeId = capture(draft, conflict, attacker, battleId, attackerCommitted - attackerLoss);
    return !(conflict.kind === 'war' && marchOn(draft, conflict, attacker, defender, changeId));
  }

  // 8a. A war of Act 4's rising never wearies: it goes on until the place falls or the attack is hopeless.
  if (isRisingWar(world, conflict)) {
    if (attackerWon || attackerCommitted >= RISING_BREAK_OFF_ODDS * defenderCommitted) return false;
    emit(draft, {
      type: 'peace',
      text: `Too weak to go on, ${midSentence(attacker.name)} broke off the attack on ${target.name}.`,
      refs: [attacker.id, defender.id, target.id],
      causes: [battleId, conflict.origin],
      tags: ['rising', 'broken_off'],
    });
    return true;
  }

  // 8. War weariness (revolts burn out the same way, and leave the town spent: unrest falls, the surviving cells
  //    scatter, but resentment remains, so the town can rise again later, just not at once).
  if (draft.turn - (conflict.campaign?.since ?? conflict.startedTurn) > WAR_WEARINESS) {
    const spent: Delta[] = [];
    if (revolt) {
      const unrest = target.unrest;
      target.unrest = clampMeter(unrest - REVOLT_EXHAUSTION);
      const cells = world.sonsCells[target.id] ?? 0;
      world.sonsCells[target.id] = 0;
      spent.push(
        { entity: target.id, field: 'unrest', from: unrest, to: target.unrest },
        { entity: target.id, field: 'sonsCells', from: cells, to: 0 },
      );
    } else {
      adjustRelation(world, attacker.id, defender.id, PEACE_RELATION_GAIN);
    }
    emit(draft, {
      type: 'peace',
      text: revolt
        ? `The rising at ${target.name} burned itself out.`
        : `Exhausted, ${midSentence(attacker.name)} made peace with ${midSentence(defender.name)} over ${target.name}.`,
      refs: [attacker.id, defender.id, target.id],
      causes: [conflict.origin, conflict.campaign?.advance],
      deltas: spent,
    });
    return true;
  }
  return false;
}

/** Another war the faction is fighting, as attacker or defender, besides this conflict. */
function otherWar(conflicts: readonly Conflict[], self: Conflict, faction: FacId): Conflict | undefined {
  return conflicts.find(
    (c) => c.id !== self.id && c.kind === 'war' && (c.attacker === faction || c.defender === faction),
  );
}

function capture(
  draft: GameState,
  conflict: Conflict,
  attacker: Faction,
  battleId: EventId,
  survivors: number,
): EventId {
  const world = draft.world;
  const target = getLocation(world, conflict.target);
  const defender = getFaction(world, conflict.defender);
  const moved = Math.max(0, survivors);
  const garrison = moved + (conflict.kind === 'revolt' ? REVOLT_MILITIA : 0);
  const deltas: Delta[] = [{ entity: target.id, field: 'garrison', from: target.garrison, to: garrison }];
  if (conflict.kind === 'revolt') {
    const cells = world.sonsCells[target.id] ?? 0;
    world.sonsCells[target.id] = Math.max(0, cells - moved);
    deltas.push({ entity: target.id, field: 'sonsCells', from: cells, to: world.sonsCells[target.id] ?? 0 });
  } else {
    const before = attacker.reserve;
    attacker.reserve = Math.max(0, attacker.reserve - moved);
    deltas.push({ entity: attacker.id, field: 'reserve', from: before, to: attacker.reserve });
  }
  target.controller = attacker.id;
  target.garrison = garrison;
  return emit(draft, {
    type: 'control_change',
    text: `${attacker.name} seized ${target.name} from ${midSentence(defender.name)}.`,
    refs: [attacker.id, defender.id, target.id],
    causes: [battleId, conflict.origin],
    deltas,
  });
}

/**
 * A war that has just taken its target marches on, as the same conflict, to the defender's weakest place one lane from
 * it (ties by id; not one another conflict is fighting over), if the attacker still has the reserve and the edge for it
 * and the campaign is under its cap. Returns true if it marched on; false ends the war, as a capture always did.
 */
function marchOn(
  draft: GameState,
  conflict: Conflict,
  attacker: Faction,
  defender: Faction,
  changeId: EventId,
): boolean {
  const world = draft.world;
  const taken = [...(conflict.campaign?.taken ?? []), conflict.target];
  if (taken.length > CAMPAIGN_MAX_STEPS) return false;
  if (attacker.reserve < CAMPAIGN_RESERVE_MIN) return false;
  if (militaryOf(world, attacker.id) < CAMPAIGN_MILITARY_RATIO * Math.max(1, militaryOf(world, defender.id))) {
    return false;
  }
  const contested = new Set(world.conflicts.map((c) => c.target));
  let next: Location | undefined;
  for (const id of neighbours(world, conflict.target)) {
    const l = getLocation(world, id);
    if (l.controller !== defender.id || contested.has(id)) continue;
    if (attacker.kind === 'rebellion' && !inTheatre(id)) continue; // the Sons' war stays on Mars
    if (!next || l.garrison < next.garrison) next = l;
  }
  if (!next) return false;

  const from = getLocation(world, conflict.target);
  const advance = emit(draft, {
    type: 'campaign_advance',
    text: `${attacker.name} marched on from ${from.name} against ${possessive(midSentence(defender.name))} ${next.name}.`,
    refs: [attacker.id, defender.id, from.id, next.id],
    causes: [changeId, conflict.origin],
    tags: [`step_${String(taken.length)}`],
  });
  conflict.target = next.id;
  conflict.defenderLossStreak = 0;
  conflict.campaign = { taken, since: draft.turn, advance };
  return true;
}

/** 9. Houses with no land and almost no army fall. The throne and the Sons never fall this way. */
function fallBrokenHouses(draft: GameState): void {
  const world = draft.world;
  for (const faction of livingFactions(world)) {
    if (faction.kind !== 'house') continue;
    if (controlledLocations(world, faction.id).length > 0) continue;
    if (militaryOf(world, faction.id) >= FALL_MILITARY) continue;
    fallHouse(draft, faction.id, {
      text: `${faction.name} fell, landless and broken.`,
      causes: findCauses(draft, faction.id, ['control_change', 'battle']),
      tags: ['broken'],
    });
  }
}
