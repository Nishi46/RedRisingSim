// What the flat map shows for one season: marks, arcs, lanes and captions as plain data, from the same state, layout,
// selection and lenses as the 3D scene. Pure, so it is tested without a DOM.

import { SHIPPING_HUB, type FacId, type GameState, type LocId, type Temperament } from '../../../sim';
import { shortName } from '../../panels/ledgers/houseStyle';
import { RELATION_TIE_AT, eventEntities, nameOf } from '../../selectors';
import type { Selection } from '../../worldStore';
import { arrowOrder } from '../labels';
import { buildLayout, worldOf } from '../layout';
import { WORLDS, type Lens, type Rect, type WorldId } from '../types';
import {
  FLAT_BODIES,
  arcPath,
  bodyBox,
  flatPlaces,
  flatStandards,
  liftPath,
  placeBox,
  standardBox,
  transitPath,
  type BannerGeometry,
  type Halo,
  type Point,
} from './geometry';

export interface PlaceMark {
  id: LocId;
  at: Point;
  unrest: number;
  inRevolt: boolean;
  halo: Halo;
  /** Tooltip: the name and one key number. */
  tip: string;
}

export interface StandardMark {
  id: FacId;
  banner: BannerGeometry;
  initial: string;
  temperament: Temperament;
  rebellion: boolean;
  alive: boolean;
  halo: Halo;
  tip: string;
  /** Places it holds: thin lines from the foot of the pole. */
  tethers: { id: LocId; to: Point }[];
}

export interface MapArc {
  id: string;
  kind: 'war' | 'revolt' | 'ally' | 'hostile';
  d: string;
  /** Screen pixels. */
  width: number;
}

export interface Caption {
  id: string;
  kind: 'body' | 'place' | 'standard';
  text: string;
  sub: string | null;
  /** The accessible name (viewer.md § Keyboard map, "Screen readers"). */
  name: string;
  tip: string;
  halo: Halo;
  fallen: boolean;
  /** The mark it belongs to, in viewBox units; the caption stays clear of it. */
  box: Rect;
  anchor: Point;
  /** Its world's own caption already says this, so it stays a ghost until focused, selected or referenced. */
  repeat: boolean;
}

export interface FlatModel {
  places: PlaceMark[];
  standards: StandardMark[];
  arcs: MapArc[];
  he3: { paths: string[]; width: number; label: string; at: Point } | null;
  /** In the arrow order: worlds from the Sun outward, places by world and north to south, standards left to right. */
  captions: Caption[];
}

export const WORLD_NAMES: Record<WorldId, { name: string; sub: string | null }> = {
  earth: { name: 'Earth', sub: null },
  luna: { name: 'Luna', sub: null },
  mars: { name: 'Mars', sub: null },
  saturn: { name: 'The Rim', sub: 'Moon Lords · Saturn' },
};

/** Names too long for a standard, or that repeat a world's; the accessible name and the inspector have them whole. */
const MAP_NAMES: Readonly<Partial<Record<string, string>>> = {
  fac_sovereign: 'Sovereign',
  fac_rim: 'Raa',
  loc_luna: 'Hyperion',
};

const mapName = (state: GameState, id: string): string => MAP_NAMES[id] ?? shortName(nameOf(state, id));
const whole = (n: number): string => String(Math.round(n));
const plural = (n: number, one: string): string => `${String(n)} ${one}${n === 1 ? '' : 's'}`;

/** "holds Lykos · 4 cells elsewhere": what the Sons have taken, and their strength in places they haven't. */
function sonsNote(state: GameState, id: FacId): string | null {
  const held = Object.values(state.world.locations).filter((l) => l.controller === id);
  const heldIds = new Set<string>(held.map((l) => l.id));
  const cells = Math.round(
    Object.entries(state.world.sonsCells).reduce((sum, [loc, n]) => (heldIds.has(loc) ? sum : sum + (n ?? 0)), 0),
  );
  const parts: string[] = [];
  if (held.length === 1) parts.push(`holds ${held[0]?.name ?? ''}`);
  if (held.length > 1) parts.push(`holds ${String(held.length)} places`);
  if (cells > 0) parts.push(`${plural(cells, 'cell')}${held.length > 0 ? ' elsewhere' : ''}`);
  return parts.length > 0 ? parts.join(' · ') : null;
}

export function buildFlatModel(state: GameState, selection: Selection | null, lenses: readonly Lens[]): FlatModel {
  const { world } = state;
  const layout = buildLayout(state);
  const on = (lens: Lens): boolean => lenses.includes(lens);

  const refs = new Set(selection?.kind === 'event' ? eventEntities(state, selection.id) : []);
  const selected = selection?.kind === 'node' ? selection.id : null;
  const haloOf = (id: string): Halo => (id === selected ? 'selected' : refs.has(id) ? 'event' : null);

  const allPlaces = flatPlaces(layout);
  const allStandards = flatStandards(layout);
  const positions = new Map<string, Point>(allPlaces.map(({ p, at }) => [p.id, at]));
  const revolts = new Set<string>(world.conflicts.filter((c) => c.kind === 'revolt').map((c) => c.target));
  const fighting = new Set<string>(world.conflicts.flatMap((c) => [c.attacker, c.defender]));

  const captions: Caption[] = WORLDS.map((body) => {
    const { name, sub } = WORLD_NAMES[body];
    const n = allPlaces.filter(({ p }) => worldOf(p.body) === body).length;
    return {
      id: body,
      kind: 'body',
      text: name,
      sub,
      name: `${name}, world, ${plural(n, 'place')}`,
      tip: `${name}: ${plural(n, 'place')}`,
      halo: null,
      fallen: false,
      box: bodyBox(body),
      anchor: FLAT_BODIES[body],
      repeat: false,
    };
  });

  const places: PlaceMark[] = [];
  if (on('places'))
    for (const { p, at } of allPlaces) {
      const loc = world.locations[p.id];
      if (!loc) continue;
      const inRevolt = revolts.has(p.id);
      const halo = haloOf(p.id);
      const tip = `${loc.name}: unrest ${whole(loc.unrest)}`;
      places.push({ id: p.id, at, unrest: loc.unrest, inRevolt, halo, tip });
      const box = placeBox(p, halo, inRevolt);
      captions.push({
        id: p.id,
        kind: 'place',
        text: MAP_NAMES[p.id] ?? loc.name,
        sub: p.sub,
        name: `${loc.name}, place, unrest ${whole(loc.unrest)}${inRevolt ? ', in revolt' : ''}, held by ${nameOf(state, loc.controller)}`,
        tip,
        halo,
        fallen: false,
        box,
        anchor: at,
        repeat: halo === null && loc.name === WORLD_NAMES[worldOf(p.body)].name,
      });
    }

  const standards: StandardMark[] = [];
  if (on('standards'))
    for (const { s, banner } of allStandards) {
      const f = world.factions[s.id];
      if (!f) continue;
      const halo = haloOf(s.id);
      const rebellion = f.kind === 'rebellion';
      const text = mapName(state, s.id);
      const tip = f.alive ? `${f.name}: power ${whole(f.power)}` : `${f.name}: fallen`;
      const held =
        f.alive && on('places') ? allPlaces.filter(({ p }) => world.locations[p.id]?.controller === s.id) : [];
      standards.push({
        id: s.id,
        banner,
        initial: text.charAt(0),
        temperament: f.temperament,
        rebellion,
        alive: f.alive,
        halo,
        tip,
        tethers: held.map(({ p, at }) => ({ id: p.id, to: at })),
      });
      captions.push({
        id: s.id,
        kind: 'standard',
        text,
        sub: !f.alive ? null : rebellion ? sonsNote(state, s.id) : s.seat === null ? 'no seat' : null,
        name: f.alive
          ? `${f.name}, standard, ${f.temperament}, power ${whole(f.power)}${fighting.has(s.id) ? ', at war' : ''}`
          : `${f.name}, standard, fallen`,
        tip,
        halo,
        fallen: !f.alive,
        box: standardBox(banner, halo),
        anchor: banner.foot,
        repeat: false,
      });
    }

  const order = arrowOrder(
    captions.map((c) => {
      if (c.kind === 'body') return { id: c.id, kind: 'body', body: c.id as WorldId };
      const place = layout.places[c.id as LocId];
      if (c.kind === 'place' && place) return { id: c.id, kind: 'place', body: place.body, lat: place.lat };
      return { id: c.id, kind: 'standard', x: c.anchor.x };
    }),
  );
  const rank = new Map(order.map((id, i) => [id, i]));
  captions.sort((a, b) => (rank.get(a.id) ?? 0) - (rank.get(b.id) ?? 0));

  return {
    places,
    standards,
    arcs: buildArcs(state, selected, on, new Map(allStandards.map(({ s, banner }) => [s.id, banner.centre]))),
    he3: on('he3') ? buildLane(state, positions) : null,
    captions,
  };
}

function buildArcs(
  state: GameState,
  selected: string | null,
  on: (lens: Lens) => boolean,
  centres: ReadonlyMap<string, Point>,
): MapArc[] {
  const { world } = state;
  const arcs: MapArc[] = [];
  const add = (id: string, kind: MapArc['kind'], from: string, to: string, width: number): void => {
    const a = centres.get(from);
    const b = centres.get(to);
    if (a && b) arcs.push({ id, kind, d: arcPath(a, b), width });
  };
  const foes = new Set<string>();
  if (on('wars'))
    for (const c of world.conflicts) {
      add(c.id, c.kind, c.attacker, c.defender, 3);
      if (c.attacker === selected) foes.add(c.defender);
      if (c.defender === selected) foes.add(c.attacker);
    }
  const house = selected ? world.factions[selected as FacId] : undefined;
  if (on('relations') && house?.alive)
    for (const [other, value] of Object.entries(world.relations[house.id] ?? {}).sort(([a], [b]) => (a < b ? -1 : 1))) {
      // A war arc already joins the two, along the same curve.
      if (foes.has(other) || !world.factions[other as FacId]?.alive || Math.abs(value) < RELATION_TIE_AT) continue;
      add(`relation:${other}`, value > 0 ? 'ally' : 'hostile', house.id, other, 1.5 + Math.abs(value) / 100);
    }
  return arcs;
}

/** Every mine → the docks at Phobos → Luna, as wide as the share of the quota that was shipped. */
function buildLane(state: GameState, positions: ReadonlyMap<string, Point>): FlatModel['he3'] {
  const { ledger, locations } = state.world;
  const hub = positions.get(SHIPPING_HUB);
  const mines = Object.values(locations)
    .filter((l) => l.he3Output > 0 && l.id !== SHIPPING_HUB)
    .flatMap((l) => positions.get(l.id) ?? []);
  if (!hub || mines.length === 0) return null;
  const share = ledger.quota > 0 ? Math.min(1, ledger.shipped / ledger.quota) : 0;
  return {
    paths: [...mines.map((m) => liftPath(m, hub)), transitPath(hub, FLAT_BODIES.luna)],
    width: 1.5 + 2 * share,
    label: `He-3 · ${String(Math.round(ledger.shipped * 10) / 10)} shipped`,
    // Under the lift, in the gap between Mars's limb and the Rim.
    at: { x: hub.x + 14, y: hub.y + 206 },
  };
}
