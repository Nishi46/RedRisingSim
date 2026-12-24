import { describe, expect, it } from 'vitest';
import { canonContent } from '../../src/content';
import { newGame, type GameState } from '../../src/sim';
import { MIN_STANDARD_GAP_PX, layoutAtStop, standardScaleAt, viewFor } from '../../src/viewer/scene/camera';
import { buildLayout, standardList } from '../../src/viewer/scene/layout';
import { standardRect } from '../../src/viewer/scene/projection';
import {
  RELATION_MIN,
  conflictArcs,
  heatRgb,
  highlightsOf,
  labelSpecs,
  markerShown,
  placeFacesCamera,
  placeSeen,
  relationArcs,
  tethers,
  torchshipCount,
  tipFor,
  type Rgb,
} from '../../src/viewer/scene/three/model';
import { shortHouse, shortPlace } from '../../src/viewer/scene/names';
import { LENSES, type CameraStop } from '../../src/viewer/scene/types';
import { crisisState, rimFallenState } from '../fixtures/crisis';

const s0 = newGame({ seed: 42, content: canonContent });
const crisis = crisisState();
const SYSTEM: CameraStop = { kind: 'system' };
const MARS: CameraStop = { kind: 'world', body: 'mars' };
const NONE = { selected: null, event: [] };
const labels = (s: GameState, stop: CameraStop, highlights: Parameters<typeof labelSpecs>[2]['highlights'] = NONE) =>
  labelSpecs(s, buildLayout(s), { stop, lenses: LENSES, highlights });

describe('heatRgb', () => {
  const stops: Rgb[] = [
    [0, 0, 0],
    [10, 0, 0],
    [20, 0, 0],
    [30, 0, 0],
    [40, 100, 0],
  ];
  it('hits every stop, mixes between them and clamps', () => {
    expect([0, 25, 50, 75, 100].map((u) => heatRgb(u, stops)[0])).toEqual([0, 10, 20, 30, 40]);
    expect(heatRgb(87.5, stops)).toEqual([35, 50, 0]);
    expect(heatRgb(-5, stops)).toEqual([0, 0, 0]);
    expect(heatRgb(400, stops)).toEqual([40, 100, 0]);
  });
});

describe('arcs', () => {
  it('draws a war and a revolt, 3 px far out, 2 px at a World, none at a Place', () => {
    const layout = buildLayout(crisis);
    const far = conflictArcs(crisis, layout, SYSTEM);
    expect(far.map((a) => a.kind).sort()).toEqual(['revolt', 'war']);
    expect(far.every((a) => a.width === 3)).toBe(true);
    expect(conflictArcs(crisis, layout, MARS).every((a) => a.width === 2)).toBe(true);
    expect(conflictArcs(crisis, layout, { kind: 'place', id: 'loc_lykos' })).toEqual([]);
    expect(conflictArcs(s0, buildLayout(s0), SYSTEM)).toEqual([]);
  });

  it('draws only the selected house’s strong relations', () => {
    const layout = buildLayout(crisis);
    const arcs = relationArcs(crisis, layout, 'fac_augustus');
    const strong = Object.entries(crisis.world.relations.fac_augustus ?? {}).filter(
      ([id, v]) => Math.abs(v) >= RELATION_MIN && crisis.world.factions[id as 'fac_x']?.alive,
    );
    expect(arcs).toHaveLength(strong.length);
    expect(arcs.length).toBeGreaterThan(0);
    for (const a of arcs) expect(a.width).toBeGreaterThanOrEqual(1.5 + RELATION_MIN / 100);
    expect(relationArcs(crisis, layout, null)).toEqual([]);
    expect(relationArcs(crisis, layout, 'loc_lykos')).toEqual([]);
  });

  it('tethers every place to its living holder', () => {
    expect(tethers(s0, buildLayout(s0))).toHaveLength(Object.keys(s0.world.locations).length);
  });

  it('scales torchships with the shipped volume', () => {
    expect(torchshipCount(0)).toBe(0);
    expect(torchshipCount(50)).toBe(14);
  });
});

describe('names', () => {
  it('shortens houses and places', () => {
    expect(shortHouse('fac_augustus', 'House Augustus')).toBe('Augustus');
    expect(shortHouse('fac_sovereign', 'The Sovereign (House Lune)')).toBe('Sovereign');
    expect(shortHouse('fac_rim', 'The Rim (House Raa and the Moon Lords)')).toBe('Raa');
    expect(shortPlace('Luna / Hyperion')).toBe('Hyperion');
  });
});

describe('labels', () => {
  it('names the four worlds and the lane at the System stop, and no places or houses', () => {
    expect(labels(crisis, SYSTEM).map((l) => l.id)).toEqual(['earth', 'luna', 'mars', 'saturn', 'he3']);
    expect(labels(crisis, SYSTEM)[2]?.name).toBe('Mars, world, 9 places');
  });

  it('labels Mars’s places north to south, then its standards', () => {
    const l = labels(crisis, MARS);
    expect(l.filter((x) => x.kind === 'place').map((x) => x.text)).toEqual([
      'Yorkton',
      'Agea',
      'Elysium',
      'Cydonia',
      'Olympia',
      'The Institute',
      'Lykos',
      'Hellas',
      'Phobos',
    ]);
    const lykos = crisis.world.locations.loc_lykos;
    expect(l.find((x) => x.id === 'loc_lykos')?.name).toBe(
      `Lykos, place, unrest ${String(Math.round(lykos?.unrest ?? -1))}, in revolt, held by House Augustus`,
    );
    expect(l.find((x) => x.id === 'fac_augustus')?.name).toMatch(
      /^House Augustus, standard, cunning, power \d+, at war$/,
    );
    expect(l.some((x) => x.id === 'fac_rim')).toBe(false);
  });

  it('labels only the highlighted things in a Frame', () => {
    const highlights = { selected: null, event: ['fac_rim', 'loc_lykos', 'npc_0001'] };
    const l = labels(crisis, { kind: 'frame', ids: highlights.event, label: 'x' }, highlights);
    expect(l.filter((x) => x.kind !== 'body').map((x) => x.id)).toEqual(['loc_lykos', 'fac_rim']);
    expect(l.find((x) => x.id === 'loc_lykos')).toMatchObject({ event: true, selected: false, sub: null });
  });

  it('obeys the lenses', () => {
    const l = labelSpecs(crisis, buildLayout(crisis), { stop: MARS, lenses: ['places'], highlights: NONE });
    expect(new Set(l.map((x) => x.kind))).toEqual(new Set(['place']));
  });

  it('keeps a fallen house’s label and selection, struck through', () => {
    const fallen = rimFallenState();
    const rim = labels(fallen, { kind: 'world', body: 'saturn' }, { selected: 'fac_rim', event: [] }).find(
      (x) => x.id === 'fac_rim',
    );
    expect(rim).toMatchObject({ fallen: true, selected: true });
    expect(rim?.name).toContain('fallen');
    expect(relationArcs(fallen, buildLayout(fallen), 'fac_rim')).toEqual([]);
  });
});

describe('the System stop’s spread', () => {
  it('widens Mars’s arc only as far as the gap needs, not across the Sun and the Rim', () => {
    const viewport = { width: 1440, height: 900, cell: { x: 0, y: 0, w: 836, h: 566 } };
    for (const s of [s0, crisis]) {
      const layout = buildLayout(s);
      const drawn = layoutAtStop(SYSTEM, layout, viewport);
      const view = viewFor(SYSTEM, layout, viewport);
      const rects = standardList(drawn)
        .filter((x) => x.body === 'mars' && x.arc)
        .map((x) => standardRect(x.pos, x.power, standardScaleAt(SYSTEM), view, viewport))
        .sort((a, b) => a.x - b.x);
      const gaps = rects.slice(1).map((r, i) => r.x - ((rects[i]?.x ?? 0) + (rects[i]?.w ?? 0)));
      expect(Math.min(...gaps)).toBeGreaterThanOrEqual(MIN_STANDARD_GAP_PX - 1e-6);
      expect(Math.min(...gaps)).toBeLessThan(MIN_STANDARD_GAP_PX * 1.5);
    }
  });
});

describe('highlights', () => {
  it('a picked event highlights its entities, a node only itself', () => {
    const war = crisis.chronicle.find((e) => e.type === 'war_declared');
    const h = highlightsOf(crisis, { selection: null, event: war?.id ?? '' });
    expect(h.selected).toBeNull();
    for (const r of war?.refs ?? ['missing']) expect(h.event).toContain(r);
    expect(highlightsOf(crisis, { selection: { kind: 'node', id: 'fac_rim' }, event: null })).toEqual({
      selected: 'fac_rim',
      event: [],
    });
    expect(highlightsOf(s0, { selection: null, event: war?.id ?? '' }).event).toEqual([]);
  });

  it('shows place markers at the System stop only when highlighted', () => {
    const p = buildLayout(s0).places.loc_lykos;
    if (!p) throw new Error('no Lykos');
    expect(markerShown(p, SYSTEM, NONE)).toBe(false);
    expect(markerShown(p, SYSTEM, { selected: 'loc_lykos', event: [] })).toBe(true);
    expect(markerShown(p, MARS, NONE)).toBe(true);
  });

  it('hides a place label on the far side, except the stop’s own place', () => {
    const p = buildLayout(s0).places.loc_lykos;
    if (!p) throw new Error('no Lykos');
    expect(placeFacesCamera(p, [0, 0, 30], MARS, false)).toBe(true);
    expect(placeFacesCamera(p, [0, 0, -30], MARS, true)).toBe(false);
    expect(placeFacesCamera(p, [0, 0, -30], { kind: 'place', id: 'loc_lykos' }, false)).toBe(true);
  });

  it('hides a place behind another world, but not one in front of it', () => {
    const phobos = buildLayout(s0).places.loc_phobos;
    if (!phobos) throw new Error('no Phobos');
    expect(placeSeen(phobos, [8, 1, 30])).toBe(true);
    expect(placeSeen(phobos, [-30, 1, 6])).toBe(false);
  });
});

describe('tipFor', () => {
  it('gives a name and its one key number', () => {
    expect(tipFor(s0, 'loc_lykos')).toBe('Lykos: unrest 40');
    expect(tipFor(s0, 'fac_augustus')).toMatch(/^House Augustus: power \d+$/);
    expect(tipFor(s0, 'mars')).toBe('Mars: 9 places');
    expect(tipFor(s0, 'npc_darrow')).toBeNull();
  });
});
