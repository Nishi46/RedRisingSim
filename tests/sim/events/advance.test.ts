// The game turn (ticket 3.3, ARCHITECTURE.md §6): starting a game, resolving a choice, chains, the 1–2 cards of a
// season, end states, the card as the UI shows it, determinism, and a property test over random choice sequences.

import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { MAX_IDLE_SEASONS } from '../../../src/sim/constants';
import { advance, getPending, startGame } from '../../../src/sim/events/advance';
import type { EventDef } from '../../../src/sim/events/dsl';
import { buildRegistry } from '../../../src/sim/events/registry';
import type { GameState, NpcId, WorldEvent } from '../../../src/sim/types';
import {
  card,
  chainCard,
  commonDay,
  fixtureEvents,
  friendCard,
  revoltNews,
  spineOne,
  spineTwo,
  warNews,
} from '../../fixtures/events';
import { gameState } from '../../fixtures/game';

const reg = (...defs: EventDef[]) => buildRegistry(defs);

/** The state with `def` as the season's first card, drawn this turn. */
function showing(state: GameState, def: EventDef, cast: Record<string, NpcId> = {}, causes: string[] = []): GameState {
  return {
    ...state,
    pending: { event: def.id, cast, turn: state.turn, causes: causes as WorldEvent['id'][] },
    seasonCards: 1,
    eventHistory: { ...state.eventHistory, [def.id]: { lastFired: state.turn, count: 1 } },
  };
}

/** Adds a revolt at Lykos from last season (the turn is moved to at least 1). */
function afterRevolt(state: GameState, id = 'we_00042'): GameState {
  const turn = Math.max(state.turn, 1);
  return {
    ...state,
    turn,
    chronicle: [
      ...state.chronicle,
      {
        id: id as WorldEvent['id'],
        turn: turn - 1,
        type: 'revolt',
        scope: 'world',
        text: 'The Reds of Lykos rose.',
        refs: ['fac_sons', 'loc_lykos'],
        causes: [],
        deltas: [],
        tags: [],
      },
    ],
  };
}

const s0 = gameState();

describe('startGame', () => {
  it('draws the first card of the season and records it', () => {
    const s = startGame(s0, reg(spineOne, commonDay));
    expect(s.pending).toEqual({ event: spineOne.id, cast: {}, turn: 0, causes: [] });
    expect(s.seasonCards).toBe(1);
    expect(s.eventHistory[spineOne.id]).toEqual({ lastFired: 0, count: 1 });
    expect(s.turn).toBe(0);
    expect(s.lastResult).toBeNull();
  });

  it('lets the world run until a card is eligible', () => {
    const late = card('t.late', { conditions: [{ k: 'turn', op: '>=', v: 3 }] });
    const s = startGame(s0, reg(late));
    expect(s.turn).toBe(3);
    expect(s.pending?.event).toBe('t.late');
    expect(s.chronicle.length).toBeGreaterThanOrEqual(0);
  });

  it(`gives up with a content error after ${String(MAX_IDLE_SEASONS)} idle seasons`, () => {
    expect(() => startGame(s0, reg(card('t.never', { act: 3 })))).toThrow(/no eligible event card/i);
  });

  it('needs a player, a game in play and no card already waiting', () => {
    expect(() => startGame({ ...s0, player: null }, reg(commonDay))).toThrow(/player/);
    expect(() => startGame(showing(s0, commonDay), reg(commonDay))).toThrow(/already/);
    expect(() => startGame({ ...s0, status: 'dead' }, reg(commonDay))).toThrow(/ended/);
  });
});

describe('advance: resolving a choice', () => {
  it('applies the chosen effects and keeps the rendered result', () => {
    const r = reg(commonDay);
    const s = advance(showing(s0, commonDay), { choice: 0 }, r);
    const roll = s.lastResult?.texts[1];
    expect(['The drill sings for Ash of Lykos.', 'The drill bucks.']).toContain(roll);
    expect(s.lastResult).toMatchObject({ event: commonDay.id, choice: 0, turn: 0, endText: null });
    expect(s.lastResult?.texts[0]).toBe('The shift ends.');
    const p = s.player;
    expect(roll?.startsWith('The drill sings') ? p?.morale : p?.health).toBe(
      roll?.startsWith('The drill sings') ? 64 : 74,
    );
  });

  it('remembers everyone the card cast as met, once each, sorted', () => {
    const r = reg(commonDay);
    const cast = { friend: 'npc_tobin' as NpcId, rival: 'npc_mara' as NpcId };
    const once = advance(showing(s0, commonDay, cast), { choice: 0 }, r);
    expect(once.player?.met).toEqual(['npc_mara', 'npc_tobin']);
    const again = advance(showing(once, commonDay, { friend: 'npc_mara' }), { choice: 0 }, r);
    expect(again.player?.met).toEqual(['npc_mara', 'npc_tobin']);
  });

  it('leaves met unset when a card casts no one, so old saves and casts stay the same', () => {
    const s = advance(showing(s0, commonDay), { choice: 0 }, reg(commonDay));
    expect(s.player).not.toHaveProperty('met');
  });

  it('throws a clear error with no card, an ended game, a bad index or a disabled choice', () => {
    const r = reg(commonDay, friendCard);
    expect(() => advance(s0, { choice: 0 }, r)).toThrow(/no pending card/i);
    expect(() => advance({ ...showing(s0, commonDay), status: 'dead' }, { choice: 0 }, r)).toThrow(/ended/);
    expect(() => advance(showing(s0, commonDay), { choice: 2 }, r)).toThrow(/choice 2/);
    expect(() => advance(showing(s0, commonDay), { choice: -1 }, r)).toThrow(/choice -1/);
    expect(() => advance(showing(s0, commonDay), { choice: 0.5 }, r)).toThrow(/choice 0.5/);
    const friend = showing(s0, friendCard, { friend: 'npc_mara' });
    expect(() => advance(friend, { choice: 0 }, r)).toThrow(/disabled.*opinion/i);
    expect(() => advance(friend, { choice: 2 }, r)).not.toThrow();
    expect(() => advance(showing(s0, commonDay), { choice: 0 }, reg(friendCard))).toThrow(/t\.amb\.common/);
  });

  it('is deterministic: same state and choice, same next state', () => {
    const r = reg(...fixtureEvents);
    const a = startGame({ ...s0, seed: 7 }, r);
    expect(advance(a, { choice: 0 }, r)).toEqual(advance(a, { choice: 0 }, r));
    let x = a;
    let y = startGame({ ...s0, seed: 7 }, r);
    for (let i = 0; i < 15 && x.status === 'playing'; i++) {
      const n = getPending(x, r)?.choices.findIndex((c) => c.enabled) ?? 0;
      x = advance(x, { choice: n }, r);
      y = advance(y, { choice: n }, r);
    }
    expect(x).toEqual(y);
  });
});

describe('advance: the wording a card shows', () => {
  it('is recorded when the card is drawn, and only for a card with variants', () => {
    const worded: EventDef = { ...commonDay, variants: [{ text: 'Another common day.' }] };
    const s = startGame(s0, reg(worded));
    const words = s.eventHistory[worded.id]?.words ?? [];
    expect(words).toHaveLength(1);
    expect(getPending(s, reg(worded))?.text).toBe([worded.text, 'Another common day.'][words[0] ?? -1]);
    expect(startGame(s0, reg(commonDay)).eventHistory[commonDay.id]).not.toHaveProperty('words');
  });
});

describe('advance: chains', () => {
  const r = reg(spineTwo, chainCard, commonDay);
  const ready = showing({ ...s0, turn: 2, flags: { 't.beat1': true } }, spineTwo);

  it('the chained card comes next, cast again, and the world does not tick', () => {
    const s = advance(ready, { choice: 0 }, r);
    expect(s.pending).toEqual({ event: chainCard.id, cast: {}, turn: 2, causes: [] });
    expect(s.turn).toBe(2);
    expect(s.seasonCards).toBe(1);
    expect(s.chronicle).toEqual(ready.chronicle);
    expect(s.eventHistory[chainCard.id]).toEqual({ lastFired: 2, count: 1 });
  });

  it('after the scene ends the season goes on as usual', () => {
    const s = advance(advance(ready, { choice: 0 }, r), { choice: 1 }, r);
    expect(s.flags['t.beat2']).toBe(true);
    expect(s.turn).toBe(3);
    expect(s.pending?.event).toBe(commonDay.id);
  });

  it('a chain beats a waiting world card', () => {
    const withWorld = reg(spineTwo, chainCard, commonDay, revoltNews);
    expect(advance(afterRevolt(ready), { choice: 0 }, withWorld).pending?.event).toBe(chainCard.id);
  });

  it('a chain to a card whose conditions fail is a content error', () => {
    const broken = card('t.broken', { choices: [{ label: 'Go', effects: [{ k: 'chain', event: chainCard.id }] }] });
    expect(() => advance(showing(s0, broken), { choice: 0 }, reg(broken, chainCard))).toThrow(/t\.chain\.02b/);
    const unknown = card('t.unknown', { choices: [{ label: 'Go', effects: [{ k: 'chain', event: 't.nope' }] }] });
    expect(() => advance(showing(s0, unknown), { choice: 0 }, reg(unknown))).toThrow(/t\.nope/);
  });
});

describe('advance: the season', () => {
  it('ticks the world after the first card when no world card waits, and draws the next season’s first card', () => {
    const r = reg(commonDay);
    const s = advance(showing(s0, commonDay), { choice: 1 }, r);
    expect(s.turn).toBe(1);
    expect(s.seasonCards).toBe(1);
    expect(s.pending).toEqual({ event: commonDay.id, cast: {}, turn: 1, causes: [] });
    expect(s.eventHistory[commonDay.id]).toEqual({ lastFired: 1, count: 2 });
  });

  it('shows an eligible world card as the second card of the season, then ticks', () => {
    const r = reg(commonDay, revoltNews);
    const first = showing(afterRevolt(s0), commonDay);
    const second = advance(first, { choice: 1 }, r);
    expect(second.turn).toBe(first.turn);
    expect(second.seasonCards).toBe(2);
    expect(second.pending).toEqual({ event: revoltNews.id, cast: {}, turn: first.turn, causes: ['we_00042'] });
    const third = advance(second, { choice: 1 }, r);
    expect(third.turn).toBe(first.turn + 1);
    expect(third.seasonCards).toBe(1);
  });

  it('a world card already shown this season is not shown again as the second card', () => {
    const r = reg(commonDay, revoltNews, warNews);
    const s = advance(showing(afterRevolt(s0), revoltNews, {}, ['we_00042']), { choice: 1 }, r);
    expect(s.turn).toBe(2);
  });

  it('a world card cites its cause in the chronicle lines it writes, rendered', () => {
    const r = reg(commonDay, revoltNews);
    const s = advance(showing(afterRevolt(s0), revoltNews, {}, ['we_00042']), { choice: 0 }, r);
    const line = s.chronicle.find((e) => e.tags.includes(`event:${revoltNews.id}`));
    expect(line).toMatchObject({ text: 'Ash of Lykos marched with the rebels.', causes: ['we_00042'] });
  });
});

describe('advance: end states', () => {
  const deadly = (effects: EventDef['choices'][number]['effects']) =>
    card('t.deadly', {
      choices: [
        { label: 'Go', effects },
        { label: 'No', effects: [] },
      ],
    });
  const end = (effects: EventDef['choices'][number]['effects'], state = s0) => {
    const def = deadly(effects);
    return advance(showing(state, def), { choice: 0 }, reg(def, commonDay));
  };

  it.each([
    ['health', -100, 'dead'],
    ['morale', -100, 'broken'],
    ['exposure', 100, 'exposed'],
  ] as const)('%s pushed to its limit ends the game as %s, with no next card and no tick', (field, d, status) => {
    const s = end([{ k: 'player', field, d }]);
    expect(s.status).toBe(status);
    expect(s.pending).toBeNull();
    expect(s.turn).toBe(0);
    expect(s.lastResult?.endText).toBeNull();
  });

  it('an end effect wins over the meters, and its text is rendered', () => {
    const s = end([
      { k: 'player', field: 'health', d: -100 },
      { k: 'end', status: 'won', text: '{player.name} is carved.' },
    ]);
    expect(s.status).toBe('won');
    expect(s.lastResult?.endText).toBe('Ash of Lykos is carved.');
  });

  it('an ended game takes no more choices', () => {
    const s = end([{ k: 'player', field: 'health', d: -100 }]);
    expect(() => advance(s, { choice: 0 }, reg(commonDay))).toThrow(/ended/);
    expect(getPending(s, reg(commonDay))).toBeNull();
  });
});

describe('getPending', () => {
  const r = reg(friendCard, commonDay);

  it('is null with no card', () => {
    expect(getPending(s0, r)).toBeNull();
  });

  it('renders the card with its cast, and explains disabled choices and roll odds', () => {
    const view = getPending(showing(s0, friendCard, { friend: 'npc_mara' }), r);
    expect(view).toEqual({
      event: friendCard.id,
      title: 'Mara at the door',
      text: 'Mara brings you bread in Lykos.',
      choices: [
        { label: 'Ask Mara to hide you', enabled: false, reason: "Needs Mara's opinion of you at least 80", odds: [] },
        { label: 'Lift the haul', enabled: false, reason: 'Needs might at least 9', odds: ['desperate'] },
        { label: 'Thank them', enabled: true, odds: ['likely', 'desperate'] },
      ],
    });
  });

  it('shows the odds with the player’s stat', () => {
    const weak = gameState((d) => {
      if (d.player) d.player.stats.might = 1;
    });
    expect(getPending(showing(s0, commonDay), r)?.choices[0]?.odds).toEqual(['likely']);
    expect(getPending(showing(weak, commonDay), r)?.choices[0]?.odds).toEqual(['risky']);
  });
});

describe('playing with fixture content', () => {
  it('opens with the spine, then spine two once its gate opens, through its chain', () => {
    const r = reg(...fixtureEvents);
    let s = startGame(s0, r);
    expect(s.pending?.event).toBe(spineOne.id);
    s = advance(s, { choice: 0 }, r);
    expect(s.turn).toBe(1);
    expect(s.pending?.event).not.toBe(spineTwo.id);
    s = advance(s, { choice: s.pending?.event === friendCard.id ? 2 : 1 }, r);
    if (s.turn === 1) s = advance(s, { choice: 1 }, r);
    expect(s.turn).toBe(2);
    expect(s.pending?.event).toBe(spineTwo.id);
    s = advance(s, { choice: 0 }, r);
    expect(s.pending?.event).toBe(chainCard.id);
  });
});

// Random seeds × random valid choices: the player stays sane, and there is always a card or an ending.
const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
const RUNS = env.PROPERTY_RUNS ? Number(env.PROPERTY_RUNS) : 50;

describe('properties', () => {
  const r = buildRegistry(fixtureEvents);
  it('random choice sequences keep the player in range, never cast the dead, and always offer a card or an end', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 2 ** 31 - 1 }),
        fc.array(fc.nat(), { minLength: 40, maxLength: 40 }),
        (seed, picks) => {
          let s = startGame({ ...s0, seed }, r);
          for (const pick of picks) {
            if (s.status !== 'playing') break;
            const enabled = (getPending(s, r)?.choices ?? []).flatMap((c, i) => (c.enabled ? [i] : []));
            expect(enabled.length).toBeGreaterThan(0);
            s = advance(s, { choice: enabled[pick % enabled.length] ?? 0 }, r);
            const p = s.player;
            expect(p).not.toBeNull();
            if (!p) return;
            for (const v of [p.health, p.morale, p.exposure]) {
              expect(Number.isFinite(v)).toBe(true);
              expect(v).toBeGreaterThanOrEqual(0);
              expect(v).toBeLessThanOrEqual(100);
            }
            for (const v of Object.values(p.stats)) {
              expect(Number.isInteger(v)).toBe(true);
              expect(v).toBeGreaterThanOrEqual(1);
              expect(v).toBeLessThanOrEqual(10);
            }
            for (const v of Object.values(p.reputation)) expect(Number.isFinite(v)).toBe(true);
            if (s.status === 'playing') {
              expect(s.pending).not.toBeNull();
              for (const id of Object.values(s.pending?.cast ?? {})) expect(s.npcs[id]?.alive).toBe(true);
            } else {
              expect(s.pending).toBeNull();
            }
          }
        },
      ),
      { numRuns: RUNS },
    );
  }, 60_000);
});
