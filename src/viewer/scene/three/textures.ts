// Procedural textures, painted once from tokens (no book art, no canon sigils). Ported from the approved prototype,
// .planning/design/screens/viewer/immersive.html.

import { CanvasTexture, SRGBColorSpace, type Texture } from 'three';
import type { Temperament } from '../../../sim';
import { mixRgb, type Rgb } from './model';
import { WORLD_SHADES, cssRgb, rgbOf, type Tokens, type WorldShade } from './tokens';

/** A small seeded generator: the same sky and planets on every load, so screenshots compare. */
export function sceneRandom(seed: number): () => number {
  let s = seed;
  return () => (s = (1103515245 * s + 12345) % 2147483648) / 2147483648;
}

function canvasTexture(w: number, h: number, paint: (ctx: CanvasRenderingContext2D) => void): Texture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No 2D canvas for the scene textures');
  paint(ctx);
  const t = new CanvasTexture(canvas);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Paints every pixel from u, v in 0..1 (v down). */
function pixelTexture(w: number, h: number, fn: (u: number, v: number) => Rgb): Texture {
  return canvasTexture(w, h, (ctx) => {
    const img = ctx.createImageData(w, h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const [r, g, b] = fn(x / w, y / h);
        const i = (y * w + x) * 4;
        img.data[i] = r;
        img.data[i + 1] = g;
        img.data[i + 2] = b;
        img.data[i + 3] = 255;
      }
    ctx.putImageData(img, 0, 0);
  });
}

type Noise = (u: number, v: number) => number;

/** Tileable value noise on an n × n grid. */
function makeNoise(n: number, random: () => number): Noise {
  const grid = Array.from({ length: n * n }, random);
  const at = (x: number, y: number) => grid[(((y % n) + n) % n) * n + (((x % n) + n) % n)] ?? 0;
  const smooth = (t: number) => t * t * (3 - 2 * t);
  return (u, v) => {
    const x = u * n;
    const y = v * n;
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const sx = smooth(x - x0);
    const sy = smooth(y - y0);
    const a = at(x0, y0);
    const b = at(x0 + 1, y0);
    const c = at(x0, y0 + 1);
    const d = at(x0 + 1, y0 + 1);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  };
}

function glow(color: string): Texture {
  const rgb = rgbOf(color);
  return canvasTexture(128, 128, (ctx) => {
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, cssRgb(rgb));
    g.addColorStop(0.25, cssRgb(rgb, 0.5));
    g.addColorStop(1, cssRgb(rgb, 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  });
}

function ring(color: string, width: number, opts: { dash?: number[]; double?: boolean; glow?: boolean } = {}): Texture {
  return canvasTexture(128, 128, (ctx) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.setLineDash(opts.dash ?? []);
    if (opts.glow) {
      ctx.shadowColor = color;
      ctx.shadowBlur = 8;
    }
    ctx.beginPath();
    ctx.arc(64, 64, 52, 0, Math.PI * 2);
    ctx.stroke();
    if (!opts.double) return;
    ctx.lineWidth = width * 0.6;
    ctx.beginPath();
    ctx.arc(64, 64, 40, 0, Math.PI * 2);
    ctx.stroke();
  });
}

/** Depth bands on a cut face, as fractions of Mars's radius: the made-green skin, the rust, then the crust. */
const CRUST_BANDS: readonly (readonly [number, WorldShade])[] = [
  [1, 'marsGreen'],
  [0.975, 'marsHi'],
  [0.93, 'marsMid'],
  [0.84, 'crust1'],
  [0.68, 'crust2'],
  [0.48, 'crust3'],
  [0.3, 'crustBase'],
];
/** The mine's shafts and galleries: [fraction of the radius, pixels down]. They meet about two-thirds of the way out. */
const SHAFTS: readonly (readonly (readonly [number, number])[])[] = [
  [
    [0.9, -6],
    [0.74, -10],
    [0.66, 8],
    [0.58, 2],
  ],
  [
    [0.74, -10],
    [0.68, -42],
    [0.6, -50],
  ],
  [
    [0.66, 8],
    [0.62, 44],
  ],
];
const LAMPS: readonly (readonly [number, number])[] = [
  [0.58, 2],
  [0.6, -50],
  [0.62, 44],
  [0.66, 8],
];

/** A cut face. The cap uses the right half of the disc: its centre is Mars's, its rim the surface. */
function crustTexture(t: Tokens): Texture {
  return canvasTexture(512, 512, (ctx) => {
    const R = 256;
    const at = ([depth, down]: readonly [number, number]) => [R + R * depth, R + down] as const;
    for (const [edge, shade] of CRUST_BANDS) {
      ctx.fillStyle = t[shade];
      ctx.beginPath();
      ctx.arc(R, R, R * edge, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = ctx.fillStyle = ctx.shadowColor = t.heat100;
    ctx.lineWidth = 3;
    ctx.shadowBlur = 14;
    for (const shaft of SHAFTS) {
      trace(ctx, shaft.map(at));
      ctx.stroke();
    }
    for (const lamp of LAMPS) {
      ctx.beginPath();
      ctx.arc(...at(lamp), 5, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

function paintTextures(t: Tokens) {
  const w = Object.fromEntries(WORLD_SHADES.map((k) => [k, rgbOf(t[k])])) as Record<WorldShade, Rgb>;
  const random = sceneRandom(42);
  const octaves = [4, 8, 16, 32].map((n) => makeNoise(n, random));
  const fbm: Noise = (u, v) => octaves.reduce((sum, n, i) => sum + n(u, v) / 2 ** (i + 1), 0) / 0.9375;

  return {
    // Rust highlands, terraformed green lowlands, thin polar caps: the Lie, visible from orbit.
    mars: pixelTexture(1024, 512, (u, v) => {
      const h = fbm(u, v);
      let c = h < 0.5 ? mixRgb(w.marsLo, w.marsMid, h * 2) : mixRgb(w.marsMid, w.marsHi, (h - 0.5) * 2);
      if (h < 0.47) c = mixRgb(c, w.marsGreen, (0.47 - h) * 6 * 0.55);
      return v < 0.05 || v > 0.95 ? mixRgb(c, w.lunaHi, 0.85) : c;
    }),
    earth: pixelTexture(512, 256, (u, v) => {
      if (v < 0.07 || v > 0.93) return w.lunaHi;
      const h = fbm(u + 0.3, v);
      if (h > 0.53) return mixRgb(w.marsGreen, w.saturnHi, (h - 0.53) * 4);
      const sea = mixRgb(w.earthLo, w.earthMid, h * 1.6);
      return h > 0.47 ? mixRgb(sea, w.earthHi, 0.5) : sea;
    }),
    luna: pixelTexture(512, 256, (u, v) => mixRgb(w.lunaLo, w.lunaHi, fbm(u + 0.5, v + 0.2))),
    saturn: pixelTexture(64, 256, (_, v) =>
      mixRgb(w.saturnLo, w.saturnHi, 0.5 + 0.5 * Math.sin(v * 46 + Math.sin(v * 9) * 2)),
    ),
    saturnRing: canvasTexture(256, 4, (ctx) => {
      for (let x = 0; x < 256; x++) {
        ctx.fillStyle = cssRgb(w.saturnRing, 0.25 + 0.6 * Math.abs(Math.sin(x * 0.21) * Math.sin(x * 0.047)));
        ctx.fillRect(x, 0, 1, 4);
      }
    }),
    crust: crustTexture(t),
    mineGlow: glow(t.heat100),
    sunGlow: glow(t.sun),
    shipGlow: glow(t.he3),
    calmRing: ring(t.ring, 6),
    revoltRing: ring(t.sons, 10, { glow: true }),
    selectedRing: ring(t.accent, 7, { double: true }),
    eventRing: ring(t.event, 5, { dash: [12, 9] }),
  };
}

export type SceneTextures = ReturnType<typeof paintTextures>;

let textures: SceneTextures | null = null;

/** Painted on first use and kept for the page's life: three re-uploads them to a new renderer by itself. */
export const sceneTextures = (t: Tokens): SceneTextures => (textures ??= paintTextures(t));

// ---- Standards ----

export interface BannerStyle {
  letter: string;
  /** Null for the Sons' torn standard, whatever their temperament. */
  temperament: Temperament | null;
}

const banners = new Map<string, Texture>();

/** A swallowtail banner on a pole, bordered by temperament; the Sons' is torn and red. Kept per style. */
export function bannerTexture(style: BannerStyle, t: Tokens): Texture {
  const key = `${style.letter}:${style.temperament ?? 'torn'}`;
  const known = banners.get(key);
  if (known) return known;
  const made = paintBanner(style, t);
  banners.set(key, made);
  return made;
}

function trace(ctx: CanvasRenderingContext2D, points: readonly (readonly [number, number])[]) {
  ctx.beginPath();
  for (const [x, y] of points) ctx.lineTo(x, y);
}

function paintBanner({ letter, temperament }: BannerStyle, t: Tokens): Texture {
  const border =
    temperament === null
      ? t.sons
      : { martial: t.war, mercantile: t.silver, pious: t.white, cunning: t.violet }[temperament];
  const dash =
    temperament === null ? [] : { martial: [], mercantile: [12, 6], pious: [], cunning: [4, 6] }[temperament];
  return canvasTexture(96, 120, (ctx) => {
    ctx.strokeStyle = t.textMuted;
    ctx.lineWidth = 3;
    trace(ctx, [
      [48, 0],
      [48, 120],
    ]);
    ctx.stroke();
    if (temperament === null)
      trace(ctx, [
        [14, 10],
        [84, 10],
        [74, 30],
        [84, 50],
        [74, 70],
        [14, 70],
      ]);
    else
      trace(ctx, [
        [12, 8],
        [84, 8],
        [84, 78],
        [48, 60],
        [12, 78],
      ]);
    ctx.closePath();
    ctx.fillStyle = temperament === null ? t.crustBase : t.glassRaised;
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = border;
    ctx.setLineDash(dash);
    ctx.stroke();
    ctx.setLineDash([]);
    if (temperament === 'pious') {
      ctx.lineWidth = 2;
      trace(ctx, [
        [20, 15],
        [76, 15],
        [76, 66],
        [48, 52],
        [20, 66],
      ]);
      ctx.closePath();
      ctx.stroke();
    }
    ctx.fillStyle = temperament === null ? t.sons : t.text;
    ctx.font = '600 30px Cinzel, serif';
    ctx.textAlign = 'center';
    ctx.fillText(letter, 48, 48);
  });
}
