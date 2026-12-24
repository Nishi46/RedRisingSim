// @vitest-environment jsdom
// The game's motion (game.md § Motion): the change chips' numbers count from old to new, and the card strip dissolves
// from the crust into the gold rule at the Carving, once. Reduced motion, or no media queries at all, is instant.

import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { COUNT_MS, CountUp } from '../../../src/ui/game/motion';
import { Surface, resetSurfaceMemory } from '../../../src/ui/game/Surface';

/** Media queries that report `reduced` for prefers-reduced-motion and false for everything else. */
function stubMedia(reduced: boolean) {
  vi.stubGlobal(
    'matchMedia',
    (query: string) =>
      ({
        matches: query.includes('reduced-motion') ? reduced : false,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }) as unknown as MediaQueryList,
  );
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  resetSurfaceMemory();
});

describe('CountUp', () => {
  it('counts from the old value to the new over COUNT_MS', () => {
    stubMedia(false);
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] });
    render(<CountUp from={70} to={62} />);
    const n = screen.getByTestId('count');
    expect(n.textContent).toBe('70');
    act(() => {
      vi.advanceTimersByTime(COUNT_MS / 2);
    });
    const mid = Number(n.textContent);
    expect(mid).toBeLessThan(70);
    expect(mid).toBeGreaterThan(62);
    act(() => {
      vi.advanceTimersByTime(COUNT_MS);
    });
    expect(n.textContent).toBe('62');
  });

  it('shows the new value at once under reduced motion', () => {
    stubMedia(true);
    render(<CountUp from={70} to={62} />);
    expect(screen.getByTestId('count').textContent).toBe('62');
  });

  it('shows the new value at once where there are no media queries', () => {
    render(<CountUp from={70} to={62} />);
    expect(screen.getByTestId('count').textContent).toBe('62');
  });
});

describe('the Carving on the card strip', () => {
  it('marks the first Act 2 strip after an Act 1 one, once', () => {
    const first = render(<Surface kind="act1" />);
    first.unmount();
    const carved = render(<Surface kind="act2" />);
    expect(carved.container.firstElementChild?.getAttribute('data-shift')).toBe('carving');
    carved.unmount();
    const next = render(<Surface kind="act2" />);
    expect(next.container.firstElementChild?.hasAttribute('data-shift')).toBe(false);
  });

  it('does not mark an Act 2 strip seen first, as after a reload', () => {
    const { container } = render(<Surface kind="act2" />);
    expect(container.firstElementChild?.hasAttribute('data-shift')).toBe(false);
  });
});
