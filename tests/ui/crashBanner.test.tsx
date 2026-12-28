// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { canonContent } from '../../src/content';
import { advanceWorld } from '../../src/sim';
import { ViewerApp } from '../../src/viewer/ViewerApp';
import { createWorldStore } from '../../src/viewer/worldStore';

const setup = (breaksAt: number, why: 'always' | 'intervention' = 'always') => {
  const store = createWorldStore({
    content: canonContent,
    seed: 42,
    maxSeasons: 40,
    advance: (state, interventions) => {
      if (state.turn === breaksAt && (why === 'always' || interventions?.length)) throw new Error('boom');
      return advanceWorld(state, interventions);
    },
  });
  render(<ViewerApp store={store} playback={false} />);
  return store;
};
const banner = () => screen.getByRole('alert');
const button = (name: string) => within(banner()).getByRole<HTMLButtonElement>('button', { name });
const setClipboard = (writeText?: (text: string) => Promise<void>) => {
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: writeText && { writeText } });
};

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  setClipboard();
});

describe('the crash banner', () => {
  it('appears only when the world crashes, and going back a season dismisses it', () => {
    const store = setup(3);
    expect(screen.queryByRole('alert')).toBeNull();
    act(() => {
      store.getState().scrubTo(10);
    });
    expect(banner().textContent).toContain('The world crashed at season 3 (seed 42)');
    expect(screen.getByTestId('season-readout').textContent).toContain('season 3 / 40');
    fireEvent.click(button('Go back one season'));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(store.getState().cursor).toBe(2);
  });

  it('cannot go back from season 0', () => {
    const store = setup(0);
    act(() => {
      store.getState().stepForward();
    });
    expect(button('Go back one season').disabled).toBe(true);
  });

  it('the Hand of Fate does not claim a recomputed history when it crashed', () => {
    const store = setup(2, 'intervention');
    act(() => {
      store.getState().scrubTo(6);
      store.getState().setTab('fate');
    });
    const quota = screen.getByRole('form', { name: /quota/i });
    const apply = (season: string, amount: string) => {
      fireEvent.change(within(quota).getByRole('spinbutton', { name: /season/i }), { target: { value: season } });
      fireEvent.change(within(quota).getByRole('spinbutton', { name: /quota/i }), { target: { value: amount } });
      fireEvent.click(within(quota).getByRole('button', { name: 'Apply' }));
    };
    apply('4', '50');
    expect(screen.getByText(/· history recomputed\.$/)).toBeTruthy();
    apply('2', '60');
    expect(screen.getByText(/· the world crashed while recomputing\.$/)).toBeTruthy();
    expect(banner().textContent).toContain('season 2');
  });

  it('shows in cinematic mode too', () => {
    const store = setup(1);
    act(() => {
      store.getState().toggleCinematic();
      store.getState().scrubTo(5);
    });
    expect(banner().textContent).toContain('season 1');
  });

  it('copies the repro', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    setClipboard(writeText);
    const store = setup(1);
    act(() => {
      store.getState().scrubTo(5);
    });
    fireEvent.click(button('Copy repro'));
    await within(banner()).findByText('Copied.');
    expect(JSON.parse(String((writeText.mock.calls as unknown[][])[0]?.[0]))).toEqual({
      seed: 42,
      season: 1,
      interventions: [],
      error: 'boom',
    });
  });

  it.each([
    ['is refused', () => Promise.reject(new Error('denied'))],
    ['is missing', undefined],
  ])('when the clipboard %s, shows the repro to copy by hand', async (_, writeText) => {
    setClipboard(writeText);
    const store = setup(1);
    act(() => {
      store.getState().scrubTo(5);
    });
    fireEvent.click(button('Copy repro'));
    const field = await within(banner()).findByRole<HTMLTextAreaElement>('textbox', { name: /copy it by hand/i });
    expect(field.readOnly).toBe(true);
    expect(JSON.parse(field.value)).toMatchObject({ seed: 42, season: 1 });
    // The field takes the focus in an effect, which can run just after it appears.
    await waitFor(() => {
      expect(document.activeElement).toBe(field);
    });
    expect(field.selectionEnd - field.selectionStart).toBe(field.value.length);
  });
});
