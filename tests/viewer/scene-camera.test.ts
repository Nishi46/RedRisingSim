import { describe, expect, it } from 'vitest';
import { canonContent } from '../../src/content';
import { newGame, runWorld } from '../../src/sim';
import { eventEntities } from '../../src/viewer/selectors';
import {
  FOV_DEG,
  MIN_STANDARD_GAP_PX,
  fitView,
  layoutAtStop,
  standardScaleAt,
  viewFor,
} from '../../src/viewer/scene/camera';
import { BODIES, buildLayout, saturnRingPoints, standardList, worldOf } from '../../src/viewer/scene/layout';
import { overlaps } from '../../src/viewer/scene/labels';
import { stopForEvent } from '../../src/viewer/scene/navigation';
import { distance, project, projectSphere, standardRect, type ScreenPoint } from '../../src/viewer/scene/projection';
import {
  SYSTEM_STOP,
  WORLDS,
  type CameraStop,
  type CameraView,
  type Rect,
  type SceneLayout,
  type Viewport,
} from '../../src/viewer/scene/types';

// The unobstructed centre cell at 1440×900: 236 px rail and 356 px inspector on the sides, 64 px top bar, 246 px dock.
const VIEWPORT: Viewport = { width: 1440, height: 900, cell: { x: 248, y: 76, w: 836, h: 566 } };
const EPS = 0.5;

const s125 = runWorld(newGame({ seed: 42, content: canonContent }), 125);
const layout = buildLayout(s125);

const inCell = (r: Rect, cell = VIEWPORT.cell): boolean =>
  r.x >= cell.x - EPS &&
  r.y >= cell.y - EPS &&
  r.x + r.w <= cell.x + cell.w + EPS &&
  r.y + r.h <= cell.y + cell.h + EPS;
const pointIn = (p: ScreenPoint): boolean => p.depth > 0 && inCell({ x: p.x, y: p.y, w: 0, h: 0 });

function disc(view: CameraView, body: keyof SceneLayout['bodies']): Rect {
  const b = BODIES[body];
  const r = projectSphere(b.pos, b.r, view, VIEWPORT);
  if (!r) throw new Error(`${body} is behind the camera`);
  return r;
}

function standardRects(
  view: CameraView,
  drawn: SceneLayout,
  stop: CameraStop,
  ids?: readonly string[],
): [string, Rect][] {
  return standardList(drawn)
    .filter((s) => !ids || ids.includes(s.id))
    .map((s) => [s.id, standardRect(s.pos, s.power, standardScaleAt(stop), view, VIEWPORT)]);
}

describe('projection conventions', () => {
  it('puts the camera target at the centre of the cell (the view offset)', () => {
    const view = fitView(
      [
        { kind: 'point', p: [0, 0, 0] },
        { kind: 'point', p: [1, 1, 1] },
      ],
      [0, 0, 1],
      0.1,
      VIEWPORT,
    );
    const c = project(view.target, view, VIEWPORT);
    expect(c.x).toBeCloseTo(VIEWPORT.cell.x + VIEWPORT.cell.w / 2, 6);
    expect(c.y).toBeCloseTo(VIEWPORT.cell.y + VIEWPORT.cell.h / 2, 6);
    expect(FOV_DEG).toBe(42);
  });

  it('projects y up and x right', () => {
    const view: CameraView = { position: [0, 0, 10], target: [0, 0, 0], orbit: null };
    const a = project([1, 1, 0], view, VIEWPORT);
    const o = project([0, 0, 0], view, VIEWPORT);
    expect(a.x).toBeGreaterThan(o.x);
    expect(a.y).toBeLessThan(o.y);
    expect(o.depth).toBeCloseTo(10);
  });
});

describe('the System stop', () => {
  const stop = SYSTEM_STOP;
  const view = viewFor(stop, layout, VIEWPORT);
  const drawn = layoutAtStop(stop, layout, VIEWPORT);

  it("fits the Sun's disc, Saturn's ring and every standard inside the cell", () => {
    expect(inCell(disc(view, 'sun')), 'sun').toBe(true);
    for (const p of saturnRingPoints(64)) expect(pointIn(project(p, view, VIEWPORT)), 'ring').toBe(true);
    for (const [id, r] of standardRects(view, drawn, stop)) expect(inCell(r), id).toBe(true);
    for (const b of ['earth', 'luna', 'mars', 'phobos', 'saturn'] as const) expect(inCell(disc(view, b)), b).toBe(true);
  });

  it(`spreads each world's standards to at least a ${String(MIN_STANDARD_GAP_PX)} px gap`, () => {
    for (const w of ['earth', 'luna', 'mars', 'phobos', 'saturn'] as const) {
      const rects = standardList(drawn)
        .filter((s) => s.body === w && s.arc) // the Sons stand below Mars, outside its arc
        .map((s) => standardRect(s.pos, s.power, standardScaleAt(stop), view, VIEWPORT))
        .sort((a, b) => a.x - b.x);
      for (let i = 1; i < rects.length; i++) {
        const prev = rects[i - 1] as Rect;
        const next = rects[i] as Rect;
        expect(next.x - (prev.x + prev.w), w).toBeGreaterThanOrEqual(MIN_STANDARD_GAP_PX - EPS);
      }
    }
  });

  it('leaves the raw layout alone, and stands the Sons below Mars, clear of every other banner', () => {
    expect(buildLayout(s125)).toEqual(layout);
    const sons = drawn.standards.fac_sons;
    if (!sons) throw new Error('no Sons');
    const rectOf = (s: typeof sons) => standardRect(s.pos, s.power, standardScaleAt(stop), view, VIEWPORT);
    expect(sons.pos[1]).toBeLessThan(BODIES.mars.pos[1] - BODIES.mars.r);
    for (const s of standardList(drawn))
      if (s.id !== 'fac_sons') expect(overlaps(rectOf(sons), rectOf(s), MIN_STANDARD_GAP_PX), s.id).toBe(false);
  });
});

describe('the World stops', () => {
  for (const body of WORLDS) {
    it(`fits ${body}, its ring and moons, and its standards inside the cell`, () => {
      const stop: CameraStop = { kind: 'world', body };
      const view = viewFor(stop, layout, VIEWPORT);
      const drawn = layoutAtStop(stop, layout, VIEWPORT);
      expect(inCell(disc(view, body)), body).toBe(true);
      if (body === 'saturn')
        for (const p of saturnRingPoints(64)) expect(pointIn(project(p, view, VIEWPORT)), 'ring').toBe(true);
      if (body === 'mars') expect(inCell(disc(view, 'phobos')), 'phobos').toBe(true);
      const here = standardList(drawn)
        .filter((s) => worldOf(s.body) === body)
        .map((s) => s.id);
      for (const [id, r] of standardRects(view, drawn, stop, here)) expect(inCell(r), id).toBe(true);
      expect(view.orbit).not.toBeNull();
      const fitted = distance(view.position, view.target);
      expect(view.orbit?.minDistance).toBeCloseTo(BODIES[body].r * 1.6, 9);
      expect(view.orbit?.maxDistance).toBeCloseTo(fitted * 1.6, 9);
      expect(distance(view.position, BODIES[body].pos)).toBeGreaterThan(BODIES[body].r);
    });
  }
});

describe('the Frame of we_01287 (the Sons rise at Lykos while Augustus fights the Rim)', () => {
  const ids = eventEntities(s125, 'we_01287');
  const stop = stopForEvent(ids, layout, 'Battle');

  it('exists at season 125 and spans Mars and the Rim', () => {
    expect(ids).toEqual(expect.arrayContaining(['fac_sons', 'fac_augustus', 'loc_lykos', 'fac_rim', 'loc_rim']));
    expect(stop).toEqual({ kind: 'frame', ids, label: 'Battle · 2 worlds' });
  });

  it('fits every place and standard it refs inside the cell', () => {
    if (stop?.kind !== 'frame') throw new Error('expected a frame');
    const view = viewFor(stop, layout, VIEWPORT);
    const drawn = layoutAtStop(stop, layout, VIEWPORT);
    for (const id of ['loc_lykos', 'loc_rim'] as const) {
      const p = drawn.places[id];
      if (!p) throw new Error(id);
      expect(pointIn(project(p.pos, view, VIEWPORT)), id).toBe(true);
    }
    const rects = standardRects(view, drawn, stop, ids);
    expect(rects.map(([id]) => id).sort()).toEqual(['fac_augustus', 'fac_rim', 'fac_sons']);
    for (const [id, r] of rects) expect(inCell(r), id).toBe(true);
  });
});

describe('the Place stops', () => {
  for (const id of Object.keys(layout.places)) {
    it(`looks at ${id} from outside its world, with the place facing the camera`, () => {
      const view = viewFor({ kind: 'place', id: id as `loc_${string}` }, layout, VIEWPORT);
      const p = layout.places[id as `loc_${string}`];
      if (!p) throw new Error(id);
      const b = BODIES[p.body];
      expect(distance(view.position, b.pos)).toBeGreaterThan(b.r);
      expect(view.orbit).toBeNull();
      expect(pointIn(project(p.pos, view, VIEWPORT)), id).toBe(true);
    });
  }
});

describe('determinism', () => {
  it('gives the same view for the same inputs', () => {
    const stops: CameraStop[] = [SYSTEM_STOP, { kind: 'world', body: 'mars' }, { kind: 'place', id: 'loc_lykos' }];
    for (const s of stops) expect(viewFor(s, layout, VIEWPORT)).toEqual(viewFor(s, buildLayout(s125), VIEWPORT));
  });
});
