// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { canonContent } from '../../src/content';
import { ViewerApp } from '../../src/viewer/ViewerApp';
import { createWorldStore } from '../../src/viewer/worldStore';

const setup = () => {
  const store = createWorldStore({ content: canonContent, seed: 42, maxSeasons: 40 });
  render(<ViewerApp store={store} playback={false} />);
  return store;
};
const readout = () => screen.getByTestId('season-readout');

afterEach(cleanup);

describe('the app shell (ticket 2.5)', () => {
  it('shows the five regions with their English names', () => {
    setup();
    expect(screen.getByRole('banner', { name: 'Timeline' })).toBeTruthy();
    expect(screen.getByRole('complementary', { name: 'Lenses' })).toBeTruthy();
    expect(screen.getByRole('main', { name: 'The Worlds' })).toBeTruthy();
    expect(screen.getByRole('complementary', { name: 'Inspector' })).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Chronicle' })).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Why did this happen?' })).toBeTruthy();
  });

  it('starts at Spring 737 PCE, season 0', () => {
    setup();
    expect(readout().textContent).toContain('Spring 737 PCE');
    expect(readout().textContent).toContain('DCCXXXVII');
    expect(readout().textContent).toContain('season 0 / 40');
  });

  it('step forward and back move the season readout', () => {
    const store = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Step forward' }));
    expect(readout().textContent).toContain('Summer 737 PCE');
    expect(store.getState().cursor).toBe(1);
    fireEvent.click(screen.getByRole('button', { name: 'Step back' }));
    expect(readout().textContent).toContain('Spring 737 PCE');
  });

  it('step back is disabled at season 0', () => {
    setup();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Step back' }).disabled).toBe(true);
  });

  it('scrubbing the season slider moves the readout', () => {
    setup();
    const slider = screen.getByRole('slider', { name: 'Season' });
    fireEvent.change(slider, { target: { value: '8' } });
    expect(readout().textContent).toContain('Spring 739 PCE');
    expect(slider.getAttribute('aria-valuetext')).toBe('Spring 739 PCE');
  });

  it('play toggles to pause, and the store ticks forward while playing', () => {
    const store = setup();
    const play = screen.getByRole('button', { name: 'Play' });
    fireEvent.click(play);
    expect(play.getAttribute('aria-pressed')).toBe('true');
    expect(play.textContent).toContain('Pause');
    act(() => {
      store.getState().tick();
    });
    expect(readout().textContent).toContain('Summer 737 PCE');
  });

  it('the speed buttons set the speed and show which is on', () => {
    const store = setup();
    const speed = screen.getByRole('group', { name: 'Speed' });
    fireEvent.click(within(speed).getByRole('button', { name: '16×' }));
    expect(store.getState().speed).toBe(16);
    expect(within(speed).getByRole('button', { name: '16×' }).getAttribute('aria-pressed')).toBe('true');
  });

  it('tabs switch the view state', () => {
    const store = setup();
    const tab = screen.getByRole('tab', { name: 'Ledgers' });
    fireEvent.click(tab);
    expect(store.getState().view.tab).toBe('ledgers');
    expect(tab.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('tab', { name: 'The Worlds' }).getAttribute('aria-selected')).toBe('false');
  });

  it('lens checkboxes switch lenses in the store', () => {
    const store = setup();
    const wars = screen.getByRole<HTMLInputElement>('checkbox', { name: 'Wars and revolts' });
    expect(wars.checked).toBe(true);
    fireEvent.click(wars);
    expect(store.getState().view.lenses).not.toContain('wars');
  });

  it('the cinematic button hides the side panels and the dock', () => {
    const store = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Cinematic mode' }));
    expect(store.getState().view.cinematic).toBe(true);
    expect(screen.queryByRole('complementary', { name: 'Inspector' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Chronicle' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Cinematic mode' }).getAttribute('aria-pressed')).toBe('true');
  });

  it('the inspector shows its empty state', () => {
    setup();
    expect(
      screen.getByText("Select a standard, a place or a world to see what it is and what it's tied to."),
    ).toBeTruthy();
  });
});
