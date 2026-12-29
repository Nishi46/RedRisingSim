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
  ROUTE_TOLL_SHARE,
  SEASONS_PER_YEAR,
  SHIPPING_HUB,
  SOVEREIGN_TITHE,
  UNREST_OUTPUT_DIVISOR,
  UPKEEP_PER_MILITARY,
  WEALTH_PER_HE3,
} from '../constants';
import type { EventId, FacId, GameState, Location, World } from '../types';
import { clamp, clampMeter, getLocation, livingFactions, militaryOf, sortedIds } from './helpers';
import { passThrough, routeShare, updateRoutes } from './routes';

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

  // 2. Trade routes: each mine's He-3 travels the lanes to the hub (a mine with no lane path ships as before), then
  //    the hub's disruption cuts every shipment, then 9. disruption decays.
  const plans = updateRoutes(
    draft,
    mines.map((l) => l.id),
  );
  const routed = mines.some((l) => plans[l.id]);
  const disruption = clamp(world.disruption[SHIPPING_HUB] ?? 0, 0, 1);
  const shipments = output.map(({ loc, produced: p }) => {
    const plan = plans[loc.id];
    const arrived = p * (plan ? routeShare(plan.status) : 1);
    return {
      loc,
      arrived,
      shipped: arrived * (1 - disruption),
      via: plan && plan.status !== 'cut' ? passThrough(plan.path) : [],
    };
  });
  const arrivedTotal = shipments.reduce((sum, s) => sum + s.arrived, 0);
  const shipped = shipments.reduce((sum, s) => sum + s.shipped, 0);
  decayDisruption(world);

  // 3. Shortfall.
  const shortfall = Math.max(0, quota - shipped);

  // 4. Income: the tithe to the Sovereign; each place a shipment passed through takes a toll out of the mine holder's
  //    part, and the mine's controller keeps the rest; plus base income.
  let tolls = 0;
  for (const { loc, shipped: s, via } of shipments) {
    const value = s * WEALTH_PER_HE3;
    const tithe = sovereign ? value * SOVEREIGN_TITHE : 0;
    if (sovereign) sovereign.wealth += tithe;
    let kept = value - tithe;
    for (const place of via) {
      const holder = world.factions[getLocation(world, place).controller];
      const toll = value * ROUTE_TOLL_SHARE;
      kept -= toll;
      tolls += toll;
      if (holder?.alive) holder.wealth += toll;
    }
    const controller = world.factions[loc.controller];
    if (controller?.alive) controller.wealth += kept;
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
      // Act 4: nobody cracks down for the Sovereign in a mine the rising holds.
      if (world.rising && world.factions[loc.controller]?.kind === 'rebellion') continue;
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
  world.ledger = {
    quota,
    produced,
    shipped,
    shortfall,
    ...(routed ? { lostOnRoute: produced - arrivedTotal, tolls } : {}),
  };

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
