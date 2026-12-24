import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { castCandidates, castEvent } from '../../../src/sim/events/cast';
import type { CastRole, EventDef } from '../../../src/sim/events/dsl';
import type { GameState, NpcId } from '../../../src/sim/types';
import { gameState } from '../../fixtures/game';

type CastDef = Pick<EventDef, 'id' | 'cast'>;
const def = (cast: Record<string, CastRole> | undefined, id = 'test.event'): CastDef =>
  cast === undefined ? { id } : { id, cast };

/** Does this NPC satisfy every filter of the role, judged against the state directly? */
function satisfies(state: GameState, id: NpcId, role: CastRole): boolean {
  const npc = state.npcs[id];
  if (!npc?.alive) return false;
  if (role.color && !role.color.includes(npc.color)) return false;
  if (role.tags && !role.tags.every((t) => npc.tags.includes(t))) return false;
  if (role.faction !== undefined && npc.faction !== role.faction) return false;
  if (role.sameLocationAsPlayer && npc.location !== state.player?.location) return false;
  if (role.opinion && (npc.opinionOfPlayer < role.opinion[0] || npc.opinionOfPlayer > role.opinion[1])) return false;
  return true;
}

describe('castCandidates', () => {
  const s = gameState();

  it('filters by color (any of)', () => {
    expect(castCandidates(s, { color: ['red'] })).toEqual(['npc_darrow', 'npc_mara', 'npc_tobin']);
  });

  it('filters by tags (has all)', () => {
    expect(castCandidates(s, { tags: ['family'] })).toEqual(['npc_mara', 'npc_tobin']);
    expect(castCandidates(s, { tags: ['family', 'sons-cell'] })).toEqual(['npc_tobin']);
  });

  it('filters by one NPC, who must still pass the other filters', () => {
    expect(castCandidates(s, { npc: 'npc_mara' })).toEqual(['npc_mara']);
    expect(castCandidates(s, { npc: 'npc_mara', tags: ['sons-cell'] })).toEqual([]);
  });

  it('filters by faction', () => {
    expect(castCandidates(s, { faction: 'fac_augustus' })).toEqual(['npc_adrius', 'npc_nero']);
  });

  it('filters by the player’s location', () => {
    expect(castCandidates(s, { sameLocationAsPlayer: true })).toEqual([
      'npc_adrius',
      'npc_darrow',
      'npc_mara',
      'npc_nero',
      'npc_tobin',
    ]);
  });

  it('filters by an inclusive opinion range', () => {
    expect(castCandidates(s, { color: ['red'], opinion: [20, 60] })).toEqual(['npc_mara']);
    expect(castCandidates(s, { color: ['red'], opinion: [-10, 0] })).toEqual(['npc_darrow', 'npc_tobin']);
  });

  it('never offers dead NPCs', () => {
    const dead = gameState((d) => {
      const mara = d.npcs.npc_mara;
      if (mara) mara.alive = false;
    });
    expect(castCandidates(dead, { color: ['red'] })).toEqual(['npc_darrow', 'npc_tobin']);
  });

  it('leaves out NPCs already taken', () => {
    expect(castCandidates(s, { color: ['red'] }, ['npc_mara'])).toEqual(['npc_darrow', 'npc_tobin']);
  });

  it('throws when a role needs the player and there is none', () => {
    const noPlayer = gameState((d) => {
      d.player = null;
    });
    expect(() => castCandidates(noPlayer, { sameLocationAsPlayer: true })).toThrow(/player/);
    expect(() => castCandidates(noPlayer, { opinion: [0, 10] })).toThrow(/player/);
  });
});

describe('castEvent', () => {
  it('returns {} for an event with no cast', () => {
    expect(castEvent(gameState(), def(undefined))).toEqual({});
    expect(castEvent(gameState(), def({}))).toEqual({});
  });

  it('binds a role to an NPC that matches it', () => {
    const s = gameState();
    const cast = castEvent(s, def({ friend: { tags: ['family'], opinion: [50, 100] } }));
    expect(cast).toEqual({ friend: 'npc_mara' });
  });

  it('returns null when a required role has no candidate', () => {
    expect(castEvent(gameState(), def({ friend: { color: ['violet'] } }))).toBeNull();
  });

  it('leaves an optional role with no candidate out of the result', () => {
    const cast = castEvent(
      gameState(),
      def({ friend: { tags: ['family'] }, ghost: { color: ['violet'], optional: true } }),
    );
    expect(cast).not.toBeNull();
    expect(cast).not.toHaveProperty('ghost');
    expect(cast).toHaveProperty('friend');
  });

  it('never casts a dead NPC', () => {
    const s = gameState((d) => {
      for (const id of ['npc_mara', 'npc_tobin'] as const) {
        const n = d.npcs[id];
        if (n) n.alive = false;
      }
    });
    expect(castEvent(s, def({ kin: { tags: ['family'] } }))).toBeNull();
  });

  it('gives each NPC at most one role', () => {
    const s = gameState();
    const cast = castEvent(s, def({ a: { color: ['red'] }, b: { color: ['red'] }, c: { color: ['red'] } }));
    expect(cast).not.toBeNull();
    const ids = Object.values(cast ?? {});
    expect(ids).toHaveLength(3);
    expect(new Set(ids).size).toBe(3);
  });

  it('returns null when two required roles compete for the only NPC', () => {
    expect(castEvent(gameState(), def({ a: { tags: ['sons-cell'] }, b: { tags: ['sons-cell'] } }))).toBeNull();
  });

  it('does not let an earlier role take the only NPC a later role could play', () => {
    // 'a' matches any family member; 'b' only Tobin. Over many seeds, 'a' must always end up with Mara.
    for (let seed = 0; seed < 50; seed++) {
      const s = gameState((d) => {
        d.seed = seed;
      });
      expect(castEvent(s, def({ a: { tags: ['family'] }, b: { tags: ['sons-cell'] } }))).toEqual({
        a: 'npc_mara',
        b: 'npc_tobin',
      });
    }
  });

  it('gives an optional role up rather than starve a required one', () => {
    for (let seed = 0; seed < 50; seed++) {
      const s = gameState((d) => {
        d.seed = seed;
      });
      expect(castEvent(s, def({ a: { tags: ['sons-cell'], optional: true }, b: { tags: ['sons-cell'] } }))).toEqual({
        b: 'npc_tobin',
      });
    }
  });

  it('is deterministic: the same state gives the same cast', () => {
    const roles = def({ x: { color: ['red', 'gold'] }, y: { color: ['red', 'gold'] } });
    for (let seed = 0; seed < 20; seed++) {
      const a = gameState((d) => {
        d.seed = seed;
      });
      const b = gameState((d) => {
        d.seed = seed;
      });
      expect(castEvent(a, roles)).toEqual(castEvent(b, roles));
    }
  });

  it('varies across turns and seeds, and with the event id', () => {
    const roles = { x: { color: ['red', 'gold'] } } satisfies Record<string, CastRole>;
    const seen = new Set<string>();
    for (let turn = 0; turn < 40; turn++) {
      const s = gameState((d) => {
        d.turn = turn;
      });
      seen.add(castEvent(s, def(roles))?.x ?? '');
      seen.add(castEvent(s, def(roles, 'other.event'))?.x ?? '');
    }
    expect(seen.size).toBeGreaterThan(3);
  });

  it('throws when a role needs the player and there is none', () => {
    const s = gameState((d) => {
      d.player = null;
    });
    expect(() => castEvent(s, def({ friend: { sameLocationAsPlayer: true } }))).toThrow(/player/);
  });

  it('every cast it returns satisfies its filters (property)', () => {
    const colors = ['red', 'gold'] as const;
    const roleArb: fc.Arbitrary<CastRole> = fc.record(
      {
        color: fc.subarray([...colors], { minLength: 1 }),
        tags: fc.subarray(['family', 'sons-cell']),
        faction: fc.constantFrom('fac_augustus' as const, 'fac_sons' as const),
        sameLocationAsPlayer: fc.boolean(),
        opinion: fc
          .tuple(fc.integer({ min: -100, max: 100 }), fc.integer({ min: -100, max: 100 }))
          .map(([a, b]): [number, number] => [Math.min(a, b), Math.max(a, b)]),
        optional: fc.boolean(),
      },
      { requiredKeys: [] },
    );
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 2 ** 31 - 1 }),
        fc.integer({ min: 0, max: 200 }),
        fc.dictionary(fc.constantFrom('a', 'b', 'c', 'd'), roleArb, { maxKeys: 4 }),
        fc.subarray(['npc_darrow', 'npc_mara', 'npc_tobin', 'npc_nero', 'npc_adrius'] as NpcId[]),
        (seed, turn, roles, dead) => {
          const s = gameState((d) => {
            d.seed = seed;
            d.turn = turn;
            for (const id of dead) {
              const n = d.npcs[id];
              if (n) n.alive = false;
            }
          });
          const cast = castEvent(s, def(roles));
          if (cast === null) return;
          const ids = Object.values(cast);
          expect(new Set(ids).size).toBe(ids.length);
          for (const [name, role] of Object.entries(roles)) {
            const id = cast[name];
            if (id === undefined) {
              expect(role.optional).toBe(true);
            } else {
              expect(satisfies(s, id, role)).toBe(true);
            }
          }
          for (const name of Object.keys(cast)) expect(roles).toHaveProperty(name);
          expect(castEvent(s, def(roles))).toEqual(cast);
        },
      ),
      { numRuns: 300 },
    );
  });

  it('returns null only when no valid cast exists (property)', () => {
    // Brute force over every assignment of the fixture's NPCs to two roles.
    const roleArb: fc.Arbitrary<CastRole> = fc.record(
      { color: fc.subarray(['red', 'gold'] as const, { minLength: 1 }), tags: fc.subarray(['family', 'sons-cell']) },
      { requiredKeys: [] },
    );
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 1000 }), roleArb, roleArb, (seed, a, b) => {
        const s = gameState((d) => {
          d.seed = seed;
        });
        const pool = Object.keys(s.npcs) as NpcId[];
        const exists = pool.some((x) => pool.some((y) => x !== y && satisfies(s, x, a) && satisfies(s, y, b)));
        expect(castEvent(s, def({ a, b })) !== null).toBe(exists);
      }),
      { numRuns: 200 },
    );
  });
});
