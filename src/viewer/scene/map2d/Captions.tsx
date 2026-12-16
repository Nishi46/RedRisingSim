// The flat map's captions: real buttons over the SVG, at a constant text size, placed by the shared label placer.
// A ghost (no free slot) is invisible but keeps its place in the Tab order and shows when focused.

import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { HE3_NOTE, placeCaptions, type Size } from './placement';
import type { Caption, FlatModel } from './model';

const FONT: Record<Caption['kind'], string> = {
  body: 'font-display text-[12px] font-semibold tracking-[0.22em] uppercase text-text-muted',
  standard: 'font-display text-[10.5px] font-semibold tracking-[0.12em] uppercase text-text',
  place: 'font-sans text-[12px] text-text',
};

const tone = (c: Caption): string =>
  c.halo === 'selected'
    ? 'outline outline-1 outline-accent text-accent!'
    : c.halo === 'event'
      ? 'outline outline-1 outline-dashed outline-event'
      : '';

const sameSizes = (a: ReadonlyMap<string, Size>, b: ReadonlyMap<string, Size>): boolean =>
  a.size === b.size && [...a].every(([id, s]) => b.get(id)?.w === s.w && b.get(id)?.h === s.h);

/** Measured caption sizes; empty until measured (and in jsdom, which has no layout). */
function useSizes(model: FlatModel) {
  const ref = useRef<HTMLDivElement>(null);
  const [sizes, setSizes] = useState<ReadonlyMap<string, Size>>(new Map());
  const [fonts, setFonts] = useState(0);

  useLayoutEffect(() => {
    const next = new Map<string, Size>();
    for (const el of ref.current?.querySelectorAll<HTMLElement>('[data-caption]') ?? []) {
      const id = el.dataset['caption'];
      if (id && el.offsetWidth > 0) next.set(id, { w: el.offsetWidth, h: el.offsetHeight });
    }
    setSizes((prev) => (sameSizes(prev, next) ? prev : next));
  }, [model, fonts]);

  useLayoutEffect(() => {
    // Web fonts change the widths once they arrive. jsdom has no FontFaceSet.
    if (!('fonts' in document)) return undefined;
    let live = true;
    void document.fonts.ready.then(() => {
      if (live) setFonts((n) => n + 1);
    });
    return () => {
      live = false;
    };
  }, []);
  return { ref, sizes };
}

export interface CaptionsProps {
  model: FlatModel;
  cell: Size;
  onPick: (caption: Caption) => void;
}

export function Captions({ model, cell, onPick }: CaptionsProps) {
  const { ref, sizes } = useSizes(model);
  const placed = useMemo(() => placeCaptions(model, cell, sizes), [model, cell, sizes]);
  const at = (id: string) => {
    const p = placed.get(id);
    return { left: Math.round(p?.rect.x ?? 0), top: Math.round(p?.rect.y ?? 0) };
  };
  const note = placed.get(HE3_NOTE);
  return (
    <div ref={ref} className="pointer-events-none absolute inset-0">
      {model.captions.map((c) => {
        const ghost = placed.get(c.id)?.state !== 'placed';
        return (
          <button
            key={c.id}
            type="button"
            data-caption={c.id}
            data-subject={c.id}
            data-ghost={ghost || undefined}
            aria-label={c.name}
            aria-current={c.halo === 'selected' ? 'true' : undefined}
            title={c.tip}
            style={at(c.id)}
            className={`absolute m-0 max-lg:min-h-11 max-lg:min-w-11 border-0 bg-label-plate px-1.5 py-px text-center leading-4 whitespace-nowrap focus-visible:z-10 focus-visible:opacity-100 ${
              ghost ? 'opacity-0' : 'pointer-events-auto hover:bg-glass-raised'
            } ${FONT[c.kind]} ${tone(c)}`}
            onClick={() => {
              onPick(c);
            }}
          >
            {c.fallen ? <s className="text-text-muted">{c.text}</s> : c.text}
            {c.sub && (
              <span className="block font-sans text-[10.5px] leading-3.5 font-normal tracking-normal text-text-muted normal-case italic">
                {c.sub}
              </span>
            )}
          </button>
        );
      })}
      {model.he3 && (
        <span
          data-caption={HE3_NOTE}
          aria-hidden="true"
          style={at(HE3_NOTE)}
          className={`absolute bg-label-plate px-1.5 py-px font-mono text-[10.5px] leading-4 whitespace-nowrap text-he3 ${
            note?.state === 'placed' ? '' : 'invisible'
          }`}
        >
          {model.he3.label}
        </span>
      )}
    </div>
  );
}
