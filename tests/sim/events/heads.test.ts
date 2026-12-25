// The cast filter `newHead`: whoever took a house's (or the throne's) seat in the last few seasons and still holds it.

import { describe, expect, it } from 'vitest';
import { emit } from '../../../src/sim/chronicle';
import { NEW_HEAD_WITHIN, PATRON_FLAG } from '../../../src/sim/constants';
import { castCandidates } from '../../../src/sim/events/cast';
import type { EventDef, NewHead } from '../../../src/sim/events/dsl';
import { seatingOf } from '../../../src/sim/events/heads';
import { lintEvents } from '../../../src/sim/events/lint';
import { castAndCheck, pendingFor } from '../../../src/sim/events/select';
import type { GameState } from '../../../src/sim/types';
import { gameState } from '../../fixtures/game';

const SEATED = 10;

/** Adrius heads House Augustus since turn SEATED; the clock stands `later` seasons on. */
const seated = (how: 'inherited' | 'usurped', later = 0, more?: (d: GameState) => void): GameState =>
  gameState((d) => {
    d.turn = SEATED;
    const f = d.world.factions.fac_augustus;
    const nero = d.npcs.npc_nero;
    if (!f || !nero) throw new Error('fixture changed');
    f.leader = 'npc_adrius';
    if (how === 'inherited') {
      nero.alive = false;
      emit(d, {
        type: 'succession',
        text: 'Adrius succeeded Nero.',
        refs: ['fac_augustus', 'npc_nero', 'npc_adrius'],
        causes: [],
      });
    } else {
      nero.faction = null;
      emit(d, {
        type: 'dispute_ended',
        text: 'Adrius seized the head of House Augustus.',
        refs: ['fac_augustus', 'npc_adrius', 'npc_nero'],
        causes: [],
        tags: ['usurped'],
      });
    }
    d.turn = SEATED + later;
    more?.(d);
  });

const who = (s: GameState, newHead: NewHead) => castCandidates(s, { newHead });

describe('the newHead cast filter', () => {
  it('finds nobody while the old head sits', () => {
    expect(who(gameState(), { of: 'house' })).toEqual([]);
  });

  it('finds a regent as someone who inherited, but not an heir who took over from a living one', () => {
    const later = (type: 'regency' | 'succession', tags: string[]) =>
      seated('inherited', 1, (d) => {
        d.chronicle = [];
        emit(d, { type, text: 'x', refs: ['fac_augustus', 'npc_nero', 'npc_adrius'], causes: [], tags });
      });
    expect(who(later('regency', []), { of: 'house', how: 'inherited' })).toEqual(['npc_adrius']);
    expect(who(later('succession', ['of-age']), { of: 'house', how: 'inherited' })).toEqual([]);
    expect(who(later('succession', ['of-age']), { of: 'house' })).toEqual(['npc_adrius']);
  });

  it('finds the heir, and the usurper, by how they took the seat', () => {
    expect(who(seated('inherited'), { of: 'house' })).toEqual(['npc_adrius']);
    expect(who(seated('usurped'), { of: 'house' })).toEqual(['npc_adrius']);
    expect(who(seated('inherited'), { of: 'house', how: 'usurped' })).toEqual([]);
    expect(who(seated('usurped'), { of: 'house', how: 'inherited' })).toEqual([]);
    expect(who(seated('usurped'), { of: 'house', how: 'usurped' })).toEqual(['npc_adrius']);
  });

  it('forgets after NEW_HEAD_WITHIN seasons, or the filter’s own window', () => {
    expect(who(seated('inherited', NEW_HEAD_WITHIN), { of: 'house' })).toEqual(['npc_adrius']);
    expect(who(seated('inherited', NEW_HEAD_WITHIN + 1), { of: 'house' })).toEqual([]);
    expect(who(seated('inherited', 1), { of: 'house', within: 0 })).toEqual([]);
  });

  it('drops a head who has since died or lost the seat', () => {
    const lost = seated('inherited', 1, (d) => {
      const f = d.world.factions.fac_augustus;
      if (f) f.leader = 'npc_nero';
    });
    expect(who(lost, { of: 'house' })).toEqual([]);
    const dead = seated('inherited', 1, (d) => {
      const n = d.npcs.npc_adrius;
      if (n) n.alive = false;
    });
    expect(who(dead, { of: 'house' })).toEqual([]);
  });

  it("'patron' is the player's own house, and 'house' every other one", () => {
    const mine = seated('inherited', 0, (d) => {
      d.flags[PATRON_FLAG] = 'fac_augustus';
    });
    expect(who(mine, { of: 'patron' })).toEqual(['npc_adrius']);
    expect(who(mine, { of: 'house' })).toEqual([]);
    expect(who(seated('inherited'), { of: 'patron' })).toEqual([]);
  });

  it("a named faction is only that one, and 'house' leaves out the throne and the Sons", () => {
    expect(who(seated('inherited'), { of: 'fac_augustus' })).toEqual(['npc_adrius']);
    expect(who(seated('inherited'), { of: 'fac_sovereign' })).toEqual([]);
    const throne = seated('inherited', 0, (d) => {
      const f = d.world.factions.fac_augustus;
      if (f) f.kind = 'throne';
    });
    expect(who(throne, { of: 'house' })).toEqual([]);
    expect(who(throne, { of: 'fac_augustus' })).toEqual(['npc_adrius']);
  });
});

describe('a card about a new head', () => {
  const card: EventDef = {
    id: 'a3.heads.test',
    act: 3,
    kind: 'ambient',
    cast: { lord: { newHead: { of: 'house' } } },
    title: 'A new head',
    text: '{lord.name} sits.',
    choices: [
      { label: 'Bow', effects: [] },
      { label: 'Wait', effects: [] },
    ],
  };

  it('cites the succession it answers as its cause', () => {
    const s = seated('inherited', 1);
    const cast = castAndCheck(s, card);
    if (!cast) throw new Error('not eligible');
    const event = seatingOf(s, 'npc_adrius', { of: 'house' });
    expect(event).not.toBeNull();
    expect(pendingFor(s, card, cast).causes).toEqual([event]);
  });

  it('is linted: an unknown faction is an error, the patron outside Act 3 a warning', () => {
    const withOf = (of: NewHead['of'], act: 2 | 3): EventDef => ({ ...card, act, cast: { lord: { newHead: { of } } } });
    const world = { locations: [], factions: ['fac_augustus'] };
    expect(lintEvents([withOf('house', 2)], world)).toEqual({ errors: [], warnings: [] });
    expect(lintEvents([withOf('fac_nobody', 3)], world).errors.join()).toContain('fac_nobody');
    expect(lintEvents([withOf('patron', 2)], world).warnings.join()).toContain('patron');
    expect(lintEvents([withOf('patron', 3)], world).warnings).toEqual([]);
  });
});
