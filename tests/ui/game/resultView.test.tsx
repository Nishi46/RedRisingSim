// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ShownResult } from '../../../src/store/gameStore';
import { ResultView } from '../../../src/ui/game/ResultView';
import { tragedyResult } from './views';

afterEach(cleanup);

const setup = (result: ShownResult = tragedyResult(), numberKeys = true) => {
  const onContinue = vi.fn();
  const onMoreNews = vi.fn();
  render(
    <>
      <div role="tablist">
        <button type="button" role="tab">
          World
        </button>
      </div>
      <button type="button">Menu</button>
      <ResultView
        result={result}
        season="Winter 738"
        act={1}
        place="Lykos"
        numberKeys={numberKeys}
        onContinue={onContinue}
        onMoreNews={onMoreNews}
      />
    </>,
  );
  return { onContinue, onMoreNews };
};
const key = (k: string, init: KeyboardEventInit = {}) =>
  fireEvent.keyDown(document.activeElement ?? document.body, { key: k, ...init });

describe('the result', () => {
  it('is a region labelled by its heading and described by the result text; focus moves to the heading', () => {
    setup();
    const region = screen.getByRole('region', { name: 'A saboteur for the quota' });
    const described = region.getAttribute('aria-describedby') ?? '';
    expect(document.getElementById(described)?.textContent).toContain('A hand closes on your arm');
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'A saboteur for the quota' }));
    expect(screen.getByText('You chose: Catch the eye of the Sons in the crowd')).toBeTruthy();
    expect(screen.getByText('Quod fecisti · Winter 738')).toBeTruthy();
  });

  it('shows what changed as chips: a meter from → to, and the dead struck through', () => {
    setup();
    const chips = within(screen.getByRole('list', { name: 'What changed' })).getAllByRole('listitem');
    expect(chips.map((c) => c.textContent)).toEqual(['Morale 78 → 68', 'Brigid · dead']);
    expect(chips[1]?.querySelector('s')?.textContent).toBe('Brigid');
  });

  it('Act 3 chips: command as a meter, and the Sons trust ladder in words (6.5)', () => {
    setup(
      tragedyResult({
        changes: [
          { k: 'meter', meter: 'command', from: 38, to: 44 },
          { k: 'trust', from: 2, to: 1 },
        ],
      }),
    );
    const chips = within(screen.getByRole('list', { name: 'What changed' })).getAllByRole('listitem');
    expect(chips.map((c) => c.textContent)).toEqual(['Command 38 → 44', 'The Sons trust you → doubt you']);
  });

  it('a memory is a plain chip, with no kind word: "Mara will remember that." (7.3)', () => {
    setup(
      tragedyResult({
        changes: [
          { k: 'opinion', npc: { id: 'npc_0002', name: 'Tadhg' }, from: 40, to: 55, word: 'warm' },
          {
            k: 'memory',
            npc: { id: 'npc_0002', name: 'Tadhg' },
            kind: 'betrayed',
            note: 'you took the blame for his short count',
          },
        ],
      }),
    );
    const chips = within(screen.getByRole('list', { name: 'What changed' })).getAllByRole('listitem');
    expect(chips.map((c) => c.textContent)).toEqual(['Tadhg 40 → 55 warm', 'Tadhg will remember that.']);
    expect(chips[1]?.textContent).not.toMatch(/betray/);
  });

  it('shows your story, then Meanwhile in one place, tag first', () => {
    setup();
    expect(screen.getByText(/The Sons of Ares marked who gave the order/)).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Meanwhile in Lykos' })).toBeTruthy();
    expect(screen.getByText('shortfall')).toBeTruthy();
    expect(screen.queryByText(/more in the Chronicle/)).toBeNull();
  });

  it('a quiet season says so', () => {
    setup(tragedyResult({ meanwhile: [] }));
    expect(screen.getByText('A quiet season in Lykos.')).toBeTruthy();
  });

  it('several seasons: grouped under season headers, with the overflow linked to the Chronicle', () => {
    const [g] = tragedyResult().meanwhile;
    if (!g) throw new Error('fixture');
    const { onMoreNews } = setup(
      tragedyResult({
        meanwhile: [
          { ...g, turn: 8, season: 'Spring 739', more: 1 },
          { ...g, turn: 9, season: 'Summer 739', entries: g.entries.map((e) => ({ ...e, id: `${e.id}x` as const })) },
        ],
      }),
    );
    expect(screen.getByRole('heading', { name: 'Meanwhile, two seasons passed' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Spring 739 · Lykos' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Summer 739 · Lykos' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '+1 more in the Chronicle' }));
    expect(onMoreNews).toHaveBeenCalledOnce();
  });

  it('Enter or Space continue while focus is on the result', () => {
    const { onContinue } = setup();
    key('Enter');
    key(' ');
    expect(onContinue).toHaveBeenCalledTimes(2);
  });

  it('Enter on a tab or the Menu button does not continue, and a repeat is ignored', () => {
    const { onContinue } = setup();
    key('Enter', { repeat: true });
    screen.getByRole('tab', { name: 'World' }).focus();
    key('Enter');
    screen.getByRole('button', { name: 'Menu' }).focus();
    key('Enter');
    expect(onContinue).not.toHaveBeenCalled();
  });

  it('with the setting off, only the Continue button continues', () => {
    const { onContinue } = setup(tragedyResult(), false);
    key('Enter');
    expect(onContinue).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(onContinue).toHaveBeenCalledOnce();
  });
});
