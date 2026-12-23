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

  it('Act 3: whom you serve, the command meter and the Sons trust in words (6.5)', () => {
    render(
      <PlayerPanel
        player={doran({
          act: 3,
          presentedColor: 'gold',
          passing: true,
          exposure: 61,
          command: 38,
          patron: { kind: 'house', fac: 'fac_augustus', name: 'House Augustus' },
          sonsTrust: 2,
          location: { id: 'loc_agea', name: 'Agea' },
        })}
        changes={[]}
      />,
    );
    expect(screen.getByText(/serving House Augustus/)).toBeTruthy();
    expect(screen.getByRole('img', { name: 'Command 38 of 100' })).toBeTruthy();
    expect(screen.getByText(/forces loyal to you, not to your patron/)).toBeTruthy();
    expect(screen.getByText('The Sons trust you')).toBeTruthy();
  });

  it('Act 3 patrons: the fleet and the Sons; the trust words for each rung', () => {
    const { rerender } = render(
      <PlayerPanel player={doran({ act: 3, command: 0, patron: { kind: 'fleet' }, sonsTrust: 0 })} changes={[]} />,
    );
    expect(screen.getByText(/serving the Sovereign’s fleet/)).toBeTruthy();
    expect(screen.getByText('The Sons have given up on you')).toBeTruthy();
    rerender(
      <PlayerPanel player={doran({ act: 3, command: 0, patron: { kind: 'sons' }, sonsTrust: 3 })} changes={[]} />,
    );
    expect(screen.getByText(/serving the Sons of Ares/)).toBeTruthy();
    expect(screen.getByText('The Sons trust you fully')).toBeTruthy();
  });

  it('before Act 3 there is no command meter and no Sons line', () => {
    render(<PlayerPanel player={doran()} changes={[]} />);
    expect(screen.queryByRole('img', { name: /Command/ })).toBeNull();
    expect(screen.queryByText(/^The Sons (trust|doubt|have)/)).toBeNull();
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

  it('the Sons destroyed: says so instead of a trust word (6.5 review)', () => {
    render(<PlayerPanel player={doran({ act: 3, command: 10, sonsTrust: 3, sonsGone: true })} changes={[]} />);
    expect(screen.getByText('The Sons are gone')).toBeTruthy();
    expect(screen.queryByText('The Sons trust you fully')).toBeNull();
  });

  it('Act 3 before the Oath: Command shows from 0; no patron and no Sons line yet', () => {
    render(<PlayerPanel player={doran({ act: 3, command: 0 })} changes={[]} />);
    expect(screen.getByRole('img', { name: 'Command 0 of 100' })).toBeTruthy();
    expect(screen.queryByText(/serving/)).toBeNull();
    expect(screen.queryByText(/^The Sons (trust|doubt|have|are)/)).toBeNull();
  });
});
