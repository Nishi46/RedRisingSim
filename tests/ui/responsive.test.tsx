// @vitest-environment jsdom
// The side panels as drawers (viewer.md § Responsive). jsdom has no media queries, so the window's width is faked; the
// look of it is in e2e/narrow.spec.ts.
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { canonContent } from '../../src/content';
import { ViewerApp } from '../../src/viewer/ViewerApp';
import { createWorldStore } from '../../src/viewer/worldStore';

const REM = 16;
let width = 1440;
const listeners = new Set<() => void>();

const setup = (at: number) => {
  width = at;
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: (query: string) => {
      const min = /^not all and \(min-width: (\d+)rem\)$/.exec(query)?.[1];
      return {
        get matches() {
          return min !== undefined && width < Number(min) * REM;
        },
        addEventListener: (_: string, fn: () => void) => listeners.add(fn),
        removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
      };
    },
  });
  const store = createWorldStore({ content: canonContent, seed: 42, maxSeasons: 10 });
  render(<ViewerApp store={store} playback={false} />);
  return store;
};
const resize = (to: number) => {
  act(() => {
    width = to;
    for (const fn of listeners) fn();
  });
};
const panel = (name: string) => screen.queryByRole('complementary', { name });
const augustus = () => screen.getByRole('button', { name: /^House Augustus, standard/ });
const toggle = () => screen.getByRole('button', { name: 'Lenses and the Society' });
const key = (k: string, on: Element = document.activeElement ?? document.body) => fireEvent.keyDown(on, { key: k });

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(window, 'matchMedia');
});

describe('smaller windows', () => {
  it('from 1440 px the side panels are columns, with nothing to open or close', () => {
    const store = setup(1440);
    act(() => {
      store.getState().select({ kind: 'node', id: 'fac_augustus' });
    });
    expect(panel('Lenses')).toBeTruthy();
    expect(panel('Inspector')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Close the|^Lenses and/ })).toBeNull();
  });

  it.each([1439, 1024, 768, 375])(
    'at %i px the inspector opens with a selection and closes without losing it',
    (at) => {
      const store = setup(at);
      expect(panel('Inspector')).toBeNull();
      fireEvent.click(augustus());
      expect(panel('Inspector')?.textContent).toContain('House Augustus');
      fireEvent.click(screen.getByRole('button', { name: 'Close the inspector' }));
      expect(panel('Inspector')).toBeNull();
      expect(store.getState().selection?.id).toBe('fac_augustus');
      fireEvent.click(augustus()); // the same one again
      expect(panel('Inspector')).toBeTruthy();
    },
  );

  it('a picked event alone does not open it: the Why panel has it', () => {
    const store = setup(1024);
    act(() => {
      store.getState().scrubTo(5);
      const id = store.getState().history[5]?.chronicle[0]?.id ?? '';
      store.getState().select({ kind: 'event', id });
    });
    expect(panel('Inspector')).toBeNull();
    expect(screen.getByRole('list', { name: 'Cause tree' })).toBeTruthy();
  });

  it('the rail opens from its pyramid icon, and Esc gives focus back to it', () => {
    setup(1280);
    expect(panel('Lenses')).toBeNull();
    expect(toggle().getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(toggle());
    expect(toggle().getAttribute('aria-expanded')).toBe('true');
    const lens = within(panel('Lenses') as HTMLElement).getByRole('checkbox', { name: 'Places' });
    lens.focus();
    key('Escape');
    expect(panel('Lenses')).toBeNull();
    expect(document.activeElement).toBe(toggle());
  });

  it('Esc closes the newest drawer, then the older one, and only then goes up a stop', () => {
    const store = setup(1280);
    act(() => {
      store.getState().setStop({ kind: 'world', body: 'mars' });
    });
    fireEvent.click(toggle());
    fireEvent.click(augustus());
    key('Escape', document.body);
    expect(panel('Inspector')).toBeNull();
    expect(panel('Lenses')).toBeTruthy();
    key('Escape', document.body);
    expect(panel('Lenses')).toBeNull();
    expect(store.getState().view.stop.kind).toBe('world');
    key('Escape', document.body);
    expect(store.getState().view.stop.kind).toBe('system');
  });

  it('Esc typed in the search field leaves the drawer open', () => {
    const store = setup(1280);
    act(() => {
      store.getState().scrubTo(3);
    });
    fireEvent.click(augustus());
    const search = screen.getByRole('searchbox', { name: 'Search the chronicle' });
    search.focus();
    key('Escape');
    expect(panel('Inspector')).toBeTruthy();
  });

  it('below 1024 px opening the rail puts the inspector away, as both are sheets in one place', () => {
    setup(768);
    fireEvent.click(augustus());
    fireEvent.click(toggle());
    expect(panel('Inspector')).toBeNull();
    expect(panel('Lenses')).toBeTruthy();
  });

  it('follows the window as it is resized', () => {
    const store = setup(1440);
    act(() => {
      store.getState().select({ kind: 'node', id: 'fac_augustus' });
    });
    resize(1200);
    expect(screen.getByRole('button', { name: 'Close the inspector' })).toBeTruthy();
    expect(panel('Lenses')).toBeNull();
    resize(1500);
    expect(panel('Lenses')).toBeTruthy();
  });
});
