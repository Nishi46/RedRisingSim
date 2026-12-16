// Mars, and the wedge that opens in it at Lykos: the terraformed skin, the banded crust and the mine's glow.
// Every frame that moves the wedge also moves `peel`, which the Lykos marker and its label follow.

import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef, type ReactNode, type RefObject } from 'react';
import {
  AdditiveBlending,
  BackSide,
  CircleGeometry,
  DoubleSide,
  Group,
  Matrix4,
  Mesh,
  Plane,
  Vector3,
  type Intersection,
  type Raycaster,
  type Sprite,
} from 'three';
import {
  AXES,
  CUTAWAY_PLACE,
  MINE_DEPTH,
  inWedge,
  peelTarget,
  sinkOffset,
  stepPeel,
  wedgeAngle,
  wedgeFaces,
  wedgeNormals,
} from '../cutaway';
import { BODIES } from '../layout';
import { add, scale } from '../projection';
import type { CameraStop, Vec3 } from '../types';
import type { SceneTextures } from './textures';
import type { Tokens } from './tokens';

const { pos, r } = BODIES.mars;
/** The half of a disc that closes a cut face: x runs from Mars's axis to the surface, y north. */
const CAP = new CircleGeometry(r, 64, -Math.PI / 2, Math.PI);
const MINE = add(pos, scale(AXES.out, r * (1 - MINE_DEPTH)));
const GLOW_SIZE = 2.6;
/** The mine's glow breathes every 1.9 s. */
const BREATH = (2 * Math.PI) / 1.9;
/** A longer gap than this between frames is a pause, not motion. */
const MAX_FRAME_MS = 50;

export interface MarsProps {
  stop: CameraStop;
  peel: RefObject<number>;
  /** Carries data-at while the camera is at its stop; in flight the wedge opens more slowly. */
  root: RefObject<HTMLDivElement | null>;
  tokens: Tokens;
  textures: SceneTextures;
  reduced: boolean;
  /** Click and hover handlers for the globe. */
  handlers: {
    onClick: (e: ThreeEvent<MouseEvent>) => void;
    onPointerOver: (e: ThreeEvent<PointerEvent>) => void;
    onPointerOut: () => void;
  };
}

export function Mars({ stop, peel, root, tokens, textures, reduced, handlers }: MarsProps) {
  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);
  const globe = useRef<Mesh>(null);
  const open = useRef<Group>(null);
  const caps = useRef<(Mesh | null)[]>([]);
  const glow = useRef<Sprite>(null);
  const drawn = useRef(-1);
  const planes = useMemo(() => [new Plane(), new Plane()], []);
  const target = peelTarget(stop);

  useLayoutEffect(() => {
    gl.localClippingEnabled = true;
  }, [gl]);

  // The part that has been cut away can't be clicked or hovered.
  useLayoutEffect(() => {
    const mesh = globe.current;
    if (!mesh) return;
    mesh.raycast = (raycaster: Raycaster, hits: Intersection[]) => {
      const found: Intersection[] = [];
      Mesh.prototype.raycast.call(mesh, raycaster, found);
      hits.push(...found.filter((h) => !inWedge(h.point.toArray(), peel.current)));
    };
  }, [peel]);

  useEffect(() => {
    invalidate();
  }, [target, reduced, invalidate]);

  const draw = (now: number) => {
    const angle = wedgeAngle(now);
    const centre = new Vector3(...pos);
    wedgeNormals(angle).forEach((n, i) => {
      // clipIntersection drops only what is behind both planes; shut, both are pushed out of the way.
      const normal = new Vector3(...n).negate();
      planes[i]?.set(normal, now > 0 ? -normal.dot(centre) : 1e6);
    });
    if (open.current) open.current.visible = now > 0;
    wedgeFaces(angle).forEach((face, i) => {
      const cap = caps.current[i];
      if (!cap) return;
      const x = new Vector3(...face);
      const y = new Vector3(...AXES.north);
      cap.matrix.copy(new Matrix4().makeBasis(x, y, x.clone().cross(y))).setPosition(centre);
      cap.matrixWorldNeedsUpdate = true;
    });
  };

  useFrame(({ clock }, delta) => {
    if (peel.current !== target) {
      const inFlight = root.current?.dataset['at'] === undefined;
      const ms = Math.min(MAX_FRAME_MS, delta * 1000);
      peel.current = reduced ? target : stepPeel(peel.current, target, ms, inFlight);
      invalidate();
    }
    if (drawn.current !== peel.current) {
      drawn.current = peel.current;
      draw(peel.current);
      if (root.current) root.current.dataset['peel'] = peel.current.toFixed(2).replace(/\.?0+$/, '');
    }
    if (glow.current)
      glow.current.material.opacity =
        peel.current * (reduced ? 0.85 : 0.7 + 0.3 * Math.sin(clock.elapsedTime * BREATH));
  });

  return (
    <>
      <mesh ref={globe} position={pos} {...handlers}>
        <sphereGeometry args={[r, 96, 64]} />
        <meshStandardMaterial map={textures.mars} roughness={0.95} clippingPlanes={planes} clipIntersection />
      </mesh>
      <mesh position={pos}>
        <sphereGeometry args={[r * 1.036, 64, 48]} />
        <meshBasicMaterial
          color={tokens.marsRust}
          transparent
          opacity={0.08}
          side={BackSide}
          clippingPlanes={planes}
          clipIntersection
        />
      </mesh>
      <group ref={open} visible={false}>
        {[0, 1].map((i) => (
          <mesh
            key={i}
            ref={(m) => {
              caps.current[i] = m;
            }}
            geometry={CAP}
            matrixAutoUpdate={false}
            dispose={null}
          >
            <meshStandardMaterial
              map={textures.crust}
              side={DoubleSide}
              roughness={1}
              emissive={tokens.crustBase}
              emissiveIntensity={0.6}
            />
          </mesh>
        ))}
        <sprite ref={glow} position={MINE} scale={GLOW_SIZE}>
          <spriteMaterial map={textures.mineGlow} blending={AdditiveBlending} depthWrite={false} />
        </sprite>
      </group>
    </>
  );
}

/** Wraps a place's marker, ring or halo. Lykos's sinks into the cut as the wedge opens; the rest stay put. */
export function Sinking({ id, peel, children }: { id: string; peel: RefObject<number>; children: ReactNode }) {
  const group = useRef<Group>(null);
  useFrame(() => {
    if (id === CUTAWAY_PLACE) group.current?.position.set(...sinkOffset(peel.current));
  });
  return <group ref={group}>{children}</group>;
}

/** Where a place is drawn now. */
export const sunk = (id: string, at: Vec3, peel: number): Vec3 =>
  id === CUTAWAY_PLACE ? add(at, sinkOffset(peel)) : at;
