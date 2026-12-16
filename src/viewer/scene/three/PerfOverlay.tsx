// `?perf=1`: frames per second and draw calls over the view, for checking the performance budget (viewer.md).

import { useFrame } from '@react-three/fiber';
import { useRef, type RefObject } from 'react';

export const perfEnabled = (): boolean => new URLSearchParams(location.search).get('perf') === '1';

export function PerfProbe({ target }: { target: RefObject<HTMLElement | null> }) {
  const sample = useRef({ since: 0, frames: 0 });
  useFrame(({ clock, gl }) => {
    const s = sample.current;
    s.frames++;
    const elapsed = clock.elapsedTime - s.since;
    if (elapsed < 1) return;
    if (target.current) {
      const fps = (s.frames / elapsed).toFixed(1);
      target.current.textContent = `${fps} fps · ${String(gl.info.render.calls)} draw calls · ${String(gl.info.render.triangles)} triangles`;
    }
    sample.current = { since: clock.elapsedTime, frames: 0 };
  });
  return null;
}
