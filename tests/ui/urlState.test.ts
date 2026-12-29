// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { canonContent } from '../../src/content';
import {
  URL_WRITE_MS,
  canonFromUrl,
  parseSeed,
  restoreUrl,
  seedFromUrl,
  syncUrl,
  urlFor,
} from '../../src/viewer/urlState';
import { createWorldStore, currentState, followsBooks } from '../../src/viewer/worldStore';

const open = (search: string) => {
  const store = createWorldStore({
    content: canonContent,
    seed: seedFromUrl(search) ?? 42,
    maxSeasons: 130,
    canon: canonFromUrl(search),
  });
  restoreUrl(store, search);
  return store;
};

describe('the link to what you are looking at', () => {
  it('reads only whole, in-range seeds', () => {
    expect(parseSeed(' 7 ')).toBe(7);
    expect(parseSeed('4294967295')).toBe(4294967295);
    for (const bad of [null, '', '-1', '1.5', '1e3', 'lykos', '4294967296']) expect(parseSeed(bad)).toBeNull();
  });

  it('reopens on the same world, season, stop, selection, event and tab', () => {
    const a = open('?seed=7&turn=60');
    const event = currentState(a.getState()).chronicle.at(-1)?.id ?? '';
    a.getState().select({ kind: 'event', id: event });
    a.getState().select({ kind: 'node', id: 'fac_augustus' });
    a.getState().setStop({ kind: 'place', id: 'loc_lykos' });
    a.getState().setTab('ledgers');

    const b = open(urlFor(a.getState()));
    const pick = (s: typeof a) => {
      const { seed, cursor, selection, event: e, view } = s.getState();
      return { seed, cursor, selection, event: e, view };
    };
    expect(pick(b)).toEqual(pick(a));
    expect(currentState(b.getState())).toEqual(currentState(a.getState()));
  });

  it('a Frame comes back from its event', () => {
    const a = open('?seed=42&turn=125');
    // any event that spans two worlds
    for (const e of currentState(a.getState()).chronicle) {
      a.getState().select({ kind: 'event', id: e.id });
      if (a.getState().view.stop.kind === 'frame') break;
    }
    expect(a.getState().view.stop.kind).toBe('frame');
    expect(open(urlFor(a.getState())).getState().view.stop).toEqual(a.getState().view.stop);
    a.getState().clearEvent();
    expect(urlFor(a.getState())).toBe('?seed=42&turn=125');
  });

  it('a world that follows the books comes back as the same one', () => {
    const a = open('?seed=7&turn=20&canon=1&tab=books');
    expect(followsBooks(a.getState())).toBe(true);
    expect(urlFor(a.getState())).toBe('?seed=7&turn=20&canon=1&tab=books');
    const b = open(urlFor(a.getState()));
    expect(currentState(b.getState())).toEqual(currentState(a.getState()));
    a.getState().setFollowBooks(false);
    expect(urlFor(a.getState())).toBe('?seed=7&turn=20&tab=books');
  });

  it('only canon=1 follows the books', () => {
    for (const free of ['', '?seed=42', '?canon=', '?canon=0', '?canon=true']) {
      expect(canonFromUrl(free)).toBe(false);
      expect(followsBooks(open(free).getState())).toBe(false);
    }
    expect(canonFromUrl('?seed=42&canon=1')).toBe(true);
  });

  it('ignores what it does not know, and clamps the season', () => {
    const s = open('?seed=x&turn=99999&stop=pluto&select=fac_nobody&event=we_99999&tab=nope').getState();
    expect(s).toMatchObject({ seed: 42, cursor: 130, selection: null, event: null });
    expect(s.view).toMatchObject({ tab: 'worlds', stop: { kind: 'system' } });
  });
});

describe('syncUrl', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    window.history.replaceState(null, '', '/');
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('writes the first change at once, then at most once per interval with the latest state', () => {
    const store = open('');
    const entries = window.history.length;
    const stop = syncUrl(store);
    store.getState().stepForward();
    vi.advanceTimersByTime(0);
    expect(window.location.search).toBe('?seed=42&turn=1');

    const replace = vi.spyOn(window.history, 'replaceState');
    for (let i = 0; i < 5; i++) store.getState().stepForward();
    vi.advanceTimersByTime(URL_WRITE_MS - 1);
    expect(replace).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(window.location.search).toBe('?seed=42&turn=6');
    expect(replace).toHaveBeenCalledTimes(1);
    expect(window.history.length).toBe(entries);

    stop();
    store.getState().stepForward();
    vi.advanceTimersByTime(URL_WRITE_MS);
    expect(window.location.search).toBe('?seed=42&turn=6');
  });
});
