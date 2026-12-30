// Shared parts of the places: lit buildings, banners, drifting lights, fires and people. Each moving part has a tick.

import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CapsuleGeometry,
  Color,
  DoubleSide,
  DynamicDrawUsage,
  Group,
  InstancedMesh,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  PointLight,
  Points,
  PointsMaterial,
  Sprite,
  SpriteMaterial,
  Vector2,
  Vector3,
  type Texture,
} from 'three';
import type { PlaceHolder } from '../view';
import { flameTexture, painted } from './canvas';
import { rng } from './noise';
import { bannerPaint } from './palette';

export interface LitMaterial {
  material: MeshStandardMaterial;
  /** 1 with the power on; less when it fails. */
  power: (level: number) => void;
}

/**
 * Walls with lit windows. The windows are worked out from where a wall stands in the world, so one material does a
 * whole city whatever its boxes' sizes; far off they melt into an even glow instead of shimmering.
 */
export function litWalls(
  color: number,
  light: number,
  share: number,
  windowSize: readonly [number, number],
): LitMaterial {
  const material = new MeshStandardMaterial({ color, roughness: 0.85 });
  const power = { value: 1 };
  material.onBeforeCompile = (s) => {
    s.uniforms['uLight'] = { value: new Color(light) };
    s.uniforms['uShare'] = { value: share };
    s.uniforms['uSize'] = { value: new Vector2(...windowSize) };
    s.uniforms['uPower'] = power;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vAt; varying vec3 vFace;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec4 at = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          at = instanceMatrix * at;
        #endif
        vAt = (modelMatrix * at).xyz;
        vFace = normal;`,
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vAt; varying vec3 vFace;
        uniform vec3 uLight; uniform float uShare, uPower; uniform vec2 uSize;
        float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        if (abs(vFace.y) < 0.5) {
          float along = abs(vFace.x) > 0.5 ? vAt.z : vAt.x;
          vec2 g = vec2(along, vAt.y) / uSize, cell = floor(g), f = fract(g);
          float pane = step(0.28, f.x) * step(f.x, 0.72) * step(0.25, f.y) * step(f.y, 0.75);
          float on = step(1.0 - uShare, hash2(cell + floor(vAt.xz * 0.13)));
          float far = smoothstep(0.5, 1.4, fwidth(g.y));
          totalEmissiveRadiance += uLight * uPower * mix(pane * on * (0.5 + hash2(cell.yx)), uShare * 0.22, far);
        }`,
      );
  };
  return {
    material,
    power: (level) => {
      power.value = level;
    },
  };
}

export interface Banner {
  mesh: Mesh;
  /** Hangs this power's colours. */
  fly: (holder: PlaceHolder) => void;
  tick: (t: number) => void;
}

const BANNER = { w: 256, h: 512 };

export function banner(width: number, height: number): Banner {
  const cloth = painted(BANNER.w, BANNER.h, () => undefined);
  const time = { value: 0 };
  const material = new MeshStandardMaterial({
    map: cloth.texture,
    emissiveMap: cloth.texture,
    emissive: 0xffffff,
    emissiveIntensity: 0.22,
    side: DoubleSide,
    roughness: 0.9,
    transparent: true,
    alphaTest: 0.4,
  });
  material.onBeforeCompile = (s) => {
    s.uniforms['uTime'] = time;
    s.vertexShader = `uniform float uTime;\n${s.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      float slack = 1.0 - uv.y;
      transformed.z += sin(uv.y * 7.0 + uTime * 1.7 + position.x) * slack * ${(width * 0.16).toFixed(3)};
      transformed.x += sin(uTime * 1.1 + uv.y * 4.0) * slack * ${(width * 0.05).toFixed(3)};`,
    )}`;
  };
  return {
    mesh: new Mesh(new PlaneGeometry(width, height, 8, 24), material),
    fly: (holder) => {
      const { ground, line, torn } = bannerPaint(holder.temperament);
      cloth.repaint((g) => {
        const { w, h } = BANNER;
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(w, 0);
        if (torn) for (let x = w, i = 0; x >= 0; x -= 32, i++) g.lineTo(x, h - (i % 2) * 70 - ((i * 37) % 50));
        else {
          g.lineTo(w, h);
          g.lineTo(w / 2, h * 0.84);
          g.lineTo(0, h);
        }
        g.closePath();
        g.fillStyle = ground;
        g.fill();
        g.save();
        g.clip();
        g.lineWidth = 26;
        g.strokeStyle = line;
        g.stroke();
        g.restore();
        g.fillStyle = '#efe6d2';
        g.font = '600 150px Cinzel, serif';
        g.textAlign = 'center';
        g.fillText(holder.letter, w / 2, h / 2);
      });
    },
    tick: (t) => {
      time.value = t;
    },
  };
}

export interface Lights {
  mesh: Points;
  tick: (t: number) => void;
}

/** Points of light that drift; `place` says where number i is at time t. */
export function lights(
  count: number,
  size: number,
  color: number,
  glow: Texture,
  place: (i: number, t: number, out: Vector3) => void,
  opacity = 1,
): Lights {
  const at = new BufferAttribute(new Float32Array(count * 3), 3).setUsage(DynamicDrawUsage);
  const geometry = new BufferGeometry().setAttribute('position', at);
  const mesh = new Points(
    geometry,
    new PointsMaterial({
      size,
      color,
      map: glow,
      transparent: true,
      opacity,
      depthWrite: false,
      blending: AdditiveBlending,
    }),
  );
  mesh.frustumCulled = false;
  const v = new Vector3();
  const tick = (t: number) => {
    for (let i = 0; i < count; i++) {
      place(i, t, v);
      at.setXYZ(i, v.x, v.y, v.z);
    }
    at.needsUpdate = true;
  };
  tick(0);
  return { mesh, tick };
}

export interface Fires {
  group: Group;
  tick: (t: number) => void;
}

/** Fires with smoke, all lit or none. Each is `[x, y, z, size]`. */
export function fires(list: readonly (readonly [number, number, number, number])[], glow: Texture): Fires {
  const group = new Group();
  const flame = flameTexture();
  const ticks = list.map(([x, y, z, size], n) => {
    const r = rng(n + 5);
    const fire = new Group();
    fire.position.set(x, y, z);
    group.add(fire);
    const flames = Array.from({ length: 7 }, () => {
      const sprite = new Sprite(
        new SpriteMaterial({ map: flame, color: 0xffa060, blending: AdditiveBlending, depthWrite: false }),
      );
      fire.add(sprite);
      return { sprite, phase: r() * 9, x: (r() - 0.5) * size };
    });
    const smoke = Array.from({ length: 16 }, (_, i) => {
      const material = new SpriteMaterial({ map: glow, color: 0x2a1713, transparent: true, depthWrite: false });
      const sprite = new Sprite(material);
      fire.add(sprite);
      return { sprite, material, phase: i / 16, x: (r() - 0.5) * size };
    });
    const light = new PointLight(0xff5a1e, 0, size * 16, 1.6);
    light.position.y = size;
    fire.add(light);
    return (t: number) => {
      for (const f of flames) {
        const k = 0.7 + 0.3 * Math.sin(t * 9 + f.phase * 7);
        f.sprite.scale.set(size * 1.7 * (1.4 - k * 0.5), size * 3.6 * k, 1);
        f.sprite.position.set(f.x, size * 1.5 * k, 0);
      }
      for (const s of smoke) {
        const k = (t * 0.05 + s.phase) % 1;
        s.sprite.position.set(s.x + k * k * size * 6, size * (1.5 + k * 15), 0);
        s.sprite.scale.setScalar(size * (2 + k * 8));
        s.material.opacity = 0.55 * (1 - k) * Math.min(1, k * 6);
      }
      light.intensity = size * 60 * (0.8 + 0.2 * Math.sin(t * 13));
    };
  });
  return {
    group,
    tick: (t) => {
      if (group.visible) for (const f of ticks) f(t);
    },
  };
}

export interface Crowd {
  mesh: InstancedMesh;
  tick: (t: number) => void;
  /** Whether they stand about or are up in arms. */
  stir: (on: boolean) => void;
}

/** People, seen from far enough away to be shapes. */
export function crowd(count: number, color: number, place: (i: number) => Vector3): Crowd {
  const mesh = new InstancedMesh(
    new CapsuleGeometry(0.16, 0.62, 2, 6),
    new MeshStandardMaterial({ color, roughness: 1 }),
    count,
  );
  mesh.frustumCulled = false;
  const spots = Array.from({ length: count }, (_, i) => place(i));
  const o = new Object3D();
  let angry = false;
  const tick = (t: number) => {
    const [pace, height] = angry ? [5, 0.22] : [1.4, 0.03];
    spots.forEach((p, i) => {
      o.position.set(
        p.x + Math.sin(t * 0.3 + i) * 0.25,
        p.y + 0.45 + Math.abs(Math.sin(t * pace + i * 2)) * height,
        p.z,
      );
      o.rotation.y = i;
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  tick(0);
  return {
    mesh,
    tick,
    stir: (on) => {
      angry = on;
    },
  };
}
