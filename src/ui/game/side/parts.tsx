// Small pieces shared by the side tabs (game.md § Side tabs): a house's standard glyph, a person's Color pip, the
// section headings and the number formats. The look is the viewer's (tokens.md § House standards, § The 14 Colors);
// these are copied small, not imported from src/viewer.

import type { CSSProperties, ReactNode } from 'react';
import type { FactionMark } from '../../../sim';

/** The swallowtailed banner, and the Sons' torn one (tokens.md § House standards). */
const BANNER = 'polygon(0 0, 100% 0, 100% 100%, 50% 78%, 0 100%)';
const TORN = 'polygon(0 0, 100% 0, 92% 30%, 100% 55%, 90% 80%, 100% 100%, 50% 80%, 0 100%)';

/** The banner's border by temperament: the colour, and (via the style) a second signal besides it. */
const BORDER: Record<string, string> = {
  martial: 'inset 0 0 0 2px var(--color-war)',
  mercantile: 'inset 0 0 0 2px var(--color-c-silver)',
  pious:
    'inset 0 0 0 1px var(--color-c-white), inset 0 0 0 2px var(--color-glass-raised), inset 0 0 0 3px var(--color-c-white)',
  cunning: 'inset 0 0 0 2px var(--color-c-violet)',
};

export interface StandardMark {
  initial: string;
  temperament: string;
  rebellion: boolean;
}

export const standardOf = ({ initial, temperament, kind }: FactionMark): StandardMark => ({
  initial,
  temperament,
  rebellion: kind === 'rebellion',
});

export function StandardGlyph({ mark }: { mark: StandardMark }) {
  const style: CSSProperties = mark.rebellion
    ? { clipPath: TORN, boxShadow: 'inset 0 0 0 2px var(--color-sons)', background: 'var(--world-crust-3)' }
    : { clipPath: BANNER, boxShadow: BORDER[mark.temperament] ?? 'inset 0 0 0 2px var(--color-neutral)' };
  return (
    <span
      aria-hidden="true"
      data-temperament={mark.rebellion ? 'rebellion' : mark.temperament}
      className={`mr-2 inline-grid h-[22px] w-5 shrink-0 place-items-center bg-glass-raised align-middle font-display text-[11px] leading-none font-semibold ${mark.rebellion ? 'pr-0.5 text-sons' : 'text-text'}`}
      style={style}
    >
      {mark.initial}
    </span>
  );
}

/** A Color's diamond pip, always ringed so the dark Colors never vanish (tokens.md § The 14 Colors). */
export function Pip({ color, dim = false }: { color: string; dim?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className="mr-1.5 ml-0.5 inline-block size-[9px] shrink-0 rotate-45 align-[1px] outline-[1.3px] outline-ring outline-solid"
      style={{ background: `var(--color-c-${color})`, opacity: dim ? 0.5 : 1 }}
    />
  );
}

/** The Latin eyebrow over each tab: decoration, so screen readers skip it. */
export function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <span className="eyebrow" aria-hidden="true">
      {children}
    </span>
  );
}

export function SectionTitle({ children, first = false, id }: { children: ReactNode; first?: boolean; id?: string }) {
  return (
    <h3 id={id} className={`section-title text-text ${first ? 'mt-0' : ''}`}>
      {children}
    </h3>
  );
}

/** A row of a side list: a hairline at 8% gold under it (game.md § Token additions, the tints). */
export const ROW_LINE = 'grid items-center border-b border-[rgb(212_175_55/0.08)] py-1.5';
/** A label on the left, a value on the right. */
export const ROW = `${ROW_LINE} grid-cols-[1fr_auto] gap-2`;

/** +16, −4, 0: the sign is always written, so colour is never the only signal. */
export function signed(n: number): string {
  const r = Math.round(n);
  if (r > 0) return `+${String(r)}`;
  if (r < 0) return `−${String(-r)}`;
  return '0';
}

/** 86.5 stays 86.5, 86.4999 shows as 86.5, 100 as 100. */
export const oneDecimal = (n: number): string => String(Math.round(n * 10) / 10);

/** The chronicle tag's colour family (the viewer's EventTag tones; the word carries the meaning). */
const TONE_CLASS: Record<string, string> = {
  he3: 'text-he3',
  war: 'text-war',
  sons: 'text-sons',
  ally: 'text-ally',
  fate: 'text-event',
  story: 'text-text-muted',
  order: 'text-text-muted',
  neutral: 'text-text-muted',
};

export function Tag({ tone, children }: { tone: string; children: ReactNode }) {
  return (
    <span
      data-tone={tone}
      className={`inline-block rounded-panel border border-current px-[5px] font-mono text-[9.5px] leading-4 font-semibold tracking-[0.08em] uppercase ${TONE_CLASS[tone] ?? 'text-text-muted'}`}
    >
      {children}
    </span>
  );
}

/** "rumour", written on every row whose word is hearsay (game.md: colour and italics are never the only signal). */
export function RumourTag() {
  return (
    <span className="ml-1.5 font-mono text-[9.5px] leading-[14px] font-medium tracking-[0.08em] text-text-faint uppercase not-italic">
      rumour
    </span>
  );
}
