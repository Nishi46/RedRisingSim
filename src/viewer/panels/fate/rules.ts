// The Hand of Fate's pure rules: what each intervention reads as, and whether the engine would accept it. The checks
// mirror src/sim/interventions.ts, so the form says why before the engine records a 'rejected' intervention.

import { TEMPERAMENTS, type GameState, type Intervention } from '../../../sim';
import { nameOf } from '../../selectors';

const METER_MAX = 100;

/** A readable outcome sentence with names, not ids: "Nero au Augustus struck dead". */
export function describeIntervention(state: GameState, action: Intervention): string {
  switch (action.kind) {
    case 'setQuota':
      return `He-3 quota set to ${String(action.quota)}`;
    case 'killNpc':
      return `${nameOf(state, action.npc)} struck dead`;
    case 'forceWar':
      return `${nameOf(state, action.attacker)} driven to war on ${nameOf(state, action.defender)} over ${nameOf(state, action.target)}`;
    case 'setTemperament':
      return `${nameOf(state, action.faction)} turned ${action.temperament}`;
    case 'setOppression':
      return `Oppression at ${nameOf(state, action.location)} set to ${String(action.oppression)}`;
  }
}

/**
 * The season field: a whole number from 0 to maxSeasons − 1. An intervention at maxSeasons would never apply, because
 * the store stops computing there. In a played game (`played`) the player's own seasons can't be changed.
 */
export function validateSeason(
  raw: string,
  maxSeasons: number,
  played?: { lastTurn: number; season: string } | null,
): { turn: number } | { error: string } {
  const last = maxSeasons - 1;
  const turn = /^\d+$/.test(raw.trim()) ? Number(raw.trim()) : Number.NaN;
  if (!Number.isInteger(turn) || turn > last) return { error: `Choose a season from 0 to ${String(last)}.` };
  if (played && turn < played.lastTurn) {
    return { error: `Your game runs to ${played.season}. Choose a season from ${String(played.lastTurn)} on.` };
  }
  return { turn };
}

/** Why the engine would reject this action against `state` (the season it applies to), or null if it is valid. */
export function validateIntervention(state: GameState, action: Intervention): string | null {
  const { factions, locations, conflicts } = state.world;
  switch (action.kind) {
    case 'setQuota':
      return Number.isFinite(action.quota) && action.quota >= 0 ? null : 'The quota must be a number of 0 or more.';
    case 'killNpc': {
      const npc = state.npcs[action.npc];
      if (!npc) return 'Choose a person.';
      return npc.alive ? null : `${npc.name} is already dead by then.`;
    }
    case 'forceWar': {
      const attacker = factions[action.attacker];
      const defender = factions[action.defender];
      const target = locations[action.target];
      if (!attacker?.alive) return 'Choose a living attacker.';
      if (!defender?.alive) return 'Choose a living defender.';
      if (attacker.id === defender.id) return `${attacker.name} cannot make war on itself.`;
      if (!target) return 'Choose a target place.';
      if (target.controller !== defender.id) return `${defender.name} does not hold ${target.name}.`;
      const fighting = conflicts.some(
        (c) =>
          (c.attacker === attacker.id && c.defender === defender.id) ||
          (c.attacker === defender.id && c.defender === attacker.id),
      );
      return fighting ? `${attacker.name} and ${defender.name} are already in conflict.` : null;
    }
    case 'setTemperament': {
      const faction = factions[action.faction];
      if (!faction?.alive) return 'Choose a house.';
      if (!(TEMPERAMENTS as readonly string[]).includes(action.temperament)) return 'Choose a temperament.';
      return faction.temperament === action.temperament ? `${faction.name} is already ${action.temperament}.` : null;
    }
    case 'setOppression': {
      if (!locations[action.location]) return 'Choose a place.';
      const v = action.oppression;
      return Number.isInteger(v) && v >= 0 && v <= METER_MAX
        ? null
        : `Oppression must be a whole number from 0 to ${String(METER_MAX)}.`;
    }
  }
}

export interface Option {
  value: string;
  label: string;
}

export interface OptionGroup {
  label: string;
  options: Option[];
}

const byLabel = (a: { label: string }, b: { label: string }) => a.label.localeCompare(b.label);

function grouped(items: { group: string; value: string; label: string }[]): OptionGroup[] {
  const groups = new Map<string, Option[]>();
  for (const { group, value, label } of items) {
    const list = groups.get(group) ?? [];
    list.push({ value, label });
    groups.set(group, list);
  }
  return [...groups].map(([label, options]) => ({ label, options: options.sort(byLabel) })).sort(byLabel);
}

/** Living people, grouped by house (or "No house"), names sorted. */
export function personOptions(state: GameState): OptionGroup[] {
  return grouped(
    Object.values(state.npcs)
      .filter((n) => n.alive)
      .map((n) => ({ group: n.faction ? nameOf(state, n.faction) : 'No house', value: n.id, label: n.name })),
  );
}

/** Living factions, names sorted. */
export function factionOptions(state: GameState): Option[] {
  return Object.values(state.world.factions)
    .filter((f) => f.alive)
    .map((f) => ({ value: f.id, label: f.name }))
    .sort(byLabel);
}

/** Places grouped by the house that holds them, names sorted. */
export function placeOptions(state: GameState): OptionGroup[] {
  return grouped(
    Object.values(state.world.locations).map((l) => ({
      group: `Held by ${nameOf(state, l.controller)}`,
      value: l.id,
      label: l.name,
    })),
  );
}
