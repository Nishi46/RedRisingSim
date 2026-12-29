// @vitest-environment jsdom
// The season keys and the start / end buttons (viewer.md § Keyboard map).
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { canonContent } from '../../src/content';
import { SEASON_JUMP } from '../../src/viewer/timelineKeys';
import { ViewerApp } from '../../src/viewer/ViewerApp';
import { createWorldStore, type ViewerTab } from '../../src/viewer/worldStore';

const setup = (at = 12, tab: ViewerTab = 'worlds') => {
  const store = createWorldStore({ content: canonContent, seed: 42, maxSeasons: 40 });
  store.getState().scrubTo(15);
  store.getState().scrubTo(at);
  store.getState().setTab(tab);
  render(<ViewerApp store={store} playback={false} />);
  return store;
};
const key = (k: string, more: object = {}) =>
  fireEvent.keyDown(document.activeElement ?? document.body, { key: k, ...more });
const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name });

afterEach(cleanup);

describe('the start and end buttons', () => {
  it('go to the first season and the last computed one, and rest at the ends', () => {
    const store = setup();
    fireEvent.click(button('Last computed season'));
    expect(store.getState().cursor).toBe(15);
    expect(button('Last computed season').disabled).toBe(true);
    fireEvent.click(button('First season'));
    expect(store.getState().cursor).toBe(0);
    expect(button('First season').disabled).toBe(true);
    expect(store.getState().history).toHaveLength(16);
  }, 20_000);
});

describe('the season keys', () => {
  it('Shift+arrows jump ten, Home and End go to the ends, and Space plays, with nothing focused', () => {
    const store = setup();
    key('ArrowLeft', { shiftKey: true });
    expect(store.getState().cursor).toBe(12 - SEASON_JUMP);
    key('ArrowRight', { shiftKey: true });
    expect(store.getState().cursor).toBe(12);
    key('End');
    expect(store.getState().cursor).toBe(15);
    key('Home');
    expect(store.getState().cursor).toBe(0);
    key(' ');
    expect(store.getState().playing).toBe(true);
    key(' ', { repeat: true });
    expect(store.getState().playing).toBe(true);
    key(' ');
    expect(store.getState().playing).toBe(false);
  });

  it('plain arrows step a season on the timeline, and walk the labels in the Worlds view', () => {
    const store = setup();
    screen.getByRole('slider', { name: 'Season' }).focus();
    key('ArrowRight');
    expect(store.getState().cursor).toBe(13);
    screen.getByRole('slider', { name: 'Season' }).blur();
    key('ArrowRight');
    expect(store.getState().cursor).toBe(13);
    expect(document.activeElement?.hasAttribute('data-subject')).toBe(true);
    key('ArrowRight', { shiftKey: true }); // still ten seasons, from a label too
    expect(store.getState().cursor).toBe(23);
  });

  it('plain arrows step seasons on the other tabs, where nothing else wants them', () => {
    const store = setup(12, 'society');
    key('ArrowLeft');
    expect(store.getState().cursor).toBe(11);
  });

  it('leaves Space to a focused button, and every key to a field or an open question', () => {
    const store = setup();
    button('Step back').focus();
    expect(key(' ')).toBe(true); // not prevented: the browser presses the button
    expect(store.getState().playing).toBe(false);
    screen.getByRole('textbox', { name: 'Seed' }).focus();
    for (const k of [' ', 'Home', 'End', 'ArrowLeft']) key(k);
    key('ArrowLeft', { shiftKey: true });
    expect(store.getState()).toMatchObject({ cursor: 12, playing: false });
  });

  it('never acts with Ctrl, Cmd or Alt held', () => {
    const store = setup();
    for (const more of [{ ctrlKey: true }, { metaKey: true }, { altKey: true }]) key('Home', more);
    expect(store.getState().cursor).toBe(12);
  });

  it('Esc backs out of the view first, then clears the selection', () => {
    const store = setup();
    fireEvent.click(screen.getByRole('button', { name: /^Lykos, place/ }));
    expect(store.getState().selection).not.toBeNull();
    key('Escape');
    key('Escape');
    expect(store.getState().view.stop).toEqual({ kind: 'system' });
    expect(store.getState().selection).not.toBeNull();
    key('Escape');
    expect(store.getState().selection).toBeNull();
  });
});
