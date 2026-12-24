// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { canonContent } from '../../src/content';
import type { GameState } from '../../src/sim';
import { LABEL_GAP, overlaps } from '../../src/viewer/scene/labels';
import { buildLayout, placeLayouts } from '../../src/viewer/scene/layout';
import { placeCaptions } from '../../src/viewer/scene/map2d/placement';
import {
  FLAT_BODIES,
  VIEW,
  bannerAt,
  fitView,
  flatPlace,
  flatPlaces,
  flatStandard,
  flatStandards,
  toScreen,
} from '../../src/viewer/scene/map2d/geometry';
import { buildFlatModel } from '../../src/viewer/scene/map2d/model';
import { LENSES } from '../../src/viewer/scene/types';
import { ViewerApp } from '../../src/viewer/ViewerApp';
import { createWorldStore, currentState } from '../../src/viewer/worldStore';
import { CRISIS_BATTLE, crisisState, rimFallenState, storeAt } from '../fixtures/crisis';

const PLACES = [
  'Agea',
  'Earth',
  'Lykos',
  'Luna / Hyperion',
  'Olympia',
  'Phobos',
  'The Institute',
  'The Rim',
  'Yorkton',
];

const setup = (store = createWorldStore({ content: canonContent, seed: 42, maxSeasons: 130 })) => {
  render(<ViewerApp store={store} playback={false} />);
  return store;
};
const map = () => screen.getByRole('group', { name: 'Flat map of the worlds' });
const button = (name: RegExp) => within(map()).getByRole('button', { name });
const marksWith = (halo: string) =>
  [...map().querySelectorAll<SVGElement>(`[data-mark][data-halo="${halo}"]`)].map((el) => el.dataset['mark']).sort();

afterEach(cleanup);

describe('the flat map (ticket 2.10)', () => {
  it('shows every place, standard and world as a named button', () => {
    setup();
    for (const name of PLACES) expect(button(new RegExp(`^${name}, place, unrest \\d+`))).toBeTruthy();
    expect(within(map()).getAllByRole('button', { name: /, place,/ })).toHaveLength(12);
    expect(within(map()).getAllByRole('button', { name: /, standard,/ })).toHaveLength(7);
    expect(button(/^House Augustus, standard, cunning, power \d+$/)).toBeTruthy();
    expect(button(/^Mars, world, 9 places$/)).toBeTruthy();
    expect(map().querySelectorAll('[data-mark]')).toHaveLength(19);
  });

  it('gives a selected house two gold rings and its relations', () => {
    const store = setup();
    expect(map().querySelector('[data-arc]')).toBeNull();
    fireEvent.click(button(/^House Augustus, standard/));
    expect(store.getState().selection).toEqual({ kind: 'node', id: 'fac_augustus' });
    expect(store.getState().view.stop).toEqual({ kind: 'system' });
    expect(marksWith('selected')).toEqual(['fac_augustus']);
    expect(map().querySelectorAll('[data-mark="fac_augustus"] [data-ring="selected"]')).toHaveLength(2);
    const relations = currentState(store.getState()).world.relations.fac_augustus ?? {};
    const strong = Object.values(relations).filter((v) => Math.abs(v) >= 25);
    expect(map().querySelectorAll('[data-arc="ally"], [data-arc="hostile"]')).toHaveLength(strong.length);
  });

  it('gives everything a picked event refs a dashed ring, and nothing else', () => {
    const store = setup(storeAt(crisisState()));
    act(() => {
      store.getState().select({ kind: 'event', id: CRISIS_BATTLE });
    });
    expect(marksWith('event')).toEqual(['fac_augustus', 'fac_rim', 'fac_sons', 'loc_lykos', 'loc_rim']);
    expect(marksWith('selected')).toEqual([]);
    expect(map().querySelector('[data-mark="loc_lykos"] [data-ring="event"]')?.getAttribute('stroke-dasharray')).toBe(
      '5 4',
    );
  });

  it('clicking a place selects it and stops there, from its caption or its diamond', () => {
    const store = setup(storeAt(crisisState()));
    fireEvent.click(button(/^Lykos, place, unrest 100, in revolt, held by House Augustus$/));
    expect(store.getState().selection).toEqual({ kind: 'node', id: 'loc_lykos' });
    expect(store.getState().view.stop).toEqual({ kind: 'place', id: 'loc_lykos' });
    fireEvent.click(map().querySelector('[data-mark="loc_agea"]') as Element);
    expect(store.getState().selection).toEqual({ kind: 'node', id: 'loc_agea' });
    expect(marksWith('selected')).toEqual(['loc_agea']);
  });

  it('clicking a world, by name or disc, moves the stop and keeps the selection', () => {
    const store = setup();
    fireEvent.click(button(/^Mars, world/));
    expect(store.getState().view.stop).toEqual({ kind: 'world', body: 'mars' });
    fireEvent.click(map().querySelector('[data-body="earth"]') as Element);
    expect(store.getState().view.stop).toEqual({ kind: 'world', body: 'earth' });
    expect(store.getState().selection).toBeNull();
  });

  it('lenses switch their layers off and on', () => {
    const store = setup(storeAt(crisisState()));
    const count = (q: string) => map().querySelectorAll(q).length;
    const toggle = (lens: (typeof LENSES)[number]) => {
      act(() => {
        store.getState().toggleLens(lens);
      });
    };
    expect(count('[data-arc="war"]')).toBe(1);
    expect(count('[data-arc="revolt"]')).toBe(1);
    toggle('wars');
    expect(count('[data-arc]')).toBe(0);
    expect(count('[data-layer="he3"]')).toBe(1);
    toggle('he3');
    expect(count('[data-layer="he3"]')).toBe(0);
    toggle('places');
    expect(count('[data-mark^="loc_"]')).toBe(0);
    expect(within(map()).queryByRole('button', { name: /, place,/ })).toBeNull();
    toggle('standards');
    expect(count('[data-mark]')).toBe(0);
    toggle('wars');
    expect(count('[data-arc]')).toBe(2);
  });

  it('lowers a fallen house where it stood and strikes its name through', () => {
    setup(storeAt(rimFallenState()));
    const fallen = button(/^The Rim \(House Raa and the Moon Lords\), standard, fallen$/);
    expect(fallen.querySelector('s')?.textContent).toBe('Raa');
    const mark = map().querySelector('[data-mark="fac_rim"]');
    expect(mark?.getAttribute('data-fallen')).toBe('true');
    expect(mark?.querySelector('[opacity="0.35"]')).toBeTruthy();
    expect(mark?.querySelector('[transform*="rotate(20)"]')).toBeTruthy();
    expect(map().querySelectorAll('[data-fallen]')).toHaveLength(1);
  });
});

describe('flat map geometry', () => {
  let states: GameState[];
  beforeAll(() => {
    const store = createWorldStore({ content: canonContent, seed: 42, maxSeasons: 350 });
    store.getState().scrubTo(350);
    states = [0, 125, 260, 350].flatMap((t) => store.getState().history[t] ?? []);
    states.push(crisisState(), rimFallenState());
  });

  it('puts the Core left, Mars in the centre and largest, the Rim right', () => {
    const { earth, luna, mars, phobos, saturn } = FLAT_BODIES;
    expect(Math.max(earth.x, luna.x)).toBeLessThan(mars.x - mars.r);
    expect(saturn.x).toBeGreaterThan(phobos.x);
    expect(phobos.y).toBeLessThan(mars.y);
    expect(mars.r).toBeGreaterThan(2 * Math.max(earth.r, saturn.r));
  });

  it('keeps every place on its world, north up, and Lykos inside the cutaway', () => {
    for (const { p, at } of flatPlaces(buildLayout(states[0] as GameState))) {
      const b = FLAT_BODIES[p.body];
      expect(Math.hypot(at.x - b.x, at.y - b.y)).toBeLessThanOrEqual(b.r);
      expect(Math.sign(b.y - at.y)).toBe(Math.sign(p.lat));
    }
  });

  it('spreads places without coordinates below Mars', () => {
    const ids = ['loc_x1', 'loc_x2', 'loc_x3'] as const;
    const at = ids.map((id) =>
      flatPlace(placeLayouts(ids)[id] as NonNullable<ReturnType<typeof placeLayouts>['loc_x']>),
    );
    for (const p of at) {
      expect(p.y).toBeGreaterThan(FLAT_BODIES.mars.y + FLAT_BODIES.mars.r);
      expect(p.y).toBeLessThan(VIEW.h);
    }
    expect(new Set(at.map((p) => Math.round(p.x))).size).toBe(3);
  });

  it('keeps standards inside the map, clear of each other and above their world, in every era', () => {
    for (const state of states) {
      const all = flatStandards(buildLayout(state));
      for (const { s, banner } of all) {
        expect(banner.top.y).toBeGreaterThan(0);
        expect(banner.foot.x - banner.w / 2).toBeGreaterThan(0);
        expect(banner.foot.x + banner.w / 2).toBeLessThan(VIEW.w);
        const b = FLAT_BODIES[s.body];
        const { x, y } = flatStandard(s);
        expect(Math.hypot(x - b.x, y - b.y)).toBeGreaterThan(b.r);
      }
      const rects = all.map(({ banner: b }) => ({ x: b.foot.x - b.w / 2, y: b.top.y, w: b.w, h: b.foot.y - b.top.y }));
      rects.forEach((a, i) => {
        for (const b of rects.slice(i + 1)) expect(overlaps(a, b, 0)).toBe(false);
      });
    }
  });

  it('grows a banner with power', () => {
    const foot = { x: 0, y: 0 };
    expect(bannerAt(foot, 100).h).toBeGreaterThan(bannerAt(foot, 10).h);
  });

  it('keeps captions 6 px off their own mark and off every other, at several window sizes', () => {
    const cells = [
      { w: 830, h: 516 },
      { w: 1428, h: 770 },
      { w: 620, h: 420 },
    ];
    for (const state of states)
      for (const selection of [null, { kind: 'node', id: 'loc_lykos' } as const])
        for (const cell of cells) {
          const model = buildFlatModel(state, { selection, event: null }, LENSES);
          const placed = placeCaptions(model, cell, new Map());
          const fit = fitView(cell.w, cell.h);
          const shown = model.captions.flatMap((c) => {
            const p = placed.get(c.id);
            return p?.state === 'placed' ? [{ c, rect: p.rect }] : [];
          });
          expect(shown.length).toBeGreaterThanOrEqual(cell.w < 800 ? 8 : 13);
          for (const { c, rect } of shown) {
            expect(overlaps(rect, toScreen(c.box, fit), LABEL_GAP - 0.01)).toBe(false);
            for (const o of model.captions)
              if (o.kind !== 'body') expect(overlaps(rect, toScreen(o.box, fit), 0)).toBe(false);
            for (const o of shown) if (o.c !== c) expect(overlaps(rect, o.rect, 0)).toBe(false);
          }
        }
  });
});
