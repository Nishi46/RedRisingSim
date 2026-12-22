// Focus helpers (game.md § Accessibility): move focus to a heading when it appears, and keep Tab inside a dialog, a
// drawer or a sheet while it is open.

import { useEffect, type KeyboardEvent, type RefObject } from 'react';

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Focuses `ref` when it mounts and again whenever `key` changes (a new card, a new result). */
export function useFocusOn(ref: RefObject<HTMLElement | null>, key: unknown, enabled = true) {
  useEffect(() => {
    if (enabled) ref.current?.focus();
  }, [ref, key, enabled]);
}

/** For onKeyDown on a trapping container: Tab and Shift+Tab cycle inside it. */
export function trapTab(e: KeyboardEvent<HTMLElement>) {
  if (e.key !== 'Tab') return;
  const box = e.currentTarget;
  const list = [...box.querySelectorAll<HTMLElement>(FOCUSABLE)];
  const first = list[0];
  const last = list[list.length - 1];
  if (!first || !last) {
    e.preventDefault();
    return;
  }
  const at = document.activeElement;
  const i = at instanceof HTMLElement ? list.indexOf(at) : -1;
  const inside = at instanceof Node && box.contains(at);
  if (e.shiftKey && i <= 0) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && (i === list.length - 1 || !inside)) {
    e.preventDefault();
    first.focus();
  }
}
