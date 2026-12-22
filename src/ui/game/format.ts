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
