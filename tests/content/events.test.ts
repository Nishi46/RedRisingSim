import { describe, expect, it } from 'vitest';
import { events } from '../../src/content/events';
import { canonContent, darrow, heir, lykosRed } from '../../src/content/index';
import { lintEvents, lintWorldOf, newGame } from '../../src/sim';

// `npm run lint:content` as a test, so `npm test` catches broken content too (ARCHITECTURE.md §12).
describe('content events', () => {
  it('pass the content lint against the canon world', () => {
    const world = lintWorldOf(
      newGame({ seed: 42, content: canonContent, player: lykosRed }),
      newGame({ seed: 42, content: canonContent, player: darrow, canon: true }),
      newGame({ seed: 42, content: canonContent, player: heir }),
    );
    expect(lintEvents(events, world).errors).toEqual([]);
  });
});
