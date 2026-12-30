// @vitest-environment jsdom
// What every place's scene must do (docs/PLACES.md). It runs over all of them, so a new scene is held to it by itself.
import { BufferGeometry, InstancedMesh, Material, Mesh, PerspectiveCamera, Points, Sprite } from 'three';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { freeScene } from '../../src/places/kit/build';
import { loadPlace, SCENE_IDS } from '../../src/places/scenes';
import { SPOTS, type PlaceScene } from '../../src/places/types';
import type { PlaceView } from '../../src/places/view';

const calm: PlaceView = {
  id: 'loc_agea',
  name: 'Somewhere',
  holder: { id: 'fac_augustus', name: 'House Augustus', letter: 'A', temperament: 'cunning' },
  revolt: false,
  battle: false,
  crackdown: false,
  unrest: 20,
  garrison: 10,
  mine: { shipping: true },
  lie: true,
  season: 0,
  when: 'Spring 737 PCE',
  news: null,
};
const STATES: Record<string, Partial<PlaceView>> = {
  revolt: { revolt: true },
  battle: { battle: true },
  crackdown: { crackdown: true },
  taken: { holder: { id: 'fac_sons', name: 'The Sons of Ares', letter: 'S', temperament: null }, lie: false },
  'mine stopped': { mine: { shipping: false } },
  'no mine': { mine: null },
  winter: { season: 3 },
};

/** Everything that shows on screen, as text, so two states can be compared. */
function look(place: PlaceScene): string {
  const seen: string[] = [];
  place.scene.traverseVisible((o) => {
    const own = o as { material?: unknown; intensity?: number };
    const color = own.material instanceof Material && 'color' in own.material ? JSON.stringify(own.material.color) : '';
    seen.push(`${o.type}${color}${String(own.intensity ?? '')}`);
  });
  return seen.join();
}

beforeAll(() => {
  // jsdom has no 2D canvas; painted textures stay blank (kit/canvas.ts).
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
});

describe.each(SCENE_IDS)('%s', (id) => {
  let place: PlaceScene;
  beforeAll(async () => {
    const build = await loadPlace(id);
    if (!build) throw new Error('no scene');
    place = build();
  });

  it('shows every state and comes back to calm', () => {
    place.show(calm);
    place.tick(40);
    const before = look(place);
    for (const state of Object.values(STATES)) {
      place.show({ ...calm, ...state });
      place.tick(41);
      place.show(calm);
      expect(look(place)).toBe(before);
    }
    for (const state of ['revolt', 'battle', 'crackdown']) {
      place.show({ ...calm, ...STATES[state] });
      expect(look(place), state).not.toBe(before);
    }
  });

  it('places nothing at an impossible point', () => {
    place.scene.updateMatrixWorld();
    place.scene.traverse((o) => {
      expect(o.matrixWorld.elements.every(Number.isFinite), o.type).toBe(true);
      if (o instanceof InstancedMesh) expect(o.instanceMatrix.array.every(Number.isFinite)).toBe(true);
    });
  });

  it('keeps every spot where you can see it on arriving, or by turning', () => {
    const camera = new PerspectiveCamera(58, 1.4, 0.1, 1400);
    camera.position.copy(place.eye);
    for (const spot of SPOTS) {
      const seen = [-1, -0.5, 0, 0.5, 1].some((turn) => {
        camera.rotation.set(place.look.pitch, place.look.yaw + turn * place.reach.yaw, 0, 'YXZ');
        camera.updateMatrixWorld();
        const at = place.spots[spot].clone().project(camera);
        return at.z < 1 && Math.abs(at.x) < 0.9 && Math.abs(at.y) < 0.9;
      });
      expect(seen, spot).toBe(true);
    }
  });

  it('stays light enough to draw', () => {
    let triangles = 0;
    let draws = 0;
    place.scene.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      const g = o.geometry as BufferGeometry;
      draws += 1;
      triangles +=
        ((g.index?.count ?? g.getAttribute('position').count) / 3) * (o instanceof InstancedMesh ? o.count : 1);
    });
    expect(triangles).toBeLessThan(450_000);
    expect(draws).toBeLessThan(160);
  });

  it('gives everything back when it goes', () => {
    const held = new Set<BufferGeometry | Material>();
    place.scene.traverse((o) => {
      if (!(o instanceof Mesh || o instanceof Points || o instanceof Sprite)) return;
      held.add(o.geometry as BufferGeometry);
      for (const m of [o.material].flat() as Material[]) held.add(m);
    });
    const freed = new Set<unknown>();
    for (const thing of held)
      (thing as Material).addEventListener('dispose', () => {
        freed.add(thing);
      });
    freeScene(place.scene);
    expect(freed.size).toBe(held.size);
    expect(place.scene.children).toHaveLength(0);
  });
});
