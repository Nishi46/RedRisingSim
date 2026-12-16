// @vitest-environment jsdom
// Getting around the Worlds view, on the flat map (jsdom has no WebGL). The 3D side is in e2e/navigation.spec.ts.
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { canonContent } from '../../src/content';
import { ViewerApp } from '../../src/viewer/ViewerApp';
import { createWorldStore } from '../../src/viewer/worldStore';

const setup = () => {
  const store = createWorldStore({ content: canonContent, seed: 42, maxSeasons: 10 });
  render(<ViewerApp store={store} playback={false} />);
  return store;
};
const key = (k: string, on: Element = document.activeElement ?? document.body) => fireEvent.keyDown(on, { key: k });
const crumbs = () => screen.getByRole('navigation', { name: 'Where you are' });
const label = (name: RegExp) => within(screen.getByRole('main')).getByRole('button', { name });

afterEach(cleanup);

describe('navigation (ticket 2.8)', () => {
  it('the breadcrumb follows the stop, and its crumbs go back up', () => {
    const store = setup();
    fireEvent.click(label(/^Lykos, place/));
    expect(crumbs().textContent).toBe('Sol›Mars›Lykos');
    expect(within(crumbs()).getByText('Lykos').getAttribute('aria-current')).toBe('location');
    expect(within(crumbs()).getAllByRole('button')).toHaveLength(2);
    fireEvent.click(within(crumbs()).getByRole('button', { name: 'Mars' }));
    expect(store.getState().view.stop).toEqual({ kind: 'world', body: 'mars' });
    fireEvent.click(screen.getByRole('button', { name: 'The system' }));
    expect(store.getState().view.stop).toEqual({ kind: 'system' });
  });

  it('Esc goes up one stop at a time, H goes home, and each move is announced', () => {
    const store = setup();
    const status = screen.getByTestId('stop-status');
    fireEvent.click(label(/^Lykos, place/));
    expect(status.textContent).toBe('Lykos. Unrest 40.');
    key('Escape');
    expect(status.textContent).toBe('Mars. 6 places, 5 standards.');
    expect(document.activeElement).toBe(label(/^Lykos, place/));
    key('Escape');
    expect(status.textContent).toBe('The system. 4 worlds, 7 standards.');
    expect(document.activeElement).toBe(label(/^Mars, world/));
    key('Escape');
    fireEvent.click(label(/^Lykos, place/));
    key('h');
    expect(store.getState().view.stop).toEqual({ kind: 'system' });
  });

  it('playing on does not repeat the announcement', () => {
    const store = setup();
    fireEvent.click(label(/^Lykos, place/));
    act(() => {
      store.getState().scrubTo(5);
    });
    expect(screen.getByTestId('stop-status').textContent).toBe('Lykos. Unrest 40.');
  });

  it('the arrows walk the labels and wrap', () => {
    setup();
    key('ArrowRight');
    expect(document.activeElement).toBe(label(/^Earth, world/));
    key('ArrowLeft');
    expect(document.activeElement?.getAttribute('aria-label')).toMatch(/standard/);
    key('ArrowRight');
    expect(document.activeElement).toBe(label(/^Earth, world/));
  });

  it('keys typed in the chronicle filter, the rail or another tab do nothing to the view', () => {
    const store = setup();
    act(() => {
      store.getState().scrubTo(2); // an empty chronicle has no filter
    });
    fireEvent.click(label(/^Mars, world/));
    const { view } = store.getState();
    for (const el of [
      screen.getByRole('searchbox', { name: 'Search the chronicle' }),
      screen.getByRole('checkbox', { name: 'Places' }),
    ]) {
      el.focus();
      for (const k of ['h', 'f', 'ArrowLeft', 'Escape']) key(k);
      expect(document.activeElement).toBe(el);
    }
    expect(store.getState().view).toBe(view);
    fireEvent.click(screen.getByRole('tab', { name: 'Hand of Fate' }));
    (document.activeElement as HTMLElement).blur();
    for (const k of ['h', 'f', 'Escape']) key(k);
    expect(store.getState().view.cinematic).toBe(false);
    expect(store.getState().view.stop).toEqual({ kind: 'world', body: 'mars' });
  });

  it('F toggles cinematic mode, where a selection floats the inspector and ✕ dismisses it', () => {
    const store = setup();
    key('f');
    expect(screen.queryByRole('complementary', { name: 'Inspector' })).toBeNull();
    fireEvent.click(label(/^House Augustus, standard/));
    const card = screen.getByRole('complementary', { name: 'Inspector' });
    expect(within(card).getByRole('heading', { name: 'House Augustus' })).toBeTruthy();
    fireEvent.click(within(card).getByRole('button', { name: 'Clear the selection' }));
    expect(screen.queryByRole('complementary', { name: 'Inspector' })).toBeNull();
    key('F');
    expect(store.getState().view.cinematic).toBe(false);
  });

  it('a picked event leaves the selected house selected, and its ✕ drops only the event', () => {
    const store = setup();
    act(() => {
      store.getState().scrubTo(4);
      store.getState().select({ kind: 'node', id: 'fac_augustus' });
      store.getState().select({ kind: 'event', id: 'we_00033' });
    });
    expect(screen.getByRole('heading', { level: 2, name: 'House Augustus' })).toBeTruthy();
    expect(screen.getByRole('list', { name: 'Cause tree' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Clear the picked event' }));
    expect(screen.queryByRole('list', { name: 'Cause tree' })).toBeNull();
    expect(store.getState().selection?.id).toBe('fac_augustus');
  });
});
