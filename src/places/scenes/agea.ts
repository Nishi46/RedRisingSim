// Agea: the governor's Citadel in its terraformed canyon at dusk, from a terrace.

import {
  BoxGeometry,
  BufferAttribute,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  FogExp2,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  PointLight,
  Scene,
  ShaderChunk,
  ShaderMaterial,
  SphereGeometry,
  UniformsLib,
  UniformsUtils,
  Vector3,
  type BufferGeometry,
  type Material,
} from 'three';
import { copies, type Copy } from '../kit/build';
import { glowTexture } from '../kit/canvas';
import { fbm, noise, rng } from '../kit/noise';
import { PAINT } from '../kit/palette';
import { banner, fires, lights, litWalls } from '../kit/parts';
import { sky } from '../kit/sky';
import { battle, soldiers, warship } from '../kit/war';
import type { BuildPlace } from '../types';

const CITADEL = new Vector3(-8, 0, -150);
const TERRACE = { floor: 17.9, rail: 49.2 };

const halfWidth = (z: number) => 46 + 14 * noise(z * 0.018, 3);
const riverAt = (z: number) => 24 + 13 * Math.sin(z * 0.024);
const toCitadel = (x: number, z: number) => Math.hypot(x - CITADEL.x, z - CITADEL.z);

/** The canyon: a rolling floor, then walls cut in steps by old water. */
function ground(x: number, z: number): number {
  const past = Math.abs(x + 10 * Math.sin(z * 0.012)) - halfWidth(z);
  if (past < 0) return fbm(x * 0.05, z * 0.05) * 2 - 1;
  const up = Math.min(1, past / 74);
  const raw = Math.pow(up, 0.62) * 88 + fbm(x * 0.03 + 9, z * 0.03) * 26 * up;
  const step = raw / 11;
  return (Math.floor(step) + Math.pow(step - Math.floor(step), 3.2)) * 11 * 0.75 + raw * 0.25;
}

function canyon(): Mesh {
  const g = new PlaneGeometry(420, 620, 210, 310).rotateX(-Math.PI / 2).translate(0, 0, -210);
  const p = g.getAttribute('position');
  const paint = new Float32Array(p.count * 3);
  const c = new Color();
  const scrub = new Color(0.13, 0.2, 0.07);
  for (let i = 0; i < p.count; i++) {
    const [x, z] = [p.getX(i), p.getZ(i)];
    const y = ground(x, z);
    p.setY(i, y);
    const n = fbm(x * 0.11, z * 0.11);
    if (y < 3) c.setRGB(0.1 + n * 0.08, 0.17 + n * 0.13, 0.06);
    else {
      const band = 0.5 + 0.5 * Math.sin(y * 1.1 + n * 4);
      c.setRGB(0.4 + band * 0.16 + n * 0.1, 0.15 + band * 0.08 + n * 0.05, 0.08 + band * 0.04);
      if (y < 26 && n > 0.5) c.lerp(scrub, (n - 0.5) * 3);
    }
    paint.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new BufferAttribute(paint, 3));
  g.computeVertexNormals();
  return new Mesh(g, new MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
}

function river(): { mesh: Mesh; tick: (t: number) => void } {
  const g = new PlaneGeometry(11, 600, 6, 200).rotateX(-Math.PI / 2).translate(0, 0.9, -230);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + riverAt(p.getZ(i)));
  const time = { value: 0 };
  const material = new ShaderMaterial({
    fog: true,
    uniforms: { ...UniformsUtils.clone(UniformsLib.fog), uTime: time },
    vertexShader: `varying vec3 vAt;
      ${ShaderChunk.fog_pars_vertex}
      void main() {
        vAt = (modelMatrix * vec4(position, 1.0)).xyz;
        vec4 mvPosition = viewMatrix * vec4(vAt, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        ${ShaderChunk.fog_vertex}
      }`,
    fragmentShader: `varying vec3 vAt; uniform float uTime;
      ${ShaderChunk.fog_pars_fragment}
      void main() {
        float r = sin(vAt.z * 3.1 + uTime * 1.6 + sin(vAt.x * 0.9 + uTime * 0.3) * 2.0) * 0.5
          + sin(vAt.z * 7.3 - uTime * 2.2 + vAt.x * 1.3) * 0.3 + sin(vAt.z * 1.1 + vAt.x * 2.1 + uTime) * 0.2;
        float far = smoothstep(30.0, -160.0, vAt.z);
        vec3 c = mix(vec3(0.30, 0.13, 0.12), vec3(0.95, 0.52, 0.30), smoothstep(-0.9, 1.3, r) * 0.55 + far * 0.45);
        gl_FragColor = vec4(c, 1.0);
        ${ShaderChunk.fog_fragment}
      }`,
  });
  return {
    mesh: new Mesh(g, material),
    tick: (t) => {
      time.value = t;
    },
  };
}

/** Towers in three tiers, thickest and tallest around the Citadel, and low roofs nearer the terrace. */
function city(walls: Material): Mesh[] {
  const r = rng(737);
  const towers: { x: number; y: number; z: number; w: number; d: number; h: number }[] = [];
  for (let i = 0; i < 5200 && towers.length < 1150; i++) {
    const z = -26 - r() * 330;
    const x = (r() * 2 - 1) * (halfWidth(z) + 9);
    const y = ground(x, z);
    const away = toCitadel(x, z);
    if (away < 36 || y > 2.5 || Math.abs(x - riverAt(z)) < 9 || (z > -50 && Math.abs(x) < 14)) continue;
    const near = Math.exp(-away / 80);
    if (r() > 0.35 + near) continue;
    towers.push({ x, y, z, w: 2.4 + r() * 3.4, d: 2.4 + r() * 3.4, h: 2.4 + r() * 5 + near * r() * r() * 66 });
  }
  const box = () => new BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const tier = (width: number, height: number, from: number, tallerThan: number) =>
    copies(
      box(),
      walls,
      towers
        .filter((b) => b.h > tallerThan)
        .map((b) => ({
          at: [b.x, b.y - 1 + b.h * from, b.z],
          size: [b.w * width, b.h * height + (from ? 0 : 1), b.d * width],
        })),
    );
  const roofs: Copy[] = [];
  for (let i = 0; i < 9000 && roofs.length < 520; i++) {
    const z = 26 - r() * 90;
    const x = (r() * 2 - 1) * (halfWidth(z) - 1);
    const y = ground(x, z);
    if (y > 2 || Math.abs(x - riverAt(z)) < 8 || fbm(x * 0.06 + 3, z * 0.06, 3) > 0.5) continue;
    roofs.push({ at: [x, y - 0.5, z], size: [1.6 + r() * 2.2, 1.6 + r() * 1.7, 1.6 + r() * 2.2] });
  }
  return [tier(1, 1, 0, 0), tier(0.7, 0.32, 1, 11), tier(0.34, 0.26, 1.32, 22), copies(box(), walls, roofs)];
}

function groves(): Mesh {
  const r = rng(42);
  const trees: Copy[] = [];
  for (let i = 0; i < 26000 && trees.length < 2600; i++) {
    const z = 34 - r() * 250;
    const x = (r() * 2 - 1) * (halfWidth(z) + 22);
    const y = ground(x, z);
    if (y > 2.5 || Math.abs(x - riverAt(z)) < 7 || fbm(x * 0.06 + 3, z * 0.06, 3) < 0.44 || toCitadel(x, z) < 34)
      continue;
    const k = 0.5 + r() * 0.9;
    trees.push({ at: [x, y + k * 0.8, z], size: [k, k * 1.35, k], turn: r() * 6 });
  }
  const leaf = new MeshStandardMaterial({ color: 0x2f4a1c, roughness: 1, flatShading: true });
  return copies(new IcosahedronGeometry(1, 0), leaf, trees);
}

function citadel(): Group {
  const stone = new MeshStandardMaterial({
    color: 0xe3cfae,
    roughness: 0.7,
    emissive: 0xffa45a,
    emissiveIntensity: 0.1,
  });
  const lit = litWalls(0xd9c4a2, 0xffd08a, 0.34, [0.95, 1.7]).material;
  const dome = new MeshStandardMaterial({
    color: PAINT.gold,
    metalness: 0.75,
    roughness: 0.32,
    emissive: 0x7a4a10,
    emissiveIntensity: 0.35,
  });
  const g = new Group();
  g.position.copy(CITADEL);
  const add = (geometry: BufferGeometry, material: Material, x: number, y: number, z: number) => {
    const m = new Mesh(geometry, material);
    m.position.set(x, y, z);
    g.add(m);
  };
  [56, 46, 36].forEach((w, i) => {
    const h = i === 2 ? 8 : 7;
    add(new BoxGeometry(w, h, w * 0.72), i ? lit : stone, 0, i * 7 + h / 2, 0);
    add(new BoxGeometry(w + 1.6, 0.7, w * 0.72 + 1.6), stone, 0, i * 7 + h, 0);
  });
  const columns: Copy[] = [];
  for (let i = 0; i < 14; i++) for (const z of [11.4, -11.4]) columns.push({ at: [-15.6 + i * 2.4, 29, z] });
  for (let i = 0; i < 6; i++) for (const x of [-15.6, 15.6]) columns.push({ at: [x, 29, -7.5 + i * 3] });
  g.add(copies(new CylinderGeometry(0.62, 0.78, 13, 10), stone, columns));
  add(new BoxGeometry(28, 13, 18), lit, 0, 28.5, 0);
  add(new BoxGeometry(35, 2.2, 26), stone, 0, 36.6, 0);
  add(new CylinderGeometry(9, 10, 5, 40), stone, 0, 40, 0);
  add(new SphereGeometry(9, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), dome, 0, 42.4, 0);
  add(new ConeGeometry(1.1, 34, 8), stone, 0, 66, 0);
  for (const x of [-25, 25]) {
    add(new BoxGeometry(6, 58, 6), lit, x, 29, -8);
    add(new BoxGeometry(7.4, 1.2, 7.4), stone, x, 58, -8);
    add(new ConeGeometry(2.6, 16, 4), stone, x, 66, -8);
  }
  const up = new PointLight(0xffb060, 900, 90, 1.7);
  up.position.set(0, 22, 32);
  g.add(up);
  return g;
}

/** Something close to stand behind. */
function terrace(): Group {
  const stone = new MeshStandardMaterial({ color: 0xa58d74, roughness: 0.85 });
  const g = new Group();
  const add = (geometry: BufferGeometry, x: number, y: number, z: number) => {
    const m = new Mesh(geometry, stone);
    m.position.set(x, y, z);
    g.add(m);
  };
  add(new BoxGeometry(44, 1, 20), 0, TERRACE.floor - 0.5, 53.5);
  add(new BoxGeometry(44, 0.3, 0.8), 0, 20.05, TERRACE.rail);
  const posts = Array.from({ length: 58 }, (_, i): Copy => ({ at: [-21.4 + i * 0.75, 19, TERRACE.rail] }));
  g.add(copies(new CylinderGeometry(0.17, 0.26, 1.9, 8), stone, posts));
  for (const x of [-11, 11]) {
    add(new CylinderGeometry(0.62, 0.74, 22, 20), x, 29, 44);
    add(new BoxGeometry(2, 0.8, 2), x, 18.6, 44);
    add(new BoxGeometry(5.6, 0.22, 0.22), x * 0.75, 31.2, 43);
  }
  const lamp = new PointLight(0xffa860, 60, 30, 1.6);
  lamp.position.set(0, 26, 53);
  g.add(lamp);
  return g;
}

export const agea: BuildPlace = () => {
  const scene = new Scene();
  const fog = new FogExp2(0xa85a3a, 0.0052);
  scene.fog = fog;
  const glow = glowTexture();
  const above = sky({
    low: 0xe59c70,
    middle: 0x7b5975,
    high: 0x25263f,
    sun: 0xffcf95,
    at: [-0.34, 0.12, -1],
    clouds: 1,
    stars: 1,
  });
  const front = new DirectionalLight(0x9a78a8, 0.7);
  front.position.set(40, 60, 90);
  const phobos = new Mesh(
    new IcosahedronGeometry(14, 3),
    new MeshStandardMaterial({ color: 0xb9a58a, roughness: 1, fog: false }),
  );
  phobos.position.set(250, 300, -560);
  const water = river();
  const walls = litWalls(0x8a7462, 0xffc27a, 0.4, [0.62, 0.86]);
  scene.add(above.group, front, phobos, canyon(), water.mesh, ...city(walls.material), groves(), citadel(), terrace());

  const flags = (
    [
      [6, 17, -33, 40, -138],
      [6, 17, 17, 40, -138],
      [2.7, 7, -8.3, 27.6, 43],
      [2.7, 7, 8.3, 27.6, 43],
    ] as const
  ).map(([w, h, x, y, z]) => {
    const flag = banner(w, h);
    flag.mesh.position.set(x, y, z);
    scene.add(flag.mesh);
    return flag;
  });

  const lane = (count: number, y: number, z: number, speed: number, color: number) =>
    lights(count, 2.6, color, glow, (i, t, out) => {
      const k = (((i * 0.618 + t * speed) % 1) + 1) % 1;
      out.set(-190 + k * 380, y + Math.sin(i * 9) * 5 + Math.sin(k * 3.1) * 6, z + Math.sin(i * 5) * 22);
    });
  const traffic = [
    lane(26, 62, -120, 0.014, PAINT.shipLight),
    lane(26, 50, -170, -0.011, 0xff8a6a),
    lane(12, 92, -230, 0.006, 0x9fd8ff),
  ];
  const patrol = warship();
  const burning = fires(
    [
      [-24, 9, -44, 3],
      [36, 10, -60, 3.4],
      [-40, 24, -100, 5],
      [12, 26, -112, 5],
      [-9, 18, -122, 4],
    ],
    glow,
  );
  const fight = battle([0, 104, -210], glow);
  const guard = soldiers(new Vector3(0, TERRACE.floor, 48.4), 16, 1);
  scene.add(...traffic.map((l) => l.mesh), patrol, burning.group, fight.group, guard);

  return {
    scene,
    eye: new Vector3(0, 22.4, 57.5),
    look: { yaw: 0.03, pitch: 0.02 },
    reach: { yaw: 0.95, pitch: 0.38 },
    bloom: 0.42,
    spots: {
      seat: new Vector3(CITADEL.x, 58, CITADEL.z),
      people: new Vector3(-34, 14, -52),
      news: new Vector3(40, 24, -80),
    },
    show: (v) => {
      burning.group.visible = v.revolt;
      fight.group.visible = v.battle;
      guard.visible = v.crackdown;
      above.anger(v.revolt ? 1 : v.battle ? 0.5 : 0);
      above.season(v.season);
      fog.color.set(v.revolt ? 0x74301f : 0xa85a3a);
      walls.power(v.revolt ? 0.45 : v.crackdown ? 0.6 : 1);
      for (const l of traffic) l.mesh.visible = !v.revolt && !v.battle;
      for (const f of flags) f.fly(v.holder);
    },
    tick: (t) => {
      water.tick(t);
      for (const f of flags) f.tick(t);
      for (const l of traffic) if (l.mesh.visible) l.tick(t);
      patrol.position.set(-150 + ((t * 1.6 + 120) % 330), 98, -200);
      burning.tick(t);
      fight.tick(t);
    },
  };
};
