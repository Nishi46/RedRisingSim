import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { emit } from '../../src/sim/chronicle';
import type { GameState } from '../../src/sim/types';
import { fallHouse } from '../../src/sim/world/fall';
import { fixtureState } from '../fixtures/world';

const fall = (s: GameState, id: 'fac_augustus' | 'fac_bellona') =>
  produce(s, (d) => {
    const why = emit(d, { type: 'npc_death', text: 'The lord died.', refs: ['npc_nero'] });
    fallHouse(d, id, { text: 'The house fell.', causes: [why], tags: ['no-heir'] });
  });

describe('fallHouse', () => {
  it('marks the house fallen and records why', () => {
    const s = fall(fixtureState(), 'fac_augustus');
    expect(s.world.factions.fac_augustus?.alive).toBe(false);
    const ev = s.chronicle.find((e) => e.type === 'house_fall');
    expect(ev?.causes).toEqual(['we_00001']);
    expect(ev?.refs).toContain('fac_augustus');
    expect(ev?.tags).toEqual(['no-heir']);
  });

  it('hands its land to the throne, garrison and all, caused by the fall', () => {
    const before = fixtureState();
    const s = fall(before, 'fac_augustus');
    const lykos = s.world.locations.loc_lykos;
    expect(lykos?.controller).toBe('fac_sovereign');
    expect(lykos?.garrison).toBe(before.world.locations.loc_lykos?.garrison);
    const fallId = s.chronicle.find((e) => e.type === 'house_fall')?.id;
    const change = s.chronicle.find((e) => e.type === 'control_change');
    expect(change?.causes).toEqual([fallId]);
    expect(change?.refs).toEqual(expect.arrayContaining(['fac_sovereign', 'fac_augustus', 'loc_lykos']));
  });

  it('ends every conflict the house was part of', () => {
    const s0 = fixtureState((d) => {
      d.world.conflicts.push({
        id: 'cfl_0_fac_bellona',
        kind: 'war',
        attacker: 'fac_bellona',
        defender: 'fac_augustus',
        target: 'loc_lykos',
        startedTurn: 0,
        defenderLossStreak: 0,
        origin: 'we_00099',
      });
    });
    expect(fall(s0, 'fac_augustus').world.conflicts).toEqual([]);
  });

  it('leaves land where it is when no throne survives', () => {
    const s0 = fixtureState((d) => {
      const sov = d.world.factions.fac_sovereign;
      if (sov) sov.alive = false;
    });
    const s = fall(s0, 'fac_augustus');
    expect(s.world.locations.loc_lykos?.controller).toBe('fac_augustus');
    expect(s.chronicle.some((e) => e.type === 'control_change')).toBe(false);
  });
});
