// Presentation helpers for the game screen: numerals and words only, never game rules.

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
