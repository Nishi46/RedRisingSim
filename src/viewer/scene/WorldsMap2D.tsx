// The flat map (ticket 2.10): the Worlds view without WebGL, drawn from the same layout, store and encodings as the 3D
// scene. Nothing moves when the stop changes; the stop only feeds the breadcrumb.

import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { FacId, LocId } from '../../sim';
import { useViewer } from '../StoreContext';
import { currentState } from '../worldStore';
import { Backdrop } from './map2d/Backdrop';
import { Captions } from './map2d/Captions';
import type { Size } from './map2d/placement';
import { VIEW } from './map2d/geometry';
import { Marks } from './map2d/Marks';
import './map2d/map2d.css';
import { buildFlatModel, type Caption } from './map2d/model';
import type { WorldId } from './types';

/** The map's own pixel size, or the viewBox's where nothing is laid out (jsdom). */
function useCell() {
  const ref = useRef<HTMLDivElement>(null);
  const [cell, setCell] = useState<Size>(VIEW);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const measure = () => {
      const { clientWidth: w, clientHeight: h } = el;
      if (w > 0 && h > 0) setCell((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    // Flushed at once, so the captions never lag a frame behind the map they sit on.
    const observer = new ResizeObserver(() => {
      flushSync(measure);
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
    };
  }, []);
  return { ref, cell };
}

export function WorldsMap2D() {
  const state = useViewer(currentState);
  const selection = useViewer((s) => s.selection);
  const event = useViewer((s) => s.event);
  const lenses = useViewer((s) => s.view.lenses);
  const select = useViewer((s) => s.select);
  const setStop = useViewer((s) => s.setStop);
  const { ref, cell } = useCell();
  const model = useMemo(() => buildFlatModel(state, { selection, event }, lenses), [state, selection, event, lenses]);

  const pickWorld = (body: WorldId) => {
    setStop({ kind: 'world', body });
  };
  const pickPlace = (id: LocId) => {
    select({ kind: 'node', id }, { fly: false });
    setStop({ kind: 'place', id });
  };
  const pickStandard = (id: FacId) => {
    select({ kind: 'node', id }, { fly: false });
  };
  const pickCaption = (c: Caption) => {
    if (c.kind === 'body') pickWorld(c.id as WorldId);
    else if (c.kind === 'place') pickPlace(c.id as LocId);
    else pickStandard(c.id as FacId);
  };

  return (
    // The strip above the map is left to the stage's tabs, breadcrumb and note.
    <div
      ref={ref}
      role="group"
      aria-label="Flat map of the worlds"
      className="map2d absolute inset-x-0 top-14 bottom-0 max-lg:top-24"
    >
      <svg
        viewBox={`0 0 ${String(VIEW.w)} ${String(VIEW.h)}`}
        preserveAspectRatio="xMidYMid meet"
        className="absolute inset-0 size-full"
        aria-hidden="true"
      >
        <Backdrop onWorld={pickWorld} />
        <Marks model={model} onPlace={pickPlace} onStandard={pickStandard} />
      </svg>
      <p className="pointer-events-none absolute bottom-2 left-3 m-0 max-lg:max-w-[calc(100%-120px)] text-[11px] leading-4 text-text-faint italic">
        Above, the green Mars the Golds made generations ago.
        <br />
        <span className="text-sons">Below, the Reds who are told the surface is still poison.</span>
      </p>
      <Captions model={model} cell={cell} onPick={pickCaption} />
    </div>
  );
}
