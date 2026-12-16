import { describe, expect, it } from 'vitest';
import { canonContent } from '../../src/content';
import { createWorldStore } from '../../src/viewer/worldStore';
import { CRISIS_BATTLE, crisisState, storeAt } from '../fixtures/crisis';

const make = () => createWorldStore({ content: canonContent, seed: 42, maxSeasons: 130 });

describe('select moves the camera (ARCHITECTURE §10.3)', () => {
  it('a place flies to its Place stop', () => {
    const store = make();
    store.getState().select({ kind: 'node', id: 'loc_lykos' });
    expect(store.getState().view.stop).toEqual({ kind: 'place', id: 'loc_lykos' });
  });

  it('a house flies to the world its standard hangs over', () => {
    const store = make();
    store.getState().select({ kind: 'node', id: 'fac_sovereign' });
    expect(store.getState().view.stop).toEqual({ kind: 'world', body: 'luna' });
  });

  it('a cross-world event frames every world it refs', () => {
    const store = storeAt(crisisState());
    store.getState().select({ kind: 'event', id: CRISIS_BATTLE });
    const { stop } = store.getState().view;
    expect(stop.kind).toBe('frame');
    if (stop.kind === 'frame') {
      expect(stop.ids).toEqual(expect.arrayContaining(['fac_sons', 'loc_lykos', 'loc_rim']));
      expect(stop.label).toMatch(/2 worlds$/);
    }
  });

  it('a Color, an unknown id or an event not yet reached leaves the camera where it is', () => {
    const store = make();
    store.getState().setStop({ kind: 'world', body: 'mars' });
    store.getState().select({ kind: 'node', id: 'color_red' });
    store.getState().select({ kind: 'node', id: 'nope' });
    store.getState().select({ kind: 'event', id: 'we_09999' });
    expect(store.getState().view.stop).toEqual({ kind: 'world', body: 'mars' });
    expect(store.getState().event).toBe('we_09999');
  });

  it('selections from inside the scene can keep the camera still, and clearing never moves it', () => {
    const store = make();
    store.getState().select({ kind: 'node', id: 'loc_lykos' }, { fly: false });
    expect(store.getState().view.stop).toEqual({ kind: 'system' });
    store.getState().setStop({ kind: 'world', body: 'mars' });
    store.getState().select(null);
    expect(store.getState().view.stop).toEqual({ kind: 'world', body: 'mars' });
  });
});
