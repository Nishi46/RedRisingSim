// Puts the camera at its stop. Seasons never move it: only a new stop, a resized cell or a new world does. Moves are
// cuts for now; flights and orbiting (ticket 2.8) animate `view` here.

import { useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import { PerspectiveCamera } from 'three';
import { viewFor } from '../camera';
import type { CameraStop, CameraView, SceneLayout, Viewport } from '../types';

export interface CameraRigProps {
  stop: CameraStop;
  layout: SceneLayout;
  viewport: Viewport;
  seed: number;
  /** Where the camera is now; the label placer projects with it. */
  view: RefObject<CameraView | null>;
}

export function CameraRig({ stop, layout, viewport, seed, view }: CameraRigProps) {
  const camera = useThree((s) => s.camera);
  const invalidate = useThree((s) => s.invalidate);
  const latest = useRef(layout);
  useLayoutEffect(() => {
    latest.current = layout;
  }, [layout]);

  useLayoutEffect(() => {
    if (!(camera instanceof PerspectiveCamera)) return;
    const { width, height, cell } = viewport;
    const next = viewFor(stop, latest.current, viewport);
    view.current = next;
    camera.position.set(...next.position);
    camera.up.set(0, 1, 0);
    camera.lookAt(...next.target);
    camera.aspect = width / height;
    // The window-sized picture camera.ts describes, centred on the cell and cut down to it.
    camera.setViewOffset(width, height, (width - cell.w) / 2, (height - cell.h) / 2, cell.w, cell.h);
    camera.updateMatrixWorld();
    invalidate();
  }, [camera, invalidate, stop, viewport, seed, view]);
  return null;
}

/** Hands a lost WebGL context to the stage. Removed on unmount, because r3f drops the context on purpose then. */
export function ContextGuard({ onContextLost }: { onContextLost: () => void }) {
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    const canvas = gl.domElement;
    const lost = (e: Event) => {
      e.preventDefault();
      onContextLost();
    };
    canvas.addEventListener('webglcontextlost', lost);
    return () => {
      canvas.removeEventListener('webglcontextlost', lost);
    };
  }, [gl, onContextLost]);
  return null;
}
