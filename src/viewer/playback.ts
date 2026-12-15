// The playback loop (ARCHITECTURE.md §10.3): calls the store's tick() on a fixed interval. The store decides whether
// it is playing and how many seasons to advance; this file only owns the timer, which is injectable for tests.

import type { WorldStore } from './worldStore';

/** One tick per quarter second: at speed 1 that is four seasons (one year) per second. */
export const PLAYBACK_INTERVAL_MS = 250;

export interface Scheduler {
  /** Runs `fn` every `ms` milliseconds until the returned cancel function is called. */
  every: (ms: number, fn: () => void) => () => void;
}

// Typed minimally so this compiles without DOM or Node types.
interface IntervalHost {
  setInterval: (fn: () => void, ms: number) => unknown;
  clearInterval: (handle: unknown) => void;
}

export const intervalScheduler: Scheduler = {
  every(ms, fn) {
    const host = globalThis as unknown as IntervalHost;
    const handle = host.setInterval(fn, ms);
    return () => {
      host.clearInterval(handle);
    };
  },
};

/** Starts ticking the store; returns stop(). */
export function startPlayback(store: WorldStore, scheduler: Scheduler = intervalScheduler): () => void {
  return scheduler.every(PLAYBACK_INTERVAL_MS, () => {
    store.getState().tick();
  });
}
