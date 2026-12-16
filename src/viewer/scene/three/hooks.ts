// Browser facts the scene needs: the cell's size, live reduced motion, and whether the fonts are in.

import { useLayoutEffect, useEffect, useState, useSyncExternalStore, type RefObject } from 'react';
import type { Viewport } from '../types';

const MOTION = '(prefers-reduced-motion: reduce)';

/** Read live: turning the setting on stops the ambient motion at once. */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const query = matchMedia(MOTION);
      query.addEventListener('change', onChange);
      return () => {
        query.removeEventListener('change', onChange);
      };
    },
    () => matchMedia(MOTION).matches,
  );
}

/**
 * The canvas covers only the cell, so the cell sits at 0, 0 and every screen position is relative to it. The window's
 * size still sets the focal length (camera.ts), so things keep their designed size on screen.
 */
export function useCellViewport(ref: RefObject<HTMLElement | null>): Viewport | null {
  const [viewport, setViewport] = useState<Viewport | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const next = { width: innerWidth, height: innerHeight, w: el.clientWidth, h: el.clientHeight };
      if (next.w === 0 || next.h === 0) return;
      setViewport((v) =>
        v?.width === next.width && v.height === next.height && v.cell.w === next.w && v.cell.h === next.h
          ? v
          : { width: next.width, height: next.height, cell: { x: 0, y: 0, w: next.w, h: next.h } },
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      removeEventListener('resize', measure);
    };
  }, [ref]);
  return viewport;
}

/** True once the faces painted into textures and measured in labels have loaded (or failed to). */
export function useFontsReady(): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let live = true;
    const faces = ['600 30px Cinzel', '500 12px "IBM Plex Sans"', 'italic 400 11px "IBM Plex Sans"'];
    void Promise.allSettled(faces.map((f) => document.fonts.load(f))).then(() => {
      if (live) setReady(true);
    });
    return () => {
      live = false;
    };
  }, []);
  return ready;
}
