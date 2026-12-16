// Where the flat map's captions go: the 3D view's label placer (labels.ts) in the cell's own pixels. Marks scale with
// the map; captions don't, so the placer runs on the fitted boxes and the measured caption sizes. Pure.

import { LABEL_GAP, placeLabels, type LabelInput, type Obstacle, type PlacedLabel } from '../labels';
import type { Rect } from '../types';
import { fitView, toScreen } from './geometry';
import type { FlatModel } from './model';

export interface Size {
  w: number;
  h: number;
}

export const HE3_NOTE = 'he3-note';
/** The stage's round buttons, bottom right of the cell (WorldsStage: home and cinematic). */
export const STAGE_BUTTONS: Size = { w: 92, h: 48 };
/** The Lie's two lines, bottom left of the cell. */
export const LIE_NOTE: Size = { w: 312, h: 48 };

/** A caption's likely size before it is measured (the first paint, and jsdom). */
export function estimateSize(c: { kind: string; text: string; sub: string | null }): Size {
  const letter = c.kind === 'place' || c.kind === 'note' ? 6.2 : c.kind === 'body' ? 12.5 : 9;
  return {
    w: Math.ceil(Math.max(c.text.length * letter, (c.sub?.length ?? 0) * 5.4) + 10),
    h: c.sub ? 32 : 18,
  };
}

export function placeCaptions(
  model: FlatModel,
  cell: Size,
  measured: ReadonlyMap<string, Size>,
): Map<string, PlacedLabel> {
  const fit = fitView(cell.w, cell.h);
  const inputs: LabelInput[] = [];
  const ghosts: PlacedLabel[] = [];
  const obstacles: Obstacle[] = [
    { kind: 'button', rect: { x: cell.w - STAGE_BUTTONS.w, y: cell.h - STAGE_BUTTONS.h, ...STAGE_BUTTONS } },
    { kind: 'lie', rect: { x: 0, y: cell.h - LIE_NOTE.h, ...LIE_NOTE } },
  ];
  for (const c of model.captions) {
    const size = measured.get(c.id) ?? estimateSize(c);
    const marker = toScreen(c.box, fit);
    const x = fit.ox + c.anchor.x * fit.k;
    if (c.repeat) {
      const rect: Rect = { x: x - size.w / 2, y: marker.y + marker.h + LABEL_GAP, ...size };
      ghosts.push({ id: c.id, state: 'ghost', rect, dropped: false });
      obstacles.push({ kind: 'marker', rect: marker });
      continue;
    }
    inputs.push({
      id: c.id,
      kind: c.kind,
      anchor: { x, y: fit.oy + c.anchor.y * fit.k },
      size,
      marker,
      priority: c.halo !== null,
    });
  }
  if (model.he3) {
    const { at, label } = model.he3;
    inputs.push({
      id: HE3_NOTE,
      kind: 'note',
      anchor: { x: fit.ox + at.x * fit.k, y: fit.oy + at.y * fit.k },
      size: measured.get(HE3_NOTE) ?? estimateSize({ kind: 'note', text: label, sub: null }),
      marker: null,
    });
  }
  const placed = placeLabels({ labels: inputs, obstacles, cell: { x: 0, y: 0, ...cell }, stopKind: 'system' });
  return new Map([...placed, ...ghosts].map((p) => [p.id, p]));
}
