// The lanes between places (Phase 6): the shared map that war campaigns march along and He-3 ships along.

import type { Lane, LocId, World } from '../types';

/** The world's lanes; [] in saves from before Phase 6. */
export function lanesOf(world: Pick<World, 'lanes'>): readonly Lane[] {
  return world.lanes ?? [];
}

/** Places one lane away from `loc`, sorted by id. */
export function neighbours(world: Pick<World, 'lanes'>, loc: LocId): LocId[] {
  const out = new Set<LocId>();
  for (const l of lanesOf(world)) {
    if (l.a === loc) out.add(l.b);
    else if (l.b === loc) out.add(l.a);
  }
  return [...out].sort();
}

/**
 * The shortest way from `from` to `to` as the places in order (both ends included), passing only through places
 * `canPass` allows (the ends are always allowed); ties go to the path whose place ids sort first. Null if none.
 */
export function shortestPath(
  world: Pick<World, 'lanes'>,
  from: LocId,
  to: LocId,
  canPass: (loc: LocId) => boolean = () => true,
): LocId[] | null {
  if (from === to) return [from];
  const prev = new Map<LocId, LocId>([[from, from]]);
  let frontier: LocId[] = [from];
  while (frontier.length > 0) {
    const next: LocId[] = [];
    for (const here of frontier) {
      for (const n of neighbours(world, here)) {
        if (prev.has(n) || (n !== to && !canPass(n))) continue;
        prev.set(n, here);
        if (n === to) {
          const path: LocId[] = [to];
          let at = to;
          while (at !== from) {
            at = prev.get(at) ?? from;
            path.unshift(at);
          }
          return path;
        }
        next.push(n);
      }
    }
    frontier = next.sort();
  }
  return null;
}

/** Content lanes as state: each with a < b, sorted, duplicates dropped. */
export function normaliseLanes(lanes: readonly Lane[]): Lane[] {
  const seen = new Map<string, Lane>();
  for (const l of lanes) {
    const [a, b] = l.a < l.b ? [l.a, l.b] : [l.b, l.a];
    if (a === b) continue;
    seen.set(`${a}|${b}`, { a, b, kind: l.kind });
  }
  return [...seen.values()].sort((x, y) => (x.a < y.a ? -1 : x.a > y.a ? 1 : x.b < y.b ? -1 : x.b > y.b ? 1 : 0));
}
