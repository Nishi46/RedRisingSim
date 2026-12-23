// NPC memory (ticket 7.1): people remember what the player did to them, and later cards can find them by it.

import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { MEMORY_MAX_PER_NPC } from '../../../src/sim/constants';
import { castCandidates } from '../../../src/sim/events/cast';
import { evaluateCondition } from '../../../src/sim/events/conditions';
import type { Effect, EventContext } from '../../../src/sim/events/dsl';
import { applyEffects, newResolution } from '../../../src/sim/events/effects';
import type { GameState, Npc, NpcId } from '../../../src/sim/types';
import { gameState } from '../../fixtures/game';

const ctx: EventContext = { event: 'a1.test.cavein', cast: { friend: 'npc_mara', rival: 'npc_tobin' } };

function run(state: GameState, effects: readonly Effect[], context: EventContext = ctx): GameState {
  return produce(state, (d) => {
    applyEffects(d, effects, context, newResolution());
  });
}

const npc = (s: GameState, id: NpcId): Npc => {
  const n = s.npcs[id];
  if (!n) throw new Error(`no ${id}`);
  return n;
};

const s = produce(gameState(), (d) => {
  d.turn = 5;
});
const saved: Effect = { k: 'remember', role: 'friend', kind: 'saved', note: 'you pulled her from the cave-in' };

describe('the remember effect', () => {
  it('records the kind, the season, the card and the note on the cast NPC', () => {
    expect(npc(run(s, [saved]), 'npc_mara').memories).toEqual([
      { kind: 'saved', turn: 5, event: 'a1.test.cavein', note: 'you pulled her from the cave-in' },
    ]);
  });

  it('an unbound role remembers nothing', () => {
    const next = run(s, [{ ...saved, role: 'nobody' }]);
    expect(next.npcs).toEqual(s.npcs);
  });

  it('the same card and kind again replaces the old memory instead of adding a second', () => {
    const twice = run(run(s, [saved]), [{ ...saved, note: 'you pulled her out again' }]);
    expect(npc(twice, 'npc_mara').memories?.map((m) => m.note)).toEqual(['you pulled her out again']);
  });

  it(`keeps at most MEMORY_MAX_PER_NPC memories, dropping the oldest`, () => {
    let state = s;
    for (let i = 0; i <= MEMORY_MAX_PER_NPC; i++) {
      state = run(state, [saved], { ...ctx, event: `a1.test.card${String(i)}` });
    }
    const kept = npc(state, 'npc_mara').memories ?? [];
    expect(kept).toHaveLength(MEMORY_MAX_PER_NPC);
    expect(kept[0]?.event).toBe('a1.test.card1');
  });
});

describe('remembering in conditions and casting', () => {
  const after = run(s, [saved, { k: 'remember', role: 'rival', kind: 'betrayed', note: 'you sold him to the Grays' }]);

  it("the 'remembers' condition is true if the cast NPC holds any of the kinds", () => {
    expect(evaluateCondition(after, { k: 'remembers', role: 'friend', kinds: ['saved'] }, ctx)).toBe(true);
    expect(evaluateCondition(after, { k: 'remembers', role: 'friend', kinds: ['betrayed', 'wronged'] }, ctx)).toBe(
      false,
    );
    expect(evaluateCondition(s, { k: 'remembers', role: 'friend', kinds: ['saved'] }, ctx)).toBe(false);
    expect(evaluateCondition(after, { k: 'remembers', role: 'nobody', kinds: ['saved'] }, ctx)).toBe(false);
  });

  it('a cast role with remembers picks only NPCs who hold one of the kinds', () => {
    expect(castCandidates(after, { remembers: ['betrayed'] })).toEqual(['npc_tobin']);
    expect(castCandidates(after, { remembers: ['saved', 'betrayed'] })).toEqual(['npc_mara', 'npc_tobin']);
    expect(castCandidates(s, { remembers: ['saved'] })).toEqual([]);
  });

  it('the dead are not cast, whatever they remember', () => {
    const dead = produce(after, (d) => {
      npc(d, 'npc_tobin').alive = false;
    });
    expect(castCandidates(dead, { remembers: ['betrayed'] })).toEqual([]);
  });
});
