// What you are looking at, kept in the address bar (ARCHITECTURE.md §10.3):
// ?seed=42&turn=125&stop=loc_lykos&select=fac_augustus&event=we_01278&tab=ledgers
// The seed and the turn rebuild the world exactly, so reloading or opening the link shows the same thing.
// canon=1 is the seed's world in canon mode (docs/CANON_MODE.md); left out, it is the free one.
// Interventions are not in it: a link always means the seed's untouched history. A played game is ?run=auto&seed=7&turn=24:
// it names one of this browser's saves (main.tsx opens it), and 'file' when it came from a file.

import { placeList, buildLayout } from './scene/layout';
import { stopKey } from './scene/navigation';
import { SYSTEM_STOP, WORLDS, type CameraStop } from './scene/types';
import { kindOf } from './selectors';
import { FILE_RUN } from './runs';
import { currentState, followsBooks, type ViewerTab, type WorldStore, type WorldViewerState } from './worldStore';

export const MAX_SEED = 4_294_967_295;

/** A seed as typed or as found in a link: a whole number from 0 to MAX_SEED, else null. */
export function parseSeed(raw: string | null): number | null {
  const text = raw?.trim() ?? '';
  if (!/^\d{1,10}$/.test(text)) return null;
  const seed = Number(text);
  return seed <= MAX_SEED ? seed : null;
}

/** The save a link opens ('auto', '1'…), or null. */
export const runFromUrl = (search: string): string | null => new URLSearchParams(search).get('run');

export const seedFromUrl = (search: string): number | null => parseSeed(new URLSearchParams(search).get('seed'));

/** Whether the link's world follows the books. Only an exact 1 does. */
export const canonFromUrl = (search: string): boolean => new URLSearchParams(search).get('canon') === '1';

const TABS: readonly ViewerTab[] = ['worlds', 'ledgers', 'society', 'fate', 'books', 'compare'];

/** The query string for what the viewer shows. Defaults are left out, except the seed and the turn. */
export function urlFor(
  s: Pick<WorldViewerState, 'seed' | 'run' | 'history' | 'cursor' | 'selection' | 'event' | 'view'>,
): string {
  const world: Record<string, string> = s.run ? { run: s.run.slot ?? FILE_RUN } : {};
  const q = new URLSearchParams({ ...world, seed: String(s.seed), turn: String(s.cursor) });
  if (followsBooks(s)) q.set('canon', '1');
  const { stop, tab } = s.view;
  // A Frame is made from its event, so without one there is nothing to come back to.
  if (stop.kind !== 'system' && (stop.kind !== 'frame' || s.event)) q.set('stop', stopKey(stop));
  if (s.selection) q.set('select', s.selection.id);
  if (s.event) q.set('event', s.event);
  if (tab !== 'worlds') q.set('tab', tab);
  return `?${q.toString()}`;
}

/** Puts a store that already has the link's seed and canon mode where the link says. Anything unknown in the link is ignored. */
export function restoreUrl(store: WorldStore, search: string): void {
  const q = new URLSearchParams(search);
  const { scrubTo, select, setStop, setTab } = store.getState();

  const turn = q.get('turn') ?? '';
  if (/^\d{1,6}$/.test(turn)) scrubTo(Number(turn));
  const state = currentState(store.getState());

  const event = q.get('event');
  const stop = q.get('stop');
  if (event && state.chronicle.some((e) => e.id === event)) {
    select({ kind: 'event', id: event }, { fly: stop === 'frame' });
  }
  const id = q.get('select');
  if (id && kindOf(state, id) !== null) select({ kind: 'node', id }, { fly: false });

  const place = placeList(buildLayout(state)).find((p) => p.id === stop);
  const world = WORLDS.find((w) => w === stop);
  const to: CameraStop | null = place
    ? { kind: 'place', id: place.id }
    : world
      ? { kind: 'world', body: world }
      : stop === 'frame'
        ? null // the event above has already framed itself
        : SYSTEM_STOP;
  if (to) setStop(to);

  const tab = TABS.find((t) => t === q.get('tab'));
  if (tab) setTab(tab);
}

/** Browsers limit how often a page may rewrite its address, and playback changes the season four times a second. */
export const URL_WRITE_MS = 500;

/**
 * Keeps the address bar up to date, without adding to the browser's history. The first change is written at once, so
 * reloading right after it keeps it (a page that is already closing can't change where a reload goes). Returns stop().
 */
export function syncUrl(store: WorldStore, win: Window = window): () => void {
  let timer: number | null = null;
  let written = -Infinity;
  const write = () => {
    timer = null;
    const url = urlFor(store.getState());
    if (url === win.location.search) return;
    win.history.replaceState(null, '', url);
    written = Date.now();
  };
  const unsubscribe = store.subscribe(() => {
    timer ??= win.setTimeout(write, Math.max(0, written + URL_WRITE_MS - Date.now()));
  });
  return () => {
    unsubscribe();
    if (timer !== null) win.clearTimeout(timer);
  };
}
