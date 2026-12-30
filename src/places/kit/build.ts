// Putting a scene together: many copies of one shape in a single draw, and freeing everything afterwards.

import {
  InstancedMesh,
  Material,
  Mesh,
  Object3D,
  Points,
  Sprite,
  Texture,
  type BufferGeometry,
  type Scene,
} from 'three';

export interface Copy {
  at: readonly [number, number, number];
  size?: readonly [number, number, number];
  turn?: number;
}

/** One draw call for all of them. */
export function copies(geometry: BufferGeometry, material: Material, list: readonly Copy[]): InstancedMesh {
  const mesh = new InstancedMesh(geometry, material, list.length);
  const o = new Object3D();
  list.forEach(({ at, size = [1, 1, 1], turn = 0 }, i) => {
    o.position.set(...at);
    o.scale.set(...size);
    o.rotation.set(0, turn, 0);
    o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix);
  });
  return mesh;
}

function freeMaterial(material: Material): void {
  for (const value of Object.values(material)) if (value instanceof Texture) value.dispose();
  material.dispose();
}

/** Gives back everything the graphics card holds for a scene. */
export function freeScene(scene: Scene): void {
  scene.traverse((o) => {
    if (!(o instanceof Mesh || o instanceof Points || o instanceof Sprite)) return;
    (o.geometry as BufferGeometry).dispose();
    const material = o.material as Material | Material[];
    for (const m of Array.isArray(material) ? material : [material]) freeMaterial(m);
    if (o instanceof InstancedMesh) o.dispose();
  });
  scene.clear();
}
