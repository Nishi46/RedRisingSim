// Trade routes (ARCHITECTURE.md §7.1, Phase 6 ticket 8.2): each mine ships its He-3 along the lanes to the shipping
// hub. A place on the way can be blocked (a conflict there, the Sons hold it, its holder is at war with the shipper, or
// a blockade); the shipment then goes the long way round and loses a share, and with no way round the route is cut and
// only a smuggled share gets through. Runs inside the economy; uses no randomness.

import { emit, findCause, findCauses } from '../chronicle';
import { ROUTE_DETOUR_LOSS, ROUTE_SMUGGLE_SHARE, SHIPPING_HUB } from '../constants';
import type { Delta, EntityId, EventId, FacId, GameState, LocId, RouteState, RouteStatus, World } from '../types';
import { getLocation, isAtWar } from './helpers';
import { shortestPath } from './lanes';

/** The share of a mine's He-3 that reaches the hub for each route status (before the hub's own disruption). */
export function routeShare(status: RouteStatus): number {
  if (status === 'detour') return 1 - ROUTE_DETOUR_LOSS;
  if (status === 'cut') return ROUTE_SMUGGLE_SHARE;
  return 1;
}

/** Blockades in force (a save from before Phase 6 has none). */
export const blockadesOf = (world: Pick<World, 'blockades'>) => world.blockades ?? [];

/**
 * Why `place` is closed to He-3 shipped by `shipper`, as the things that close it: a conflict fought there, the Sons
 * holding it, its holder at war with the shipper, or the holder's blockade. Empty when it is open.
 */
type Closure =
  | { kind: 'conflict'; origin: EventId; attacker: FacId }
  | { kind: 'rebels'; holder: FacId }
  | { kind: 'war'; holder: FacId; origins: EventId[] }
  | { kind: 'blockade'; holder: FacId; event: EventId };

function closures(world: World, place: LocId, shipper: FacId): Closure[] {
  const out: Closure[] = [];
  const holder = getLocation(world, place).controller;
  for (const c of world.conflicts) {
    if (c.target === place) out.push({ kind: 'conflict', origin: c.origin, attacker: c.attacker });
  }
  if (holder !== shipper) {
    if (world.factions[holder]?.kind === 'rebellion') out.push({ kind: 'rebels', holder });
    if (isAtWar(world, holder, shipper)) {
      const origins = world.conflicts
        .filter(
          (c) =>
            c.kind === 'war' &&
            ((c.attacker === holder && c.defender === shipper) || (c.attacker === shipper && c.defender === holder)),
        )
        .map((c) => c.origin);
      out.push({ kind: 'war', holder, origins });
    }
    for (const b of blockadesOf(world)) {
      if (b.at === place && b.by === holder && b.against === shipper)
        out.push({ kind: 'blockade', holder, event: b.event });
    }
  }
  return out;
}

/** Whether `place` is closed to He-3 shipped by `shipper` this season. */
export function isBlocked(world: World, place: LocId, shipper: FacId): boolean {
  return closures(world, place, shipper).length > 0;
}

export interface RoutePlan {
  /** The usual way, mine to hub, with nothing blocked. */
  usual: LocId[];
  /** The way taken: the usual way, a detour, or (when cut) the usual way. */
  path: LocId[];
  status: RouteStatus;
  /** Blocked places on the usual way, sorted. */
  blocked: LocId[];
}

/** The places a shipment passes through: the path without the mine and the hub. */
export const passThrough = (path: readonly LocId[]): LocId[] => path.slice(1, -1);

/**
 * How `mine`'s He-3 reaches its holder's buyers at the hub now; `closed` is a place to treat as blocked as well (what
 * a blockade there would do). Null when the mine has no lane path to the hub at all (a world without lanes): it ships
 * as before Phase 6.
 */
export function planRoute(world: World, mine: LocId, closed?: LocId): RoutePlan | null {
  if (!world.locations[SHIPPING_HUB] || mine === SHIPPING_HUB) return null;
  const usual = shortestPath(world, mine, SHIPPING_HUB);
  if (!usual) return null;
  const shipper = getLocation(world, mine).controller;
  const shut = (p: LocId): boolean => p === closed || isBlocked(world, p, shipper);
  const blocked = passThrough(usual).filter(shut).sort();
  if (blocked.length === 0) return { usual, path: usual, status: 'open', blocked };
  const detour = shortestPath(world, mine, SHIPPING_HUB, (p) => !shut(p));
  return detour ? { usual, path: detour, status: 'detour', blocked } : { usual, path: usual, status: 'cut', blocked };
}

/** "Yorkton", "Yorkton and Agea", "Yorkton, Agea and Olympia". */
export function nameList(names: readonly string[]): string {
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} and ${names.at(-1) ?? ''}`;
}

/** The events and entities behind the blocked places, for a route_cut's causes and refs. */
function cutCauses(draft: GameState, blocked: readonly LocId[], shipper: FacId) {
  const world = draft.world;
  const causes: (EventId | null)[] = [];
  const refs: EntityId[] = [];
  for (const p of blocked) {
    refs.push(p, getLocation(world, p).controller);
    for (const c of closures(world, p, shipper)) {
      if (c.kind === 'conflict') {
        causes.push(c.origin, findCause(draft, p, 'battle'));
        refs.push(c.attacker);
      } else if (c.kind === 'rebels') {
        causes.push(...findCauses(draft, p, ['revolt', 'control_change']));
      } else if (c.kind === 'war') {
        causes.push(...c.origins);
      } else {
        causes.push(c.event);
      }
    }
  }
  return { causes, refs };
}

/** Records a route as newly cut and writes its route_cut, with `causes` added to those the blocked places give. */
export function cutRoute(
  draft: GameState,
  mine: LocId,
  plan: RoutePlan,
  input: { text?: string; causes?: (EventId | null)[]; refs?: EntityId[]; tags?: string[]; deltas?: Delta[] } = {},
): EventId {
  const world = draft.world;
  const m = getLocation(world, mine);
  const hub = getLocation(world, SHIPPING_HUB);
  const shipper = m.controller;
  const found = cutCauses(draft, plan.blocked, shipper);
  const at = nameList(plan.blocked.map((p) => getLocation(world, p).name));
  const id = emit(draft, {
    type: 'route_cut',
    text:
      input.text ??
      `The He-3 road from ${m.name} to ${hub.name} was cut at ${at}: only what can be smuggled gets through.`,
    refs: [...(input.refs ?? []), mine, shipper, ...found.refs],
    causes: [...(input.causes ?? []), ...found.causes],
    ...(input.tags ? { tags: input.tags } : {}),
    ...(input.deltas ? { deltas: input.deltas } : {}),
  });
  (world.routes ??= {})[mine] = {
    path: plan.path,
    status: 'cut',
    since: draft.turn,
    blocked: plan.blocked,
    cutEvent: id,
  };
  return id;
}

/** Drops blockades that ran out, or whose house lost the place, fell, or faces a fallen rival. */
function expireBlockades(world: World, turn: number): void {
  if (!world.blockades) return;
  world.blockades = world.blockades.filter(
    (b) =>
      turn < b.until &&
      world.factions[b.by]?.alive === true &&
      world.factions[b.against]?.alive === true &&
      world.locations[b.at]?.controller === b.by,
  );
}

/**
 * Re-plans every mine's route for this season and records it on world.routes, writing route_cut when a route goes
 * from open or detour to cut and route_restored when a cut route runs again. Returns the plans by mine id.
 */
export function updateRoutes(draft: GameState, mines: readonly LocId[]): Partial<Record<LocId, RoutePlan>> {
  const world = draft.world;
  expireBlockades(world, draft.turn);
  const plans: Partial<Record<LocId, RoutePlan>> = {};
  for (const mine of mines) {
    const plan = planRoute(world, mine);
    if (!plan) continue;
    plans[mine] = plan;
    const before: RouteState | undefined = world.routes?.[mine];
    const was = before?.status ?? 'open';
    if (plan.status === 'cut' && was !== 'cut') {
      cutRoute(draft, mine, plan);
      continue;
    }
    if (plan.status !== 'cut' && was === 'cut') {
      const m = getLocation(world, mine);
      const hub = getLocation(world, SHIPPING_HUB);
      const via = nameList(passThrough(plan.path).map((p) => getLocation(world, p).name));
      const reopened = before?.blocked ?? [];
      emit(draft, {
        type: 'route_restored',
        text:
          plan.status === 'detour'
            ? `He-3 from ${m.name} reaches ${hub.name} again, the long way round${via ? ` via ${via}` : ''}.`
            : `He-3 from ${m.name} reaches ${hub.name} again${via ? ` via ${via}` : ''}.`,
        refs: [mine, m.controller, ...reopened, ...reopened.map((p) => getLocation(world, p).controller)],
        causes: [before?.cutEvent, ...reopened.flatMap((p) => findCauses(draft, p, ['peace', 'control_change'], 0))],
      });
    }
    const keep = before && before.status === plan.status;
    (world.routes ??= {})[mine] = {
      path: plan.path,
      status: plan.status,
      since: keep ? before.since : draft.turn,
      blocked: plan.blocked,
      ...(plan.status === 'cut' && before?.cutEvent ? { cutEvent: before.cutEvent } : {}),
    };
  }
  return plans;
}
