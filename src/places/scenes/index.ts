// Which places can be stood in, each its own download. A place not listed here is still seen from above.

import type { LocId } from '../../sim';
import type { BuildPlace } from '../types';

const SCENES: Partial<Record<LocId, () => Promise<BuildPlace>>> = {
  loc_agea: () => import('./agea').then((m) => m.agea),
  loc_lykos: () => import('./lykos').then((m) => m.lykos),
};

/** The places that have a scene. */
export const SCENE_IDS = Object.keys(SCENES) as LocId[];
export const hasScene = (id: LocId): boolean => id in SCENES;
export const loadPlace = (id: LocId): Promise<BuildPlace> | null => SCENES[id]?.() ?? null;
