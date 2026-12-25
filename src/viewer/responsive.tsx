// The side panels in smaller windows (viewer.md § Responsive): a drawer over the view below 1440 px, a bottom sheet
// below 1024 px. The grid is .shell in app.css; here is what needs to know the width in JS, or to close.

import { useCallback, useEffect, useRef, useSyncExternalStore, type RefObject } from 'react';

// In rem and "not … or wider", so they change over exactly where the CSS does.
const DRAWER_WIDTH = 'not all and (min-width: 90rem)';
export const NARROW = 'not all and (min-width: 64rem)';

const supported = () => typeof window.matchMedia === 'function';

/** Right now. False where there are no media queries (jsdom), which means the full layout. */
export const matches = (query: string): boolean => supported() && window.matchMedia(query).matches;

/** The same, live. */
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

/** True while there's no room for the side panels as columns. */
export const useDrawer = (): boolean => useMediaQuery(DRAWER_WIDTH);

/** Over the view from 1024 px; below that a sheet at the bottom of the window, half its height at most. */
export const DRAWER =
  'z-15 lg:[grid-area:view] lg:min-h-0 max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-30 max-lg:max-h-[50dvh] max-lg:shadow-pop';

export function DrawerClose({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      className="absolute top-2 right-2 grid size-8 place-items-center text-text-muted hover:text-accent max-lg:size-11"
      aria-label={label}
      onClick={onClick}
    >
      ✕
    </button>
  );
}

const TYPING = 'input:not([type=checkbox]), select, textarea, [role=alertdialog]';

interface OpenDrawer {
  root: RefObject<HTMLElement | null>;
  close: () => void;
}
/** Oldest first: Esc closes the newest. */
const open: OpenDrawer[] = [];

/**
 * Esc closes the newest drawer, except while typing somewhere else. Mounted once, by the shell: that puts it on the
 * window before any tooltip, and both capture, so the drawer goes first (viewer.md § Keyboard map).
 */
export function useDrawerEsc() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const drawer = open[open.length - 1];
      if (e.key !== 'Escape' || e.defaultPrevented || !drawer) return;
      const at = e.target instanceof Element ? e.target : null;
      if (at?.closest(`${TYPING}, [role=dialog]`) && !drawer.root.current?.contains(at)) return;
      e.preventDefault(); // tells the tooltip and the view that this press is spent
      drawer.close();
    };
    addEventListener('keydown', onKey, true);
    return () => {
      removeEventListener('keydown', onKey, true);
    };
  }, []);
}

/**
 * The close for a drawer's ✕ and for Esc. If focus was inside, it moves to `returnTo` (an element id) instead of
 * getting lost. Without `onClose` the panel isn't a drawer, and this does nothing.
 */
export function useDrawerClose(
  root: RefObject<HTMLElement | null>,
  onClose: (() => void) | undefined,
  returnTo: string,
): (() => void) | undefined {
  const isDrawer = onClose !== undefined;
  const latest = useRef(onClose);
  useEffect(() => {
    latest.current = onClose;
  });
  const close = useCallback(() => {
    if (root.current?.contains(document.activeElement)) document.getElementById(returnTo)?.focus();
    latest.current?.();
  }, [root, returnTo]);

  useEffect(() => {
    if (!isDrawer) return undefined;
    const me = { root, close };
    open.push(me);
    return () => {
      open.splice(open.indexOf(me), 1);
    };
  }, [isDrawer, close, root]);

  return isDrawer ? close : undefined;
}
