// The shape of a place's scene (docs/PLACES.md). A scene file builds one of these; stage.ts draws it.

import type { Scene, Vector3 } from 'three';
import type { PlaceView } from './view';

/** What can be pressed in every place. */
export const SPOTS = ['seat', 'people', 'news'] as const;
export type SpotId = (typeof SPOTS)[number];

export interface PlaceScene {
  scene: Scene;
  /** Where you stand. */
  eye: Vector3;
  /** Which way you face on arriving, and how far you can turn from it, in radians. */
  look: { yaw: number; pitch: number };
  reach: { yaw: number; pitch: number };
  /** How strongly lights glow, 0..1. */
  bloom: number;
  /** Where each spot's button floats. All of them can be turned to. */
  spots: Record<SpotId, Vector3>;
  /** Puts the season's state into the scene. Called once before the first frame and on every new season. */
  show: (view: PlaceView) => void;
  /** Moves what moves; `t` in seconds. Never called again under reduced motion once `t` has been set. */
  tick: (t: number) => void;
}

export type BuildPlace = () => PlaceScene;
