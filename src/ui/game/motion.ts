// The game's motion that CSS can't do (game.md § Motion): a change chip's number counting from old to new. Reduced
// motion, read live, or no media queries at all (jsdom) shows the new value at once.

import { createElement, useEffect, useState } from 'react';
import { REDUCED_MOTION, useMediaQuery } from './media';

/** How long a chip's number takes to count from old to new. */
export const COUNT_MS = 400;

const hasMedia = () => typeof window.matchMedia === 'function';
const easeOut = (t: number) => 1 - (1 - t) * (1 - t);

/** The number shown at each frame while counting from `from` to `to`; `to` at once when motion is off. */
export function useCountUp(from: number, to: number): number {
  const reduced = useMediaQuery(REDUCED_MOTION);
  const animate = hasMedia() && !reduced && from !== to;
  const [shown, setShown] = useState(animate ? from : to);
  useEffect(() => {
    if (!animate) {
      setShown(to);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / COUNT_MS);
      setShown(Math.round(from + (to - from) * easeOut(t)));
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [animate, from, to]);
  return shown;
}

export function CountUp({ from, to }: { from: number; to: number }) {
  return createElement('span', { 'data-testid': 'count' }, String(useCountUp(from, to)));
}
