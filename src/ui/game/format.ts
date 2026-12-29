// Presentation helpers for the game screen: numerals and words only, never game rules.

import { EPILOGUE_ACT, SEASONS_PER_YEAR } from '../../sim';

const NUMERALS: readonly (readonly [number, string])[] = [
  [1000, 'M'],
  [900, 'CM'],
  [500, 'D'],
  [400, 'CD'],
  [100, 'C'],
  [90, 'XC'],
  [50, 'L'],
  [40, 'XL'],
  [10, 'X'],
  [9, 'IX'],
  [5, 'V'],
  [4, 'IV'],
  [1, 'I'],
];

/** 738 → "DCCXXXVIII"; 1 → "I" (the act). */
export function roman(n: number): string {
  if (!Number.isInteger(n) || n < 1) return String(n);
  let rest = n;
  let out = '';
  for (const [value, glyphs] of NUMERALS) {
    while (rest >= value) {
      out += glyphs;
      rest -= value;
    }
  }
  return out;
}

/** "Winter 738" → its year as a number (the label comes from the engine's seasonLabel). */
export function yearOf(seasonLabel: string): number {
  return Number(seasonLabel.split(' ')[1]);
}

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];

/** 2 → "two"; past ten, digits. */
export const numberWord = (n: number): string => WORDS[n] ?? String(n);

const capital = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const plural = (n: number, unit: string): string => (n === 1 ? unit : `${unit}s`);

/** What the top bar and the saves say of an act: "Act IV", and "After the war" for the years after it. */
export const actName = (act: number): string => (act === EPILOGUE_ACT ? 'After the war' : `Act ${roman(act)}`);

/** "2 years after the war": how long the peace has lasted. */
export const yearsAfterWar = (years: number): string =>
  years < 1 ? 'After the war' : `${String(years)} ${plural(years, 'year')} after the war`;

/** The same for a phone's top bar: "2 years on". */
export const yearsOn = (years: number): string =>
  years < 1 ? 'after the war' : `${String(years)} ${plural(years, 'year')} on`;

/** "Two years pass.", "A year passes.", "Three seasons pass." */
export function timePasses(seasons: number): string {
  const whole = seasons % SEASONS_PER_YEAR === 0;
  const n = whole ? seasons / SEASONS_PER_YEAR : seasons;
  const unit = whole ? 'year' : 'season';
  return n === 1 ? `A ${unit} passes.` : `${capital(numberWord(n))} ${unit}s pass.`;
}

/** "Ten years later", over the last page's words. */
export const yearsLater = (years: number): string => `${capital(numberWord(years))} ${plural(years, 'year')} later`;

/** "ten years". */
export const yearsLong = (years: number): string => `${numberWord(years)} ${plural(years, 'year')}`;

/** −10 → "−10", 5 → "+5": the sign always shows, so colour is never the only signal. */
export const signed = (n: number): string => (n > 0 ? `+${String(n)}` : n < 0 ? `−${String(-n)}` : '0');

/** The card's text, split at blank lines: paragraph breaks are kept. */
export const paragraphs = (text: string): string[] =>
  text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);

const pad = (n: number): string => String(n).padStart(2, '0');
const dayStart = (d: Date): number => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** When a save was written, in local time: "today 14:02", "yesterday 21:40", else the date and time. */
export function savedWhen(iso: string, now: Date = new Date()): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const time = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const days = Math.round((dayStart(now) - dayStart(d)) / 86_400_000);
  if (days === 0) return `today ${time}`;
  if (days === 1) return `yesterday ${time}`;
  return `${d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })} ${time}`;
}
