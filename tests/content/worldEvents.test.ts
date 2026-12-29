// World reactions (ticket 3.6, docs/ACT1_STORY.md): each card answers one kind of world event. It is eligible when that
// event is in the chronicle from the world tick that just ran (and involves the player's place, where it says so), not
// otherwise, and the card that shows cites the event as its cause.

import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { canonContent, lykosRed } from '../../src/content';
import { worldEvents } from '../../src/content/events/world';
import { advance, buildRegistry, getPending, newGame, startGame } from '../../src/sim';
import { SIDE_FLAG } from '../../src/sim/constants';
import type { Condition } from '../../src/sim/events/dsl';
import { eligible } from '../../src/sim/events/select';
import type { EventId, GameState, WorldEvent, WorldEventType } from '../../src/sim/types';

const TURN = 5;
const EVENT_ID = 'we_09999' as EventId;

/** A fresh canon game at turn TURN, with one world event of `type` from `turnsAgo` seasons ago at `where`. */
function withEvent(type: WorldEventType, where: string, turnsAgo = 1): GameState {
  const s = newGame({ seed: 42, content: canonContent, player: lykosRed });
  return produce(s, (d) => {
    d.turn = TURN;
    const e: WorldEvent = {
      id: EVENT_ID,
      turn: TURN - turnsAgo,
      type,
      scope: 'world',
      text: `A ${type} happened.`,
      refs: ['fac_augustus', where] as WorldEvent['refs'],
      causes: [],
      deltas: [],
      tags: [],
    };
    d.chronicle.push(e);
  });
}

const happenedOf = (conditions: readonly Condition[] | undefined) => {
  const h = (conditions ?? []).find((c) => c.k === 'happened');
  if (h?.k !== 'happened') throw new Error('a world card without a happened condition');
  return h;
};

describe('world reactions', () => {
  it('cover the six reactions of the outline', () => {
    expect(worldEvents.map((d) => happenedOf(d.conditions).type).sort()).toEqual([
      'crackdown',
      'lie_revealed',
      'quota_raised',
      'revolt',
      'succession',
      'war_declared',
    ]);
    for (const d of worldEvents) {
      expect(d.kind, d.id).toBe('world');
      expect(d.act, d.id).toBe('any');
      expect(d.cooldown ?? 0, d.id).toBeGreaterThan(0);
      expect(d.choices.length, d.id).toBeGreaterThanOrEqual(2);
      expect(d.choices.length, d.id).toBeLessThanOrEqual(4);
    }
  });

  describe.each(worldEvents.map((d) => [d.id, d] as const))('%s', (_id, def) => {
    const h = happenedOf(def.conditions);

    it('is eligible after its world event at Lykos, and shows citing it', () => {
      const s = withEvent(h.type, 'loc_lykos');
      expect(eligible(s, def)).toBe(true);
      const shown = startGame(s, buildRegistry([def]));
      expect(shown.pending?.event).toBe(def.id);
      expect(shown.pending?.causes).toEqual([EVENT_ID]);
      expect(shown.turn).toBe(TURN);
    });

    it('is not eligible with no such event, or with one older than the last tick', () => {
      const none = produce(withEvent(h.type, 'loc_lykos'), (d) => {
        d.chronicle = [];
      });
      expect(eligible(none, def)).toBe(false);
      expect(eligible(withEvent(h.type, 'loc_lykos', 3), def)).toBe(false);
    });

    if (h.at === 'here') {
      it("is not eligible when the event was somewhere else than the player's place", () => {
        expect(eligible(withEvent(h.type, 'loc_olympia'), def)).toBe(false);
      });
    }

    it('can be answered with every choice that is enabled, citing its cause in the lines it writes', () => {
      const shown = startGame(withEvent(h.type, 'loc_lykos'), buildRegistry([def]));
      const view = getPending(shown, buildRegistry([def]));
      expect(view?.choices.some((c) => c.enabled)).toBe(true);
      let lines = 0;
      view?.choices.forEach((c, i) => {
        if (!c.enabled) return;
        // advance() ticks the world after this card; the player-scope lines of this turn are the card's own.
        const after = advance(shown, { choice: i }, buildRegistry([def, ...fillerAmbient]));
        const written = after.chronicle.filter((e) => e.turn === TURN && e.id !== EVENT_ID && e.scope === 'player');
        for (const e of written) expect(e.causes, `${def.id} choice ${String(i)}`).toContain(EVENT_ID);
        lines += written.length;
      });
      const writes = def.choices.some((c) => c.effects.some((e) => e.k === 'loc' || e.k === 'kill'));
      if (writes) expect(lines).toBeGreaterThan(0);
    });
  });
});

/** An always-open ambient card, so advance() has a next card to draw after the world card. */
const fillerAmbient = [
  {
    id: 't.amb.filler',
    act: 1 as const,
    kind: 'ambient' as const,
    title: 'Filler',
    text: 'Filler.',
    choices: [
      { label: 'A', effects: [] },
      { label: 'B', effects: [] },
    ],
  },
];

describe('Act 4', () => {
  it('stops these cards once the player has a side in the war', () => {
    for (const def of worldEvents) {
      expect(def.conditions?.[0], def.id).toEqual({ k: 'not', c: { k: 'flag', flag: SIDE_FLAG } });
    }
  });
});
