// Camera stops and how to move between them (viewer.md § "The stops", ARCHITECTURE.md §10.4):
// System ⇄ World ⇄ Place, and a Frame for an event that spans worlds. Esc goes up: Place → World → System,
// Frame → System.

import type { FacId, GameState, LocId } from '../../sim';
import { placeBody, worldOf } from './layout';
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
