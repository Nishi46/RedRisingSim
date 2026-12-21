import { describe, expect, it } from 'vitest';
import { canonContent, lykosRed } from '../../src/content';
import { OPINION_MAX, STAT_MAX, STAT_MIN } from '../../src/sim/constants';
import { newGame } from '../../src/sim/worldgen';
import type { PlayerDef } from '../../src/sim/types';

const def: PlayerDef = {
  location: 'loc_lykos',
  stats: { might: 5, cunning: 4, bearing: 2, lore: 2 },
  health: 80,
  morale: 60,
  reputation: { fac_sons: 5 },
};

describe('newGame with a player', () => {
  it('builds the player from the definition, a Red presenting as Red with no exposure', () => {
    const { player } = newGame({ seed: 42, content: canonContent, player: { ...def, name: 'Ash of Lykos' } });
    expect(player).toEqual({
      name: 'Ash of Lykos',
      trueColor: 'red',
      presentedColor: 'red',
      stats: def.stats,
      health: 80,
      morale: 60,
      exposure: 0,
      location: 'loc_lykos',
      reputation: { fac_sons: 5 },
    });
  });

  it('names an unnamed player from the Red names, "<given> of <place>", per seed and unlike any NPC', () => {
    for (const seed of [1, 2, 3, 42, 99]) {
      const s = newGame({ seed, content: canonContent, player: def });
      const name = s.player?.name ?? '';
      expect(name).toMatch(/^\S+ of Lykos$/);
      expect(canonContent.names.red?.given).toContain(name.split(' ')[0]);
      expect(Object.values(s.npcs).map((n) => n.name)).not.toContain(name);
      expect(newGame({ seed, content: canonContent, player: def }).player).toEqual(s.player);
    }
  });

  it('leaves the world exactly as world-only mode builds it', () => {
    const game = newGame({ seed: 42, content: canonContent, player: def });
    expect({ ...game, player: null }).toEqual(newGame({ seed: 42, content: canonContent }));
  });

  it('copies the definition, so changing the result never changes the content', () => {
    const s = newGame({ seed: 42, content: canonContent, player: def });
    expect(s.player?.stats).not.toBe(def.stats);
    expect(s.player?.reputation).not.toBe(def.reputation);
  });

  it('sets the starting opinions of the player the definition gives, and no others', () => {
    const plain = newGame({ seed: 42, content: canonContent, player: def });
    const tied = newGame({ seed: 42, content: canonContent, player: { ...def, opinions: { npc_kieran: 40 } } });
    expect(tied.npcs.npc_kieran?.opinionOfPlayer).toBe(40);
    expect({ ...tied.npcs, npc_kieran: plain.npcs.npc_kieran }).toEqual(plain.npcs);
  });

  it('rejects an opinion of an unknown NPC or out of range', () => {
    expect(() => newGame({ seed: 1, content: canonContent, player: { ...def, opinions: { npc_nobody: 10 } } })).toThrow(
      /npc_nobody/,
    );
    expect(() =>
      newGame({ seed: 1, content: canonContent, player: { ...def, opinions: { npc_kieran: OPINION_MAX + 1 } } }),
    ).toThrow(/npc_kieran/);
  });

  it('rejects stats out of range and an unknown starting place', () => {
    const bad = { ...def, stats: { ...def.stats, might: STAT_MAX + 1 } };
    expect(() => newGame({ seed: 1, content: canonContent, player: bad })).toThrow(/might/);
    const low = { ...def, stats: { ...def.stats, lore: STAT_MIN - 1 } };
    expect(() => newGame({ seed: 1, content: canonContent, player: low })).toThrow(/lore/);
    expect(() => newGame({ seed: 1, content: canonContent, player: { ...def, location: 'loc_nowhere' } })).toThrow(
      /loc_nowhere/,
    );
  });
});

describe('the default player, an original Red of Lykos', () => {
  it('starts at Lykos with stats in range', () => {
    expect(lykosRed.location).toBe('loc_lykos');
    expect(lykosRed.name).toBeUndefined();
    for (const v of Object.values(lykosRed.stats)) {
      expect(v).toBeGreaterThanOrEqual(STAT_MIN);
      expect(v).toBeLessThanOrEqual(STAT_MAX);
    }
  });

  it('starts loved by their own family and known to their elder', () => {
    const { npcs } = newGame({ seed: 42, content: canonContent, player: lykosRed });
    for (const id of ['npc_sorcha', 'npc_tadhg', 'npc_brigid'] as const) {
      expect(npcs[id]?.opinionOfPlayer).toBeGreaterThanOrEqual(50);
    }
    expect(npcs.npc_faolan?.opinionOfPlayer).toBeGreaterThan(0);
  });
});
