// The game's breakpoints (game.md § Responsive), read live. The layout itself is CSS (game.css); JS needs the width only
// to know whether the side tabs and You are a drawer or a sheet (focus traps, inert) and whether motion is reduced.

import { useCallback, useSyncExternalStore } from 'react';

// In rem and "not … or wider", so they change over exactly where the CSS does (as in the viewer).
/** Below 1280 px the side tabs are a drawer. */
export const DRAWER = 'not all and (min-width: 80rem)';
/** Below 1024 px You becomes the status strip, and the top bar has less room. */
export const STRIP = 'not all and (min-width: 64rem)';
/** Below 768 px: the bottom bar and full-screen sheets. */
export const SHEETS = 'not all and (min-width: 48rem)';
export const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';

const supported = () => typeof window.matchMedia === 'function';

/** False where there are no media queries (jsdom), which means the full layout with motion. */
export const matches = (query: string): boolean => supported() && window.matchMedia(query).matches;

export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      if (!supported()) return () => undefined;
      const list = window.matchMedia(query);
      list.addEventListener('change', onChange);
      return () => {
        list.removeEventListener('change', onChange);
      };
    },
    [query],
  );
  return useSyncExternalStore(subscribe, () => matches(query));
}
