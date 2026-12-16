// The scene's labels: real DOM buttons over the canvas, so they read well, take focus and speak to screen readers.
// <Labels> renders them; <LabelPlacer>, inside the canvas, moves them whenever the camera or the season changes.

import { useFrame, useThree } from '@react-three/fiber';
import { useLayoutEffect, useRef, type RefObject } from 'react';
import type { FacId, LocId } from '../../../sim';
import { standardScaleAt } from '../camera';
import { placeLabels, type LabelInput, type Obstacle } from '../labels';
import { BODIES, standardList } from '../layout';
import { project, pxPerUnit, standardRect } from '../projection';
import type { BodyId, CameraStop, CameraView, Rect, SceneLayout, Vec3, Viewport } from '../types';
import { sunk } from './Cutaway';
import { labelDiscRadius, placeFacesCamera, type LabelSpec } from './model';

const KIND_CLASS: Record<LabelSpec['kind'], string> = {
  body: 'font-display text-xs/4 font-semibold tracking-[0.22em] uppercase text-text-muted',
  standard: 'font-display text-[9.5px]/3 font-semibold tracking-[0.12em] uppercase text-text',
  place: 'font-sans text-[11.5px]/[14px] font-medium text-text',
  note: 'font-sans text-[11.5px]/[14px] font-medium text-he3',
};
const BASE =
  'absolute top-0 left-0 min-h-6 rounded-panel border-0 bg-label-plate px-1.5 py-[3px] text-center whitespace-nowrap data-[state=hidden]:invisible data-[state=ghost]:pointer-events-none data-[state=ghost]:opacity-0 data-[state=ghost]:focus-visible:z-2 data-[state=ghost]:focus-visible:opacity-100';

function LabelText({ spec }: { spec: LabelSpec }) {
  return (
    <>
      <span className={spec.fallen ? 'line-through' : ''}>{spec.text}</span>
      {spec.sub && (
        <small className="block font-sans text-[10.5px]/[13px] font-normal tracking-normal text-text-faint normal-case italic">
          {spec.sub}
        </small>
      )}
    </>
  );
}

export interface LabelsProps {
  specs: readonly LabelSpec[];
  container: RefObject<HTMLDivElement | null>;
  onPick: (spec: LabelSpec) => void;
  /** The label under the pointer or with focus, or null. */
  onTip: (id: string | null, label?: HTMLElement, pointer?: { clientX: number; clientY: number }) => void;
}

export function Labels({ specs, container, onPick, onTip }: LabelsProps) {
  return (
    <div ref={container} className="pointer-events-none absolute inset-0 overflow-hidden">
      {specs.map((spec) => {
        const mark = spec.selected
          ? 'text-accent! shadow-[inset_0_0_0_1px_var(--color-accent)]'
          : spec.event
            ? 'shadow-[inset_0_0_0_1px_var(--color-event)]'
            : '';
        const common = {
          'data-id': spec.id,
          'data-state': 'hidden',
          className: `${BASE} ${KIND_CLASS[spec.kind]} ${mark}`,
        };
        return spec.kind === 'note' ? (
          <div key={spec.id} {...common} aria-hidden="true">
            <LabelText spec={spec} />
          </div>
        ) : (
          <button
            key={spec.id}
            {...common}
            data-subject={spec.id}
            className={`${common.className} pointer-events-auto max-lg:min-h-11 max-lg:min-w-11`}
            aria-label={spec.name}
            aria-pressed={spec.kind === 'body' ? undefined : spec.selected}
            onClick={() => {
              onPick(spec);
            }}
            onPointerEnter={(e) => {
              onTip(spec.id, e.currentTarget, e);
            }}
            onPointerLeave={() => {
              onTip(null);
            }}
            onFocus={(e) => {
              // Quiet after a move (WorldsNav): the label is where you already are.
              if (!e.currentTarget.closest('[data-quiet]')) onTip(spec.id, e.currentTarget);
            }}
            onBlur={() => {
              onTip(null);
            }}
          >
            <LabelText spec={spec} />
          </button>
        );
      })}
    </div>
  );
}

// ---- Placement ----

export interface PlacerInputs {
  specs: readonly LabelSpec[];
  layout: SceneLayout;
  stop: CameraStop;
  viewport: Viewport;
  /** Whether banners are drawn at all (the standards lens). */
  banners: boolean;
  /** Where the He-3 note sits. */
  note: Vec3 | null;
  fontsReady: boolean;
}

/** Half a place marker's box on screen, its ring included. */
const MARKER_PX = 7;

const boxAround = (x: number, y: number, r: number): Rect => ({ x: x - r, y: y - r, w: 2 * r, h: 2 * r });

/** The label placer's input for one label, or null when its mark can't be seen from here. */
function toInput(
  spec: LabelSpec,
  size: { w: number; h: number },
  view: CameraView,
  { layout, stop, viewport, note }: PlacerInputs,
  peel: number,
): LabelInput | null {
  const base = { id: spec.id, kind: spec.kind, size, priority: spec.selected || spec.event };
  const seen = (p: Vec3) => {
    const at = project(p, view, viewport);
    return at.depth > 0 ? at : null;
  };
  switch (spec.kind) {
    case 'note': {
      const at = note && seen(note);
      return at && { ...base, anchor: at, marker: null };
    }
    case 'place': {
      const p = layout.places[spec.id as LocId];
      if (!p || !placeFacesCamera(p, view.position, stop, base.priority)) return null;
      const at = seen(sunk(p.id, p.pos, peel));
      return at && { ...base, anchor: at, marker: boxAround(at.x, at.y, MARKER_PX) };
    }
    case 'standard': {
      const s = layout.standards[spec.id as FacId];
      const at = s && seen(s.pos);
      return at
        ? { ...base, anchor: at, marker: standardRect(s.pos, s.power, standardScaleAt(stop), view, viewport) }
        : null;
    }
    case 'body': {
      const body = BODIES[spec.id as BodyId];
      const at = seen(body.pos);
      if (!at) return null;
      // The box is smaller than the disc so a neighbour's label can tuck into its corners; the gap makes up for it.
      const r = labelDiscRadius(spec.id as BodyId, body.r) * pxPerUnit(at.depth, viewport);
      return { ...base, anchor: at, marker: boxAround(at.x, at.y, r * 0.8), gap: r * 0.2 + 6 };
    }
  }
}

/** The breadcrumb, the view buttons and the tab strip: whatever else the shell lays over the cell. */
function chromeObstacles(root: HTMLElement): Obstacle[] {
  const cell = root.getBoundingClientRect();
  const main = root.closest('main');
  const found: [Obstacle['kind'], Element][] = [
    ...[...(main?.querySelectorAll('nav') ?? [])].map((el): [Obstacle['kind'], Element] => ['crumbs', el]),
    ...[...(main?.querySelectorAll('button') ?? [])]
      .filter((el) => !root.contains(el) && !el.closest('nav'))
      .map((el): [Obstacle['kind'], Element] => ['button', el]),
    // The tabs head the view like the breadcrumb, so a banner behind them is dropped the same way.
    ...[...document.querySelectorAll('[role=tablist]')].map((el): [Obstacle['kind'], Element] => ['crumbs', el]),
    ...[...document.querySelectorAll('[data-floating]')].map((el): [Obstacle['kind'], Element] => ['button', el]),
  ];
  return found.map(([kind, el]) => {
    const r = el.getBoundingClientRect();
    return { kind, rect: { x: r.left - cell.left, y: r.top - cell.top, w: r.width, h: r.height } };
  });
}

export interface LabelPlacerProps extends PlacerInputs {
  root: RefObject<HTMLDivElement | null>;
  container: RefObject<HTMLDivElement | null>;
  view: RefObject<CameraView | null>;
  /** How open the Lykos cutaway is: Lykos's label goes down with its marker. */
  peel: RefObject<number>;
  /** Banners that sit under the breadcrumb at a Place stop and shouldn't be drawn. */
  onDropped: (ids: readonly string[]) => void;
}

export function LabelPlacer({ root, container, view, peel, onDropped, ...inputs }: LabelPlacerProps) {
  const last = useRef<{ view: CameraView; peel: number; inputs: PlacerInputs } | null>(null);
  const sizes = useRef(new Map<string, { w: number; h: number }>());
  const frames = useRef(0);

  // Nothing here is a three object, so react-three-fiber can't tell by itself that a new season needs a frame.
  const invalidate = useThree((s) => s.invalidate);
  useLayoutEffect(() => {
    invalidate();
  });

  useFrame(() => {
    const host = root.current;
    const now = view.current;
    if (!host || !container.current || !now) return;

    if (last.current?.view !== now || last.current.peel !== peel.current || !sameInputs(last.current.inputs, inputs)) {
      const old = last.current?.inputs;
      // New fonts, or a window that crossed the touch-target width, change the labels' sizes.
      if (old && (old.fontsReady !== inputs.fontsReady || old.viewport !== inputs.viewport)) sizes.current.clear();
      last.current = { view: now, peel: peel.current, inputs };
      place(host, container.current, now);
      host.dataset['camera'] = now.position.map((n) => n.toFixed(9)).join(',');
    }
    // Ready once a frame with the final fonts and textures has been drawn, so one frame after the first.
    if (inputs.fontsReady && frames.current < 2 && ++frames.current < 2) invalidate();
    if (frames.current === 2) host.dataset['ready'] = 'true';
  });

  function place(host: HTMLElement, labels: HTMLElement, now: CameraView) {
    const { specs, layout, stop, viewport, banners } = inputs;
    const elements = new Map(
      [...labels.querySelectorAll<HTMLElement>('[data-id]')].map((el) => [el.dataset['id'] ?? '', el]),
    );
    const measure = (spec: LabelSpec, el: HTMLElement) => {
      const key = `${spec.kind}|${spec.text}|${spec.sub ?? ''}`;
      const known = sizes.current.get(key);
      if (known) return known;
      const size = { w: el.offsetWidth, h: el.offsetHeight };
      sizes.current.set(key, size);
      return size;
    };
    const wanted = specs.flatMap((spec) => {
      const el = elements.get(spec.id);
      return (el && toInput(spec, measure(spec, el), now, inputs, peel.current)) ?? [];
    });
    const labelled = new Set(specs.map((s) => s.id));
    const bare: Obstacle[] = (banners ? standardList(layout) : [])
      .filter((s) => !labelled.has(s.id))
      .map((s) => ({ kind: 'banner', rect: standardRect(s.pos, s.power, standardScaleAt(stop), now, viewport) }));
    const placed = new Map(
      placeLabels({
        labels: wanted,
        obstacles: [...chromeObstacles(host), ...bare],
        cell: viewport.cell,
        stopKind: stop.kind,
      }).map((p) => [p.id, p]),
    );
    for (const [id, el] of elements) {
      const p = placed.get(id);
      el.dataset['state'] = p?.state ?? 'hidden';
      if (p) el.style.transform = `translate(${String(Math.round(p.rect.x))}px, ${String(Math.round(p.rect.y))}px)`;
    }
    onDropped([...placed.values()].filter((p) => p.dropped).map((p) => p.id));
  }
  return null;
}

const sameInputs = (a: PlacerInputs, b: PlacerInputs): boolean =>
  a.specs === b.specs &&
  a.layout === b.layout &&
  a.stop === b.stop &&
  a.viewport === b.viewport &&
  a.banners === b.banners &&
  a.note === b.note &&
  a.fontsReady === b.fontsReady;
