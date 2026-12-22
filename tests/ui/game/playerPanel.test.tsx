// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { meterDeltas, PlayerPanel, StatusStrip } from '../../../src/ui/game/PlayerPanel';
import { doran } from './views';

afterEach(cleanup);

describe('You (PlayerPanel)', () => {
  it('shows the name, the Color and clan, where you are, the meters and the stats', () => {
    render(<PlayerPanel player={doran()} changes={[]} />);
    expect(screen.getByText('Doran of Lykos')).toBeTruthy();
    expect(screen.getByText(/Clan Omicron/)).toBeTruthy();
    expect(screen.getByText('at Lykos')).toBeTruthy();
    expect(screen.getByRole('img', { name: 'Health 60 of 100' })).toBeTruthy();
    expect(screen.getByRole('img', { name: 'Morale 78 of 100' })).toBeTruthy();
    expect(screen.queryByRole('img', { name: /Exposure/ })).toBeNull();
    const bearing = screen.getByTitle('Bearing: how you carry yourself; helps you pass as Gold');
    expect(within(bearing).getByText('2')).toBeTruthy();
    expect(bearing.querySelectorAll('[data-on]')).toHaveLength(2);
  });

  it('lists who knows your name, signed, with the word; or says no one does', () => {
    render(<PlayerPanel player={doran()} changes={[]} />);
    const row = screen.getByText('The Sons of Ares').closest('li');
    expect(row?.textContent).toContain('+16');
    expect(row?.textContent).toContain('noticed');
    cleanup();
    render(<PlayerPanel player={doran({ reputation: [] })} changes={[]} />);
    expect(screen.getByText('No one of note knows your name yet.')).toBeTruthy();
  });

  it("shows this result's meter changes as signed delta chips", () => {
    render(
      <PlayerPanel player={doran({ morale: 68 })} changes={[{ k: 'meter', meter: 'morale', from: 78, to: 68 }]} />,
    );
    const chip = screen.getByLabelText('Morale down 10');
    expect(chip.textContent).toBe('−10');
    expect(screen.queryByLabelText(/Health (up|down)/)).toBeNull();
  });

  it('meterDeltas reads only meters, and skips no-change ones', () => {
    expect(
      meterDeltas([
        { k: 'meter', meter: 'health', from: 60, to: 65 },
        { k: 'meter', meter: 'morale', from: 50, to: 50 },
        { k: 'death', npc: { id: 'npc_b', name: 'B' } },
      ]),
    ).toEqual({ health: 5 });
  });

  it('after the Carving: Gold seen by all, born Red a secret, and the exposure meter', () => {
    render(
      <PlayerPanel
        player={doran({
          presentedColor: 'gold',
          passing: true,
          exposure: 4,
          location: { id: 'loc_yorkton', name: 'Yorkton' },
        })}
        changes={[]}
      />,
    );
    expect(screen.getByText(/Gold/)).toBeTruthy();
    expect(screen.getByText(/born Red, a secret/)).toBeTruthy();
    expect(screen.getByRole('img', { name: 'Exposure 4 of 100' })).toBeTruthy();
    expect(screen.getByText('at Yorkton')).toBeTruthy();
  });
});

describe('the status strip', () => {
  it('is one button with the name and both meters that toggles the panel', () => {
    const onToggle = vi.fn();
    render(<StatusStrip player={doran()} open={false} onToggle={onToggle} />);
    const strip = screen.getByRole('button', { name: /Doran of Lykos: health 60, morale 78/ });
    expect(strip.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(strip);
    expect(onToggle).toHaveBeenCalledOnce();
  });
});
