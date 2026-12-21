// Until Act 2 is written, a single placeholder card closes the game after the Carving (docs/ACT1_STORY.md). Without it
// the engine would find no Act 2 card and give up after MAX_IDLE_SEASONS.

import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { events } from '../../src/content/events';
import { BEAT_FROM } from '../../src/content/events/act1/spine';
import { canonContent, lykosRed } from '../../src/content/index';
import { advance, buildRegistry, getPending, newGame, startGame, type GameState } from '../../src/sim';

const reg = buildRegistry(events);
const JOINED = ['a1.beat1', 'a1.beat2', 'a1.beat3', 'a1.beat4', 'a1.sons_contact', 'a1.joined'];

function joinedAt(seed: number): GameState {
  return produce(newGame({ seed, content: canonContent, player: lykosRed }), (d) => {
    d.turn = BEAT_FROM.carving;
    for (const f of JOINED) d.flags[f] = true;
    if (d.player) d.player.location = 'loc_yorkton';
  });
}

describe('the end of Act 1, until Act 2 exists', () => {
  it.each([1, 7, 42])('seed %i: the Carving leads to the placeholder, which ends the game won, in Act 2', (seed) => {
    let state = startGame(joinedAt(seed), reg);
    const seen: string[] = [];
    for (let i = 0; i < 10 && state.status === 'playing'; i++) {
      const view = getPending(state, reg);
      if (!view) break;
      seen.push(view.event);
      state = advance(state, { choice: view.choices.findIndex((c) => c.enabled) }, reg);
    }
    expect(seen.at(-1)).toBe('a2.placeholder.to_be_continued');
    expect(state.act).toBe(2);
    expect(state.status).toBe('won');
    expect(state.lastResult?.endText).toMatch(/continued/i);
  });

  it('is the only Act 2 card', () => {
    expect(events.filter((e) => e.act === 2).map((e) => e.id)).toEqual(['a2.placeholder.to_be_continued']);
  });
});
