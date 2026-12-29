// The Gold the player can be (docs/GOLD_STORY.md, ticket G.1): a house of their own, and a secret that is a deed.

import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { canonContent, heir, lykosRed } from '../../src/content';
import { newGame } from '../../src/sim';
import { HEIR_NPC, TREASON_FLAG, UNMASKED_FLAG } from '../../src/sim/constants';
import { evaluateAll } from '../../src/sim/events/conditions';
import { driftExposure, isPassing } from '../../src/sim/events/exposure';
import type { GameState } from '../../src/sim/types';

const game = (seed = 42, name?: string): GameState =>
  newGame({ seed, content: canonContent, player: name === undefined ? heir : { ...heir, name } });
const house = (s: GameState) => Object.values(s.npcs).filter((n) => n.id.startsWith('npc_heir'));

describe('the heir’s house', () => {
  it('is added for this player only, and changes nobody else in the world', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const mine = game(seed);
      const free = newGame({ seed, content: canonContent });
      expect(house(free)).toEqual([]);
      const rest = Object.fromEntries(Object.entries(mine.npcs).filter(([id]) => !id.startsWith('npc_heir')));
      expect(rest).toEqual(free.npcs);
      expect(mine.world).toEqual(free.world);
    }
  });

  it('shares one family name nobody else has, with no first name twice', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const s = game(seed);
      const blood = house(s).filter((n) => n.color === 'gold');
      const names = new Set(blood.map((n) => n.name.split(' au ')[1]));
      expect(names.size).toBe(1);
      const [family] = [...names];
      expect(Object.values(s.npcs).filter((n) => n.name.endsWith(` au ${family ?? ''}`))).toHaveLength(blood.length);
      expect(new Set(house(s).map((n) => n.name.split(' ')[0])).size).toBe(4);
      expect(s.player).toMatchObject({ npc: HEIR_NPC, trueColor: 'gold', presentedColor: 'gold' });
      expect(s.player?.name).toBe(s.npcs[HEIR_NPC]?.name);
    }
  });

  it('gives a typed first name the house’s name, and keeps a full one as typed', () => {
    const family = game().player?.name.split(' au ')[1];
    expect(game(42, 'Portia').player?.name).toBe(`Portia au ${family ?? ''}`);
    expect(game(42, 'Portia au Nerva').player?.name).toBe('Portia au Nerva');
    expect(game(42, 'Portia').npcs[HEIR_NPC]?.name).toBe(`Portia au ${family ?? ''}`);
    // A saved game is replayed with the name it ended up with.
    const s = game(7);
    expect(game(7, s.player?.name)).toEqual(s);
  });
});

describe('a Gold’s secret', () => {
  const after = (flags: GameState['flags']): GameState =>
    produce(game(), (d) => {
      Object.assign(d.flags, flags);
    });

  it('begins with the first treason, in any act, and ends when it is out', () => {
    expect(isPassing(game())).toBe(false);
    expect(isPassing(after({ [TREASON_FLAG]: true }))).toBe(true);
    expect(isPassing(after({ [TREASON_FLAG]: true, [UNMASKED_FLAG]: true }))).toBe(false);
  });

  it('costs nothing by itself at home, but a loose keeper talks', () => {
    const drift = (s: GameState): number => produce(s, driftExposure).player?.exposure ?? -1;
    const guilty = after({ [TREASON_FLAG]: true });
    expect(drift(guilty)).toBe(0);
    const known = produce(guilty, (d) => {
      const n = d.npcs.npc_heir_sibling;
      if (n) Object.assign(n, { knowsSecret: true, opinionOfPlayer: -50 });
    });
    expect(drift(known)).toBeGreaterThan(0);
  });

  it('cards can ask what the player was born', () => {
    const ctx = { event: 'test.event', cast: {}, causes: [] };
    const red = newGame({ seed: 1, content: canonContent, player: lykosRed });
    expect(evaluateAll(game(), [{ k: 'born', color: 'gold' }], ctx)).toBe(true);
    expect(evaluateAll(red, [{ k: 'born', color: 'gold' }], ctx)).toBe(false);
    expect(evaluateAll(red, [{ k: 'born', color: 'red' }], ctx)).toBe(true);
  });
});
