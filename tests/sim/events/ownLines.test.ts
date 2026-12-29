// Act 4: the player doesn't sit in a town the other side has taken. After each season's war they fall back to the
// nearest place their own side holds, and a news card with an `away` pick is never about the place they are in.

import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { SIDE_FLAG } from '../../../src/sim/constants';
import { eligibleCast, pendingFor } from '../../../src/sim/events/select';
import { fallBack } from '../../../src/sim/events/travel';
import type { GameState, LocId } from '../../../src/sim/types';
import { morningAfter, sonsHold, type Side } from '../../fixtures/act4';
import { card } from '../../fixtures/events';

const at = (side: Side, loc: LocId, ...sons: LocId[]): GameState =>
  produce(morningAfter(side), (d) => {
    sonsHold(...sons)(d);
    d.flags[SIDE_FLAG] = side;
    if (d.player) d.player.location = loc;
  });
const after = (s: GameState): GameState => produce(s, fallBack);
const where = (s: GameState): LocId | undefined => s.player?.location;
const holder = (s: GameState): string | undefined => s.world.locations[where(s) ?? 'loc_nowhere']?.controller;

describe('falling back', () => {
  it('takes a Gold out of a town the Sons have taken, to the nearest one they have not', () => {
    const s = at('gold', 'loc_yorkton', 'loc_lykos', 'loc_yorkton');
    const next = after(s);
    expect(where(next)).not.toBe('loc_yorkton');
    expect(holder(next)).not.toBe('fac_sons');
    const line = next.chronicle.at(-1);
    expect(line).toMatchObject({ type: 'story', scope: 'player', deltas: [] });
    expect(line?.refs).toEqual(expect.arrayContaining(['loc_yorkton', where(next)]));
    expect(line?.text).toMatch(/ left Yorkton, now in the Sons’ hands, for /);
  });

  it('takes a leader of the rising out of a town the Golds have taken back', () => {
    const next = after(at('rising', 'loc_lykos', 'loc_yorkton'));
    expect(where(next)).toBe('loc_yorkton');
    expect(next.chronicle.at(-1)?.text).toMatch(/ left Lykos, now in Gold hands, for Yorkton\.$/);
  });

  it('names the change of hands as its cause, when there was one', () => {
    const s = produce(at('gold', 'loc_yorkton', 'loc_yorkton'), (d) => {
      d.chronicle.push({
        id: 'we_test_taken',
        turn: d.turn,
        type: 'control_change',
        scope: 'world',
        text: 'It fell.',
        refs: ['fac_sons', 'loc_yorkton'],
        causes: [],
        deltas: [],
        tags: [],
      });
      d.causeIndex['loc_yorkton'] = {
        ...d.causeIndex['loc_yorkton'],
        control_change: { id: 'we_test_taken', turn: d.turn },
      };
    });
    expect(after(s).chronicle.at(-1)?.causes).toEqual(['we_test_taken']);
  });

  it('leaves alone anyone on their own ground, or with no ground to go to, or outside the rising', () => {
    const settled = [
      at('gold', 'loc_agea', 'loc_lykos', 'loc_yorkton'),
      at('rising', 'loc_lykos', 'loc_lykos'),
      at('rising', 'loc_lykos'),
      produce(at('gold', 'loc_yorkton', 'loc_yorkton'), (d) => {
        delete d.world.rising;
      }),
    ];
    for (const s of settled) expect(after(s)).toBe(s);
  });
});

describe('an `away` pick', () => {
  const news = card('news', { act: 4, place: { pick: 'held', away: true } });
  const about = (s: GameState): LocId | null | undefined => {
    const cast = eligibleCast(s, news);
    return cast && pendingFor(s, news, cast).place;
  };

  it('passes over the place the player is in, and shuts the card when there is no other', () => {
    expect(about(at('rising', 'loc_lykos', 'loc_lykos', 'loc_yorkton'))).toBe('loc_yorkton');
    expect(about(at('rising', 'loc_lykos', 'loc_lykos'))).toBeNull();
  });
});
