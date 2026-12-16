// The scene's colours, all read from the CSS variables in styles/app.css. No other file in the scene names a colour.

import { Color, SRGBColorSpace } from 'three';
import type { Rgb } from './model';

// Full variable names as literals: Tailwind only keeps the @theme variables it finds in the source.
const CSS_TOKENS = {
  space: '--color-space',
  glassRaised: '--color-glass-raised',
  text: '--color-text',
  textMuted: '--color-text-muted',
  textFaint: '--color-text-faint',
  accent: '--color-accent',
  event: '--color-event',
  ring: '--color-ring',
  he3: '--color-he3',
  war: '--color-war',
  sons: '--color-sons',
  ally: '--color-ally',
  marsRust: '--color-mars-rust',
  silver: '--color-c-silver',
  white: '--color-c-white',
  violet: '--color-c-violet',
  sun: '--color-scene-sun',
  ambient: '--color-scene-ambient',
  fill: '--color-scene-fill',
  heat0: '--color-heat-0',
  heat25: '--color-heat-25',
  heat50: '--color-heat-50',
  heat75: '--color-heat-75',
  heat100: '--color-heat-100',
} as const;

/** The planet shades (tokens.md § Worlds), shared with the flat map. */
const WORLD_TOKENS = {
  marsHi: '--world-mars-lit',
  marsMid: '--world-mars',
  marsLo: '--world-mars-dark',
  marsGreen: '--world-mars-green',
  crust1: '--world-crust-1',
  crust2: '--world-crust-2',
  crust3: '--world-crust-3',
  crustBase: '--world-crust-core',
  earthHi: '--world-earth-lit',
  earthMid: '--world-earth',
  earthLo: '--world-earth-dark',
  lunaHi: '--world-luna-lit',
  lunaLo: '--world-luna-dark',
  saturnHi: '--world-saturn-lit',
  saturnLo: '--world-saturn-dark',
  saturnRing: '--world-saturn-ring',
} as const;

export type WorldShade = keyof typeof WORLD_TOKENS;
export const WORLD_SHADES = Object.keys(WORLD_TOKENS) as readonly WorldShade[];

export type Tokens = Record<keyof typeof CSS_TOKENS | WorldShade, string>;

let cached: Tokens | null = null;

/** The tokens from the stylesheet, read once. Throws when one is missing, so a renamed token can't go unnoticed. */
export function readTokens(): Tokens {
  if (cached) return cached;
  const css = getComputedStyle(document.documentElement);
  const entries = Object.entries({ ...CSS_TOKENS, ...WORLD_TOKENS }).map(([key, name]) => {
    const value = css.getPropertyValue(name).trim();
    if (!value) throw new Error(`Missing design token ${name}`);
    return [key, value];
  });
  cached = Object.fromEntries(entries) as Tokens;
  return cached;
}

/** A CSS colour as sRGB bytes, for mixing and canvas painting. */
export function rgbOf(css: string): Rgb {
  const hex = new Color(css).getHex(SRGBColorSpace);
  return [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
}

export const cssRgb = ([r, g, b]: Rgb, alpha = 1): string =>
  `rgba(${String(Math.round(r))}, ${String(Math.round(g))}, ${String(Math.round(b))}, ${String(alpha)})`;

export const heatStops = (t: Tokens): readonly Rgb[] => [t.heat0, t.heat25, t.heat50, t.heat75, t.heat100].map(rgbOf);
