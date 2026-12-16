// Economy (ARCHITECTURE.md §7.1): He-3 production, shipping through Phobos, income, upkeep, the quota and the
// crackdown it triggers when it falls short. Runs first in the tick; uses no randomness.

import { emit, findCause, findCauses } from '../chronicle';
import {
  BASE_INCOME_PER_POWER,
  DESERTION_RATE,
  DISRUPTION_DECAY,
  DISRUPTION_MIN,
  K_CRACKDOWN,
  MERCANTILE_INCOME_MULT,
  QUOTA_GROWTH,
  QUOTA_PATIENCE,
  QUOTA_RELIEF,
  QUOTA_TOLERANCE,
  SEASONS_PER_YEAR,
  SHIPPING_HUB,
  SOVEREIGN_TITHE,
  UNREST_OUTPUT_DIVISOR,
  UPKEEP_PER_MILITARY,
  WEALTH_PER_HE3,
} from '../constants';
import type { EventId, FacId, GameState, Location, World } from '../types';
import { clamp, clampMeter, getLocation, livingFactions, militaryOf, sortedIds } from './helpers';

/** The faction that demands the quota and collects the tithe. */
export const SOVEREIGN_ID: FacId = 'fac_sovereign';

/** He-3 a location produces this season: he3Output × (1 − unrest / UNREST_OUTPUT_DIVISOR), never below 0. */
export function locationOutput(loc: Pick<Location, 'he3Output' | 'unrest'>): number {
  if (loc.he3Output <= 0) return 0;
  return Math.max(0, loc.he3Output * (1 - loc.unrest / UNREST_OUTPUT_DIVISOR));
}

/** Mining locations (he3Output > 0), sorted by id. */
export function miningLocations(world: World): Location[] {
  return sortedIds(world.locations)
    .map((id) => getLocation(world, id))
    .filter((l) => l.he3Output > 0);
}

/** For chronicle text: at most one decimal place. */
const fmt = (n: number): string => String(Math.round(n * 10) / 10);

function livingSovereign(world: World) {
  const s = world.factions[SOVEREIGN_ID];
  return s?.alive ? s : null;
}

export function economyTick(draft: GameState): void {
  const world = draft.world;
  const sovereign = livingSovereign(world);
  const quota = world.quota;

  // 1. Production.
  const mines = miningLocations(world);
  const output = mines.map((loc) => ({ loc, produced: locationOutput(loc) }));
  const produced = output.reduce((sum, o) => sum + o.produced, 0);

  // 2. Shipping through the hub, then 9. disruption decays.
  const disruption = clamp(world.disruption[SHIPPING_HUB] ?? 0, 0, 1);
  const shipped = produced * (1 - disruption);
  decayDisruption(world);

  // 3. Shortfall.
  const shortfall = Math.max(0, quota - shipped);

  // 4. Income: the tithe to the Sovereign, the rest to producing controllers by share of production; plus base income.
  const value = shipped * WEALTH_PER_HE3;
  const tithe = sovereign ? value * SOVEREIGN_TITHE : 0;
  if (sovereign) sovereign.wealth += tithe;
  if (produced > 0) {
    for (const { loc, produced: p } of output) {
      const controller = world.factions[loc.controller];
      if (controller?.alive) controller.wealth += (value - tithe) * (p / produced);
    }
  }
  for (const f of livingFactions(world)) {
    if (f.kind === 'rebellion') continue;
    const mult = f.temperament === 'mercantile' ? MERCANTILE_INCOME_MULT : 1;
    f.wealth += f.power * BASE_INCOME_PER_POWER * mult;
  }

  // 5. Upkeep. A faction that can't pay is left with nothing and part of its reserve deserts (kept as a float).
  for (const f of livingFactions(world)) {
    const upkeep = militaryOf(world, f.id) * UPKEEP_PER_MILITARY;
    if (f.wealth >= upkeep) {
      f.wealth -= upkeep;
    } else {
      f.wealth = 0;
      f.reserve = Math.max(0, f.reserve * (1 - DESERTION_RATE));
    }
  }

  const missed = shortfall > quota * QUOTA_TOLERANCE;
  let shortfallId: EventId | null = null;

  // 6. Shortfall (beyond a near miss) → crackdown at every mining location (the Sovereign's demand; no Sovereign, no demand).
  if (sovereign && missed) {
    const causes: (EventId | null)[] = [
      ...findCauses(draft, SHIPPING_HUB, ['sabotage', 'battle']),
      findCause(draft, sovereign.id, 'quota_raised'),
      ...mines.flatMap((loc) => findCauses(draft, loc.id, ['riot', 'revolt'])),
    ];
    shortfallId = emit(draft, {
      type: 'quota_shortfall',
      text: `${sovereign.name}'s He-3 quota fell short by ${fmt(shortfall)}: ${fmt(shipped)} shipped of ${fmt(quota)} demanded.`,
      refs: [sovereign.id, ...mines.flatMap((loc) => [loc.id, loc.controller])],
      causes,
    });
    for (const loc of mines) {
      const from = loc.oppression;
      loc.oppression = clampMeter(from + shortfall * K_CRACKDOWN);
      const controllerName = world.factions[loc.controller]?.name ?? 'its masters';
      emit(draft, {
        type: 'crackdown',
        text: `${controllerName} tightened its grip on ${loc.name} after the quota fell short.`,
        refs: [loc.id, loc.controller],
        causes: [shortfallId],
        deltas: [{ entity: loc.id, field: 'oppression', from, to: loc.oppression }],
      });
    }
  }

  // 7. Ledger for this season, judged against the quota in force at the start of the season.
  world.ledger = { quota, produced, shipped, shortfall };

  // 8. The yearly reckoning, after the shortfall check: the new quota applies from next season. The Sovereign asks for
  //    more only in a year her demand was met, and gives way only after QUOTA_PATIENCE bad years: pressure builds, then breaks.
  if (!sovereign || draft.turn === 0 || draft.turn % SEASONS_PER_YEAR !== 0) return;
  world.yearsShort = missed ? world.yearsShort + 1 : 0;
  if (world.yearsShort >= QUOTA_PATIENCE) {
    world.yearsShort = 0;
    const from = world.quota;
    world.quota = from * (1 - QUOTA_RELIEF);
    emit(draft, {
      type: 'quota_lowered',
      text: `${sovereign.name} lowered the He-3 quota to ${fmt(world.quota)}: the mines could give no more.`,
      refs: [sovereign.id],
      causes: [shortfallId],
      deltas: [{ entity: sovereign.id, field: 'quota', from, to: world.quota }],
    });
  } else if (shortfall === 0) {
    const from = world.quota;
    world.quota = from * (1 + QUOTA_GROWTH);
    emit(draft, {
      type: 'quota_raised',
      text: `${sovereign.name} raised the He-3 quota to ${fmt(world.quota)}. The screw keeps turning.`,
      refs: [sovereign.id],
      deltas: [{ entity: sovereign.id, field: 'quota', from, to: world.quota }],
    });
  }
}

function decayDisruption(world: World): void {
  const kept: World['disruption'] = {};
  for (const id of sortedIds(world.disruption)) {
    const next = (world.disruption[id] ?? 0) * DISRUPTION_DECAY;
    if (next >= DISRUPTION_MIN) kept[id] = next;
  }
  world.disruption = kept;
}
