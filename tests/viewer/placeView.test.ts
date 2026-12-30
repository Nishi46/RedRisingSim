// What a place may show (docs/PLACES.md). Worlds are built by hand, never a pinned season.
import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { canonContent } from '../../src/content';
import { newGame, type Conflict, type GameState } from '../../src/sim';
import { emit } from '../../src/sim/chronicle';
import { describePlace, placeView } from '../../src/places/view';
import { JUDGE_MS, QUALITIES, qualityGovernor, WARM_UP_MS } from '../../src/places/quality';

const calm = newGame({ seed: 7, content: canonContent });
const view = (then: (d: GameState) => void = () => undefined, id: 'loc_lykos' | 'loc_agea' = 'loc_lykos') => {
  const v = placeView(produce(calm, then), id);
  if (!v) throw new Error('no such place');
  return v;
};
const conflict = (kind: Conflict['kind'], target: Conflict['target']): Conflict => ({
  id: 'cfl_1',
  kind,
  attacker: 'fac_sons',
  defender: 'fac_augustus',
  target,
  startedTurn: 0,
  defenderLossStreak: 0,
  origin: 'we_00001',
});

describe('placeView', () => {
  it('shows a quiet mine under its governor', () => {
    expect(view()).toMatchObject({
      name: 'Lykos',
      holder: { id: 'fac_augustus', letter: 'A', temperament: 'cunning' },
      revolt: false,
      battle: false,
      crackdown: false,
      mine: { shipping: true },
      lie: true,
      season: 0,
      news: null,
    });
    expect(view(undefined, 'loc_agea').mine).toBeNull();
    expect(placeView(calm, 'loc_nowhere')).toBeNull();
  });

  it('shows a revolt or a battle only where it is', () => {
    const revolt = (d: GameState) => void d.world.conflicts.push(conflict('revolt', 'loc_lykos'));
    expect([view(revolt).revolt, view(revolt, 'loc_agea').revolt]).toEqual([true, false]);
    const war = (d: GameState) => void d.world.conflicts.push(conflict('war', 'loc_agea'));
    expect([view(war).battle, view(war, 'loc_agea').battle, view(war, 'loc_agea').revolt]).toEqual([
      false,
      true,
      false,
    ]);
  });

  it("flies the holder's banner, and the Sons' has no temperament", () => {
    const taken = view((d) => {
      const lykos = d.world.locations.loc_lykos;
      if (lykos) lykos.controller = 'fac_sons';
    });
    expect(taken.holder).toMatchObject({ letter: 'S', temperament: null });
    expect([taken.lie, view((d) => void (d.world.lieRevealed = true)).lie]).toEqual([false, false]);
    expect(describePlace(taken)).toBe('Held by The Sons of Ares, quiet, garrison 15; the drill is turning.');
    const letters = Object.values(calm.world.factions).map((f) => {
      const v = view((d) => {
        const lykos = d.world.locations.loc_lykos;
        if (lykos) lykos.controller = f.id;
      });
      return v.holder.letter;
    });
    expect(letters.join('')).toMatch(/^[A-Z]{7}$/);
  });

  it('has soldiers out only in the season after a crackdown, and carries the latest news', () => {
    const crackdown = (turn: number) =>
      view((d) => {
        emit(d, { type: 'crackdown', text: 'Boots in the tunnels.', refs: ['loc_lykos'], causes: [] });
        d.turn = turn;
      });
    expect([crackdown(1).crackdown, crackdown(2).crackdown]).toEqual([true, false]);
    expect(crackdown(2).news?.text).toBe('Boots in the tunnels.');
  });

  it('stops the drill when nothing ships', () => {
    expect(view((d) => void (d.turn = 3)).mine).toEqual({ shipping: false });
    const shipping = (status: 'open' | 'cut') =>
      view((d) => {
        d.turn = 3;
        d.world.ledger.shipped = 90;
        d.world.routes = { loc_lykos: { path: ['loc_lykos'], status, since: 0, blocked: [] } };
      }).mine?.shipping;
    expect([shipping('open'), shipping('cut')]).toEqual([true, false]);
  });
});

describe('the quality of the drawing', () => {
  const run = (fps: number, ms: number) => {
    const governor = qualityGovernor();
    let level = 0;
    for (let now = 0; now <= ms; now += 1000 / fps) level = governor.frame(now);
    return level;
  };
  it('stays fine at 60 a second and steps down to the plainest at 20', () => {
    expect(run(60, 20_000)).toBe(0);
    expect(run(20, WARM_UP_MS + JUDGE_MS + 200)).toBe(1);
    expect(run(20, 30_000)).toBe(QUALITIES.length - 1);
  });
  it('forgives the first second and a hidden tab', () => {
    expect(run(5, WARM_UP_MS)).toBe(0);
    const governor = qualityGovernor();
    let level = 0;
    for (let i = 0; i < 40; i++) level = governor.frame(i * 5000);
    expect(level).toBe(0);
  });
});
