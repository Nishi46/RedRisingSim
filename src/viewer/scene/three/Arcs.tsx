// What runs between the worlds: wars, revolts, the selection's relations, and the He-3 lane with its torchships.

import { useFrame } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo } from 'react';
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  CustomBlending,
  DynamicDrawUsage,
  Line,
  LineBasicMaterial,
  MaxEquation,
  QuadraticBezierCurve3,
  Vector3,
} from 'three';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { BODIES } from '../layout';
import { add, focalPx, scale } from '../projection';
import type { SceneLayout, Vec3, Viewport } from '../types';
import { PULSE } from './Marks';
import type { ArcSpec } from './model';
import type { SceneTextures } from './textures';
import type { Tokens } from './tokens';

// ---- Arcs in screen pixels, so a war never swells as the camera closes in ----

const COLOR: Record<ArcSpec['kind'], 'war' | 'sons' | 'ally'> = {
  war: 'war',
  revolt: 'sons',
  hostile: 'war',
  ally: 'ally',
};

function Arc({ spec, tokens, reduced }: { spec: ArcSpec; tokens: Tokens; reduced: boolean }) {
  const { kind, from, to, lift, width } = spec;
  const pulses = kind === 'war' || kind === 'revolt';
  const color = tokens[COLOR[kind]];
  const [x1, y1, z1] = from;
  const [x2, y2, z2] = to;

  // One curve per pair of ends: an unchanged war keeps its line from season to season.
  const line = useMemo(() => {
    const a = new Vector3(x1, y1, z1);
    const b = new Vector3(x2, y2, z2);
    const mid = a.clone().add(b).multiplyScalar(0.5);
    mid.y += lift;
    const points = new QuadraticBezierCurve3(a, mid, b).getPoints(96);
    const geometry = new LineGeometry().setPositions(points.flatMap((p) => p.toArray()));
    const l = new Line2(
      geometry,
      // A wide line is a chain of overlapping segments, so ordinary transparency shows a bead at every joint. Keeping
      // the brighter of line and background hides the joints; the pulse dims the colour instead of the opacity.
      new LineMaterial({
        transparent: true,
        blending: CustomBlending,
        blendEquation: MaxEquation,
        dashed: kind === 'hostile',
        dashSize: 0.5,
        gapSize: 0.4,
      }),
    );
    l.computeLineDistances();
    l.raycast = () => undefined;
    return l;
  }, [x1, y1, z1, x2, y2, z2, lift, kind]);
  const base = useMemo(() => new Color(color), [color]);

  useLayoutEffect(() => {
    line.material.linewidth = width;
    line.material.color.copy(base).multiplyScalar(0.9);
  }, [line, width, base, reduced]);
  useEffect(
    () => () => {
      line.geometry.dispose();
      line.material.dispose();
    },
    [line],
  );
  useFrame(({ clock }) => {
    if (pulses && !reduced)
      line.material.color.copy(base).multiplyScalar(0.55 + 0.35 * Math.sin(clock.elapsedTime * PULSE));
  });
  return <primitive object={line} />;
}

export function Arcs({ arcs, tokens, reduced }: { arcs: readonly ArcSpec[]; tokens: Tokens; reduced: boolean }) {
  return arcs.map((a) => <Arc key={a.key} spec={a} tokens={tokens} reduced={reduced} />);
}

// ---- The He-3 lane ----

/** Lykos, up through the crust to Phobos, then over to Luna. Null when the content has no Lykos. */
export function he3Lane(layout: Pick<SceneLayout, 'places'>): CatmullRomCurve3 | null {
  const lykos = layout.places.loc_lykos;
  if (!lykos?.normal) return null;
  const from = BODIES[lykos.body];
  const above = (k: number): Vec3 => add(from.pos, scale(lykos.normal ?? [0, 0, 0], from.r * k));
  const way: Vec3[] = [above(1.02), above(1.6), BODIES.phobos.pos, [-6, 7, 4], [-15, 5.5, 7], BODIES.luna.pos];
  return new CatmullRomCurve3(way.map((p) => new Vector3(...p)));
}

/** Where the volume note sits along the lane. */
export const HE3_NOTE_AT = 0.62;
/** Fraction of the lane a torchship covers in a second. */
const SHIP_SPEED = 0.035;
/** A torchship's glow, in the sprites' clip-space units. */
const SHIP_SIZE = 0.022;

export interface He3Props {
  lane: CatmullRomCurve3;
  ships: number;
  viewport: Viewport;
  tokens: Tokens;
  textures: SceneTextures;
  reduced: boolean;
}

export function He3Lane({ lane, ships, viewport, tokens, textures, reduced }: He3Props) {
  const line = useMemo(
    () =>
      new Line(
        new BufferGeometry().setFromPoints(lane.getPoints(200)),
        new LineBasicMaterial({ color: tokens.he3, transparent: true, opacity: 0.28 }),
      ),
    [lane, tokens],
  );
  useEffect(
    () => () => {
      line.geometry.dispose();
      line.material.dispose();
    },
    [line],
  );

  // One Points object for the whole convoy: one draw call however much is shipped.
  const geometry = useMemo(() => {
    const attribute = new BufferAttribute(new Float32Array(ships * 3), 3).setUsage(DynamicDrawUsage);
    return new BufferGeometry().setAttribute('position', attribute);
  }, [ships]);
  useEffect(
    () => () => {
      geometry.dispose();
    },
    [geometry],
  );
  const at = useMemo(() => new Vector3(), []);
  useFrame(({ clock }) => {
    const pos = geometry.getAttribute('position');
    const drift = reduced ? 0 : clock.elapsedTime * SHIP_SPEED;
    for (let i = 0; i < ships; i++) {
      lane.getPointAt((i / ships + drift) % 1, at);
      pos.setXYZ(i, at.x, at.y, at.z);
    }
    pos.needsUpdate = true;
  });

  return (
    <>
      <primitive object={line} />
      {ships > 0 && (
        <points geometry={geometry} frustumCulled={false}>
          <pointsMaterial
            map={textures.shipGlow}
            size={SHIP_SIZE * focalPx(viewport)}
            sizeAttenuation={false}
            transparent
            blending={AdditiveBlending}
            depthWrite={false}
          />
        </points>
      )}
    </>
  );
}
