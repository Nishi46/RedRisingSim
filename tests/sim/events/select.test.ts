// Event selection (ticket 3.3, ARCHITECTURE.md §8): the registry, eligibility (act, unique, cooldown, conditions,
// cast), weights, and the card priority spine > world > ambient. Chains are the turn's job (advance.test.ts).

import { describe, expect, it } from 'vitest';
import { EVENT_WEIGHT, WORLD_EVENT_CHANCE } from '../../../src/sim/constants';
import { buildRegistry } from '../../../src/sim/events/registry';
import { drawCard, eligible, eligibleCast, weightOf } from '../../../src/sim/events/select';
import type { EventDef } from '../../../src/sim/events/dsl';
import type { GameState, WorldEvent } from '../../../src/sim/types';
import {
  actTwoCard,
  card,
  chainCard,
  commonDay,
  friendCard,
  hurtDay,
  onceOnly,
  revoltNews,
  slowCard,
  spineOne,
  spineTwo,
} from '../../fixtures/events';
import { gameState } from '../../fixtures/game';

const reg = (...defs: EventDef[]) => buildRegistry(defs);

/** A chronicle entry of `type` from last season, involving Lykos. */
function withHappened(state: GameState, type: WorldEvent['type'], id = 'we_00007'): GameState {
  return {
    ...state,
    turn: Math.max(state.turn, 1),
    chronicle: [
      ...state.chronicle,
      {
        id: id as WorldEvent['id'],
        turn: Math.max(state.turn, 1) - 1,
        type,
        scope: 'world',
        text: 'The Reds rose.',
        refs: ['fac_sons', 'loc_lykos'],
        causes: [],
        deltas: [],
        tags: [],
      },
    ],
  };
}

describe('buildRegistry', () => {
  it('indexes defs by id', () => {
    const r = reg(spineOne, commonDay);
    expect(Object.keys(r).sort()).toEqual(['t.amb.common', 't.spine.01']);
    expect(r['t.spine.01']).toBe(spineOne);
  });

  it('throws on a duplicate id, naming it', () => {
    expect(() => reg(commonDay, card('t.amb.common'))).toThrow(/t\.amb\.common/);
  });
});

describe('eligible', () => {
  const s = gameState();

  it('needs the act to match, or act any', () => {
    expect(eligible(s, actTwoCard)).toBe(false);
    expect(eligible({ ...s, act: 2 }, actTwoCard)).toBe(true);
    expect(eligible({ ...s, act: 2 }, card('x', { act: 'any' }))).toBe(true);
  });

  it('a unique card that has fired is out for good', () => {
    expect(eligible(s, onceOnly)).toBe(true);
    const fired = { ...s, turn: 30, eventHistory: { [onceOnly.id]: { lastFired: 0, count: 1 } } };
    expect(eligible(fired, onceOnly)).toBe(false);
  });

  it('a cooldown keeps the card out until that many turns have passed since it last fired', () => {
    const at = (turn: number) => ({ ...s, turn, eventHistory: { [slowCard.id]: { lastFired: 4, count: 1 } } });
    expect(eligible(at(4), slowCard)).toBe(false);
    expect(eligible(at(6), slowCard)).toBe(false);
    expect(eligible(at(7), slowCard)).toBe(true);
  });

  it('needs every condition to pass', () => {
    expect(eligible(s, spineTwo)).toBe(false);
    expect(eligible({ ...s, flags: { 't.beat1': true } }, spineTwo)).toBe(false);
    expect(eligible({ ...s, turn: 2, flags: { 't.beat1': true } }, spineTwo)).toBe(true);
  });

  it('needs a cast, and evaluates cast conditions against it', () => {
    expect(eligibleCast(s, friendCard)).toEqual({ friend: 'npc_mara' });
    const cold = gameState((d) => {
      const mara = d.npcs.npc_mara;
      if (mara) mara.opinionOfPlayer = 10;
    });
    expect(eligible(cold, friendCard)).toBe(false);
    const fond = card('x', {
      cast: { kin: { tags: ['family'] } },
      conditions: [{ k: 'cast', role: 'kin', field: 'opinion', op: '>=', v: 50 }],
    });
    // Mara (60) or Tobin (-10) is cast; the condition is checked against whoever was, so only Mara passes.
    const casts = Array.from({ length: 40 }, (_, seed) => eligibleCast({ ...s, seed }, fond));
    expect(casts.every((c) => c === null || c.kin === 'npc_mara')).toBe(true);
    expect(casts.some((c) => c === null)).toBe(true);
    expect(casts.some((c) => c !== null)).toBe(true);
  });

  it('a dead NPC is never cast', () => {
    const dead = gameState((d) => {
      const mara = d.npcs.npc_mara;
      if (mara) mara.alive = false;
    });
    expect(eligible(dead, friendCard)).toBe(false);
  });
});

describe('weightOf', () => {
  const s = gameState();
  it('is the weight, EVENT_WEIGHT by default', () => {
    expect(weightOf(s, commonDay, {})).toBe(10);
    expect(weightOf(s, card('x'), {})).toBe(EVENT_WEIGHT);
  });

  it('multiplies by every weightMod whose condition holds', () => {
    expect(weightOf(s, hurtDay, {})).toBe(1);
    const hurt = gameState((d) => {
      if (d.player) d.player.health = 20;
    });
    expect(weightOf(hurt, hurtDay, {})).toBe(50);
    const twoMods = card('x', {
      weight: 2,
      weightMods: [
        { when: { k: 'turn', op: '>=', v: 0 }, mul: 3 },
        { when: { k: 'turn', op: '>=', v: 0 }, mul: 0.5 },
        { when: { k: 'turn', op: '<', v: 0 }, mul: 100 },
      ],
    });
    expect(weightOf(s, twoMods, {})).toBe(3);
  });
});

describe('drawCard priority', () => {
  const s = gameState();

  it('a spine card wins over everything else, the first eligible in sorted id order', () => {
    const later = card('t.spine.zz', { kind: 'spine' });
    const r = reg(commonDay, later, spineOne, revoltNews);
    const drawn = drawCard(withHappened(s, 'revolt'), r, 1);
    expect(drawn?.event).toBe('t.spine.01');
  });

  it('skips spine cards whose gates are closed', () => {
    expect(drawCard(s, reg(spineTwo, commonDay), 1)?.event).toBe('t.amb.common');
  });

  it(`draws an eligible world card about ${String(WORLD_EVENT_CHANCE * 100)}% of the time, else an ambient one`, () => {
    const r = reg(revoltNews, commonDay);
    let world = 0;
    const n = 400;
    for (let seed = 0; seed < n; seed++) {
      const card = drawCard(withHappened({ ...s, seed }, 'revolt'), r, 1);
      expect(card).not.toBeNull();
      if (card?.event === revoltNews.id) world++;
    }
    expect(world / n).toBeGreaterThan(WORLD_EVENT_CHANCE - 0.08);
    expect(world / n).toBeLessThan(WORLD_EVENT_CHANCE + 0.08);
  });

  it('falls back to a world card when no ambient card is eligible', () => {
    for (let seed = 0; seed < 20; seed++) {
      expect(drawCard(withHappened({ ...s, seed }, 'revolt'), reg(revoltNews), 1)?.event).toBe(revoltNews.id);
    }
  });

  it('a world card cites the chronicle events its happened conditions matched', () => {
    const card = drawCard(withHappened(s, 'revolt', 'we_00042'), reg(revoltNews), 1);
    expect(card?.causes).toEqual(['we_00042']);
    const ambient = drawCard(s, reg(commonDay), 1);
    expect(ambient?.causes).toEqual([]);
  });

  it('weights ambient cards: the heavier one comes up more often, and weightMods shift the odds', () => {
    const r = reg(commonDay, hurtDay);
    const count = (state: GameState) => {
      let hurt = 0;
      for (let seed = 0; seed < 300; seed++) if (drawCard({ ...state, seed }, r, 1)?.event === hurtDay.id) hurt++;
      return hurt;
    };
    expect(count(s)).toBeLessThan(60);
    const injured = gameState((d) => {
      if (d.player) d.player.health = 20;
    });
    expect(count(injured)).toBeGreaterThan(240);
  });

  it('returns null when nothing is eligible', () => {
    expect(drawCard(s, reg(spineTwo, actTwoCard, chainCard), 1)).toBeNull();
    expect(drawCard(s, reg(), 1)).toBeNull();
  });

  it('records the cast and the turn the card was drawn', () => {
    const drawn = drawCard({ ...s, turn: 3 }, reg(friendCard), 1);
    expect(drawn).toEqual({ event: friendCard.id, cast: { friend: 'npc_mara' }, turn: 3, causes: [] });
  });

  it('is deterministic, and the two slots of a season roll apart', () => {
    const many = reg(...Array.from({ length: 12 }, (_, i) => card(`t.amb.${String(i).padStart(2, '0')}`)));
    expect(drawCard(s, many, 1)).toEqual(drawCard(s, many, 1));
    let differ = 0;
    for (let seed = 0; seed < 30; seed++) {
      if (drawCard({ ...s, seed }, many, 1)?.event !== drawCard({ ...s, seed }, many, 2)?.event) differ++;
    }
    expect(differ).toBeGreaterThan(15);
  });
});
