// Getting around the Worlds view (viewer.md § Interactions, § Keyboard map): the breadcrumb, the announcement of each
// move, the view's keys, and where focus lands after a keyboard move. Shared by the 3D scene and the flat map, which
// mark their label buttons with data-subject.

import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { stepIndex, viewKey } from './scene/keys';
import { announce, crumbsFor, focusAfterMove, up } from './scene/navigation';
import { SYSTEM_STOP, type CameraStop } from './scene/types';
import { useViewer } from './StoreContext';
import { currentState } from './worldStore';

/** 44 px touch targets below 1024 px. */
export const TOUCH = 'max-lg:min-h-11 max-lg:min-w-11';

export function Breadcrumb() {
  const state = useViewer(currentState);
  const stop = useViewer((s) => s.view.stop);
  const setStop = useViewer((s) => s.setStop);
  const crumbs = crumbsFor(stop, state);
  return (
    <nav
      aria-label="Where you are"
      className="absolute top-2 left-2 z-5 border border-hairline bg-glass font-display text-xs font-semibold tracking-[0.14em] uppercase"
    >
      <ol className="m-0 flex list-none items-center p-0 px-1.5">
        {crumbs.map((c, i) => (
          <li key={c.label} className="flex items-center">
            {i > 0 && (
              <span aria-hidden="true" className="text-text-faint">
                ›
              </span>
            )}
            {i < crumbs.length - 1 ? (
              <button
                type="button"
                className={`px-1.5 py-1.5 text-text-muted uppercase hover:text-accent ${TOUCH}`}
                onClick={() => {
                  setStop(c.stop);
                }}
              >
                {c.label}
              </button>
            ) : (
              <span aria-current="location" className="px-1.5 py-1.5">
                {c.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** Says each move once. Only a new stop changes the text, so playing stays quiet. */
export function StopStatus() {
  const state = useViewer(currentState);
  const stop = useViewer((s) => s.view.stop);
  const [said, setSaid] = useState<{ stop: CameraStop; text: string }>(() => ({ stop, text: announce(stop, state) }));
  if (said.stop !== stop) setSaid({ stop, text: announce(stop, state) });
  return (
    <p role="status" data-testid="stop-status" className="sr-only">
      {said.text}
    </p>
  );
}

const TYPING = 'input, select, textarea, [contenteditable]:not([contenteditable="false"])';

/** The keys act only while focus is inside the view, or on nothing, and never in a field or beside an open dialog. */
function inViewScope(focused: Element | null, view: Element): boolean {
  const doc = view.ownerDocument;
  if (doc.querySelector('dialog[open], [role=dialog]')) return false;
  if (!focused || focused === doc.body || focused === doc.documentElement) return true;
  return view.contains(focused) && !focused.closest(TYPING);
}

const subjects = (view: Element): HTMLElement[] => [
  ...view.querySelectorAll<HTMLElement>('[data-subject]:not([inert] *)'),
];

/** True while the 3D camera is still on its way. The flat map has no camera, so it never is. */
function inFlight(view: Element): boolean {
  const scene = view.querySelector<HTMLElement>('[data-stop]');
  return !!scene && scene.dataset['at'] !== scene.dataset['stop'];
}

/** Focus without the tooltip: after a move it would only be in the way of the next Esc. */
function focusQuietly(view: HTMLElement, el: HTMLElement) {
  view.dataset['quiet'] = '';
  el.focus({ preventScroll: true });
  delete view.dataset['quiet'];
}

/** Stop waiting for a label after this long and focus the view itself, so the keys keep working. */
const GIVE_UP_MS = 4000;

/**
 * The view's keys, and focus after a keyboard move. `onClickCapture` goes on the view: a click with no pointer detail
 * came from Enter or Space, so it counts as a keyboard move too.
 */
export function useViewNavigation(view: RefObject<HTMLElement | null>) {
  const tab = useViewer((s) => s.view.tab);
  const stop = useViewer((s) => s.view.stop);
  const setStop = useViewer((s) => s.setStop);
  const toggleCinematic = useViewer((s) => s.toggleCinematic);
  const byKeyboard = useRef(false);
  const before = useRef(stop);

  // The store's update renders before the timeout, so the flag covers exactly the move this event makes.
  const markKeyboard = (keyboard: boolean) => {
    byKeyboard.current = keyboard;
    setTimeout(() => {
      byKeyboard.current = false;
    });
  };

  useEffect(() => {
    if (tab !== 'worlds') return undefined;
    const onKey = (e: KeyboardEvent) => {
      const host = view.current;
      const key = viewKey(e);
      if (!host || !key || !inViewScope(document.activeElement, host)) return;
      if (key === 'next' || key === 'previous') {
        const all = subjects(host).filter((el) => el.dataset['state'] !== 'hidden');
        all[stepIndex(all.indexOf(document.activeElement as HTMLElement), all.length, key)]?.focus();
      } else if (key === 'cinematic') toggleCinematic();
      else {
        if (stop.kind === 'system') return;
        markKeyboard(true);
        setStop(key === 'home' ? SYSTEM_STOP : up(stop));
      }
      e.preventDefault();
    };
    addEventListener('keydown', onKey);
    return () => {
      removeEventListener('keydown', onKey);
    };
  }, [tab, stop, setStop, toggleCinematic, view]);

  useLayoutEffect(() => {
    const from = before.current;
    before.current = stop;
    const host = view.current;
    if (!host || from === stop || !byKeyboard.current) return undefined;
    const want = focusAfterMove(from, stop);
    const started = performance.now();
    let frame = 0;
    const settle = () => {
      const now = document.activeElement;
      if (now && now !== document.body && !host.contains(now)) return; // you've moved on to another panel
      const late = performance.now() - started > GIVE_UP_MS;
      if (!inFlight(host) || late) {
        const all = subjects(host);
        // With nothing in particular to focus, a label that survived the move keeps it (the flat map's all do).
        const target =
          want === null && all.includes(now as HTMLElement) ? now : all.find((el) => el.dataset['subject'] === want);
        const el = (target as HTMLElement | null | undefined) ?? all.find((b) => b.dataset['state'] !== 'hidden');
        if (el) focusQuietly(host, el);
        if (el && document.activeElement === el) return;
        if (late) {
          focusQuietly(host, host);
          return;
        }
      }
      frame = requestAnimationFrame(settle);
    };
    settle();
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [stop, view]);

  return {
    onClickCapture: (e: { detail: number }) => {
      markKeyboard(e.detail === 0);
    },
  };
}
