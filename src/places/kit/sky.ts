// The sky over a place: a painted dome with a sun, clouds and stars, and the light that goes with it.

import {
  BackSide,
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
} from 'three';

export interface SkyPaint {
  /** Toward the sun's height, low, middle and overhead. */
  low: number;
  middle: number;
  high: number;
  sun: number;
  /** Direction the sun stands in. */
  at: readonly [number, number, number];
  /** 0..1 */
  clouds: number;
  stars: number;
}

export interface Sky {
  group: Group;
  /** 0 calm, 1 red with smoke. */
  anger: (level: number) => void;
  /** The season's light: 0 spring … 3 winter. */
  season: (n: number) => void;
}

/** How warm and how bright each season's sun is. */
const SEASON_LIGHT = [
  [0xffd0a0, 1],
  [0xffb878, 1.12],
  [0xff9a58, 0.95],
  [0xe8c0c8, 0.78],
] as const;

export function sky(paint: SkyPaint, strength = 3.1): Sky {
  const at = new Vector3(...paint.at).normalize();
  const anger = { value: 0 };
  const dome = new Mesh(
    new SphereGeometry(900, 48, 32),
    new ShaderMaterial({
      side: BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uLow: { value: new Color(paint.low) },
        uMiddle: { value: new Color(paint.middle) },
        uHigh: { value: new Color(paint.high) },
        uSun: { value: new Color(paint.sun) },
        uAt: { value: at },
        uClouds: { value: paint.clouds },
        uStars: { value: paint.stars },
        uAnger: anger,
      },
      vertexShader:
        'varying vec3 vDir; void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `
        varying vec3 vDir;
        uniform vec3 uLow, uMiddle, uHigh, uSun, uAt;
        uniform float uClouds, uStars, uAnger;
        float hash3(vec3 p) { return fract(sin(dot(p, vec3(12.9, 78.2, 37.7))) * 43758.5); }
        float noise2(vec2 p) {
          vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash3(vec3(i, 1.0)), hash3(vec3(i + vec2(1, 0), 1.0)), f.x),
                     mix(hash3(vec3(i + vec2(0, 1), 1.0)), hash3(vec3(i + 1.0, 1.0)), f.x), f.y);
        }
        void main() {
          vec3 v = normalize(vDir);
          float y = max(v.y, 0.0), s = max(dot(v, uAt), 0.0);
          vec3 c = mix(uLow, uMiddle, smoothstep(0.0, 0.35, y));
          c = mix(c, uHigh, smoothstep(0.25, 0.8, y));
          c += uSun * (pow(s, 900.0) * 6.0 + pow(s, 24.0) * 0.55 + pow(s, 5.0) * 0.22);
          vec2 q = v.xz / (v.y + 0.12);
          float cloud = noise2(q * 1.6) * 0.55 + noise2(q * 3.7) * 0.3 + noise2(q * 8.0) * 0.15;
          cloud = smoothstep(0.5, 0.8, cloud) * smoothstep(0.02, 0.2, y) * (1.0 - smoothstep(0.4, 0.9, y));
          c = mix(c, mix(uMiddle * 1.5, uSun, pow(s, 3.0)), cloud * 0.6 * uClouds);
          c += step(0.9985, hash3(floor(v * 260.0))) * smoothstep(0.35, 0.8, y) * 0.8 * uStars;
          c = mix(c, c * vec3(1.05, 0.55, 0.45), uAnger);
          gl_FragColor = vec4(c, 1.0);
        }`,
    }),
  );
  const sun = new DirectionalLight(paint.sun, strength);
  sun.position
    .copy(at)
    .multiplyScalar(200)
    .add(new Vector3(0, 60, 0));
  const group = new Group();
  group.add(dome, sun, new HemisphereLight(paint.middle, 0x3a1a10, 1.5));
  return {
    group,
    anger: (level) => {
      anger.value = level;
    },
    season: (n) => {
      const [color, bright] = SEASON_LIGHT[n % SEASON_LIGHT.length] ?? SEASON_LIGHT[0];
      sun.color.set(color);
      sun.intensity = strength * bright;
    },
  };
}
