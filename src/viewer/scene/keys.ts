// The Worlds view's keys (viewer.md § Keyboard map). Pure, so it is tested without a browser; WorldsNav.tsx decides when they apply.

export type ViewKey = 'up' | 'home' | 'cinematic' | 'next' | 'previous';

export interface KeyPress {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  /** Shift+←/→ are the timeline's (timelineKeys.ts). */
  shiftKey: boolean;
  repeat: boolean;
  /** Something inside (the tooltip, a dialog) already used this key. */
  defaultPrevented: boolean;
}

const KEYS: Readonly<Record<string, ViewKey>> = {
  Escape: 'up',
  h: 'home',
  f: 'cinematic',
  ArrowRight: 'next',
  ArrowLeft: 'previous',
};

/** What a key press means for the view, or null when it isn't the view's. */
export function viewKey(press: KeyPress): ViewKey | null {
  if (press.defaultPrevented || press.ctrlKey || press.metaKey || press.altKey) return null;
  if (press.shiftKey && press.key.startsWith('Arrow')) return null;
  const action = KEYS[press.key.length === 1 ? press.key.toLowerCase() : press.key] ?? null;
  // Holding F or Esc would flicker or shoot past the next stop; holding an arrow walks the labels.
  return press.repeat && action !== 'next' && action !== 'previous' ? null : action;
}

/** The index to focus for an arrow key, wrapping. `at` is -1 when no label has focus. */
export function stepIndex(at: number, count: number, key: 'next' | 'previous'): number {
  if (at < 0) return key === 'next' ? 0 : count - 1;
  return (at + (key === 'next' ? 1 : -1) + count) % count;
}
