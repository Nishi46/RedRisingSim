import { describe, expect, it } from 'vitest';
import type { EventDef, TextVariant } from '../../../src/sim/events/dsl';
import { lintEvents } from '../../../src/sim/events/lint';
import { cardText, nextWording, templateProblems } from '../../../src/sim/events/template';
import { gameState } from '../../fixtures/game';

const AUTHORED = 'The lift is late.';
const event = (variants?: TextVariant[], over: Partial<EventDef> = {}): EventDef => ({
  id: 'a1.test.card',
  act: 1,
  kind: 'ambient',
  title: 'A test',
  text: AUTHORED,
  ...(variants ? { variants } : {}),
  choices: [
    { label: 'Wait', effects: [] },
    { label: 'Walk', effects: [] },
  ],
  ...over,
});
const ctx = { event: 'a1.test.card', cast: {} };
const early = { k: 'turn', op: '<', v: 1000 } as const;
const never = { k: 'turn', op: '>', v: 1000 } as const;

/** The texts one card shows over many seeds. */
const texts = (def: EventDef): Set<string> =>
  new Set(
    Array.from({ length: 200 }, (_, seed) =>
      cardText(
        def,
        gameState((d) => void (d.seed = seed)),
        ctx,
      ),
    ),
  );

describe('cardText', () => {
  it('is the authored text when a card has no variants', () => {
    expect(texts(event())).toEqual(new Set([AUTHORED]));
  });

  it('rotates the authored text with the variants that have no conditions', () => {
    expect(texts(event([{ text: 'B' }, { text: 'C' }]))).toEqual(new Set([AUTHORED, 'B', 'C']));
  });

  it('prefers the variants whose conditions hold over everything else', () => {
    expect(texts(event([{ text: 'B' }, { when: [early], text: 'C' }, { when: [early], text: 'D' }]))).toEqual(
      new Set(['C', 'D']),
    );
  });

  it('needs every condition, and ignores a variant whose conditions fail', () => {
    expect(texts(event([{ when: [early, never], text: 'B' }]))).toEqual(new Set([AUTHORED]));
  });

  it('gives the same text for the same state, and leaves the state alone', () => {
    const s = gameState();
    const before = JSON.stringify(s);
    const def = event([{ text: 'B' }, { text: 'C' }]);
    expect(cardText(def, s, ctx)).toBe(cardText(def, s, ctx));
    expect(JSON.stringify(s)).toBe(before);
  });

  it('moves on to words not shown yet when the card comes back in a later season', () => {
    const def = event([{ text: 'B' }, { when: [early], text: 'C' }, { when: [early], text: 'D' }]);
    for (let seed = 0; seed < 20; seed++) {
      const words: number[] = [];
      for (let time = 1; time <= 6; time++) {
        const s = gameState((d) => {
          d.seed = seed;
          d.turn = time * 5;
          if (words.length > 0)
            d.eventHistory[def.id] = { lastFired: d.turn - 5, count: words.length, words: [...words] };
        });
        words.push(nextWording(def, s, ctx));
      }
      expect(new Set(words.slice(0, 2))).toEqual(new Set([2, 3]));
      expect(new Set(words.slice(2, 4))).toEqual(new Set([0, 1]));
      // Everything has been shown: back to the ones that fit, the longest unseen first.
      expect(words.slice(4)).toEqual(words.slice(0, 2));
    }
  });

  it('keeps to the words that fit when a chain brings the card back in the same season', () => {
    const def = event([{ text: 'B' }, { when: [early], text: 'C' }]);
    const s = gameState((d) => void (d.eventHistory[def.id] = { lastFired: d.turn, count: 2, words: [0, 2] }));
    expect(nextWording(def, s, ctx)).toBe(2);
  });

  it('gives a player only the words written for what they were born, once there are any that fit', () => {
    const def = event([
      { text: 'B' },
      { when: [early], text: 'C' },
      { when: [{ k: 'born', color: 'gold' }], text: 'G' },
    ]);
    const shown = (born: 'red' | 'gold', seed: number): string[] => {
      const words: number[] = [];
      for (let time = 1; time <= 4; time++) {
        const s = gameState((d) => {
          d.seed = seed;
          d.turn = time * 5;
          if (d.player) d.player.trueColor = born;
          if (words.length > 0)
            d.eventHistory[def.id] = { lastFired: d.turn - 5, count: words.length, words: [...words] };
        });
        words.push(nextWording(def, s, ctx));
      }
      return words.map((w) => def.variants?.[w - 1]?.text ?? def.text);
    };
    const withoutGold = event([{ text: 'B' }, { when: [early], text: 'C' }]);
    for (let seed = 0; seed < 20; seed++) {
      expect(shown('gold', seed)).toEqual(['G', 'G', 'G', 'G']);
      expect(shown('red', seed)).not.toContain('G');
      const s = gameState((d) => void (d.seed = seed));
      expect(nextWording(def, s, ctx)).toBe(nextWording(withoutGold, s, ctx));
    }
  });

  it('shows the words recorded when the card was drawn', () => {
    const def = event([{ text: 'B' }, { text: 'C' }]);
    const s = gameState((d) => void (d.eventHistory[def.id] = { lastFired: d.turn, count: 2, words: [0, 2] }));
    expect(cardText(def, s, ctx)).toBe('C');
  });

  it('fills in template variables', () => {
    const def = event([{ when: [early], text: '{friend.firstName} waits.' }], {
      cast: { friend: { tags: ['family'] } },
    });
    expect(cardText(def, gameState(), { ...ctx, cast: { friend: 'npc_mara' } })).toBe('Mara waits.');
  });
});

describe('the linter on variants', () => {
  const errors = (def: EventDef): string[] => lintEvents([def]).errors;

  it('checks their templates', () => {
    expect(templateProblems(event([{ text: '{nobody.name} waits.' }]))).toEqual([
      expect.stringMatching(/variant 1 text.*nobody/),
    ]);
  });

  it('checks their conditions', () => {
    const when = [{ k: 'cast', role: 'ghost', field: 'opinion', op: '>', v: 0 }] as const;
    expect(errors(event([{ when: [...when], text: 'B' }]))).toEqual([expect.stringMatching(/variant 1 when 1.*ghost/)]);
  });

  it('counts a flag that only a variant reads as read', () => {
    const def = event([{ when: [{ k: 'flag', flag: 'a1.seen' }], text: 'B' }]);
    def.choices = [
      { label: 'Wait', effects: [{ k: 'flag', flag: 'a1.seen', v: true }] },
      { label: 'Walk', effects: [] },
    ];
    expect(lintEvents([def])).toEqual({ errors: [], warnings: [] });
  });

  it('rejects an empty condition list and a repeated text', () => {
    expect(errors(event([{ when: [], text: 'B' }]))).toEqual([expect.stringMatching(/variant 1.*leave 'when' out/)]);
    expect(errors(event([{ text: AUTHORED }]))).toEqual([expect.stringMatching(/variant 1.*same text/)]);
  });
});
