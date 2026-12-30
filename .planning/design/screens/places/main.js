import * as T from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { glowTexture } from './kit.js'; import { agea } from './agea.js'; import { lykos } from './lykos.js';
await document.fonts.ready;
const R = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.05; document.querySelector('#gl').append(R.domElement);
const cam = new T.PerspectiveCamera(58, 1, 0.1, 1400), tex = glowTexture(), made = {}, make = { agea, lykos };
const q = new URLSearchParams(location.hash.slice(1)); const st = { place: q.get('place') ?? 'agea', revolt: q.has('revolt'), sons: q.has('sons'), game: q.has('game') };
const comp = new EffectComposer(R, new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, samples: 4 })), rp = new RenderPass(new T.Scene(), cam), bl = new UnrealBloomPass(new T.Vector2(1, 1), 0.5, 0.6, 0.72); comp.addPass(rp); comp.addPass(bl); comp.addPass(new OutputPass());
let p, yaw = 0, pitch = 0, ty = 0, tp = 0, arrive = 0; const still = matchMedia('(prefers-reduced-motion: reduce)');
const TEXT = { agea: ['Agea', 'the capital of Mars', 35], lykos: ['Lykos', 'beneath the crust', 15] };
function show(fresh) { p = made[st.place] ??= make[st.place](tex); p.set(st); rp.scene = p.scene; bl.strength = p.bloom; if (fresh) { yaw = pitch = ty = tp = 0; arrive = still.matches ? 1 : 0; }
  const [n, sub, garrison] = TEXT[st.place]; document.querySelector('#name').textContent = n; document.querySelector('#sub').textContent = sub; document.querySelector('#crumb').textContent = n; document.querySelector('#note').textContent = p.note;
  document.querySelector('#facts').textContent = `${st.revolt ? 'In revolt' : 'Quiet'} · held by ${st.sons ? 'the Sons of Ares' : 'House Augustus'} · garrison ${garrison}`; document.body.dataset.game = st.game; document.body.dataset.revolt = st.revolt; document.querySelectorAll('[data-k]').forEach((b) => { b.setAttribute('aria-pressed', String(b.dataset.k === 'place' ? st.place === b.dataset.v : st[b.dataset.k])); }); }
document.querySelectorAll('[data-k]').forEach((b) => b.addEventListener('click', () => { const k = b.dataset.k; if (k === 'place') st.place = b.dataset.v; else st[k] = !st[k]; show(k === 'place'); }));
const size = () => { const w = innerWidth, h = innerHeight; R.setPixelRatio(Math.min(devicePixelRatio, 2)); R.setSize(w, h); comp.setPixelRatio(Math.min(devicePixelRatio, 2)); comp.setSize(w, h); cam.aspect = w / h; cam.fov = w < h ? 74 : 58; cam.updateProjectionMatrix(); }; addEventListener('resize', size); size();
let drag = null; const el = R.domElement; el.addEventListener('pointerdown', (e) => { drag = [e.clientX, e.clientY, ty, tp]; el.setPointerCapture(e.pointerId); }); el.addEventListener('pointermove', (e) => { if (!drag) return; ty = T.MathUtils.clamp(drag[2] + (e.clientX - drag[0]) * 0.0024, -p.reach[0], p.reach[0]); tp = T.MathUtils.clamp(drag[3] + (e.clientY - drag[1]) * 0.002, -p.reach[1], p.reach[1]); }); el.addEventListener('pointerup', () => { drag = null; });
addEventListener('keydown', (e) => { const d = { ArrowLeft: [0.12, 0], ArrowRight: [-0.12, 0], ArrowUp: [0, 0.08], ArrowDown: [0, -0.08] }[e.key]; if (d) { ty = T.MathUtils.clamp(ty + d[0], -p.reach[0], p.reach[0]); tp = T.MathUtils.clamp(tp + d[1], -p.reach[1], p.reach[1]); } });
if (q.has('yaw')) { ty = yaw = Number(q.get('yaw')); }
const y0 = yaw; show(true); yaw = ty = y0; if (q.has('still')) arrive = 1; const clock = new T.Clock(); let time = 40, frames = 0, from = performance.now(); window.__fps = 0;
R.setAnimationLoop(() => { const dt = Math.min(clock.getDelta(), 0.05); if (!still.matches) time += dt; arrive = Math.min(1, arrive + dt / 2.6); const e = 1 - Math.pow(1 - arrive, 3); yaw += (ty - yaw) * Math.min(1, dt * 5); pitch += (tp - pitch) * Math.min(1, dt * 5); const sway = still.matches ? 0 : 1;
  cam.position.copy(p.eye).add(new T.Vector3(Math.sin(time * 0.21) * 0.35 * sway, (1 - e) * 26 + Math.sin(time * 0.33) * 0.12 * sway, (1 - e) * 20)); cam.rotation.set(p.look[1] + pitch - (1 - e) * 0.32, p.look[0] + yaw, 0, 'YXZ'); document.querySelector('#veil').style.opacity = String(Math.max(0, 1 - arrive * 2.2)); p.tick(time); comp.render(); frames++; const now = performance.now(); if (now - from > 1000) { window.__fps = (frames * 1000) / (now - from); frames = 0; from = now; } window.__ready = arrive === 1; });
