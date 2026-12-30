// Shared pieces for the place scenes (prototype): noise, sky, windows, banners, crowds, sparks, smoke.
import * as T from 'three';
export const C = { rust: 0x8a3b1f, stone: 0xb9a58a, gold: 0xd4af37, sons: 0xe5402f, he3: 0x6fc3e8, lamp: 0xffb46a, violet: 0x9a6ad6 };
export function rng(seed) { let a = seed; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const h = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const sm = (t) => t * t * (3 - 2 * t);
export function noise(x, y) { const i = Math.floor(x), j = Math.floor(y), u = sm(x - i), v = sm(y - j); return T.MathUtils.lerp(T.MathUtils.lerp(h(i, j), h(i + 1, j), u), T.MathUtils.lerp(h(i, j + 1), h(i + 1, j + 1), u), v); }
export const fbm = (x, y, o = 5) => { let s = 0, a = 0.5; for (let i = 0; i < o; i++) { s += a * noise(x, y); x = x * 2.03 + 11; y = y * 2.03 + 7; a *= 0.5; } return s; };

export function glowTexture() { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); }

/** A tongue of flame, wide and hot at the foot. */
export const flameTexture = (() => { let made; return () => { if (made) return made; const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d'); for (let i = 0; i < 26; i++) { const k = i / 25, y = 112 - k * 96, w = 21 * Math.pow(1 - k, 0.75) * (0.8 + 0.2 * Math.sin(k * 9)); const x = 32 + Math.sin(k * 5) * 5 * k; const r = g.createRadialGradient(x, y, 0, x, y, w + 3); r.addColorStop(0, `rgba(255,${Math.round(225 - k * 130)},${Math.round(140 - k * 120)},${0.3 * (1 - k * 0.6)})`); r.addColorStop(1, 'rgba(255,70,10,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 128); } made = new T.CanvasTexture(c); made.colorSpace = T.SRGBColorSpace; return made; }; })();

/** Boxes with lit windows, drawn from world position, so one material does a whole city. */
export function windowed(color, lit, density, size = [1.1, 1.5]) {
  const m = new T.MeshStandardMaterial({ color, roughness: 0.85 }); m.userData.power = { value: 1 };
  m.onBeforeCompile = (s) => {
    s.uniforms.uLit = { value: new T.Color(lit) }; s.uniforms.uDen = { value: density }; s.uniforms.uSize = { value: new T.Vector2(...size) }; s.uniforms.uPow = m.userData.power;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vN2;').replace('#include <begin_vertex>', `#include <begin_vertex>
      vec4 wp = vec4(position,1.0);\n#ifdef USE_INSTANCING\n wp = instanceMatrix*wp;\n#endif\n vW=(modelMatrix*wp).xyz; vN2=normal;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; varying vec3 vN2; uniform vec3 uLit; uniform float uDen,uPow; uniform vec2 uSize;
      float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      if(abs(vN2.y)<.5){ float along = abs(vN2.x)>.5 ? vW.z : vW.x; vec2 g=vec2(along,vW.y)/uSize; vec2 id=floor(g), f=fract(g);
        float px = fwidth(g.y); float edge = step(.28,f.x)*step(f.x,.72)*step(.25,f.y)*step(f.y,.75);
        float on = step(1.-uDen,h2(id+floor(vW.xz.yx*.13))); float soft = smoothstep(.5,1.4,px);
        totalEmissiveRadiance += uLit*uPow*mix(edge*on*(.5+h2(id.yx)), uDen*.22, soft); }`);
  };
  return m;
}
export function banner(w, ht) {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 512; const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace;
  const u = { t: { value: 0 } }; const m = new T.MeshStandardMaterial({ map: tex, side: T.DoubleSide, roughness: 0.9, transparent: true, alphaTest: 0.4, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.22 });
  m.onBeforeCompile = (s) => { s.uniforms.t = u.t; s.vertexShader = 'uniform float t;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n float k=.5-uv.y+.5; transformed.z += sin(uv.y*7.+t*1.7+position.x)*k*${(w * 0.16).toFixed(2)}; transformed.x += sin(t*1.1+uv.y*4.)*k*${(w * 0.05).toFixed(2)};`); };
  const mesh = new T.Mesh(new T.PlaneGeometry(w, ht, 8, 24), m);
  const paint = (letter, ground, line) => { const g = cv.getContext('2d'); g.clearRect(0, 0, 256, 512); g.beginPath(); g.moveTo(0, 0); g.lineTo(256, 0); g.lineTo(256, 512); g.lineTo(128, 430); g.lineTo(0, 512); g.closePath(); g.fillStyle = ground; g.fill(); g.save(); g.clip(); g.lineWidth = 26; g.strokeStyle = line; g.stroke(); g.restore(); g.fillStyle = '#efe6d2'; g.font = '600 150px Cinzel, serif'; g.textAlign = 'center'; g.fillText(letter, 128, 250); tex.needsUpdate = true; };
  return { mesh, paint, tick: (t) => { u.t.value = t; } };
}
/** Glowing points that drift; `move(i, t, out)` places each one. */
export function sparks(n, size, color, tex, move) {
  const g = new T.BufferGeometry(); const p = new Float32Array(n * 3); g.setAttribute('position', new T.BufferAttribute(p, 3));
  const m = new T.PointsMaterial({ size, color, map: tex, transparent: true, depthWrite: false, blending: T.AdditiveBlending }); const pts = new T.Points(g, m); pts.frustumCulled = false; const v = new T.Vector3();
  const tick = (t) => { for (let i = 0; i < n; i++) { move(i, t, v); p[i * 3] = v.x; p[i * 3 + 1] = v.y; p[i * 3 + 2] = v.z; } g.attributes.position.needsUpdate = true; }; tick(0);
  return { mesh: pts, tick };
}
/** Fire at a point: a flickering light, embers and a leaning column of smoke. */
export function fire(at, scale, tex) {
  const grp = new T.Group(); grp.position.copy(at); const r = rng(Math.round(at.x * 13 + at.z * 7) + 5);
  const flames = Array.from({ length: 7 }, () => { const s = new T.Sprite(new T.SpriteMaterial({ map: flameTexture(), color: 0xffa060, blending: T.AdditiveBlending, depthWrite: false })); s.userData = { o: r() * 9, x: (r() - 0.5) * scale }; grp.add(s); return s; });
  const smoke = Array.from({ length: 16 }, (_, i) => { const s = new T.Sprite(new T.SpriteMaterial({ map: tex, color: 0x2a1713, transparent: true, depthWrite: false })); s.userData = { o: i / 16, x: (r() - 0.5) * scale }; grp.add(s); return s; });
  const l = new T.PointLight(0xff5a1e, 0, scale * 16, 1.6); l.position.y = scale; grp.add(l);
  return { mesh: grp, tick: (t) => { for (const f of flames) { const k = 0.7 + 0.3 * Math.sin(t * 9 + f.userData.o * 7); f.scale.set(scale * 1.7 * (1.4 - k * 0.5), scale * 3.6 * k, 1); f.position.set(f.userData.x, scale * 1.5 * k, 0); }
    for (const s of smoke) { const k = (t * 0.05 + s.userData.o) % 1; s.position.set(s.userData.x + k * k * scale * 6, scale * (1.5 + k * 15), 0); s.scale.setScalar(scale * (2 + k * 8)); s.material.opacity = 0.55 * (1 - k) * Math.min(1, k * 6); }
    l.intensity = scale * 60 * (0.8 + 0.2 * Math.sin(t * 13)); } };
}
/** People as small dark figures with a rim of light. */
export function crowd(n, place, color = 0x2a1a14) { const g = new T.CapsuleGeometry(0.16, 0.62, 2, 6); const m = new T.InstancedMesh(g, new T.MeshStandardMaterial({ color, roughness: 1 }), n); const o = new T.Object3D(); const seeds = Array.from({ length: n }, (_, i) => place(i));
  return { mesh: m, tick: (t, stir) => { seeds.forEach((s, i) => { o.position.set(s.x + Math.sin(t * 0.3 + i) * 0.25, s.y + 0.45 + Math.abs(Math.sin(t * (stir ? 5 : 1.4) + i * 2)) * (stir ? 0.22 : 0.03), s.z); o.rotation.y = i; o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.instanceMatrix.needsUpdate = true; } }; }
