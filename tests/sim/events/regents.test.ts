// The cast filters `regency` (a seat held for a child: its regent, or the heir) and `age`.

import { describe, expect, it } from 'vitest';
import { emit } from '../../../src/sim/chronicle';
import { PATRON_FLAG } from '../../../src/sim/constants';
import { castCandidates } from '../../../src/sim/events/cast';
import type { EventDef, InRegency } from '../../../src/sim/events/dsl';
import { lintEvents } from '../../../src/sim/events/lint';
import { castAndCheck, pendingFor } from '../../../src/sim/events/select';
import type { GameState } from '../../../src/sim/types';
import { gameState } from '../../fixtures/game';

/** Nero holds House Augustus for Adrius, aged `age`. */
const held = (age = 10, more?: (d: GameState) => void): GameState =>
  gameState((d) => {
    const f = d.world.factions.fac_augustus;
    const heir = d.npcs.npc_adrius;
    if (!f || !heir) throw new Error('fixture changed');
    heir.age = age;
    const refs = ['fac_augustus', f.leader, heir.id] as const;
    const event = emit(d, { type: 'regency', text: 'A regent took charge.', refs: [...refs], causes: [] });
    f.regency = { heir: heir.id, since: d.turn, event };
    more?.(d);
  });

const who = (s: GameState, regency: InRegency) => castCandidates(s, { regency });

describe('the regency cast filter', () => {
  it('finds the regent and the heir, and nobody without a regency', () => {
    expect(who(held(), { of: 'house', as: 'regent' })).toEqual(['npc_nero']);
    expect(who(held(), { of: 'house', as: 'heir' })).toEqual(['npc_adrius']);
    expect(who(gameState(), { of: 'house', as: 'regent' })).toEqual([]);
  });

  it("reads 'of' as newHead does", () => {
    const mine = held(10, (d) => {
      d.flags[PATRON_FLAG] = 'fac_augustus';
    });
    expect(who(mine, { of: 'patron', as: 'heir' })).toEqual(['npc_adrius']);
    expect(who(mine, { of: 'house', as: 'heir' })).toEqual([]);
    expect(who(held(), { of: 'fac_sovereign', as: 'heir' })).toEqual([]);
  });

  it('is over when the house has fallen', () => {
    const fallen = held(10, (d) => {
      const f = d.world.factions.fac_augustus;
      if (f) f.alive = false;
    });
    expect(who(fallen, { of: 'fac_augustus', as: 'heir' })).toEqual([]);
  });

  it('age keeps a card for a child who can speak, both ends included', () => {
    const heir = (age: number) =>
      castCandidates(held(age), { regency: { of: 'house', as: 'heir' }, age: [5, 15] }).length;
    expect([4, 5, 15, 16].map(heir)).toEqual([0, 1, 1, 0]);
  });
});

describe('a card about a regency', () => {
  const card: EventDef = {
    id: 'a3.regents.test',
    act: 3,
    kind: 'ambient',
    cast: { heir: { regency: { of: 'house', as: 'heir' } }, regent: { regency: { of: 'house', as: 'regent' } } },
    title: 'A small chair',
    text: '{regent.name} stands by {heir.name}.',
    choices: [
      { label: 'Bow', effects: [] },
      { label: 'Wait', effects: [] },
    ],
  };

  it('casts both sides of the seat, and cites the regency once', () => {
    const s = held();
    const cast = castAndCheck(s, card);
    expect(cast).toEqual({ heir: 'npc_adrius', regent: 'npc_nero' });
    if (!cast) return;
    expect(pendingFor(s, card, cast).causes).toEqual([s.world.factions.fac_augustus?.regency?.event]);
  });

  it('is linted for its faction', () => {
    const bad: EventDef = { ...card, cast: { ...card.cast, heir: { regency: { of: 'fac_nobody', as: 'heir' } } } };
    expect(lintEvents([bad], { locations: [], factions: ['fac_augustus'] }).errors.join()).toContain('fac_nobody');
  });
});
