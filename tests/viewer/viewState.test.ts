import { describe, expect, it } from 'vitest';
import { canonContent } from '../../src/content';
import { LENSES } from '../../src/viewer/scene/types';
import { createWorldStore, DEFAULT_VIEW } from '../../src/viewer/worldStore';

const make = () => createWorldStore({ content: canonContent, seed: 42, maxSeasons: 20 });

describe('view state (ARCHITECTURE §10.3)', () => {
  it('starts on the Worlds tab at the System stop, panels shown, every lens on', () => {
    const { view } = make().getState();
    expect(view).toEqual(DEFAULT_VIEW);
    expect(view.tab).toBe('worlds');
    expect(view.stop).toEqual({ kind: 'system' });
    expect(view.cinematic).toBe(false);
    expect(view.lenses).toEqual([...LENSES]);
  });

  it('switches tabs and camera stops', () => {
    const store = make();
    store.getState().setTab('ledgers');
    expect(store.getState().view.tab).toBe('ledgers');
    store.getState().setStop({ kind: 'world', body: 'mars' });
    expect(store.getState().view.stop).toEqual({ kind: 'world', body: 'mars' });
  });

  it('toggles cinematic mode', () => {
    const store = make();
    store.getState().toggleCinematic();
    expect(store.getState().view.cinematic).toBe(true);
    store.getState().toggleCinematic();
    expect(store.getState().view.cinematic).toBe(false);
  });

  it('toggles a lens off and on, keeping the canonical lens order', () => {
    const store = make();
    store.getState().toggleLens('wars');
    expect(store.getState().view.lenses).not.toContain('wars');
    store.getState().toggleLens('wars');
    expect(store.getState().view.lenses).toEqual([...LENSES]);
  });

  it('view changes never touch the history or the cursor', () => {
    const store = make();
    store.getState().scrubTo(5);
    const { history, cursor } = store.getState();
    store.getState().setTab('society');
    store.getState().setStop({ kind: 'place', id: 'loc_lykos' });
    store.getState().toggleLens('he3');
    expect(store.getState().history).toBe(history);
    expect(store.getState().cursor).toBe(cursor);
  });

  it('a new seed returns the camera home but keeps the tab, lenses and cinematic mode', () => {
    const store = make();
    const st = store.getState();
    st.setTab('ledgers');
    st.toggleLens('he3');
    st.toggleCinematic();
    st.setStop({ kind: 'world', body: 'mars' });
    st.newSeed(7);
    const { view } = store.getState();
    expect(view.stop).toEqual({ kind: 'system' });
    expect(view.tab).toBe('ledgers');
    expect(view.lenses).not.toContain('he3');
    expect(view.cinematic).toBe(true);
  });
});
