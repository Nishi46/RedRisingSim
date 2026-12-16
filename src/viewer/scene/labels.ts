// The label placer (viewer.md § "Layout is view data", "Keyboard map"). Pure: it takes screen anchors and measured
// sizes and returns rects, so the 3D view (2.7) and the flat map (2.10) share it. One pass over ~25 labels a frame.
//
// Each label tries below, above, right and left of its mark, at least LABEL_GAP clear of it, and takes the first slot
// inside the cell that hits no other label, marker, banner, the breadcrumb, the view buttons or the Lie card. Discs
// don't block place labels (places sit on them). With no free slot a label becomes a ghost: invisible but still in the
// Tab and arrow order, and shown when focused. Selected and event-highlighted labels place first.

import type { BodyId, CameraStop, Rect, Vec3 } from './types';
import { dot, normalize, sub } from './projection';

/** Pixels between a label and its own mark. */
export const LABEL_GAP = 6;
/** Pixels kept clear between a label and anything else. */
export const LABEL_PAD = 3;
/** A place label hides when its place faces the camera less than this (~10° from the limb), unless highlighted. */
export const LIMB_FACING = 0.18;

export type LabelKind = 'body' | 'standard' | 'place' | 'note';

export interface LabelInput {
  id: string;
  kind: LabelKind;
  /** The mark's anchor on screen: a body's or place's centre, the foot of a standard's pole. */
  anchor: { x: number; y: number };
  /** Measured label size in pixels. */
  size: { w: number; h: number };
  /** The mark's box: slots sit around it, and it blocks other labels. Null for a bare anchor. */
  marker: Rect | null;
  /** Override the gap to the mark, e.g. a body whose disc box is smaller than its disc. */
  gap?: number;
  /** Selected or event-highlighted: placed first. */
  priority?: boolean;
}

/** Things in the view that labels must not cover. Banners here are standards without a label of their own. */
export type ObstacleKind = 'banner' | 'crumbs' | 'button' | 'lie' | 'marker';

export interface Obstacle {
  kind: ObstacleKind;
  rect: Rect;
}

export interface PlaceLabelsInput {
  labels: readonly LabelInput[];
  obstacles: readonly Obstacle[];
  /** The unobstructed cell: labels stay inside it, and a mark outside it hides its label. */
  cell: Rect;
  stopKind: CameraStop['kind'];
}

export interface PlacedLabel {
  id: string;
  /** placed: shown at rect; ghost: invisible but focusable, shown at rect when focused; hidden: not in the view. */
  state: 'placed' | 'ghost' | 'hidden';
  rect: Rect;
  /** A standard whose pole sits under the breadcrumb at a Place stop: draw no banner, ghost its label. */
  dropped: boolean;
}

/** True when two rects come within `pad` pixels of each other. */
export function overlaps(a: Rect, b: Rect, pad = LABEL_PAD): boolean {
  return a.x < b.x + b.w + pad && b.x < a.x + a.w + pad && a.y < b.y + b.h + pad && b.y < a.y + a.h + pad;
}

const contains = (r: Rect, p: { x: number; y: number }): boolean =>
  p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;

const inside = (r: Rect, cell: Rect): boolean =>
  r.x >= cell.x && r.y >= cell.y && r.x + r.w <= cell.x + cell.w && r.y + r.h <= cell.y + cell.h;

const RANK: Record<LabelKind, number> = { body: 0, standard: 1, place: 2, note: 3 };

/** Below, above, right, left of the mark (or the anchor when there's none). */
function slots(l: LabelInput): Rect[] {
  const m = l.marker ?? { x: l.anchor.x, y: l.anchor.y, w: 0, h: 0 };
  const g = l.gap ?? LABEL_GAP;
  const { w, h } = l.size;
  const cx = l.anchor.x;
  const cy = m.y + m.h / 2;
  return [
    { x: cx - w / 2, y: m.y + m.h + g, w, h },
    { x: cx - w / 2, y: m.y - g - h, w, h },
    { x: m.x + m.w + g, y: cy - h / 2, w, h },
    { x: m.x - g - w, y: cy - h / 2, w, h },
  ];
}

interface Taken {
  rect: Rect;
  /** A body's disc: place labels may sit on it. */
  disc: boolean;
}

export function placeLabels(input: PlaceLabelsInput): PlacedLabel[] {
  const { labels, obstacles, cell, stopKind } = input;
  const crumbs = obstacles.filter((o) => o.kind === 'crumbs').map((o) => o.rect);
  const dropped = new Set(
    stopKind === 'place'
      ? labels.filter((l) => l.kind === 'standard' && crumbs.some((c) => contains(c, l.anchor))).map((l) => l.id)
      : [],
  );
  const visible = labels.filter((l) => contains(cell, l.anchor));
  const taken: Taken[] = [
    ...obstacles.map((o) => ({ rect: o.rect, disc: false })),
    ...visible.flatMap((l) => (l.marker && !dropped.has(l.id) ? [{ rect: l.marker, disc: l.kind === 'body' }] : [])),
  ];
  const order = visible
    .map((l, i) => ({ l, i }))
    .sort((a, b) => Number(!!b.l.priority) - Number(!!a.l.priority) || RANK[a.l.kind] - RANK[b.l.kind] || a.i - b.i);

  const out = new Map<string, PlacedLabel>();
  for (const { l } of order) {
    const options = slots(l);
    const first = options[0] as Rect;
    if (dropped.has(l.id)) {
      out.set(l.id, { id: l.id, state: 'ghost', rect: first, dropped: true });
      continue;
    }
    const free = options.find(
      (r) => inside(r, cell) && !taken.some((t) => !(t.disc && l.kind === 'place') && overlaps(r, t.rect)),
    );
    if (free) taken.push({ rect: free, disc: false });
    out.set(l.id, { id: l.id, state: free ? 'placed' : 'ghost', rect: free ?? first, dropped: false });
  }
  return labels.map(
    (l) =>
      out.get(l.id) ?? {
        id: l.id,
        state: 'hidden',
        rect: { x: l.anchor.x, y: l.anchor.y, w: l.size.w, h: l.size.h },
        dropped: false,
      },
  );
}

// ---- The limb ----

/** How squarely a place faces the camera: 1 head-on, 0 on the limb, negative on the far side. */
export function facing(cameraPos: Vec3, point: Vec3, normal: Vec3): number {
  return dot(normalize(sub(cameraPos, point)), normal);
}

/** A place label shows only when its place faces the camera enough; a highlighted one shows up to the limb itself. */
export const placeLabelVisible = (facingValue: number, highlighted: boolean): boolean =>
  facingValue >= (highlighted ? 0 : LIMB_FACING);

// ---- View chrome ----

/** The Lie card's default size: two 20 px lines, 10 px padding, at most 560 px wide. */
export const LIE_CARD_SIZE = { w: 560, h: 62 } as const;
/** The Lie card floats this far above the cell's bottom edge. */
export const LIE_CARD_BOTTOM = 18;

/** Where the Lie card sits (centred at the bottom of the cell), so labels can avoid it. Pass a measured size. */
export function lieCardRect(cell: Rect, size: { w: number; h: number } = LIE_CARD_SIZE): Rect {
  const w = Math.min(size.w, cell.w);
  return { x: cell.x + cell.w / 2 - w / 2, y: cell.y + cell.h - LIE_CARD_BOTTOM - size.h, w, h: size.h };
}

// ---- Arrow order ----

export type OrderItem =
  | { id: string; kind: 'body'; body: BodyId }
  | { id: string; kind: 'place'; body: BodyId; lat: number }
  | { id: string; kind: 'standard'; x: number };

/** Bodies from the Sun outward; places are grouped by these too (Phobos after Mars). */
const SUNWARD: readonly BodyId[] = ['earth', 'luna', 'mars', 'phobos', 'saturn'];

/**
 * Tab and ←/→ order at a stop: worlds from the Sun outward, then places by world and north to south, then standards
 * left to right on screen. Ties by id. Ghost labels are included by the caller.
 */
export function arrowOrder(items: readonly OrderItem[]): string[] {
  const rank = (it: OrderItem): number => (it.kind === 'body' ? 0 : it.kind === 'place' ? 1 : 2);
  const key = (it: OrderItem): number =>
    it.kind === 'body'
      ? SUNWARD.indexOf(it.body)
      : it.kind === 'place'
        ? SUNWARD.indexOf(it.body) * 1000 - it.lat
        : it.x;
  return [...items]
    .sort((a, b) => rank(a) - rank(b) || key(a) - key(b) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    .map((it) => it.id);
}
