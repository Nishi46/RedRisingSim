import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { SEASONS_PER_YEAR } from '../../../src/sim/constants';
import { castCandidates } from '../../../src/sim/events/cast';
import { evaluateAll } from '../../../src/sim/events/conditions';
import { render } from '../../../src/sim/events/template';
import { travel } from '../../../src/sim/events/travel';
import { peopleView } from '../../../src/sim/selectors';
import type { GameState } from '../../../src/sim/types';
import { npcsTick } from '../../../src/sim/world/npcs';
import { npcsAt } from '../../../src/sim/world/helpers';
import { gameState } from '../../fixtures/game';

// The player playing an existing NPC (docs/DARROW_STORY.md, ticket D.1): the world stops running that NPC.
const bound = (mutate?: (d: GameState) => void): GameState =>
  gameState((d) => {
    if (d.player) d.player.npc = 'npc_darrow';
    mutate?.(d);
  });
const ctx = { event: 'test.event', cast: {}, causes: [] };

describe('playing an NPC', () => {
  it('no card casts them', () => {
    expect(castCandidates(gameState(), { color: ['red'] })).toContain('npc_darrow');
    expect(castCandidates(bound(), { color: ['red'] })).not.toContain('npc_darrow');
  });

  it('they never die of old age, but still grow older', () => {
    const old = (d: GameState): void => {
      d.turn = SEASONS_PER_YEAR;
      const n = d.npcs.npc_darrow;
      if (n) n.age = 200;
    };
    expect(produce(gameState(old), npcsTick).npcs.npc_darrow?.alive).toBe(false);
    expect(produce(bound(old), npcsTick).npcs.npc_darrow).toMatchObject({ alive: true, age: 201 });
  });

  it('they are not among the NPCs a battle can kill', () => {
    expect(npcsAt(gameState(), 'loc_lykos').map((n) => n.id)).toContain('npc_darrow');
    expect(npcsAt(bound(), 'loc_lykos').map((n) => n.id)).not.toContain('npc_darrow');
  });

  it('their record travels with the player', () => {
    const s = produce(bound(), (d) => {
      if (d.player) travel(d, d.player, 'loc_agea');
    });
    expect(s.npcs.npc_darrow?.location).toBe('loc_agea');
  });

  it('the People tab does not list them', () => {
    const met = (d: GameState): void => {
      if (d.player) d.player.met = ['npc_darrow', 'npc_mara'];
    };
    const ids = (s: GameState): string[] => peopleView(s).map((r) => r.npc.id);
    expect(ids(gameState(met))).toContain('npc_darrow');
    expect(ids(bound(met))).not.toContain('npc_darrow');
  });
});

describe("the 'playing' condition", () => {
  it('holds for the NPC played, and null for an original player', () => {
    expect(evaluateAll(bound(), [{ k: 'playing', npc: 'npc_darrow' }], ctx)).toBe(true);
    expect(evaluateAll(bound(), [{ k: 'playing', npc: null }], ctx)).toBe(false);
    expect(evaluateAll(gameState(), [{ k: 'playing', npc: null }], ctx)).toBe(true);
    expect(evaluateAll(gameState(), [{ k: 'playing', npc: 'npc_darrow' }], ctx)).toBe(false);
  });
});

describe('{player.clan}', () => {
  const inClan = (tag: string) =>
    gameState((d) => {
      d.npcs.npc_mara?.tags.push('player-family', tag);
    });
  it("names the clan of the player's family", () => {
    expect(render('{player.clan} works.', inClan('lambda'), {})).toBe('Lambda works.');
    expect(render('{player.clan} works.', inClan('omicron'), {})).toBe('Omicron works.');
  });
  it('says "the clan" when no family member has one', () => {
    expect(render('Half of {player.clan} knows.', gameState(), {})).toBe('Half of the clan knows.');
  });
});
