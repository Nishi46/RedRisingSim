// The timeline's keys (viewer.md § Keyboard map). They work on the timeline, in the Worlds view and when nothing has
// focus; the view keeps plain ←/→ for its labels.

import { useEffect } from 'react';
import { useWorldStore } from './StoreContext';

/** The season scrubber's id. */
export const SEASON_ID = 'season';

/** Seasons that Shift+←/→ jumps. */
export const SEASON_JUMP = 10;

const PLAIN_ARROWS = new Set(['ArrowLeft', 'ArrowRight']);
/** Fields that type or pick with these keys. The season scrubber is a range input, and is the timeline's own. */
const FIELD = 'input:not(.scrubber), select, textarea, [contenteditable]';
/** Things Space presses. */
const PRESSABLE = 'button, a[href], summary, [role=button]';

type Scope = 'timeline' | 'view' | 'page';

/** Where the keys apply, or null: never in a field, another panel, or beside an open dialog. */
function scopeOf(focused: Element | null, doc: Document): Scope | null {
  if (doc.querySelector('dialog[open], [role=dialog], [role=alertdialog]')) return null;
  if (!focused || focused === doc.body || focused === doc.documentElement) return 'page';
  if (focused.closest(FIELD)) return null;
  if (focused.closest('.timeline')) return 'timeline';
  return focused.closest('main') ? 'view' : null;
}

export function useTimelineKeys() {
  const store = useWorldStore();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
      const focused = document.activeElement;
      const scope = scopeOf(focused, document);
      if (!scope) return;
      const s = store.getState();
      const worlds = s.view.tab === 'worlds';
      if (scope === 'view' && !worlds) return; // the other tabs hold charts and forms with keys of their own

      if (e.key === ' ') {
        if (e.repeat || focused?.closest(PRESSABLE)) return;
        s.togglePlay();
      } else if (PLAIN_ARROWS.has(e.key)) {
        if (!e.shiftKey && worlds && scope !== 'timeline') return;
        s.scrubTo(s.cursor + (e.key === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? SEASON_JUMP : 1));
      } else if (e.key === 'Home') s.scrubTo(0);
      else if (e.key === 'End') s.scrubTo(s.history.length - 1);
      else if (e.key === 'Escape') {
        // Only once the view has nowhere left to go up to.
        if (e.repeat || (worlds && s.view.stop.kind !== 'system') || (!s.selection && !s.event)) return;
        s.select(null);
      } else return;
      e.preventDefault();
    };
    addEventListener('keydown', onKey);
    return () => {
      removeEventListener('keydown', onKey);
    };
  }, [store]);
}
