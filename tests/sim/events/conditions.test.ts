// Event conditions (ticket 3.1, ARCHITECTURE.md §8): every Condition kind, every op, and the edge cases (unknown
// entities, unbound optional roles, missing reputation, world-only mode).

import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import type { Condition, EventContext, Op } from '../../../src/sim/events/dsl';
import { ACT_STARTED_FLAG } from '../../../src/sim/constants';
import { evaluateAll, evaluateCondition, findHappened } from '../../../src/sim/events/conditions';
import { militaryOf } from '../../../src/sim/world/helpers';
import type { GameState, LocId } from '../../../src/sim/types';
import { gameState } from '../../fixtures/game';
import { fixtureState } from '../../fixtures/world';

const ctx: EventContext = { event: 'test.card', cast: { friend: 'npc_mara', rival: 'npc_tobin' } };
const s = gameState();
const ev = (c: Condition, state: GameState = s, context: EventContext = ctx): boolean =>
  evaluateCondition(state, c, context);

describe('ops', () => {
  const cases: [Op, number, boolean][] = [
    ['<', 6, true],
    ['<', 5, false],
    ['<=', 5, true],
    ['<=', 4, false],
    ['>', 4, true],
    ['>', 5, false],
    ['>=', 5, true],
    ['>=', 6, false],
    ['==', 5, true],
    ['==', 4, false],
    ['!=', 4, true],
    ['!=', 5, false],
  ];
  it.each(cases)('might (5) %s %d is %s', (op, v, expected) => {
    expect(ev({ k: 'stat', stat: 'might', op, v })).toBe(expected);
  });
});

describe('stat and player', () => {
  it('reads the player stats', () => {
    expect(ev({ k: 'stat', stat: 'cunning', op: '==', v: s.player?.stats.cunning ?? -1 })).toBe(true);
    expect(ev({ k: 'stat', stat: 'lore', op: '>', v: s.player?.stats.lore ?? 0 })).toBe(false);
  });

  it('reads the player meters', () => {
    const p = s.player;
    expect(ev({ k: 'player', field: 'health', op: '==', v: p?.health ?? -1 })).toBe(true);
    expect(ev({ k: 'player', field: 'morale', op: '>=', v: (p?.morale ?? 0) + 1 })).toBe(false);
    expect(ev({ k: 'player', field: 'exposure', op: '<', v: 1 })).toBe(true);
  });
});

describe('flag', () => {
  const flagged = gameState((d) => {
    d.flags = { 'a1.beat2': true, count: 3, mood: 'grim' };
  });

  it('with no op means "is set"', () => {
    expect(ev({ k: 'flag', flag: 'a1.beat2' }, flagged)).toBe(true);
    expect(ev({ k: 'flag', flag: 'count' }, flagged)).toBe(true);
    expect(ev({ k: 'flag', flag: 'a1.beat9' }, flagged)).toBe(false);
  });

  it('compares numbers, strings and booleans', () => {
    expect(ev({ k: 'flag', flag: 'count', op: '>=', v: 3 }, flagged)).toBe(true);
    expect(ev({ k: 'flag', flag: 'count', op: '<', v: 3 }, flagged)).toBe(false);
    expect(ev({ k: 'flag', flag: 'mood', op: '==', v: 'grim' }, flagged)).toBe(true);
    expect(ev({ k: 'flag', flag: 'mood', op: '!=', v: 'grim' }, flagged)).toBe(false);
    expect(ev({ k: 'flag', flag: 'a1.beat2', op: '==', v: true }, flagged)).toBe(true);
    expect(ev({ k: 'flag', flag: 'a1.beat2', op: '!=', v: false }, flagged)).toBe(true);
  });

  it('ordering ops on non-numbers are false', () => {
    expect(ev({ k: 'flag', flag: 'mood', op: '>', v: 'a' }, flagged)).toBe(false);
    expect(ev({ k: 'flag', flag: 'a1.beat2', op: '>=', v: false }, flagged)).toBe(false);
    expect(ev({ k: 'flag', flag: 'count', op: '<', v: 'z' }, flagged)).toBe(false);
  });

  it('an unset flag compared with an op is false, except !=', () => {
    expect(ev({ k: 'flag', flag: 'nope', op: '==', v: 0 }, flagged)).toBe(false);
    expect(ev({ k: 'flag', flag: 'nope', op: '<', v: 10 }, flagged)).toBe(false);
    expect(ev({ k: 'flag', flag: 'nope', op: '!=', v: 1 }, flagged)).toBe(true);
  });
});

describe('loc', () => {
  const lykos = s.world.locations.loc_lykos;

  it('reads unrest, oppression and garrison of a named location', () => {
    expect(ev({ k: 'loc', loc: 'loc_lykos', field: 'unrest', op: '==', v: lykos?.unrest ?? -1 })).toBe(true);
    expect(ev({ k: 'loc', loc: 'loc_lykos', field: 'oppression', op: '>', v: lykos?.oppression ?? 0 })).toBe(false);
    expect(
      ev({ k: 'loc', loc: 'loc_luna', field: 'garrison', op: '==', v: s.world.locations.loc_luna?.garrison ?? -1 }),
    ).toBe(true);
  });

  it("'here' is the player's location", () => {
    const moved = gameState((d) => {
      if (d.player) d.player.location = 'loc_luna';
    });
    const luna = moved.world.locations.loc_luna;
    expect(ev({ k: 'loc', loc: 'here', field: 'unrest', op: '==', v: lykos?.unrest ?? -1 })).toBe(true);
    expect(ev({ k: 'loc', loc: 'here', field: 'garrison', op: '==', v: luna?.garrison ?? -1 }, moved)).toBe(true);
  });

  it('an unknown location is false', () => {
    expect(ev({ k: 'loc', loc: 'loc_nowhere' as LocId, field: 'unrest', op: '>=', v: 0 })).toBe(false);
    expect(ev({ k: 'loc', loc: 'loc_nowhere' as LocId, field: 'unrest', op: '!=', v: 5 })).toBe(false);
  });
});

describe('faction', () => {
  const aug = s.world.factions.fac_augustus;

  it('reads power and wealth', () => {
    expect(ev({ k: 'faction', fac: 'fac_augustus', field: 'power', op: '==', v: aug?.power ?? -1 })).toBe(true);
    expect(ev({ k: 'faction', fac: 'fac_augustus', field: 'wealth', op: '<', v: aug?.wealth ?? 0 })).toBe(false);
  });

  it('military is reserve plus garrisons (militaryOf)', () => {
    const total = militaryOf(s.world, 'fac_augustus');
    expect(total).toBeGreaterThan(aug?.reserve ?? 0);
    expect(ev({ k: 'faction', fac: 'fac_augustus', field: 'military', op: '==', v: total })).toBe(true);
    expect(ev({ k: 'faction', fac: 'fac_augustus', field: 'military', op: '==', v: aug?.reserve ?? -1 })).toBe(false);
  });

  it('alive compares booleans with == and !=', () => {
    const fallen = gameState((d) => {
      const f = d.world.factions.fac_bellona;
      if (f) f.alive = false;
    });
    expect(ev({ k: 'faction', fac: 'fac_bellona', field: 'alive', op: '==', v: true })).toBe(true);
    expect(ev({ k: 'faction', fac: 'fac_bellona', field: 'alive', op: '==', v: true }, fallen)).toBe(false);
    expect(ev({ k: 'faction', fac: 'fac_bellona', field: 'alive', op: '!=', v: true }, fallen)).toBe(true);
    expect(ev({ k: 'faction', fac: 'fac_bellona', field: 'alive', op: '>', v: false })).toBe(false);
  });

  it('an unknown faction is false', () => {
    expect(ev({ k: 'faction', fac: 'fac_nobody', field: 'alive', op: '!=', v: true })).toBe(false);
    expect(ev({ k: 'faction', fac: 'fac_nobody', field: 'power', op: '>=', v: 0 })).toBe(false);
  });
});

describe('rep', () => {
  it('reads the reputation, a missing entry counting as 0', () => {
    expect(ev({ k: 'rep', fac: 'fac_sons', op: '==', v: s.player?.reputation.fac_sons ?? -1 })).toBe(true);
    expect(ev({ k: 'rep', fac: 'fac_augustus', op: '==', v: 0 })).toBe(true);
    expect(ev({ k: 'rep', fac: 'fac_augustus', op: '<', v: 0 })).toBe(false);
  });
});

describe('world', () => {
  const war = gameState((d) => {
    d.world.conflicts.push({
      id: 'cfl_0001',
      kind: 'war',
      attacker: 'fac_bellona',
      defender: 'fac_augustus',
      target: 'loc_olympia',
      startedTurn: 0,
      defenderLossStreak: 0,
      origin: 'we_00001',
    });
  });
  const revoltAt = (target: LocId): GameState =>
    gameState((d) => {
      d.world.conflicts.push({
        id: 'cfl_0002',
        kind: 'revolt',
        attacker: 'fac_sons',
        defender: 'fac_augustus',
        target,
        startedTurn: 0,
        defenderLossStreak: 0,
        origin: 'we_00002',
      });
    });

  it('atWar: any war conflict exists', () => {
    expect(ev({ k: 'world', field: 'atWar', v: true })).toBe(false);
    expect(ev({ k: 'world', field: 'atWar', v: false })).toBe(true);
    expect(ev({ k: 'world', field: 'atWar', v: true }, war)).toBe(true);
    expect(ev({ k: 'world', field: 'atWar', v: true }, revoltAt('loc_lykos'))).toBe(false);
  });

  it("revoltActive: a revolt targets the player's location", () => {
    expect(ev({ k: 'world', field: 'revoltActive', v: true }, revoltAt('loc_lykos'))).toBe(true);
    expect(ev({ k: 'world', field: 'revoltActive', v: true }, revoltAt('loc_phobos'))).toBe(false);
    expect(ev({ k: 'world', field: 'revoltActive', v: false }, revoltAt('loc_phobos'))).toBe(true);
  });

  it('quotaShortfall: last season fell short', () => {
    const short = gameState((d) => {
      d.world.ledger.shortfall = 12;
    });
    expect(ev({ k: 'world', field: 'quotaShortfall', v: true })).toBe(false);
    expect(ev({ k: 'world', field: 'quotaShortfall', v: true }, short)).toBe(true);
    expect(ev({ k: 'world', field: 'quotaShortfall', v: false }, short)).toBe(false);
  });

  it('lieRevealed: the Sons have broadcast the truth about the surface', () => {
    const revealed = gameState((d) => {
      d.world.lieRevealed = true;
    });
    expect(ev({ k: 'world', field: 'lieRevealed', v: true })).toBe(false);
    expect(ev({ k: 'world', field: 'lieRevealed', v: false })).toBe(true);
    expect(ev({ k: 'world', field: 'lieRevealed', v: true }, revealed)).toBe(true);
  });

  it('lieRevealed needs no player', () => {
    expect(ev({ k: 'world', field: 'lieRevealed', v: false }, fixtureState())).toBe(true);
  });
});

describe('turn', () => {
  it('compares the season number', () => {
    const later = gameState((d) => {
      d.turn = 7;
    });
    expect(ev({ k: 'turn', op: '>=', v: 6 })).toBe(false);
    expect(ev({ k: 'turn', op: '>=', v: 6 }, later)).toBe(true);
  });
});

describe('actTurn', () => {
  it('counts seasons since the act began, from the flag setAct records', () => {
    const intoAct2 = gameState((d) => {
      d.turn = 13;
      d.act = 2;
      d.flags[ACT_STARTED_FLAG] = 10;
    });
    expect(ev({ k: 'actTurn', op: '==', v: 3 }, intoAct2)).toBe(true);
    expect(ev({ k: 'actTurn', op: '>=', v: 4 }, intoAct2)).toBe(false);
  });

  it('counts from turn 0 when no act has been set (Act 1, or a save from before the flag)', () => {
    const later = gameState((d) => {
      d.turn = 5;
    });
    expect(ev({ k: 'actTurn', op: '==', v: 5 }, later)).toBe(true);
  });
});

describe('cast', () => {
  it("reads the bound NPC's opinion of the player", () => {
    expect(ev({ k: 'cast', role: 'friend', field: 'opinion', op: '>=', v: 50 })).toBe(true);
    expect(ev({ k: 'cast', role: 'rival', field: 'opinion', op: '<', v: 0 })).toBe(true);
  });

  it('reads alive and knowsSecret', () => {
    const changed = gameState((d) => {
      const m = d.npcs.npc_mara;
      if (m) {
        m.alive = false;
        m.knowsSecret = true;
      }
    });
    expect(ev({ k: 'cast', role: 'friend', field: 'alive', op: '==', v: true })).toBe(true);
    expect(ev({ k: 'cast', role: 'friend', field: 'alive', op: '==', v: true }, changed)).toBe(false);
    expect(ev({ k: 'cast', role: 'friend', field: 'knowsSecret', op: '==', v: false })).toBe(true);
    expect(ev({ k: 'cast', role: 'friend', field: 'knowsSecret', op: '==', v: true }, changed)).toBe(true);
  });

  it('an unbound role is false, whatever the op', () => {
    expect(ev({ k: 'cast', role: 'mentor', field: 'alive', op: '==', v: true })).toBe(false);
    expect(ev({ k: 'cast', role: 'mentor', field: 'alive', op: '!=', v: true })).toBe(false);
    expect(ev({ k: 'cast', role: 'mentor', field: 'opinion', op: '>=', v: -100 })).toBe(false);
  });
});

describe('all / any / not', () => {
  const yes: Condition = { k: 'turn', op: '==', v: 0 };
  const no: Condition = { k: 'turn', op: '==', v: 1 };

  it('all needs every one; any needs one; not inverts', () => {
    expect(ev({ k: 'all', of: [yes, yes] })).toBe(true);
    expect(ev({ k: 'all', of: [yes, no] })).toBe(false);
    expect(ev({ k: 'any', of: [no, yes] })).toBe(true);
    expect(ev({ k: 'any', of: [no, no] })).toBe(false);
    expect(ev({ k: 'not', c: no })).toBe(true);
    expect(ev({ k: 'not', c: yes })).toBe(false);
  });

  it('empty all is true, empty any is false', () => {
    expect(ev({ k: 'all', of: [] })).toBe(true);
    expect(ev({ k: 'any', of: [] })).toBe(false);
  });

  it('nests', () => {
    expect(ev({ k: 'not', c: { k: 'any', of: [no, { k: 'all', of: [yes, no] }] } })).toBe(true);
  });
});

describe('evaluateAll', () => {
  it('is true for no conditions', () => {
    expect(evaluateAll(s, undefined, ctx)).toBe(true);
    expect(evaluateAll(s, [], ctx)).toBe(true);
  });

  it('needs every condition', () => {
    expect(
      evaluateAll(
        s,
        [
          { k: 'turn', op: '==', v: 0 },
          { k: 'stat', stat: 'might', op: '>=', v: 5 },
        ],
        ctx,
      ),
    ).toBe(true);
    expect(
      evaluateAll(
        s,
        [
          { k: 'turn', op: '==', v: 0 },
          { k: 'stat', stat: 'might', op: '>', v: 5 },
        ],
        ctx,
      ),
    ).toBe(false);
  });
});

describe('world-only mode (no player)', () => {
  const worldOnly = fixtureState();

  it.each<[string, Condition]>([
    ['stat', { k: 'stat', stat: 'might', op: '>', v: 0 }],
    ['player', { k: 'player', field: 'health', op: '>', v: 0 }],
    ['rep', { k: 'rep', fac: 'fac_sons', op: '>', v: 0 }],
    ['here', { k: 'loc', loc: 'here', field: 'unrest', op: '>', v: 0 }],
    ['revoltActive', { k: 'world', field: 'revoltActive', v: true }],
  ])('%s throws a clear error', (_name, c) => {
    expect(() => ev(c, worldOnly)).toThrow(/no player/);
  });

  it('player-free kinds still work', () => {
    expect(ev({ k: 'turn', op: '==', v: 0 }, worldOnly)).toBe(true);
    expect(ev({ k: 'loc', loc: 'loc_lykos', field: 'garrison', op: '>', v: 0 }, worldOnly)).toBe(true);
  });
});

describe('happened', () => {
  // The fixture is at turn 0; put the world at turn 5 with a revolt at Lykos last season and a war at Olympia earlier.
  const at = gameState((d) => {
    d.turn = 5;
    const base = { scope: 'world' as const, text: '', causes: [], deltas: [], tags: [] };
    d.chronicle.push(
      { ...base, id: 'we_00001', turn: 1, type: 'war_declared', refs: ['fac_augustus', 'fac_bellona', 'loc_olympia'] },
      { ...base, id: 'we_00002', turn: 4, type: 'revolt', refs: ['fac_sons', 'fac_augustus', 'loc_lykos'] },
    );
  });
  const ago = (turn: number) => at.turn - turn;

  it('finds an event of the type from last season by default, and not an older one', () => {
    expect(ev({ k: 'happened', type: 'revolt' }, at)).toBe(true);
    expect(ev({ k: 'happened', type: 'war_declared' }, at)).toBe(false);
    expect(ev({ k: 'happened', type: 'battle' }, at)).toBe(false);
  });

  it('looks back `within` seasons', () => {
    expect(ev({ k: 'happened', type: 'war_declared', within: ago(1) }, at)).toBe(true);
    expect(ev({ k: 'happened', type: 'war_declared', within: ago(1) - 1 }, at)).toBe(false);
  });

  it('can require the event to involve somebody, or to carry a tag', () => {
    const tagged = produce(at, (d) => {
      d.chronicle.at(-1)?.refs.push('npc_nero');
      d.chronicle.at(-1)?.tags.push('canon:x');
    });
    expect(ev({ k: 'happened', type: 'revolt', who: 'npc_nero', tag: 'canon:x' }, tagged)).toBe(true);
    expect(ev({ k: 'happened', type: 'revolt', who: 'npc_adrius' }, tagged)).toBe(false);
    expect(ev({ k: 'happened', type: 'revolt', tag: 'canon:y' }, tagged)).toBe(false);
  });

  it('can require the event to involve a place, or the player’s place', () => {
    expect(ev({ k: 'happened', type: 'revolt', at: 'here' }, at)).toBe(true);
    expect(ev({ k: 'happened', type: 'revolt', at: 'loc_olympia' }, at)).toBe(false);
    expect(ev({ k: 'happened', type: 'war_declared', at: 'loc_olympia', within: 10 }, at)).toBe(true);
  });

  it('names the event that matched, latest first, so a card can cite it as a cause', () => {
    expect(findHappened(at, { k: 'happened', type: 'revolt' })).toBe('we_00002');
    expect(findHappened(at, { k: 'happened', type: 'battle' })).toBeNull();
  });
});
