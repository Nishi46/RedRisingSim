// The sky and the bodies: nothing here changes between seasons, so it renders once.

import type { ThreeEvent } from '@react-three/fiber';
import { memo, useMemo } from 'react';
import {
  AdditiveBlending,
  BackSide,
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  LineDashedMaterial,
  LineLoop,
  RingGeometry,
  Vector3,
} from 'three';
import { BODIES, SATURN_RING, latLonDir } from '../layout';
import { distance } from '../projection';
import type { BodyId, Vec3 } from '../types';
import type { OnHover } from './model';
import { sceneRandom, type SceneTextures } from './textures';
import type { Tokens } from './tokens';

export interface WorldsProps {
  tokens: Tokens;
  textures: SceneTextures;
  onPick: (body: BodyId) => void;
  onHover: OnHover;
}

const STARS = 2600;
const ROCKS = 900;
/** The Rim's moons: offset from Saturn and radius. */
const RIM_MOONS: readonly (readonly [Vec3, number])[] = [
  [[-5.5, 1.6, 2], 0.32],
  [[6.4, -1.2, -1.4], 0.22],
  [[-2.4, -2.1, 5.2], 0.18],
];

const points = (positions: number[]): BufferGeometry =>
  new BufferGeometry().setAttribute('position', new Float32BufferAttribute(positions, 3));

function starGeometry(): BufferGeometry {
  const random = sceneRandom(7);
  return points(
    Array.from({ length: STARS }, () => {
      const lat = (Math.asin(2 * random() - 1) * 180) / Math.PI;
      const d = latLonDir(lat, random() * 360);
      const r = 500 + random() * 200;
      return [d[0] * r, d[1] * r, d[2] * r];
    }).flat(),
  );
}

/** A band of rocks around the Sun, marking the gap between Mars and the Rim. */
function beltGeometry(): BufferGeometry {
  const random = sceneRandom(11);
  const [x, y, z] = BODIES.sun.pos;
  return points(
    Array.from({ length: ROCKS }, () => {
      const a = -0.42 + random() * 0.84;
      const r = 64 + (random() - 0.5) * 4;
      return [x + Math.cos(a) * r, y + (random() - 0.5) * 1.6, z + Math.sin(a) * r];
    }).flat(),
  );
}

/** Saturn's ring with its texture running outward instead of across. */
function ringGeometry(): RingGeometry {
  const { inner, outer } = SATURN_RING;
  const g = new RingGeometry(inner, outer, 128, 1);
  const pos = g.getAttribute('position');
  const uv = g.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (Math.hypot(pos.getX(i), pos.getY(i)) - inner) / (outer - inner), 0.5);
  return g;
}

function Orbit({ center, radius, tilt, color }: { center: Vec3; radius: number; tilt: number; color: string }) {
  const line = useMemo(() => {
    const around = Array.from({ length: 129 }, (_, i) => {
      const a = (i / 128) * Math.PI * 2;
      return new Vector3(Math.cos(a) * radius, 0, Math.sin(a) * radius);
    });
    const material = new LineDashedMaterial({ color, dashSize: 0.4, gapSize: 0.5, transparent: true, opacity: 0.35 });
    const l = new LineLoop(new BufferGeometry().setFromPoints(around), material);
    l.computeLineDistances();
    return l;
  }, [radius, color]);
  return <primitive object={line} position={center} rotation={[0, 0, tilt]} />;
}

export const Worlds = memo(function Worlds({ tokens, textures, onPick, onHover }: WorldsProps) {
  const stars = useMemo(starGeometry, []);
  const belt = useMemo(beltGeometry, []);
  const ring = useMemo(ringGeometry, []);
  const { sun, earth, luna, mars, phobos, saturn } = BODIES;
  const pick = (body: BodyId) => ({
    onClick: (e: ThreeEvent<MouseEvent>) => {
      e.stopPropagation();
      if (e.delta <= 5) onPick(body); // a drag is never a click
    },
    onPointerOver: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      onHover(body === 'phobos' ? 'loc_phobos' : body, e.nativeEvent);
    },
    onPointerOut: () => {
      onHover(null);
    },
  });

  return (
    <>
      <ambientLight color={tokens.ambient} intensity={0.95} />
      <pointLight color={tokens.sun} intensity={3.2} distance={0} decay={0} position={sun.pos} />
      <directionalLight color={tokens.fill} intensity={0.35} position={[30, 20, 40]} />

      <points geometry={stars}>
        <pointsMaterial color={tokens.text} size={1.1} sizeAttenuation={false} transparent opacity={0.7} />
      </points>
      <points geometry={belt}>
        <pointsMaterial color={tokens.textFaint} size={0.07} transparent opacity={0.4} />
      </points>
      <Orbit center={earth.pos} radius={distance(luna.pos, earth.pos)} tilt={0.18} color={tokens.textFaint} />
      <Orbit center={mars.pos} radius={distance(phobos.pos, mars.pos)} tilt={-0.18} color={tokens.textFaint} />

      <mesh position={sun.pos}>
        <sphereGeometry args={[sun.r, 48, 32]} />
        <meshBasicMaterial color={tokens.sun} />
      </mesh>
      <sprite position={sun.pos} scale={34}>
        <spriteMaterial map={textures.sunGlow} blending={AdditiveBlending} depthWrite={false} />
      </sprite>

      <mesh position={earth.pos} {...pick('earth')}>
        <sphereGeometry args={[earth.r, 64, 48]} />
        <meshStandardMaterial map={textures.earth} roughness={0.95} />
      </mesh>
      <mesh position={luna.pos} {...pick('luna')}>
        <sphereGeometry args={[luna.r, 64, 48]} />
        <meshStandardMaterial
          map={textures.luna}
          roughness={0.95}
          emissive={tokens.glassRaised}
          emissiveIntensity={0.6}
        />
      </mesh>
      <mesh position={mars.pos} {...pick('mars')}>
        <sphereGeometry args={[mars.r, 96, 64]} />
        <meshStandardMaterial map={textures.mars} roughness={0.95} />
      </mesh>
      <mesh position={mars.pos}>
        <sphereGeometry args={[mars.r * 1.036, 64, 48]} />
        <meshBasicMaterial color={tokens.marsRust} transparent opacity={0.08} side={BackSide} />
      </mesh>
      <mesh position={phobos.pos} {...pick('phobos')}>
        <sphereGeometry args={[phobos.r, 48, 32]} />
        <meshStandardMaterial map={textures.luna} roughness={0.95} />
      </mesh>
      <mesh position={saturn.pos} {...pick('saturn')}>
        <sphereGeometry args={[saturn.r, 64, 48]} />
        <meshStandardMaterial map={textures.saturn} roughness={0.95} />
      </mesh>
      <mesh position={saturn.pos} rotation={[SATURN_RING.tiltX, SATURN_RING.tiltY, 0]} geometry={ring}>
        <meshBasicMaterial map={textures.saturnRing} transparent side={DoubleSide} depthWrite={false} />
      </mesh>
      {RIM_MOONS.map(([[x, y, z], r]) => (
        <mesh key={r} position={[saturn.pos[0] + x, saturn.pos[1] + y, saturn.pos[2] + z]}>
          <sphereGeometry args={[r, 24, 16]} />
          <meshStandardMaterial map={textures.luna} />
        </mesh>
      ))}
    </>
  );
});
