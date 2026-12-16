// What the 3D scene draws, as plain data (no three.js, no DOM), so the encodings in viewer.md are unit-tested.
// Colours, textures and meshes are made from this by the components beside it.

import type { FacId, GameState, LocId } from '../../../sim';
import { buildGraph } from '../../graph/buildGraph';
import { eventEntities } from '../../selectors';
import type { Picked } from '../../worldStore';
import { arrowOrder, placeLabelVisible, facing, type LabelKind, type OrderItem } from '../labels';
import { groundGone } from '../cutaway';
import { WORLD_NAMES, shortHouse, shortPlace } from '../names';
import { BODIES, buildLayout, placeList, standardList, worldOf } from '../layout';
import { add, distance as dist, dot, scale, sub } from '../projection';
import type { BodyId, CameraStop, Lens, PlaceLayout, SceneLayout, StandardLayout, Vec3, WorldId } from '../types';
import { WORLDS } from '../types';

export type Rgb = readonly [number, number, number];

/** Colour stops evenly spaced over 0..100 (tokens.md § Unrest heat), mixed in sRGB. */
export function heatRgb(unrest: number, stops: readonly Rgb[]): Rgb {
  const last = stops.length - 1;
  const at = (Math.min(100, Math.max(0, unrest)) / 100) * last;
  const i = Math.min(last - 1, Math.floor(at));
  return mixRgb(stops[i] ?? [0, 0, 0], stops[i + 1] ?? [0, 0, 0], at - i);
}

export function mixRgb(a: Rgb, b: Rgb, t: number): Rgb {
  const k = Math.min(1, Math.max(0, t));
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}

// ---- Highlights ----

export interface Highlights {
  /** The selected node: two gold rings. */
  selected: string | null;
  /** Everything a picked event refs: a dashed ring. */
  event: readonly string[];
}

export const highlightsOf = (state: GameState, { selection, event }: Picked): Highlights => ({
  selected: selection?.id ?? null,
  event: event === null ? [] : eventEntities(state, event),
});

export const isHighlighted = (h: Highlights, id: string): boolean => h.selected === id || h.event.includes(id);

// ---- Arcs ----

export interface ArcSpec {
  key: string;
  kind: 'war' | 'revolt' | 'ally' | 'hostile';
  from: Vec3;
  to: Vec3;
  /** Height of the curve's control point over the midpoint, in scene units. */
  lift: number;
  /** Screen pixels. */
  width: number;
}

/** Relations weaker than this aren't drawn. */
export const RELATION_MIN = 25;

/** Wars and revolts, one arc per pair of houses: 3 px at the far stops, 2 px close in, none at a Place stop. */
export function conflictArcs(state: GameState, layout: SceneLayout, stop: CameraStop): ArcSpec[] {
  if (stop.kind === 'place') return [];
  const kinds = new Map(state.world.conflicts.map((c) => [c.id, c.kind]));
  const arcs = new Map<string, ArcSpec>();
  for (const e of buildGraph(state, { nodeTypes: ['faction'], edgeTypes: ['at_war'] }).edges) {
    const a = layout.standards[e.source as FacId];
    const b = layout.standards[e.target as FacId];
    const kind = e.conflict && kinds.get(e.conflict);
    if (!a || !b || !kind) continue;
    const key = `${kind}:${[e.source, e.target].sort().join(':')}`;
    const width = stop.kind === 'world' ? 2 : 3;
    arcs.set(key, { key, kind, from: a.pos, to: b.pos, lift: dist(a.pos, b.pos) * 0.35, width });
  }
  return [...arcs.values()];
}

/** The selected house's ties with |value| ≥ RELATION_MIN: 1.5 px plus 1 px per 100. Fallen houses have none. */
export function relationArcs(state: GameState, layout: SceneLayout, selected: string | null): ArcSpec[] {
  const me = layout.standards[selected as FacId];
  if (!me?.alive) return [];
  return buildGraph(state, { nodeTypes: ['faction'], edgeTypes: ['relation'] }).edges.flatMap((e): ArcSpec[] => {
    if ((e.source !== me.id && e.target !== me.id) || Math.abs(e.value) < RELATION_MIN) return [];
    const other = layout.standards[(e.source === me.id ? e.target : e.source) as FacId];
    if (!other?.alive) return [];
    return [
      {
        key: e.id,
        kind: e.value < 0 ? 'hostile' : 'ally',
        from: me.pos,
        to: other.pos,
        lift: dist(me.pos, other.pos) * 0.2,
        width: 1.5 + Math.abs(e.value) / 100,
      },
    ];
  });
}

/** One line from each standard to every place it holds. */
export function tethers(state: GameState, layout: SceneLayout): [Vec3, Vec3][] {
  return buildGraph(state, { nodeTypes: ['faction', 'location'], edgeTypes: ['controls'] }).edges.flatMap((e) => {
    const s = layout.standards[e.source as FacId];
    const p = layout.places[e.target as LocId];
    return s?.alive && p ? [[s.pos, p.pos] as [Vec3, Vec3]] : [];
  });
}

/** Torchships on the lane: none when nothing shipped, else a few plus one per 5 units. */
export const torchshipCount = (shipped: number): number => (shipped > 0 ? 4 + Math.round(shipped / 5) : 0);

export const revoltPlaces = (state: GameState): Set<string> =>
  new Set(state.world.conflicts.filter((c) => c.kind === 'revolt').map((c) => c.target));

// ---- What shows at a stop ----

/** The world whose places and houses are labelled, or null at the System and Frame stops. */
export function focusWorld(stop: CameraStop, layout: SceneLayout): WorldId | null {
  if (stop.kind === 'world') return worldOf(stop.body);
  if (stop.kind === 'place') return worldOf(layout.places[stop.id]?.body ?? 'mars');
  return null;
}

/** Place markers are read at the World and Place stops; at the far stops only highlighted ones show. */
export const markerShown = (p: PlaceLayout, stop: CameraStop, h: Highlights): boolean =>
  !groundGone(p, stop) && (stop.kind === 'world' || stop.kind === 'place' || isHighlighted(h, p.id));

function placeLabelled(p: PlaceLayout, stop: CameraStop, focus: WorldId | null, h: Highlights): boolean {
  if (stop.kind === 'frame') return isHighlighted(h, p.id);
  if (stop.kind === 'system' || groundGone(p, stop)) return false;
  return worldOf(p.body) === focus || (focus === 'earth' && p.body === 'luna');
}

/** Reports what's under the pointer (a world, place or house id), or null when it leaves. */
export type OnHover = (id: string | null, at?: { clientX: number; clientY: number }) => void;

/** The tooltip: a name and its one key number. Null for anything that isn't in the scene. */
export function tipFor(state: GameState, id: string): string | null {
  if (id in WORLD_NAMES) {
    const here = placeList(buildLayout(state)).filter((p) => worldOf(p.body) === id);
    return `${WORLD_NAMES[id as WorldId].name}: ${plural(here.length, 'place')}`;
  }
  const place = state.world.locations[id as LocId];
  if (place) return `${place.name}: unrest ${String(Math.round(place.unrest))}`;
  const house = state.world.factions[id as FacId];
  if (house) return `${house.name}: ${house.alive ? `power ${String(Math.round(house.power))}` : 'fallen'}`;
  return null;
}

// ---- Labels ----

export interface LabelSpec {
  id: string;
  kind: LabelKind;
  text: string;
  sub: string | null;
  /** Accessible name, in viewer.md's fixed format. */
  name: string;
  selected: boolean;
  event: boolean;
  fallen: boolean;
}

export interface LabelOptions {
  stop: CameraStop;
  lenses: readonly Lens[];
  highlights: Highlights;
}

const plural = (n: number, word: string): string => `${String(n)} ${word}${n === 1 ? '' : 's'}`;

function standardSub(state: GameState, s: StandardLayout): string | null {
  if (!s.alive) return null;
  if (state.world.factions[s.id]?.kind === 'rebellion') {
    const cells = (Object.entries(state.world.sonsCells) as [LocId, number][]).sort(
      (a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1),
    )[0];
    const at = cells && state.world.locations[cells[0]];
    return at && cells[1] > 0 ? `in the crust · ${cells[1].toFixed(1)} cells at ${shortPlace(at.name)}` : null;
  }
  return s.seat ? null : 'no seat';
}

function standardName(state: GameState, s: StandardLayout): string {
  const f = state.world.factions[s.id];
  if (!f) return s.id;
  if (!f.alive) return `${f.name}, standard, ${f.temperament}, fallen`;
  const has = (kind: 'war' | 'revolt') =>
    state.world.conflicts.some((c) => c.kind === kind && (c.attacker === f.id || c.defender === f.id));
  const conflict = has('war') ? ', at war' : has('revolt') ? ', in a revolt' : '';
  return `${f.name}, standard, ${f.temperament}, power ${String(Math.round(f.power))}${conflict}`;
}

/** Every label at this stop, in Tab and arrow order (the He-3 note last). `layout` is the layout as drawn. */
export function labelSpecs(
  state: GameState,
  layout: SceneLayout,
  { stop, lenses, highlights }: LabelOptions,
): LabelSpec[] {
  const focus = focusWorld(stop, layout);
  const revolts = revoltPlaces(state);
  const places = placeList(layout);
  const marks = (id: string) => ({
    selected: highlights.selected === id,
    event: highlights.selected !== id && highlights.event.includes(id),
  });
  const specs = new Map<string, LabelSpec>();
  const order: OrderItem[] = [];

  if (stop.kind === 'system' || stop.kind === 'frame')
    for (const id of WORLDS) {
      const w = WORLD_NAMES[id];
      const n = places.filter((p) => worldOf(p.body) === id).length;
      order.push({ id, kind: 'body', body: id });
      specs.set(id, {
        id,
        kind: 'body',
        text: w.name,
        sub: stop.kind === 'frame' ? null : w.sub,
        name: `${w.name}, world, ${plural(n, 'place')}`,
        fallen: false,
        ...marks(id),
      });
    }

  if (lenses.includes('places'))
    for (const p of places) {
      const l = state.world.locations[p.id];
      if (!l || !placeLabelled(p, stop, focus, highlights)) continue;
      const holder = state.world.factions[l.controller]?.name ?? l.controller;
      const revolt = revolts.has(p.id) ? ', in revolt' : '';
      order.push({ id: p.id, kind: 'place', body: p.body, lat: p.lat });
      specs.set(p.id, {
        id: p.id,
        kind: 'place',
        text: shortPlace(l.name),
        sub: stop.kind === 'frame' ? null : p.sub,
        name: `${l.name}, place, unrest ${String(Math.round(l.unrest))}${revolt}, held by ${holder}`,
        fallen: false,
        ...marks(p.id),
      });
    }

  if (lenses.includes('standards'))
    for (const s of standardList(layout)) {
      const f = state.world.factions[s.id];
      if (!f || !(isHighlighted(highlights, s.id) || worldOf(s.body) === focus)) continue;
      order.push({ id: s.id, kind: 'standard', x: s.pos[0] });
      specs.set(s.id, {
        id: s.id,
        kind: 'standard',
        text: shortHouse(s.id, f.name),
        sub: stop.kind === 'frame' ? null : standardSub(state, s),
        name: standardName(state, s),
        fallen: !s.alive,
        ...marks(s.id),
      });
    }

  const out = arrowOrder(order).flatMap((id) => specs.get(id) ?? []);
  if (stop.kind === 'system' && lenses.includes('he3')) {
    const text = `He-3 · ${state.world.ledger.shipped.toFixed(1)} shipped`;
    out.push({
      id: 'he3',
      kind: 'note',
      text,
      sub: null,
      name: text,
      selected: false,
      event: false,
      fallen: false,
    });
  }
  return out;
}

/** True when no world, its own included, stands between the camera and the place. */
export function placeSeen(p: PlaceLayout, cameraPos: Vec3): boolean {
  if (p.normal && facing(cameraPos, p.pos, p.normal) < 0) return false;
  const ray = sub(p.pos, cameraPos);
  return Object.entries(BODIES).every(([id, b]) => {
    if (id === p.body && p.normal) return true;
    const t = Math.min(1, Math.max(0, dot(sub(b.pos, cameraPos), ray) / dot(ray, ray)));
    return dist(add(cameraPos, scale(ray, t)), b.pos) >= b.r;
  });
}

/** Whether a place's label clears the limb from here. The stop's own place always does. */
export function placeFacesCamera(p: PlaceLayout, cameraPos: Vec3, stop: CameraStop, highlighted: boolean): boolean {
  if (stop.kind === 'place' && stop.id === p.id) return true;
  if (!placeSeen(p, cameraPos)) return false;
  return !p.normal || placeLabelVisible(facing(cameraPos, p.pos, p.normal), highlighted);
}

/** The disc a world's label must clear: Saturn's reaches out to its ring. */
export const labelDiscRadius = (id: BodyId, r: number): number => (id === 'saturn' ? r * 1.42 : r);
