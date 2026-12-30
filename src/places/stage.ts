// Draws one place: the renderer, the glow, the way in, looking around, and stepping the quality down on a slow machine.
// Plain three.js, no React: PlaceStage.tsx owns the element, the words and the buttons.

import {
  ACESFilmicToneMapping,
  HalfFloatType,
  MathUtils,
  PerspectiveCamera,
  Vector2,
  Vector3,
  WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { freeScene } from './kit/build';
import { QUALITIES, qualityGovernor } from './quality';
import { SPOTS, type BuildPlace, type SpotId } from './types';
import type { PlaceView } from './view';

const ARRIVE_S = 2.6;
/** Where the scenery's clock starts, so smoke has already risen and ships are already under way. */
const START_S = 40;
const FOV = { wide: 58, tall: 74 };

export type SpotAt = Record<SpotId, { x: number; y: number } | null>;

export interface StageOptions {
  reduced: boolean;
  onLost: () => void;
  /** After each drawn frame: where each spot is, in CSS pixels, or null when it is out of sight. */
  onFrame: (spots: SpotAt) => void;
}

export interface PlaceStageHandle {
  show: (view: PlaceView) => void;
  /** Turn by this many radians, within the place's reach. */
  turn: (yaw: number, pitch: number) => void;
  dispose: () => void;
}

export function openStage(
  host: HTMLElement,
  build: BuildPlace,
  first: PlaceView,
  { reduced, onLost, onFrame }: StageOptions,
): PlaceStageHandle {
  const renderer = new WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-hidden', 'true');
  host.append(canvas);

  const place = build();
  place.show(first);
  const camera = new PerspectiveCamera(FOV.wide, 1, 0.1, 1400);
  const bloom = new UnrealBloomPass(new Vector2(1, 1), place.bloom, 0.6, 0.72);
  const target = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: QUALITIES[0]?.samples ?? 0 });
  const composer = new EffectComposer(renderer, target);
  const passes = [new RenderPass(place.scene, camera), bloom, new OutputPass()];
  for (const pass of passes) composer.addPass(pass);

  let level = 0;
  const size = () => {
    const [w, h] = [host.clientWidth, host.clientHeight];
    const quality = QUALITIES[level];
    if (!w || !h || !quality) return;
    const ratio = Math.min(devicePixelRatio, quality.pixelRatio);
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h);
    composer.setPixelRatio(ratio);
    composer.setSize(w, h);
    composer.renderTarget1.samples = composer.renderTarget2.samples = quality.samples;
    bloom.enabled = quality.bloom;
    camera.aspect = w / h;
    camera.fov = w < h ? FOV.tall : FOV.wide;
    camera.updateProjectionMatrix();
  };

  const facing = { yaw: 0, pitch: 0 };
  const wanted = { yaw: 0, pitch: 0 };
  let arrived = reduced ? 1 : 0;
  let time = START_S;
  const point = new Vector3();
  const spots: SpotAt = { seat: null, people: null, news: null };

  const draw = () => {
    const left = Math.pow(1 - arrived, 3);
    const sway = reduced ? 0 : 1;
    camera.position.set(
      place.eye.x + Math.sin(time * 0.21) * 0.35 * sway,
      place.eye.y + left * 26 + Math.sin(time * 0.33) * 0.12 * sway,
      place.eye.z + left * 20,
    );
    camera.rotation.set(place.look.pitch + facing.pitch - left * 0.32, place.look.yaw + facing.yaw, 0, 'YXZ');
    camera.updateMatrixWorld();
    composer.render();
    for (const id of SPOTS) {
      point.copy(place.spots[id]).project(camera);
      const seen = point.z < 1 && Math.abs(point.x) < 1 && Math.abs(point.y) < 1;
      spots[id] = seen
        ? { x: ((point.x + 1) / 2) * host.clientWidth, y: ((1 - point.y) / 2) * host.clientHeight }
        : null;
    }
    onFrame(spots);
  };

  let frame = 0;
  let last: number | null = null;
  const governor = qualityGovernor();
  const loop = (now: number) => {
    frame = requestAnimationFrame(loop);
    const dt = last === null ? 0 : Math.min((now - last) / 1000, 0.05);
    last = now;
    time += dt;
    arrived = Math.min(1, arrived + dt / ARRIVE_S);
    const k = Math.min(1, dt * 5);
    facing.yaw += (wanted.yaw - facing.yaw) * k;
    facing.pitch += (wanted.pitch - facing.pitch) * k;
    place.tick(time);
    draw();
    const next = governor.frame(now);
    if (next !== level) {
      level = next;
      size();
    }
  };

  /** Under reduced motion nothing moves by itself, so it draws only when something changed. */
  const drawOnce = () => {
    if (!reduced) return;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      Object.assign(facing, wanted);
      place.tick(time);
      draw();
    });
  };

  const observer = new ResizeObserver(() => {
    size();
    drawOnce();
  });
  const lost = (e: Event) => {
    e.preventDefault();
    onLost();
  };
  canvas.addEventListener('webglcontextlost', lost);
  size();
  observer.observe(host);
  if (reduced) drawOnce();
  else frame = requestAnimationFrame(loop);

  return {
    show: (view) => {
      place.show(view);
      drawOnce();
    },
    turn: (yaw, pitch) => {
      wanted.yaw = MathUtils.clamp(wanted.yaw + yaw, -place.reach.yaw, place.reach.yaw);
      wanted.pitch = MathUtils.clamp(wanted.pitch + pitch, -place.reach.pitch, place.reach.pitch);
      drawOnce();
    },
    dispose: () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      canvas.removeEventListener('webglcontextlost', lost);
      for (const pass of passes) pass.dispose();
      freeScene(place.scene);
      composer.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
