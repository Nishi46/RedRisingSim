// What a war or a crackdown brings to a place: warships overhead trading fire, and ranks of soldiers on the ground.

import {
  BoxGeometry,
  CapsuleGeometry,
  ConeGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  PointLight,
  Vector3,
  type InstancedMesh,
  type Texture,
} from 'three';
import { copies } from './build';
import { PAINT } from './palette';
import { lights, litWalls } from './parts';

/** One warship, about 46 long, its bow toward +x. */
export function warship(): Group {
  const ship = new Group();
  const hull = new Mesh(
    new ConeGeometry(5, 46, 6),
    new MeshStandardMaterial({ color: 0x4a3c38, roughness: 0.6, metalness: 0.4 }),
  );
  hull.rotation.z = -Math.PI / 2;
  hull.scale.set(0.5, 1, 1.3);
  const bridge = new Mesh(new BoxGeometry(12, 3, 7), litWalls(0x4a3c38, PAINT.shipLight, 0.5, [0.8, 0.8]).material);
  bridge.position.set(-14, 2.6, 0);
  ship.add(hull, bridge);
  return ship;
}

export interface Battle {
  group: Group;
  tick: (t: number) => void;
}

/** Two lines of ships facing each other around `at`, with fire going between them. */
export function battle(at: readonly [number, number, number], glow: Texture): Battle {
  const group = new Group();
  group.position.set(...at);
  for (let i = 0; i < 6; i++) {
    const side = i % 2 ? 1 : -1;
    const ship = warship();
    ship.position.set(side * (62 + (i % 3) * 16), (i % 3) * 13 - 10, i * 9 - 24);
    ship.rotation.y = side > 0 ? Math.PI : 0;
    group.add(ship);
  }
  const shots = lights(60, 3.4, PAINT.ember, glow, (i, t, out) => {
    const k = (i * 0.618 + t * 0.45) % 1;
    const side = i % 2 ? 1 : -1;
    out.set(side * (50 - k * 100), Math.sin(i * 5) * 14 * (1 - k) + Math.sin(i * 3) * 12 * k, Math.sin(i * 7) * 26);
  });
  const flash = new PointLight(0xffb080, 0, 260, 1.2);
  group.add(shots.mesh, flash);
  return {
    group,
    tick: (t) => {
      if (!group.visible) return;
      shots.tick(t);
      flash.intensity = Math.pow(Math.max(0, Math.sin(t * 2.3) * Math.sin(t * 5.1)), 6) * 9000;
      flash.position.x = Math.sin(Math.floor(t)) * 50;
    },
  };
}

/** Ranks of soldiers facing the viewer: `across` by `deep`, from the middle of the front rank. */
export function soldiers(at: Vector3, across: number, deep: number): InstancedMesh {
  const list = Array.from({ length: across * deep }, (_, i) => ({
    at: [at.x + ((i % across) - (across - 1) / 2) * 0.9, at.y + 0.6, at.z - Math.floor(i / across) * 1.1] as const,
  }));
  return copies(
    new CapsuleGeometry(0.2, 0.85, 2, 6),
    new MeshStandardMaterial({ color: 0x7d848c, roughness: 0.5, metalness: 0.4 }),
    list,
  );
}
