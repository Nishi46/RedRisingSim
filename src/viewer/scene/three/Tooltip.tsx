// The scene's tooltip: a name and one key number, under the pointer or the focused label. Esc closes it, and only it.

import { useEffect, useLayoutEffect, useRef } from 'react';

/** Where a tooltip hangs, in cell pixels: centred under `x`, below `y`. */
export interface TipAnchor {
  id: string;
  x: number;
  y: number;
}

const GAP = 10;
const EDGE = 8;

export function Tooltip({ at, text, onClose }: { at: TipAnchor; text: string; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    const cell = el?.parentElement;
    if (!el || !cell) return;
    const x = Math.max(EDGE, Math.min(cell.clientWidth - el.offsetWidth - EDGE, at.x - el.offsetWidth / 2));
    const below = at.y + GAP;
    const y = below + el.offsetHeight > cell.clientHeight - EDGE ? at.y - GAP - el.offsetHeight : below;
    el.style.transform = `translate(${String(Math.round(x))}px, ${String(Math.round(y))}px)`;
  }, [at, text]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      e.preventDefault(); // tells the view's own Esc that this press is spent
      onClose();
    };
    // Capturing, so it runs before the view's listener on the same window.
    addEventListener('keydown', onKey, true);
    return () => {
      removeEventListener('keydown', onKey, true);
    };
  }, [onClose]);

  return (
    <div
      ref={ref}
      role="tooltip"
      className="pointer-events-none absolute top-0 left-0 z-5 w-max max-w-60 border border-hairline-strong bg-glass-raised px-2 py-1 text-xs text-text shadow-pop"
    >
      {text}
    </div>
  );
}
