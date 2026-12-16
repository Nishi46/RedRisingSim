import { describe, expect, it } from 'vitest';
import { canonContent } from '../../src/content';
import { newGame } from '../../src/sim';
import { viewFor } from '../../src/viewer/scene/camera';
import { FLIGHT_EXTRA_MS, FLIGHT_MS, clearOfWorlds, ease, flightAt, flightMs } from '../../src/viewer/scene/flight';
import { BODIES, buildLayout, placeList } from '../../src/viewer/scene/layout';
import { stopKey } from '../../src/viewer/scene/navigation';
import { distance } from '../../src/viewer/scene/projection';
import { SYSTEM_STOP, WORLDS, type CameraStop, type Viewport } from '../../src/viewer/scene/types';

const VIEWPORT: Viewport = { width: 1440, height: 900, cell: { x: 0, y: 0, w: 830, h: 566 } };
const layout = buildLayout(newGame({ seed: 42, content: canonContent }));
const STOPS: CameraStop[] = [
  SYSTEM_STOP,
  ...WORLDS.map((body): CameraStop => ({ kind: 'world', body })),
  ...placeList(layout).map((p): CameraStop => ({ kind: 'place', id: p.id })),
];
const views = STOPS.map((s) => [stopKey(s), viewFor(s, layout, VIEWPORT)] as const);
const [home, mars] = [
  viewFor(SYSTEM_STOP, layout, VIEWPORT),
  viewFor({ kind: 'world', body: 'mars' }, layout, VIEWPORT),
];

describe('camera flights', () => {
  it('eases in and out over the whole flight', () => {
    expect([ease(0), ease(0.5), ease(1)]).toEqual([0, 0.5, 1]);
    expect(ease(0.1)).toBeLessThan(0.1);
    expect(ease(0.9)).toBeGreaterThan(0.9);
  });

  it('takes 1.5 s, and up to 0.9 s more for a long way', () => {
    expect(flightMs(home, home)).toBe(FLIGHT_MS);
    for (const [, a] of views)
      for (const [, b] of views) expect(flightMs(a, b)).toBeLessThanOrEqual(FLIGHT_MS + FLIGHT_EXTRA_MS);
    expect(flightMs(home, mars)).toBeGreaterThan(FLIGHT_MS);
  });

  it('starts where the camera is and ends exactly at its target', () => {
    const start = flightAt(home, mars, 0);
    expect(distance(start.position, home.position)).toBeLessThan(1e-9);
    expect(start.orbit).toBeNull();
    expect(flightAt(home, mars, 1)).toBe(mars);
  });

  it('never passes through a world, between any two stops', () => {
    for (const [from, a] of views)
      for (const [to, b] of views)
        for (let i = 0; i <= 60; i++) {
          const { position } = flightAt(a, b, i / 60);
          for (const [id, body] of Object.entries(BODIES))
            expect(distance(position, body.pos), `${from} → ${to} through ${id}`).toBeGreaterThan(body.r);
        }
  });

  it('keeps an orbiting camera out of the worlds', () => {
    const { pos, r } = BODIES.earth;
    expect(distance(clearOfWorlds(pos), pos)).toBeGreaterThan(r);
    expect(clearOfWorlds(home.position)).toEqual(home.position);
  });
});
