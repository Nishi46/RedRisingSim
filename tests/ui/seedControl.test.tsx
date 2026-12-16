// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { canonContent } from '../../src/content';
import { ViewerApp } from '../../src/viewer/ViewerApp';
import { createWorldStore } from '../../src/viewer/worldStore';

const setup = () => {
  const store = createWorldStore({ content: canonContent, seed: 42, maxSeasons: 40 });
  render(<ViewerApp store={store} playback={false} />);
  return store;
};
const field = () => screen.getByRole<HTMLInputElement>('textbox', { name: 'Seed' });
const enter = (value: string) => {
  fireEvent.change(field(), { target: { value } });
  fireEvent.submit(field());
};

afterEach(cleanup);

describe('the seed control', () => {
  it('Enter starts the typed seed at season 0', () => {
    const store = setup();
    act(() => {
      store.getState().scrubTo(5);
    });
    enter('7');
    expect(store.getState()).toMatchObject({ seed: 7, cursor: 0 });
    expect(field().value).toBe('7');
  });

  it('a bad seed says why and changes nothing; Escape puts the seed back', () => {
    const store = setup();
    enter('mars');
    expect(screen.getByRole('alert').textContent).toContain('whole number');
    expect(field().getAttribute('aria-invalid')).toBe('true');
    expect(store.getState().seed).toBe(42);
    fireEvent.keyDown(field(), { key: 'Escape' });
    expect(field().value).toBe('42');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('New seed picks another world', () => {
    const store = setup();
    const before = store.getState().history[0];
    fireEvent.click(screen.getByRole('button', { name: 'New seed' }));
    expect(store.getState().history[0]).not.toBe(before);
  });

  it('asks before discarding interventions', () => {
    const store = setup();
    act(() => {
      store.getState().addIntervention(3, { kind: 'setQuota', quota: 50 });
    });
    enter('7');
    const ask = screen.getByRole('alertdialog', { name: 'Discard 1 intervention?' });
    expect(document.activeElement?.textContent).toBe('Keep');
    fireEvent.click(screen.getByRole('button', { name: 'Keep' }));
    expect(ask.isConnected).toBe(false);
    expect(store.getState()).toMatchObject({ seed: 42, interventions: [{ turn: 3 }] });

    enter('7');
    fireEvent.click(screen.getByRole('button', { name: 'Discard, use seed 7' }));
    expect(store.getState()).toMatchObject({ seed: 7, interventions: [] });
  });
});
