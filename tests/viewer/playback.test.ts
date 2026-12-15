import { describe, expect, it } from 'vitest';
import { canonContent } from '../../src/content';
import { PLAYBACK_INTERVAL_MS, startPlayback, type Scheduler } from '../../src/viewer/playback';
import { createWorldStore } from '../../src/viewer/worldStore';

function fakeScheduler() {
  const timers: { ms: number; fn: () => void; cancelled: boolean }[] = [];
  const scheduler: Scheduler = {
    every(ms, fn) {
      const t = { ms, fn, cancelled: false };
      timers.push(t);
      return () => {
        t.cancelled = true;
      };
    },
  };
  const fire = () => {
    for (const t of timers) if (!t.cancelled) t.fn();
  };
  return { scheduler, timers, fire };
}

describe('startPlayback', () => {
  it('calls tick on every interval and stops cleanly', () => {
    const store = createWorldStore({ content: canonContent, seed: 42, maxSeasons: 20 });
    const fake = fakeScheduler();
    const stop = startPlayback(store, fake.scheduler);
    expect(fake.timers).toHaveLength(1);
    expect(fake.timers[0]?.ms).toBe(PLAYBACK_INTERVAL_MS);

    fake.fire();
    expect(store.getState().cursor).toBe(0); // paused: tick is a no-op
    store.getState().play();
    fake.fire();
    fake.fire();
    expect(store.getState().cursor).toBe(2);

    stop();
    expect(fake.timers[0]?.cancelled).toBe(true);
    fake.fire();
    expect(store.getState().cursor).toBe(2);
  });

  it('uses a ~250 ms interval', () => {
    expect(PLAYBACK_INTERVAL_MS).toBe(250);
  });
});
