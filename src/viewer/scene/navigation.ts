// Camera stops and how to move between them (viewer.md § "The stops", ARCHITECTURE.md §10.4):
// System ⇄ World ⇄ Place, and a Frame for an event that spans worlds. Esc goes up: Place → World → System,
// Frame → System.

import type { FacId, GameState, LocId } from '../../sim';
import { buildLayout, placeBody, placeList, standardList, worldOf } from './layout';
import { WORLD_NAMES, shortPlace } from './names';
import { SYSTEM_STOP, WORLDS, type CameraStop, type SceneLayout, type WorldId } from './types';

/** The stop above this one, or null at the System. */
export function parentOf(stop: CameraStop): CameraStop | null {
  switch (stop.kind) {
    case 'system':
      return null;
    case 'world':
    case 'frame':
      return SYSTEM_STOP;
    case 'place':
      return { kind: 'world', body: worldOf(placeBody(stop.id)) };
  }
}

/** Esc: one stop up; the System stays put. */
export const up = (stop: CameraStop): CameraStop => parentOf(stop) ?? SYSTEM_STOP;

export interface Crumb {
  label: string;
  stop: CameraStop;
}

/** The breadcrumb: `Sol › Mars › Lykos`, or `Sol › Battle · 2 worlds`. The last crumb is where you are. */
export function crumbsFor(stop: CameraStop, state: GameState): Crumb[] {
  const above = parentOf(stop);
  return [...(above ? crumbsFor(above, state) : []), { label: stopName(stop, state), stop }];
}

function stopName(stop: CameraStop, state: GameState): string {
  switch (stop.kind) {
    case 'system':
      return 'Sol';
    case 'world':
      return WORLD_NAMES[worldOf(stop.body)].name;
    case 'place':
      return shortPlace(state.world.locations[stop.id]?.name ?? stop.id);
    case 'frame':
      return stop.label;
  }
}

const count = (n: number, word: string): string => `${String(n)} ${word}${n === 1 ? '' : 's'}`;

/** What a screen reader hears after a move. */
export function announce(stop: CameraStop, state: GameState): string {
  const layout = buildLayout(state);
  const standards = standardList(layout);
  switch (stop.kind) {
    case 'system':
      return `The system. ${count(WORLDS.length, 'world')}, ${count(standards.length, 'standard')}.`;
    case 'world': {
      const places = placeList(layout).filter((p) => worldOf(p.body) === stop.body).length;
      const here = standards.filter((s) => worldOf(s.body) === stop.body).length;
      return `${stopName(stop, state)}. ${count(places, 'place')}, ${count(here, 'standard')}.`;
    }
    case 'place': {
      const revolt = state.world.conflicts.some((c) => c.kind === 'revolt' && c.target === stop.id);
      const unrest = Math.round(state.world.locations[stop.id]?.unrest ?? 0);
      return `${stopName(stop, state)}. Unrest ${String(unrest)}${revolt ? ', in revolt' : ''}.`;
    }
    case 'frame':
      return `${stop.label}.`;
  }
}

/**
 * The label a keyboard move lands on (viewer.md § "Focus after a stop change"): the place dived to, or the thing just
 * left when going up. Null means the new stop's first label.
 */
export function focusAfterMove(from: CameraStop, to: CameraStop): string | null {
  if (to.kind === 'place') return to.id;
  const fromWorld = from.kind === 'place' ? worldOf(placeBody(from.id)) : from.kind === 'world' ? from.body : null;
  if (to.kind === 'system') return fromWorld;
  if (to.kind === 'world' && from.kind === 'place' && fromWorld === to.body) return from.id;
  return null;
}

const isWorld = (id: string): id is WorldId => (WORLDS as readonly string[]).includes(id);

/** The World stop an entity is seen at: a place's world, or the world a house's standard hangs over. */
export function worldOfEntity(id: string, layout: SceneLayout): WorldId | null {
  const place = layout.places[id as LocId];
  if (place) return worldOf(place.body);
  const standard = layout.standards[id as FacId];
  if (standard) return worldOf(standard.body);
  return null;
}

/**
 * Where to fly for one entity (an inspector tie, a cause-tree node): a place dives to its Place stop, a house to the
 * world its standard hangs over, a world (or Phobos, a station) to its stop, a person to the place they are (if
 * `npcs` is given). Null for anything not in the scene.
 */
export function stopFor(id: string, layout: SceneLayout, npcs?: GameState['npcs']): CameraStop | null {
  if (isWorld(id)) return { kind: 'world', body: id };
  if (id === 'phobos') return { kind: 'place', id: 'loc_phobos' };
  if (layout.places[id as LocId]) return { kind: 'place', id: id as LocId };
  const world = worldOfEntity(id, layout);
  if (world) return { kind: 'world', body: world };
  const npc = npcs?.[id as `npc_${string}`];
  if (npc && layout.places[npc.location]) return { kind: 'place', id: npc.location };
  return null;
}

/**
 * Where to fly for a picked chronicle event, given every entity it refs (eventEntities): a Frame when its places and
 * houses span more than one world (keeping every id, for the halos), else its one place, else its one world. People
 * don't count: they aren't drawn. Null when nothing it refs is in the scene.
 */
export function stopForEvent(ids: readonly string[], layout: SceneLayout, typeLabel = 'Event'): CameraStop | null {
  const worlds = new Set<WorldId>();
  const places: LocId[] = [];
  for (const id of ids) {
    const w = worldOfEntity(id, layout);
    if (!w) continue;
    worlds.add(w);
    if (layout.places[id as LocId]) places.push(id as LocId);
  }
  if (worlds.size > 1) return { kind: 'frame', ids: [...ids], label: `${typeLabel} · ${String(worlds.size)} worlds` };
  const [place] = places;
  if (places.length === 1 && place) return { kind: 'place', id: place };
  const [world] = worlds;
  return world ? { kind: 'world', body: world } : null;
}

/** A stop in one word: `system`, a world, a place id or `frame`. */
export const stopKey = (stop: CameraStop): string =>
  stop.kind === 'world' ? stop.body : stop.kind === 'place' ? stop.id : stop.kind;

/** Stops compared by value (a Frame by its ids, in order, and label). */
export function sameStop(a: CameraStop, b: CameraStop): boolean {
  switch (a.kind) {
    case 'system':
      return b.kind === 'system';
    case 'world':
      return b.kind === 'world' && a.body === b.body;
    case 'place':
      return b.kind === 'place' && a.id === b.id;
    case 'frame':
      return (
        b.kind === 'frame' &&
        a.label === b.label &&
        a.ids.length === b.ids.length &&
        a.ids.every((id, i) => id === b.ids[i])
      );
  }
}
