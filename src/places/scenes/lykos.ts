// Lykos: the township in its cavern, from a ledge over the Common.

import {
  BoxGeometry,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  FogExp2,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  PointLight,
  Scene,
  TorusGeometry,
  Vector3,
  type Material,
} from 'three';
import { copies, type Copy } from '../kit/build';
import { glowTexture, painted } from '../kit/canvas';
import { fbm, noise, rng } from '../kit/noise';
import { PAINT } from '../kit/palette';
import { banner, crowd, fires, lights, litWalls } from '../kit/parts';
import { soldiers } from '../kit/war';
import type { BuildPlace } from '../types';

const RIG = new Vector3(4, 0, -90);
const COMMON = { x: 0, z: -14 };

const halfWidth = (z: number) => 40 + 9 * noise(z * 0.05, 1);
const floorAt = (x: number, z: number) => fbm(x * 0.09, z * 0.09) * 2.4;

/** A tube of rock along z, with a floor, closed at the far end. */
function cavern(): Mesh {
  const [around, along] = [110, 130];
  const at: number[] = [];
  const paint: number[] = [];
  const faces: number[] = [];
  for (let j = 0; j <= along; j++) {
    for (let i = 0; i <= around; i++) {
      const z = 60 - j * 1.75;
      const a = (i / around) * Math.PI * 2;
      const n = fbm(Math.cos(a) * 3 + z * 0.06, Math.sin(a) * 3 + z * 0.045, 6);
      const end = j > along - 22 ? 1 - Math.pow((j - along + 22) / 22, 2) : 1;
      const r = (halfWidth(z) + (n - 0.5) * 30) * end;
      const x = Math.cos(a) * r;
      const y = Math.max(Math.sin(a) * r * 0.82 + 22, floorAt(x, z));
      at.push(x, y, z);
      const band = 0.5 + 0.5 * Math.sin(y * 0.7 + n * 9);
      const c = 0.55 + n * 0.7;
      paint.push((0.3 + band * 0.1) * c, (0.13 + band * 0.045) * c, (0.085 + band * 0.02) * c);
      if (i < around && j < along) {
        const q = j * (around + 1) + i;
        faces.push(q, q + 1, q + around + 1, q + 1, q + around + 2, q + around + 1);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(at, 3));
  g.setAttribute('color', new Float32BufferAttribute(paint, 3));
  g.setIndex(faces);
  g.computeVertexNormals();
  return new Mesh(
    g,
    new MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: DoubleSide, flatShading: true }),
  );
}

/** Homes stacked up both walls, and where their lamps hang. */
function homes(): { boxes: Copy[]; lamps: Vector3[] } {
  const r = rng(24);
  const boxes: Copy[] = [];
  const lamps: Vector3[] = [];
  for (const side of [-1, 1])
    for (let z = 18; z > -78; z -= 3.3)
      for (let level = 0; level < 6; level++) {
        if (r() < 0.16) continue;
        const out = halfWidth(z) - 7 - level * 1.5 - r() * 2.4;
        if (out < 13) continue;
        const h = 2.7 + r() * 0.9;
        boxes.push({ at: [side * out, 1.4 + level * 3.25 + h / 2, z + r()], size: [5 + r() * 4, h, 2.6 + r() * 0.7] });
        if (r() < 0.55) lamps.push(new Vector3(side * (out - 3.6), 3.1 + level * 3.25, z + r()));
      }
  return { boxes, lamps };
}

/** The drill over the shaft. It turns, and its rings climb, only while He-3 is getting out. */
function drillRig(metal: Material): { group: Group; tick: (t: number) => void; run: (on: boolean) => void } {
  const group = new Group();
  group.position.copy(RIG);
  const add = (g: BufferGeometry, m: Material, x: number, y: number, z: number, rx = 0, rz = 0) => {
    const mesh = new Mesh(g, m);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, 0, rz);
    group.add(mesh);
    return mesh;
  };
  for (const x of [-1, 1])
    for (const z of [-1, 1]) add(new BoxGeometry(1.3, 46, 1.3), metal, x * 7.9, 22, z * 5.8, -z * 0.1, x * 0.13);
  for (let y = 6; y < 44; y += 7)
    for (const z of [-6, 6]) {
      add(new BoxGeometry(19, 0.5, 0.5), metal, 0, y, z);
      add(new BoxGeometry(20, 0.35, 0.35), metal, 0, y + 3.5, z, 0, 0.36);
    }
  const steel = new MeshStandardMaterial({ color: 0x6b5a50, metalness: 0.8, roughness: 0.35 });
  const drill = add(new CylinderGeometry(1.7, 1.7, 44, 12), steel, 0, 24, 0);
  const blue = new MeshBasicMaterial();
  const rings = [0, 1, 2, 3].map(() => add(new TorusGeometry(2.6, 0.17, 8, 32), blue, 0, 9, 0, Math.PI / 2));
  add(new TorusGeometry(9.5, 0.4, 8, 48), blue, 0, 1.6, 0, Math.PI / 2);
  let running = true;
  return {
    group,
    run: (on) => {
      running = on;
      blue.color.set(PAINT.he3).multiplyScalar(on ? 1.6 : 0.12);
    },
    tick: (t) => {
      if (running) drill.rotation.y = t * 2;
      rings.forEach((ring, i) => {
        ring.position.y = 5 + ((i * 9 + (running ? t * 3 : 0)) % 36);
      });
    },
  };
}

/** The hourly broadcast: a dead surface that isn't. */
function broadcast(): { group: Group; tick: (t: number) => void } {
  const { texture } = painted(640, 360, (g) => {
    const dusk = g.createLinearGradient(0, 0, 0, 260);
    dusk.addColorStop(0, '#3a0f08');
    dusk.addColorStop(1, '#d4622c');
    g.fillStyle = dusk;
    g.fillRect(0, 0, 640, 360);
    g.fillStyle = '#240a06';
    g.beginPath();
    g.moveTo(0, 360);
    for (let x = 0; x <= 640; x += 8) g.lineTo(x, 205 + fbm(x * 0.012, 4) * 70);
    g.lineTo(640, 360);
    g.fill();
    g.fillStyle = '#f3dcc0';
    g.textAlign = 'center';
    g.font = '600 34px Cinzel, serif';
    g.fillText('THE SURFACE IS STILL POISON', 320, 300);
    g.font = '22px "IBM Plex Sans", sans-serif';
    g.fillText('Dig, and your children will breathe.', 320, 334);
    g.fillStyle = 'rgba(0,0,0,.18)';
    for (let y = 0; y < 360; y += 4) g.fillRect(0, y, 640, 1.6);
  });
  const material = new MeshBasicMaterial({ map: texture });
  const group = new Group();
  group.position.set(-17, 25.5, -52);
  group.rotation.y = 0.32;
  group.add(new Mesh(new PlaneGeometry(20, 11.2), material));
  return {
    group,
    tick: (t) => {
      material.color.setScalar(0.9 + 0.08 * Math.sin(t * 21) * Math.sin(t * 3.3));
    },
  };
}

function ledge(): Mesh {
  const g = new BoxGeometry(46, 3, 12, 40, 2, 10);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++)
    if (p.getY(i) > 0) p.setY(i, p.getY(i) + (noise(p.getX(i) * 0.6, p.getZ(i) * 0.6) - 0.5) * 1.1);
  g.computeVertexNormals();
  const rock = new Mesh(g, new MeshStandardMaterial({ color: 0x3a1d14, roughness: 1, flatShading: true }));
  rock.position.set(0, 8.4, 43);
  return rock;
}

export const lykos: BuildPlace = () => {
  const scene = new Scene();
  scene.background = new Color(0x050203);
  const fog = new FogExp2(0x1d0c08, 0.0105);
  scene.fog = fog;
  const glow = glowTexture();
  const metal = new MeshStandardMaterial({ color: 0x3c2f2a, metalness: 0.5, roughness: 0.55 });
  const beams: Copy[] = [];
  const beam = (x: number, y: number, z: number, w: number, h: number, d: number) => {
    beams.push({ at: [x, y, z], size: [w, h, d] });
  };

  const light = (x: number, y: number, z: number, color: number, strength: number, reach: number) => {
    const l = new PointLight(color, strength, reach, 1.5);
    l.position.set(x, y, z);
    scene.add(l);
    return l;
  };
  const warm = (
    [
      [-20, 20, 0, 330, 120],
      [20, 17, -28, 330, 60],
      [-14, 18, -58, 300, 90],
      [-16, 17, 30, 130, 90],
    ] as const
  ).map(([x, y, z, calm, angry]) => ({ calm, angry, light: light(x, y, z, PAINT.lamp, calm, 60) }));
  const pit = light(RIG.x, 8, RIG.z + 2, PAINT.he3, 1500, 90);

  const { boxes, lamps } = homes();
  const walls = litWalls(0x5a3a2a, 0xffa858, 0.46, [0.8, 1.15]);
  for (const [y, z] of [
    [13, -12],
    [19, -40],
    [10, -60],
  ] as const) {
    beam(0, y, z, 64, 0.35, 1.7);
    beam(0, y + 1.2, z + 0.8, 64, 0.08, 0.08);
    for (let x = -26; x <= 26; x += 6.5) lamps.push(new Vector3(x, y + 0.9, z + 0.9));
  }
  beam(COMMON.x, 1.9, COMMON.z, 13, 1.6, 7);
  beam(COMMON.x, 3, COMMON.z, 13.6, 0.3, 7.6);
  for (const x of [-6, 6]) {
    beam(x, 6.4, COMMON.z, 0.3, 7, 0.3);
    lamps.push(new Vector3(x, 10.2, COMMON.z));
  }
  for (let k = 0; k < 6; k++)
    for (let i = 0; i <= 14; i++) {
      const u = i / 14;
      lamps.push(
        new Vector3(-27 + u * 54, 20 - Math.sin(u * Math.PI) * 6 + k * 0.4, 14 - k * 13 + Math.sin(u * 5 + k) * 2),
      );
    }
  for (let x = -18; x <= 18; x += 4.5) beam(x + 2.2, 10.7, 37.8, 0.09, 2, 0.09);
  beam(0, 11.7, 37.8, 40, 0.08, 0.08);
  beam(0, 10.9, 37.8, 40, 0.05, 0.05);

  const lampGlow = (opacity: number) =>
    lights(
      lamps.length,
      1.9,
      PAINT.lamp,
      glow,
      (i, t, out) => {
        const p = lamps[i];
        if (p) out.set(p.x, p.y + Math.sin(t * 0.8 + i) * 0.06, p.z);
      },
      opacity,
    );
  const [bright, low] = [lampGlow(1), lampGlow(0.4)];
  const mist = lights(
    70,
    9,
    0x2d6f92,
    glow,
    (i, t, out) => {
      const k = (i * 0.618 + t * 0.035) % 1;
      out.set(RIG.x + Math.sin(i * 7 + t * 0.2) * (6 + k * 5), k * 24, RIG.z + 2 + Math.cos(i * 3) * 8);
    },
    0.3,
  );
  const dust = lights(
    500,
    0.24,
    0xffc48a,
    glow,
    (i, t, out) =>
      out.set(((i * 37.7 + t * 0.4) % 70) - 35, (i * 13.3 + t * 0.25 * (1 + (i % 3))) % 32, 42 - ((i * 7.1) % 95)),
    0.6,
  );
  const torches = lights(120, 1.5, PAINT.ember, glow, (i, t, out) => {
    const a = i * 2.4 + t * 0.05;
    const d = 7 + (i % 14);
    out.set(Math.cos(a) * d * 1.2, 3 + Math.abs(Math.sin(t * 4 + i)) * 0.4, -11 + Math.sin(a) * d * 1.3);
  });
  const r = rng(900);
  const folk = crowd(900, 0x7a4a36, () => {
    const a = r() * 7;
    const d = 8 + Math.sqrt(r()) * 17;
    const [x, z] = [Math.cos(a) * d, -11 + Math.sin(a) * d * 1.25];
    return new Vector3(x, floorAt(x, z), z);
  });
  const burning = fires(
    [
      [-21, 2, -8, 2],
      [20, 2, -26, 2],
      [-12, 2, -44, 2],
    ],
    glow,
  );
  // A battle for the mine comes up the shaft.
  const breach = fires(
    [
      [RIG.x - 13, 2, -72, 2.8],
      [RIG.x + 12, 2, -76, 2.2],
    ],
    glow,
  );
  const guard = new Group();
  guard.add(
    soldiers(new Vector3(COMMON.x, 3.2, COMMON.z + 3), 12, 5),
    soldiers(new Vector3(0, 1.6, COMMON.z + 7), 26, 2),
  );
  const rig = drillRig(metal);
  const lie = broadcast();
  const flag = banner(5, 11);
  flag.mesh.position.set(18, 24, -40);
  flag.mesh.rotation.y = -0.25;
  scene.add(
    cavern(),
    new HemisphereLight(0x6a3a28, 0x24100a, 1.5),
    copies(new BoxGeometry(1, 1, 1), walls.material, boxes),
    copies(new BoxGeometry(1, 1, 1), metal, beams),
    ledge(),
    rig.group,
    lie.group,
    flag.mesh,
    folk.mesh,
    burning.group,
    breach.group,
    guard,
    ...[bright, low, mist, dust, torches].map((l) => l.mesh),
  );

  return {
    scene,
    eye: new Vector3(0, 13.7, 43),
    look: { yaw: 0, pitch: 0.03 },
    reach: { yaw: 1, pitch: 0.42 },
    bloom: 0.55,
    spots: {
      seat: new Vector3(18, 31, -40),
      people: new Vector3(-14, 6, -4),
      news: new Vector3(RIG.x, 14, RIG.z),
    },
    show: (v) => {
      const dark = v.revolt || v.crackdown || v.battle;
      burning.group.visible = torches.mesh.visible = v.revolt;
      bright.mesh.visible = !dark;
      low.mesh.visible = dark;
      breach.group.visible = v.battle;
      guard.visible = (v.crackdown || v.battle) && !v.revolt;
      folk.stir(v.revolt);
      walls.power(v.revolt ? 0.35 : v.crackdown ? 0.55 : 1);
      for (const w of warm) {
        w.light.intensity = v.revolt ? w.angry : v.crackdown ? w.calm * 0.55 : w.calm;
        w.light.color.set(v.revolt ? 0xff5a30 : PAINT.lamp);
      }
      const shipping = v.mine?.shipping ?? false;
      rig.run(shipping);
      mist.mesh.visible = shipping;
      pit.intensity = shipping ? (v.revolt ? 500 : 1500) : 40;
      lie.group.visible = v.lie && !v.revolt;
      fog.color.set(v.revolt ? 0x2a0b06 : 0x1d0c08);
      flag.fly(v.holder);
    },
    tick: (t) => {
      rig.tick(t);
      lie.tick(t);
      flag.tick(t);
      folk.tick(t);
      burning.tick(t);
      breach.tick(t);
      for (const l of [bright, low, mist, dust, torches]) if (l.mesh.visible) l.tick(t);
    },
  };
};
