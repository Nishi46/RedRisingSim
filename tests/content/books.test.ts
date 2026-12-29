// The cards of a game that follows the books: each answers its beat, in a real seeded world, and never without it.

import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { canonContent, lykosRed } from '../../src/content';
import { HELM_TAG } from '../../src/content/canon';
import { events } from '../../src/content/events';
import { act3Books } from '../../src/content/events/act3/books';
import { PATRON_FLAG, TRUST_FLAG } from '../../src/content/events/act3/spine';
import { buildRegistry, getPending, newGame } from '../../src/sim';
import { actStartedFlag, ACT_STARTED_FLAG } from '../../src/sim/constants';
import { drawCard, eligibleCast } from '../../src/sim/events/select';
import type { CanonBeat, GameState } from '../../src/sim/types';
import { canonTick } from '../../src/sim/world/canonTick';
import { runSystem } from '../fixtures/world';

const registry = buildRegistry(events);
const card = (id: string) => {
  const def = act3Books.find((d) => d.id === `a3.books.${id}`);
  if (!def) throw new Error(id);
  return def;
};

/** Act 3, three seasons in, with these beats certain to come this season, and then the season after. */
function after(patron: string, ...ids: string[]): GameState {
  const start = produce(newGame({ seed: 3, content: canonContent, canon: true, player: lykosRed }), (s) => {
    s.act = 3;
    s.turn = 30;
    Object.assign(s.flags, {
      'a3.beat1': true,
      'a3.beat2': true,
      'a3.beat3': true,
      [PATRON_FLAG]: patron,
      [TRUST_FLAG]: 2,
      [ACT_STARTED_FLAG]: 27,
      [actStartedFlag(3)]: 27,
    });
    if (s.canon)
      s.canon.beats = s.canon.beats.flatMap((b): CanonBeat[] =>
        ids.includes(b.id) ? [{ ...b, afterClass: [3, 3], chance: 1, after: [] }] : [],
      );
  });
  return produce(runSystem(start, canonTick), (s) => {
    s.turn += 1;
  });
}

describe('the cards of the books', () => {
  it('answer the Triumph and Ares’s unmasking, and nothing in a season without them', () => {
    const quiet = after('fac_bellona');
    for (const def of act3Books) expect(eligibleCast(quiet, def), def.id).toBeNull();
    const s = after('fac_bellona', 'triumph');
    expect(s.npcs.npc_nero?.alive).toBe(false);
    expect(eligibleCast(s, card('triumph'))).not.toBeNull();
    expect(eligibleCast(s, card('unmasked'))).not.toBeNull();
    expect(eligibleCast(s, card('helm'))).toBeNull();
    expect(drawCard(s, registry, 1)?.event).toMatch(/^a3\.books\.(triumph|unmasked)$/);
  });

  it('put a servant of House Augustus on the steps, and a fighter of the Sons in the cellar', () => {
    const shown = (patron: string, id: string, ...beats: string[]): string => {
      const s = after(patron, ...beats);
      const def = card(id);
      const cast = eligibleCast(s, def);
      if (!cast) throw new Error(id);
      return getPending({ ...s, pending: { event: def.id, cast, turn: s.turn, causes: [] } }, registry)?.text ?? '';
    };
    expect(shown('fac_augustus', 'triumph', 'triumph')).toMatch(/on the steps/);
    expect(shown('sons', 'unmasked', 'triumph')).toMatch(/in the cellar/);
    expect(shown('sons', 'helm', 'triumph', 'ares')).toMatch(/cellar steps/);
    expect(shown('fac_bellona', 'helm', 'triumph', 'ares')).toMatch(/clean shirts/);
  });

  it('take Sevro away from every Gold table once the helm is on', () => {
    const crowned = after('fac_bellona', 'triumph', 'ares');
    const s = produce(crowned, (d) => {
      d.npcs.npc_sevro?.tags.push('a2-friend', 'a3-friend');
    });
    expect(s.npcs.npc_sevro?.tags).toContain(HELM_TAG);
    expect(s.world.factions.fac_sons?.leader).toBe('npc_sevro');
    for (const def of events)
      if (def.act === 3 && !def.id.startsWith('a3.books.'))
        expect(Object.values(eligibleCast(s, def) ?? {}), def.id).not.toContain('npc_sevro');
  });
});
