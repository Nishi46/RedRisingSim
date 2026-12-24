// Layout is view data (viewer.md § "Layout is view data"): bodies have fixed positions and radii, places a latitude
// and longitude on their body, and standards stand in an arc above their world. It replaces the planned
// graph/positions.ts. Nothing here moves between seasons except what changed: a seat, a house's power, a fall.
// Scene units and axes are documented at the top of camera.ts.

import type { FacId, GameState, LocId } from '../../sim';
import { add, degToRad, rotateXY, scale } from './projection';
import type {
  ArcSlot,
  BodyId,
  BodyLayout,
  PlaceLayout,
  SceneBodyId,
  SceneLayout,
  StandardLayout,
  Vec3,
  WorldId,
} from './types';

/** Not to scale: distances are compressed. The Sun glows far left, Mars sits in the centre, the Rim far right. */
export const BODIES: Readonly<Record<SceneBodyId, BodyLayout>> = {
  sun: { pos: [-46, -2, -16], r: 4.5 },
  earth: { pos: [-27, 0, 4], r: 2.6 },
  luna: { pos: [-21.5, 1.2, 7.5], r: 0.85 },
  mars: { pos: [0, 0, 0], r: 5 },
  phobos: { pos: [7.6, 1.4, -1.6], r: 0.45 },
  saturn: { pos: [35, 0, -6], r: 3.1 },
};

/** Saturn's ring: a flat annulus (inner/outer radius) in the xy plane, tilted by tiltX then tiltY (radians). */
export const SATURN_RING = { inner: 4.2, outer: 7.2, tiltX: -Math.PI / 2 + 0.38, tiltY: 0.2 } as const;

/** n points on the outer edge of Saturn's ring, in scene coordinates. */
export function saturnRingPoints(n: number): Vec3[] {
  const out: Vec3[] = [];
  for (let i = 0; i < n; i++) {
    const a = (2 * Math.PI * i) / n;
    const local: Vec3 = [SATURN_RING.outer * Math.cos(a), SATURN_RING.outer * Math.sin(a), 0];
    out.push(add(BODIES.saturn.pos, rotateXY(local, SATURN_RING.tiltX, SATURN_RING.tiltY)));
  }
  return out;
}

export interface PlaceCoords {
  body: BodyId;
  /** Degrees north. */
  lat: number;
  /** Degrees east; 0 faces +z. */
  lon: number;
  sub?: string;
}

/** Fixed latitude and longitude of every canon place. A place missing here goes on the fallback ring. */
export const PLACE_COORDS: Readonly<Partial<Record<LocId, PlaceCoords>>> = {
  loc_agea: { body: 'mars', lat: 20, lon: -14 },
  loc_yorkton: { body: 'mars', lat: 31, lon: 20 },
  loc_olympia: { body: 'mars', lat: 4, lon: -40 },
  loc_institute: { body: 'mars', lat: -4, lon: 22, sub: 'Valles Marineris' },
  loc_lykos: { body: 'mars', lat: -24, lon: 2, sub: 'beneath the crust' },
  loc_cydonia: { body: 'mars', lat: 10, lon: -58, sub: "Bellona's mines" },
  loc_elysium: { body: 'mars', lat: 12, lon: 46 },
  loc_hellas: { body: 'mars', lat: -38, lon: -22 },
  loc_phobos: { body: 'phobos', lat: 10, lon: 0, sub: 'docks and refineries' },
  loc_luna: { body: 'luna', lat: 12, lon: 6 },
  loc_earth: { body: 'earth', lat: 24, lon: -18 },
  loc_rim: { body: 'saturn', lat: 30, lon: 0 },
};

/** Places with no coordinates (new content) sit evenly on this horizontal ring below Mars, so they still show. */
export const FALLBACK_RING = { center: [0, -9, 0] as Vec3, radius: 3 } as const;

/** Unit vector for a latitude and longitude: lat 0, lon 0 is +z; lat 90 is +y; lon 90 is +x. */
export function latLonDir(lat: number, lon: number): Vec3 {
  const la = degToRad(lat);
  const lo = degToRad(lon);
  return [Math.cos(la) * Math.sin(lo), Math.sin(la), Math.cos(la) * Math.cos(lo)];
}

/** The World stop a body is seen from: Phobos from Mars. */
export const worldOf = (body: BodyId): WorldId => (body === 'phobos' ? 'mars' : body);

/** The body a place sits on; a place on the fallback ring belongs to Mars. */
export const placeBody = (id: LocId): BodyId => PLACE_COORDS[id]?.body ?? 'mars';

/** Positions for the given places. Order doesn't matter: fallback places are spread in sorted id order. */
export function placeLayouts(ids: readonly LocId[]): Partial<Record<LocId, PlaceLayout>> {
  const out: Partial<Record<LocId, PlaceLayout>> = {};
  const sorted = [...new Set(ids)].sort();
  const lost = sorted.filter((id) => !PLACE_COORDS[id]);
  for (const id of sorted) {
    const c = PLACE_COORDS[id];
    if (c) {
      const b = BODIES[c.body];
      const normal = latLonDir(c.lat, c.lon);
      out[id] = {
        id,
        body: c.body,
        lat: c.lat,
        lon: c.lon,
        pos: add(b.pos, scale(normal, b.r)),
        normal,
        sub: c.sub ?? null,
        fallback: false,
      };
    } else {
      const a = (2 * Math.PI * lost.indexOf(id)) / lost.length;
      const offset: Vec3 = [FALLBACK_RING.radius * Math.sin(a), 0, FALLBACK_RING.radius * Math.cos(a)];
      out[id] = {
        id,
        body: 'mars',
        lat: 0,
        lon: 0,
        pos: add(FALLBACK_RING.center, offset),
        normal: null,
        sub: null,
        fallback: true,
      };
    }
  }
  return out;
}

// ---- Standards ----

/** A house's seat when it holds it (view data, from WORLD_BIBLE §5); otherwise its most populous holding. */
export const HOME_SEATS: Readonly<Partial<Record<FacId, LocId>>> = {
  fac_sovereign: 'loc_luna',
  fac_augustus: 'loc_agea',
  fac_bellona: 'loc_olympia',
  fac_telemanus: 'loc_elysium',
  fac_julii: 'loc_hellas',
  fac_rim: 'loc_rim',
};

/** Where the Sons' torn standard stands, from Mars's centre: off its western limb at the equator, a little low. */
export const SONS_OFFSET: Vec3 = [-7.6, -0.4, 1.4];
/** At the System stop that spot lands on Luna, so there the standard stands below Mars instead, beside its name. */
export const SONS_SYSTEM_OFFSET: Vec3 = [-6.5, -11, 0];

/** Curvature of the arc: ends droop by this times the squared offset from the middle (scene units). */
const ARC_DROOP = 0.06;
/** Height of the arc's middle above the body's top. */
const ARC_LIFT = 2;

/** Places a house holds now; for a fallen house, the places that escheated on its fall (where it stood). */
function holdings(state: GameState, id: FacId): LocId[] {
  const faction = state.world.factions[id];
  if (!faction) return [];
  if (faction.alive)
    return Object.values(state.world.locations)
      .filter((l) => l.controller === id)
      .map((l) => l.id);
  const lost = new Set<LocId>();
  for (const e of state.chronicle)
    if (e.type === 'control_change' && e.tags.includes('escheat') && e.refs[1] === id)
      for (const r of e.refs) if (r.startsWith('loc_')) lost.add(r as LocId);
  if (lost.size > 0) return [...lost];
  // Fallen landless (its last place taken by conquest or grant, nothing left to escheat): where it lost land last,
  // so the lowered standard stays where the house last stood instead of drifting off to Mars. refs[1] is the loser.
  let lastTurn = -1;
  const last = new Set<LocId>();
  for (const e of state.chronicle) {
    if (e.type !== 'control_change' || e.refs[1] !== id) continue;
    if (e.turn > lastTurn) {
      lastTurn = e.turn;
      last.clear();
    }
    if (e.turn === lastTurn) for (const r of e.refs) if (r.startsWith('loc_')) last.add(r as LocId);
  }
  return [...last];
}

const populationOf = (state: GameState, id: LocId): number =>
  Object.values(state.world.locations[id]?.population ?? {}).reduce((a, b) => a + b, 0);

/**
 * A house's seat: its home seat if it holds it, else its most populous holding (ties by id). A fallen house keeps the
 * seat it held when it fell, so its lowered standard stays where it stood. Null for a landless house and the Sons.
 */
export function seatOf(state: GameState, id: FacId): LocId | null {
  const faction = state.world.factions[id];
  if (!faction || faction.kind === 'rebellion') return null;
  const held = holdings(state, id).sort();
  const home = HOME_SEATS[id];
  if (home && held.includes(home)) return home;
  let best: LocId | null = null;
  for (const l of held) if (best === null || populationOf(state, l) > populationOf(state, best)) best = l;
  return best;
}

/**
 * The body a standard hangs over: its seat's body. The Sons and landless houses stand over Mars; a throne with no
 * land stands over Luna, the seat of the Society.
 */
export function standardBody(state: GameState, id: FacId): BodyId {
  const faction = state.world.factions[id];
  if (!faction || faction.kind === 'rebellion') return 'mars';
  const seat = seatOf(state, id);
  if (seat) return placeBody(seat);
  return faction.kind === 'throne' ? 'luna' : 'mars';
}

/** Foot of the pole for a slot in a body's arc; `spread` widens the arc without changing its droop. */
function arcPosition(body: BodyId, arc: ArcSlot, spread: number): Vec3 {
  const b = BODIES[body];
  const step = (arc.index - (arc.count - 1) / 2) * arc.spacing;
  const dx = step * spread;
  return add(b.pos, [dx, Math.max(b.r, 1) + ARC_LIFT - ARC_DROOP * step * step, 0]);
}

/** Every faction's standard, fallen ones included (lowered where they stood), in sorted id order. */
export function standardLayouts(state: GameState): Partial<Record<FacId, StandardLayout>> {
  const ids = (Object.keys(state.world.factions) as FacId[]).sort();
  const info = ids.map((id) => ({ id, body: standardBody(state, id), seat: seatOf(state, id) }));
  const out: Partial<Record<FacId, StandardLayout>> = {};
  for (const { id, body, seat } of info) {
    const f = state.world.factions[id];
    if (!f) continue;
    const base = { id, body, seat, power: f.power, alive: f.alive };
    if (f.kind === 'rebellion') {
      out[id] = { ...base, pos: add(BODIES.mars.pos, SONS_OFFSET), arc: null };
      continue;
    }
    // Seated houses in the middle, landless houses at the ends (the first on the left, the rest on the right).
    const here = info.filter((o) => o.body === body && state.world.factions[o.id]?.kind !== 'rebellion');
    const seated = here.filter((o) => o.seat).map((o) => o.id);
    const landless = here.filter((o) => !o.seat).map((o) => o.id);
    const order = [...landless.slice(0, 1), ...seated, ...landless.slice(1)];
    const arc: ArcSlot = {
      index: order.indexOf(id),
      count: order.length,
      spacing: BODIES[body].r < 1 ? 2.2 : 4.4,
    };
    out[id] = { ...base, pos: arcPosition(body, arc, 1), arc };
  }
  return out;
}

/** The layout's standards in sorted id order. */
export const standardList = (layout: SceneLayout): StandardLayout[] =>
  (Object.keys(layout.standards).sort() as FacId[]).flatMap((id) => layout.standards[id] ?? []);

/** The layout's places in sorted id order. */
export const placeList = (layout: SceneLayout): PlaceLayout[] =>
  (Object.keys(layout.places).sort() as LocId[]).flatMap((id) => layout.places[id] ?? []);

export function buildLayout(state: GameState): SceneLayout {
  return {
    bodies: { ...BODIES },
    places: placeLayouts(Object.keys(state.world.locations) as LocId[]),
    standards: standardLayouts(state),
  };
}

/** The same layout with the Sons below Mars, where the System stop draws them. */
export function sonsBelowMars(layout: SceneLayout): SceneLayout {
  const pos = add(BODIES.mars.pos, SONS_SYSTEM_OFFSET);
  const standards = Object.fromEntries(standardList(layout).map((s) => [s.id, s.arc ? s : { ...s, pos }]));
  return { ...layout, standards };
}

/** The same layout with some bodies' arcs widened by a factor (the System stop's 24 px rule). */
export function spreadStandards(layout: SceneLayout, spread: Partial<Record<BodyId, number>>): SceneLayout {
  const standards = Object.fromEntries(
    standardList(layout).map((s) => {
      const k = spread[s.body];
      return [s.id, s.arc && k !== undefined ? { ...s, pos: arcPosition(s.body, s.arc, k) } : s];
    }),
  );
  return { ...layout, standards };
}
