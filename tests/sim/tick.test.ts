import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { canonContent } from '../../src/content';
import { advanceWorld, newGame, runWorld } from '../../src/sim';
import { CAUSE_WINDOW } from '../../src/sim/constants';

const start = () => newGame({ seed: 42, content: canonContent });

describe('advanceWorld', () => {
  it('advances one season and leaves the input untouched', () => {
    const s0 = start();
    const snapshot = JSON.stringify(s0);
    const s1 = advanceWorld(s0);
    expect(s1.turn).toBe(1);
    expect(JSON.stringify(s0)).toBe(snapshot);
  });

  it('stamps every event with the season it happened in', () => {
    const s1 = advanceWorld(start());
    expect(s1.chronicle.length).toBeGreaterThan(0);
    expect(s1.chronicle.every((e) => e.turn === 0)).toBe(true);
  });

  it('runs economy before society: a shortfall crackdown already counts as an atrocity', () => {
    // Lykos starts with room to meet the quota, so push it into a shortfall: hot enough to fall short, below riot level,
    // and with Cydonia's mine idle so Lykos carries the quota alone.
    const s0 = produce(start(), (d) => {
      const lykos = d.world.locations.loc_lykos;
      if (lykos) lykos.unrest = 60;
      const cydonia = d.world.locations.loc_cydonia;
      if (cydonia) cydonia.he3Output = 0;
    });
    const s1 = advanceWorld(s0);
    const types = s1.chronicle.map((e) => e.type);
    expect(types.indexOf('quota_shortfall')).toBeLessThan(types.indexOf('crackdown'));
    expect(s1.world.locations.loc_lykos?.unrest).toBeGreaterThan(s0.world.locations.loc_lykos?.unrest ?? 0);
  });

  it('records a decision for every living faction with a living leader', () => {
    const s1 = advanceWorld(start());
    expect(Object.keys(s1.world.decisions).sort()).toEqual(Object.keys(s1.world.factions).sort());
  });

  it('is deterministic: the same seed gives the same history', () => {
    expect(runWorld(start(), 40)).toEqual(runWorld(start(), 40));
  });

  it('diverges for different seeds', () => {
    const a = runWorld(newGame({ seed: 1, content: canonContent }), 40);
    const b = runWorld(newGame({ seed: 2, content: canonContent }), 40);
    expect(a.chronicle.map((e) => e.text)).not.toEqual(b.chronicle.map((e) => e.text));
  });

  it('replaying from any point reproduces the same future', () => {
    const s20 = runWorld(start(), 20);
    expect(runWorld(s20, 20)).toEqual(runWorld(start(), 40));
  });

  it('keeps the cause index within the window', () => {
    const s = runWorld(start(), 40);
    for (const byType of Object.values(s.causeIndex)) {
      for (const hit of Object.values(byType ?? {})) expect(s.turn - hit.turn).toBeLessThanOrEqual(CAUSE_WINDOW + 1);
    }
  });
});
