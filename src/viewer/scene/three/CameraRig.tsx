// Puts the camera at its stop. A new stop flies there (a cut under reduced motion); a resized cell or a new world is a
// cut. Seasons never move it. At a World stop you can orbit: drag or one finger turns, scroll or pinch zooms.

import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import { PerspectiveCamera } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { viewFor } from '../camera';
import { clearOfWorlds, flightAt, flightMs } from '../flight';
import { stopKey } from '../navigation';
import type { CameraStop, CameraView, SceneLayout, Viewport } from '../types';

/** How far from straight up or down the orbit stops, in radians. */
const POLE_GAP = 0.15;

export interface CameraRigProps {
  stop: CameraStop;
  layout: SceneLayout;
  viewport: Viewport;
  seed: number;
  reduced: boolean;
  /** Where the camera is now; the label placer projects with it. */
  view: RefObject<CameraView | null>;
  /** Carries data-at: the stop the camera has arrived at, absent in flight. */
  root: RefObject<HTMLDivElement | null>;
  onDrag: () => void;
  /** The camera has come to rest at this stop. */
  onArrive: (stop: CameraStop) => void;
}

interface Flight {
  from: CameraView;
  to: CameraView;
  ms: number;
  /** Set on the first frame, so a slow render doesn't eat the start of the flight. */
  start: number | null;
}

export function CameraRig({ stop, layout, viewport, seed, reduced, view, root, onDrag, onArrive }: CameraRigProps) {
  const camera = useThree((s) => s.camera);
  const canvas = useThree((s) => s.gl.domElement);
  const invalidate = useThree((s) => s.invalidate);
  const latest = useRef(layout);
  const flight = useRef<Flight | null>(null);
  const controls = useRef<OrbitControls | null>(null);
  const last = useRef<{ stop: CameraStop; viewport: Viewport; seed: number } | null>(null);

  useLayoutEffect(() => {
    latest.current = layout;
  }, [layout]);

  useLayoutEffect(() => {
    const orbit = new OrbitControls(camera, canvas);
    orbit.enabled = false;
    orbit.enablePan = false;
    orbit.minPolarAngle = POLE_GAP;
    orbit.maxPolarAngle = Math.PI - POLE_GAP;
    const redraw = () => {
      invalidate();
    };
    orbit.addEventListener('change', redraw);
    orbit.addEventListener('start', onDrag);
    controls.current = orbit;
    return () => {
      orbit.dispose();
      controls.current = null;
    };
  }, [camera, canvas, invalidate, onDrag]);

  useLayoutEffect(() => {
    if (controls.current) controls.current.enableDamping = !reduced;
  }, [reduced]);

  const show = (next: CameraView) => {
    view.current = next;
    camera.position.set(...next.position);
    camera.up.set(0, 1, 0);
    camera.lookAt(...next.target);
    camera.updateMatrixWorld();
  };

  const arrive = (at: CameraView) => {
    flight.current = null;
    show(at);
    const orbit = controls.current;
    if (orbit) {
      orbit.enabled = at.orbit !== null;
      orbit.target.set(...at.target);
      orbit.minDistance = at.orbit?.minDistance ?? 0;
      orbit.maxDistance = at.orbit?.maxDistance ?? Infinity;
    }
    if (root.current) root.current.dataset['at'] = stopKey(stop);
    onArrive(stop);
  };

  useLayoutEffect(() => {
    if (!(camera instanceof PerspectiveCamera)) return;
    const { width, height, cell } = viewport;
    camera.aspect = width / height;
    // The window-sized picture camera.ts describes, centred on the cell and cut down to it.
    camera.setViewOffset(width, height, (width - cell.w) / 2, (height - cell.h) / 2, cell.w, cell.h);

    const before = last.current;
    last.current = { stop, viewport, seed };
    const from = view.current;
    const to = viewFor(stop, latest.current, viewport);
    if (!before || !from || before.seed !== seed) arrive(to);
    else if (before.stop !== stop) {
      if (reduced) arrive(to);
      else {
        flight.current = { from, to, ms: flightMs(from, to), start: null };
        if (controls.current) controls.current.enabled = false;
        if (root.current) delete root.current.dataset['at'];
      }
    } else if (before.viewport !== viewport) {
      if (flight.current && !reduced) flight.current.to = to;
      else arrive(to);
    } else if (reduced && flight.current) arrive(flight.current.to); // turned on mid-flight: end it as a cut
    invalidate();
  }, [camera, invalidate, stop, viewport, seed, view, reduced]);

  useFrame(() => {
    const f = flight.current;
    if (f) {
      const now = performance.now();
      f.start ??= now;
      const t = (now - f.start) / f.ms;
      if (t >= 1) arrive(f.to);
      else show(flightAt(f.from, f.to, t));
      invalidate();
      return;
    }
    const orbit = controls.current;
    const at = view.current;
    if (!orbit?.enabled || !at || !orbit.update()) return;
    show({ ...at, position: clearOfWorlds(camera.position.toArray()) });
    invalidate();
  });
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
