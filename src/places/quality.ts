// How finely a place is drawn. It starts fine and steps down by itself on a machine that can't keep up; it never steps
// back up in the same visit, so it can't flicker between two.

export interface Quality {
  pixelRatio: number;
  samples: number;
  bloom: boolean;
}

export const QUALITIES: readonly Quality[] = [
  { pixelRatio: 2, samples: 4, bloom: true },
  { pixelRatio: 1.25, samples: 2, bloom: true },
  { pixelRatio: 1, samples: 0, bloom: false },
];

export const LOW_FPS = 40;
/** Frames counted before judging; the first second or so is shaders compiling. */
export const JUDGE_MS = 2000;
export const WARM_UP_MS = 1500;

/** Judges a visit's frame times; `frame` answers the level to draw at from now on. */
export function qualityGovernor(start = 0): { frame: (now: number) => number } {
  let level = start;
  let from: number | null = null;
  let last = 0;
  let frames = 0;
  return {
    frame(now) {
      // A long gap is a hidden tab, not a slow machine.
      if (from === null || now - last > 1000) {
        from = now + WARM_UP_MS;
        frames = 0;
      }
      last = now;
      if (now < from) return level;
      frames += 1;
      const ms = now - from;
      if (ms < JUDGE_MS) return level;
      if ((frames * 1000) / ms < LOW_FPS && level < QUALITIES.length - 1) {
        level += 1;
        from = now + WARM_UP_MS;
      } else from = now;
      frames = 0;
      return level;
    },
  };
}
