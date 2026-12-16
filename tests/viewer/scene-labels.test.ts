import { describe, expect, it } from 'vitest';
import {
  LABEL_GAP,
  LIMB_FACING,
  arrowOrder,
  facing,
  overlaps,
  placeLabelVisible,
  placeLabels,
  type LabelInput,
  type Obstacle,
  type PlacedLabel,
} from '../../src/viewer/scene/labels';
import type { Rect } from '../../src/viewer/scene/types';

const CELL: Rect = { x: 248, y: 76, w: 836, h: 566 };
const CRUMBS: Obstacle = { kind: 'crumbs', rect: { x: 256, y: 84, w: 180, h: 28 } };
const BUTTONS: Obstacle = { kind: 'button', rect: { x: 980, y: 606, w: 96, h: 28 } };

const box = (x: number, y: number, s: number): Rect => ({ x: x - s / 2, y: y - s / 2, w: s, h: s });
const banner = (x: number, y: number, h = 40): Rect => ({ x: x - h * 0.4, y: y - h, w: h * 0.8, h });

function place(id: string, x: number, y: number, extra: Partial<LabelInput> = {}): LabelInput {
  return { id, kind: 'place', anchor: { x, y }, size: { w: 70, h: 18 }, marker: box(x, y, 14), ...extra };
}
function standard(id: string, x: number, y: number): LabelInput {
  return { id, kind: 'standard', anchor: { x, y }, size: { w: 90, h: 18 }, marker: banner(x, y) };
}
function body(id: string, x: number, y: number, r: number): LabelInput {
  return { id, kind: 'body', anchor: { x, y }, size: { w: 60, h: 22 }, marker: box(x, y, 1.6 * r), gap: 0.2 * r + 6 };
}

// 25 labels: two worlds, nine places clustered on Mars, seven standards in an arc, a moon and a note, then six more
// places crowded together so some must ghost. Deterministic, like the scene at the Mars stop.
function fixture(): LabelInput[] {
  const out: LabelInput[] = [body('mars', 640, 380, 150), body('phobos', 930, 300, 14)];
  const placeAt: [number, number][] = [
    [600, 330],
    [690, 300],
    [560, 380],
    [700, 390],
    [640, 450],
    [930, 300],
    [520, 300],
    [760, 340],
    [610, 410],
  ];
  placeAt.forEach(([x, y], i) => out.push(place(`loc_${String(i)}`, x, y)));
  [480, 560, 640, 720, 800, 380, 880].forEach((x, i) => out.push(standard(`fac_${String(i)}`, x, 200)));
  out.push({ id: 'note', kind: 'note', anchor: { x: 400, y: 560 }, size: { w: 120, h: 18 }, marker: null });
  for (let i = 0; i < 6; i++) out.push(place(`loc_crowd${String(i)}`, 1000 + (i % 3) * 6, 500 + Math.floor(i / 3) * 6));
  return out;
}

const shown = (r: PlacedLabel[]): PlacedLabel[] => r.filter((l) => l.state === 'placed');

describe('placeLabels', () => {
  const labels = fixture();
  const obstacles: Obstacle[] = [CRUMBS, BUTTONS];
  const result = placeLabels({ labels, obstacles, cell: CELL, stopKind: 'world' });

  it('has 25 labels and returns one result per label, in input order', () => {
    expect(labels).toHaveLength(25);
    expect(result.map((r) => r.id)).toEqual(labels.map((l) => l.id));
  });

  it('never overlaps two placed labels', () => {
    const placed = shown(result);
    expect(placed.length).toBeGreaterThan(15);
    for (let i = 0; i < placed.length; i++)
      for (let j = i + 1; j < placed.length; j++) {
        const a = placed[i] as PlacedLabel;
        const b = placed[j] as PlacedLabel;
        expect(overlaps(a.rect, b.rect, 0), `${a.id} × ${b.id}`).toBe(false);
      }
  });

  it('never covers a marker, a banner or the view chrome (discs block every label but a place label)', () => {
    for (const r of shown(result)) {
      const self = labels.find((l) => l.id === r.id) as LabelInput;
      for (const l of labels) {
        if (!l.marker) continue;
        if (l.kind === 'body' && self.kind === 'place') continue;
        expect(overlaps(r.rect, l.marker, 0), `${r.id} over ${l.id}'s marker`).toBe(false);
      }
      for (const o of obstacles) expect(overlaps(r.rect, o.rect, 0), `${r.id} over ${o.kind}`).toBe(false);
    }
  });

  it('keeps every placed label inside the cell, at least the gap clear of its own mark', () => {
    for (const r of shown(result)) {
      expect(r.rect.x).toBeGreaterThanOrEqual(CELL.x);
      expect(r.rect.y).toBeGreaterThanOrEqual(CELL.y);
      expect(r.rect.x + r.rect.w).toBeLessThanOrEqual(CELL.x + CELL.w);
      expect(r.rect.y + r.rect.h).toBeLessThanOrEqual(CELL.y + CELL.h);
      const self = labels.find((l) => l.id === r.id) as LabelInput;
      if (self.marker && self.kind !== 'body') expect(overlaps(r.rect, self.marker, LABEL_GAP - 0.01)).toBe(false);
    }
  });

  it('turns a label with no free slot into a ghost, still returned (focusable) at its first slot', () => {
    const ghosts = result.filter((r) => r.state === 'ghost');
    expect(ghosts.some((g) => g.id.startsWith('loc_crowd'))).toBe(true);
    const placed = shown(result);
    for (const g of ghosts) {
      const self = labels.find((l) => l.id === g.id) as LabelInput;
      const m = self.marker as Rect;
      const { w, h } = self.size;
      // the first slot: centred below its mark
      expect(g.rect).toEqual({ x: self.anchor.x - w / 2, y: m.y + m.h + LABEL_GAP, w, h });
      expect(g.dropped).toBe(false);
      // and truly no slot was free: each is off the cell or blocked by a marker, the chrome or a placed label
      const cy = m.y + m.h / 2;
      const options: Rect[] = [
        g.rect,
        { x: self.anchor.x - w / 2, y: m.y - LABEL_GAP - h, w, h },
        { x: m.x + m.w + LABEL_GAP, y: cy - h / 2, w, h },
        { x: m.x - LABEL_GAP - w, y: cy - h / 2, w, h },
      ];
      const blockers = [
        ...labels.filter((l) => l.marker && !(l.kind === 'body' && self.kind === 'place')).map((l) => l.marker as Rect),
        ...obstacles.map((o) => o.rect),
        ...placed.map((p) => p.rect),
      ];
      for (const o of options) {
        const off = o.x < CELL.x || o.y < CELL.y || o.x + o.w > CELL.x + CELL.w || o.y + o.h > CELL.y + CELL.h;
        expect(off || blockers.some((b) => overlaps(o, b)), `${g.id} had a free slot`).toBe(true);
      }
    }
  });

  it('places the first slot (below) when it is free', () => {
    const r = placeLabels({ labels: [place('loc_a', 600, 300)], obstacles: [], cell: CELL, stopKind: 'world' });
    expect(r[0]?.state).toBe('placed');
    expect(r[0]?.rect.y).toBeCloseTo(300 + 7 + LABEL_GAP, 9);
  });

  it('places selected and highlighted labels first', () => {
    const below = 300 + 7 + LABEL_GAP;
    const a = place('loc_a', 600, 300);
    const b = place('loc_b', 610, 300);
    const plain = placeLabels({ labels: [a, b], obstacles: [], cell: CELL, stopKind: 'world' });
    const pri = placeLabels({ labels: [a, { ...b, priority: true }], obstacles: [], cell: CELL, stopKind: 'world' });
    // both want the slot below; whoever places first gets it, the other goes above
    expect(plain[0]?.rect.y).toBeCloseTo(below, 9);
    expect(plain[1]?.rect.y).toBeLessThan(300);
    expect(pri[1]?.rect.y).toBeCloseTo(below, 9);
    expect(pri[0]?.rect.y).toBeLessThan(300);
  });

  it('hides a label whose mark is outside the cell', () => {
    const r = placeLabels({ labels: [place('loc_a', 100, 300)], obstacles: [], cell: CELL, stopKind: 'world' });
    expect(r[0]?.state).toBe('hidden');
  });

  it('treats the Lie card as an obstacle', () => {
    const lie: Obstacle = {
      kind: 'lie',
      rect: { x: CELL.x + CELL.w / 2 - 178, y: CELL.y + CELL.h - 80, w: 356, h: 62 },
    };
    const x = CELL.x + CELL.w / 2;
    const y = lie.rect.y - 14; // the below slot would land on the card
    const r = placeLabels({ labels: [place('loc_lykos', x, y)], obstacles: [lie], cell: CELL, stopKind: 'place' });
    expect(r[0]?.state).toBe('placed');
    if (r[0]) expect(overlaps(r[0].rect, lie.rect, 0)).toBe(false);
  });

  it('at a Place stop, drops a banner whose pole sits under the breadcrumb, and frees its spot', () => {
    const hidden = standard('fac_hidden', CRUMBS.rect.x + 40, CRUMBS.rect.y + 20);
    const other = place('loc_a', CRUMBS.rect.x + 40, CRUMBS.rect.y + 70);
    const atPlace = placeLabels({ labels: [hidden, other], obstacles: [CRUMBS], cell: CELL, stopKind: 'place' });
    expect(atPlace[0]).toMatchObject({ state: 'ghost', dropped: true });
    expect(atPlace[1]?.state).toBe('placed');
    // The pole may clear the breadcrumb while the banner above it doesn't.
    const poking = standard('fac_poking', CRUMBS.rect.x + 40, CRUMBS.rect.y + CRUMBS.rect.h + 20);
    const half = placeLabels({ labels: [poking], obstacles: [CRUMBS], cell: CELL, stopKind: 'place' });
    expect(half[0]?.dropped).toBe(true);
    const atWorld = placeLabels({ labels: [hidden], obstacles: [CRUMBS], cell: CELL, stopKind: 'world' });
    expect(atWorld[0]?.dropped).toBe(false);
  });

  it('is deterministic', () => {
    expect(placeLabels({ labels, obstacles, cell: CELL, stopKind: 'world' })).toEqual(result);
  });
});

describe('the limb', () => {
  it('hides a place on the far side or within ~10° of the limb, unless highlighted', () => {
    const normal = [0, 0, 1] as const;
    const front = facing([0, 0, 10], [0, 0, 1], normal);
    expect(front).toBeCloseTo(1, 9);
    expect(placeLabelVisible(front, false)).toBe(true);
    const nearLimb = facing([10, 0, 1.5], [0, 0, 1], normal); // grazing
    expect(nearLimb).toBeLessThan(LIMB_FACING);
    expect(nearLimb).toBeGreaterThan(0);
    expect(placeLabelVisible(nearLimb, false)).toBe(false);
    expect(placeLabelVisible(nearLimb, true)).toBe(true);
    expect(placeLabelVisible(facing([0, 0, -10], [0, 0, 1], normal), true)).toBe(false);
  });
});

describe('arrowOrder', () => {
  it('orders worlds from the Sun outward, then places by world north to south, then standards left to right', () => {
    const order = arrowOrder([
      { id: 'fac_b', kind: 'standard', x: 300 },
      { id: 'saturn', kind: 'body', body: 'saturn' },
      { id: 'loc_rim', kind: 'place', body: 'saturn', lat: 30 },
      { id: 'loc_lykos', kind: 'place', body: 'mars', lat: -24 },
      { id: 'fac_a', kind: 'standard', x: 100 },
      { id: 'loc_yorkton', kind: 'place', body: 'mars', lat: 31 },
      { id: 'earth', kind: 'body', body: 'earth' },
      { id: 'mars', kind: 'body', body: 'mars' },
      { id: 'loc_phobos', kind: 'place', body: 'phobos', lat: 10 },
    ]);
    expect(order).toEqual([
      'earth',
      'mars',
      'saturn',
      'loc_yorkton',
      'loc_lykos',
      'loc_phobos',
      'loc_rim',
      'fac_a',
      'fac_b',
    ]);
  });
});
