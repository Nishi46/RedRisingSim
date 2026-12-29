// Event effects (ticket 3.1, ARCHITECTURE.md §8): every Effect kind, the clamps, rolls (odds, determinism, pass rate),
// the chronicle entries that put the player into world causality, and a killed leader handed on to succession.

import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import {
  ACT_STARTED_FLAG,
  LOC_METER_MAX,
  LOC_METER_MIN,
  ODDS_LIKELY_MIN,
  ODDS_RISKY_MIN,
  OPINION_MAX,
  OPINION_MIN,
  PLAYER_METER_MAX,
  PLAYER_METER_MIN,
  REPUTATION_MAX,
  REPUTATION_MIN,
  ROLL_DIE_SIDES,
  STAT_MAX,
  STAT_MIN,
} from '../../../src/sim/constants';
import type { Effect, EventContext } from '../../../src/sim/events/dsl';
import { actStartedFlag } from '../../../src/sim/constants';
import { applyEffects, newResolution, oddsWord, rollChance, type Resolution } from '../../../src/sim/events/effects';
import type { GameState, LocId, Player, WorldEvent } from '../../../src/sim/types';
import { worldTick } from '../../../src/sim/world/tick';
import { gameState } from '../../fixtures/game';
import { fixtureState } from '../../fixtures/world';

const ctx: EventContext = { event: 'test.card', cast: { friend: 'npc_mara', rival: 'npc_tobin', lord: 'npc_nero' } };

function run(
  state: GameState,
  effects: readonly Effect[],
  context: EventContext = ctx,
): { next: GameState; out: Resolution; events: WorldEvent[] } {
  const out = newResolution();
  const next = produce(state, (d) => {
    applyEffects(d, effects, context, out);
  });
  return { next, out, events: next.chronicle.slice(state.chronicle.length) };
}

const s = gameState();
const player = (state: GameState): Player => {
  if (!state.player) throw new Error('no player in test state');
  return state.player;
};

describe('newResolution', () => {
  it('starts empty', () => {
    expect(newResolution()).toEqual({ texts: [], chain: null, end: null, settled: false });
  });
});

describe('stat', () => {
  it('adds to a stat', () => {
    const { next } = run(s, [{ k: 'stat', stat: 'cunning', d: 2 }]);
    expect(player(next).stats.cunning).toBe(player(s).stats.cunning + 2);
  });

  it('clamps to STAT_MIN..STAT_MAX', () => {
    expect(player(run(s, [{ k: 'stat', stat: 'might', d: 99 }]).next).stats.might).toBe(STAT_MAX);
    expect(player(run(s, [{ k: 'stat', stat: 'might', d: -99 }]).next).stats.might).toBe(STAT_MIN);
  });
});

describe('player', () => {
  it('adds to a meter', () => {
    const { next } = run(s, [
      { k: 'player', field: 'health', d: -15 },
      { k: 'player', field: 'exposure', d: 10 },
    ]);
    expect(player(next).health).toBe(player(s).health - 15);
    expect(player(next).exposure).toBe(player(s).exposure + 10);
  });

  it('clamps to PLAYER_METER_MIN..PLAYER_METER_MAX', () => {
    expect(player(run(s, [{ k: 'player', field: 'morale', d: 500 }]).next).morale).toBe(PLAYER_METER_MAX);
    expect(player(run(s, [{ k: 'player', field: 'health', d: -500 }]).next).health).toBe(PLAYER_METER_MIN);
  });
});

describe('flag', () => {
  it('sets and overwrites story flags', () => {
    const { next } = run(s, [
      { k: 'flag', flag: 'a1.beat2', v: true },
      { k: 'flag', flag: 'count', v: 1 },
      { k: 'flag', flag: 'count', v: 2 },
      { k: 'flag', flag: 'mood', v: 'grim' },
    ]);
    expect(next.flags).toEqual({ 'a1.beat2': true, count: 2, mood: 'grim' });
  });
});

describe('loc', () => {
  const before = s.world.locations.loc_lykos;

  it('changes a location field and records it as a player story event', () => {
    const { next, events } = run(s, [{ k: 'loc', loc: 'loc_lykos', field: 'unrest', d: 10 }]);
    const from = before?.unrest ?? 0;
    expect(next.world.locations.loc_lykos?.unrest).toBe(from + 10);
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      type: 'story',
      scope: 'player',
      text: 'Unrest rose at Lykos.',
      refs: ['loc_lykos'],
      deltas: [{ entity: 'loc_lykos', field: 'unrest', from, to: from + 10 }],
    });
    expect(next.causeIndex.loc_lykos?.story?.id).toBe(events[0]?.id);
  });

  it("'here' is the player's location; a fall reads as fell", () => {
    const { next, events } = run(s, [{ k: 'loc', loc: 'here', field: 'oppression', d: -5 }]);
    expect(next.world.locations.loc_lykos?.oppression).toBe((before?.oppression ?? 0) - 5);
    expect(events[0]?.text).toBe('Oppression fell at Lykos.');
  });

  it('changes resentment too', () => {
    const { next, events } = run(s, [{ k: 'loc', loc: 'loc_lykos', field: 'resentment', d: 3 }]);
    expect(next.world.locations.loc_lykos?.resentment).toBe((before?.resentment ?? 0) + 3);
    expect(events[0]?.text).toBe('Resentment rose at Lykos.');
  });

  it('clamps to LOC_METER_MIN..LOC_METER_MAX', () => {
    expect(
      run(s, [{ k: 'loc', loc: 'loc_lykos', field: 'unrest', d: 500 }]).next.world.locations.loc_lykos?.unrest,
    ).toBe(LOC_METER_MAX);
    expect(
      run(s, [{ k: 'loc', loc: 'loc_lykos', field: 'unrest', d: -500 }]).next.world.locations.loc_lykos?.unrest,
    ).toBe(LOC_METER_MIN);
  });

  it('records nothing when the clamp leaves the value unchanged', () => {
    const maxed = gameState((d) => {
      const l = d.world.locations.loc_lykos;
      if (l) l.unrest = LOC_METER_MAX;
    });
    expect(run(maxed, [{ k: 'loc', loc: 'loc_lykos', field: 'unrest', d: 5 }]).events).toHaveLength(0);
  });

  it('an unknown location is a content error', () => {
    expect(() => run(s, [{ k: 'loc', loc: 'loc_nowhere' as LocId, field: 'unrest', d: 1 }])).toThrow(/loc_nowhere/);
  });
});

describe('rep', () => {
  it('adds to reputation, a missing entry counting as 0', () => {
    const { next } = run(s, [
      { k: 'rep', fac: 'fac_sons', d: 5 },
      { k: 'rep', fac: 'fac_augustus', d: -7 },
    ]);
    expect(player(next).reputation.fac_sons).toBe((player(s).reputation.fac_sons ?? 0) + 5);
    expect(player(next).reputation.fac_augustus).toBe(-7);
  });

  it('clamps to REPUTATION_MIN..REPUTATION_MAX', () => {
    expect(player(run(s, [{ k: 'rep', fac: 'fac_sons', d: 999 }]).next).reputation.fac_sons).toBe(REPUTATION_MAX);
    expect(player(run(s, [{ k: 'rep', fac: 'fac_bellona', d: -999 }]).next).reputation.fac_bellona).toBe(
      REPUTATION_MIN,
    );
  });

  it('an unknown faction is a content error', () => {
    expect(() => run(s, [{ k: 'rep', fac: 'fac_nobody', d: 1 }])).toThrow(/fac_nobody/);
  });
});

describe('cast effects', () => {
  const unbound: EventContext = { event: 'test.card', cast: {} };

  it("opinion changes the bound NPC's opinion of the player, clamped", () => {
    const mara = s.npcs.npc_mara?.opinionOfPlayer ?? 0;
    expect(run(s, [{ k: 'opinion', role: 'friend', d: 5 }]).next.npcs.npc_mara?.opinionOfPlayer).toBe(mara + 5);
    expect(run(s, [{ k: 'opinion', role: 'friend', d: 999 }]).next.npcs.npc_mara?.opinionOfPlayer).toBe(OPINION_MAX);
    expect(run(s, [{ k: 'opinion', role: 'rival', d: -999 }]).next.npcs.npc_tobin?.opinionOfPlayer).toBe(OPINION_MIN);
  });

  it('npcTag adds a tag once', () => {
    const { next } = run(s, [
      { k: 'npcTag', role: 'friend', tag: 'owes-you' },
      { k: 'npcTag', role: 'friend', tag: 'owes-you' },
      { k: 'npcTag', role: 'friend', tag: 'family' },
    ]);
    expect(next.npcs.npc_mara?.tags).toEqual(['family', 'owes-you']);
  });

  it('reveal teaches the NPC the secret', () => {
    expect(run(s, [{ k: 'reveal', role: 'rival' }]).next.npcs.npc_tobin?.knowsSecret).toBe(true);
  });

  it('an unbound optional role makes each a no-op', () => {
    const { next, events } = run(
      s,
      [
        { k: 'opinion', role: 'friend', d: 5 },
        { k: 'npcTag', role: 'friend', tag: 'x' },
        { k: 'reveal', role: 'friend' },
        { k: 'kill', role: 'friend', cause: 'fell' },
      ],
      unbound,
    );
    expect(next).toBe(s);
    expect(events).toHaveLength(0);
  });
});

describe('kill', () => {
  it('kills the NPC and records an npc_death in the player story', () => {
    const { next, events } = run(s, [{ k: 'kill', role: 'friend', cause: 'was crushed in the cave-in' }]);
    expect(next.npcs.npc_mara?.alive).toBe(false);
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      type: 'npc_death',
      scope: 'player',
      text: 'Mara was crushed in the cave-in.',
      refs: ['npc_mara', 'loc_lykos'],
      deltas: [{ entity: 'npc_mara', field: 'alive', from: 1, to: 0 }],
    });
  });

  it("refs the NPC's faction and names a leader's role", () => {
    const { events } = run(s, [{ k: 'kill', role: 'lord', cause: 'was poisoned at the feast.' }]);
    expect(events[0]?.refs).toEqual(['npc_nero', 'loc_lykos', 'fac_augustus']);
    expect(events[0]?.text).toBe('Nero au Augustus, head of House Augustus, was poisoned at the feast.');
  });

  it('is a no-op on the dead', () => {
    const dead = gameState((d) => {
      const m = d.npcs.npc_mara;
      if (m) m.alive = false;
    });
    expect(run(dead, [{ k: 'kill', role: 'friend', cause: 'died' }]).events).toHaveLength(0);
  });

  it('a killed house leader is succeeded at the next world tick, the death named as its cause', () => {
    const { next, events } = run(s, [{ k: 'kill', role: 'lord', cause: 'was knifed in the mines' }]);
    const after = worldTick(next);
    const fac = after.world.factions.fac_augustus;
    expect(fac?.alive).toBe(true);
    expect(fac?.leader).toBe('npc_adrius');
    const succession = after.chronicle.find((e) => e.type === 'succession' && e.refs.includes('fac_augustus'));
    expect(succession?.causes).toContain(events[0]?.id);
  });

  it('a killed leader with no heir leaves a state the next ticks can run', () => {
    const noHeir: EventContext = { event: 'test.card', cast: { lord: 'npc_tiberius', sons: 'npc_fitchner' } };
    const killed = run(
      s,
      [
        { k: 'kill', role: 'lord', cause: 'fell in a duel' },
        { k: 'kill', role: 'sons', cause: 'was taken by the Grays' },
      ],
      noHeir,
    ).next;
    let w = killed;
    for (let i = 0; i < 8; i++) w = worldTick(w);
    expect(w.world.factions.fac_bellona?.alive).toBe(false);
    expect(w.world.factions.fac_sons?.alive).toBe(true);
    expect(w.chronicle.some((e) => e.type === 'house_fall' && e.refs.includes('fac_bellona'))).toBe(true);
  });
});

describe('move and carve', () => {
  it('move sets the player location', () => {
    expect(player(run(s, [{ k: 'move', to: 'loc_luna' }]).next).location).toBe('loc_luna');
  });

  it('move remembers the place left, frozen as it was, with the season and its He-3 ledger', () => {
    const from = player(s).location;
    const before = s.world.locations[from];
    const { next } = run(s, [{ k: 'move', to: 'loc_luna' }]);
    expect(player(next).left).toEqual([{ turn: s.turn, place: before, ledger: s.world.ledger }]);
  });

  it('moving back to a remembered place forgets it; leaving again refreshes it', () => {
    const from = player(s).location;
    const there = run(s, [{ k: 'move', to: 'loc_luna' }]).next;
    const back = run(there, [{ k: 'move', to: from }]).next;
    expect(player(back).left?.map((l) => l.place.id)).toEqual(['loc_luna']);
    const away = run(back, [{ k: 'move', to: 'loc_luna' }]).next;
    expect(player(away).left?.map((l) => l.place.id)).toEqual([from]);
  });

  it('a move to where the player already is remembers nothing', () => {
    expect(player(run(s, [{ k: 'move', to: player(s).location }]).next).left ?? []).toEqual([]);
  });

  it('carve sets the presented Color', () => {
    const { next } = run(s, [{ k: 'carve', presentAs: 'gold' }]);
    expect(player(next).presentedColor).toBe('gold');
    expect(player(next).trueColor).toBe('red');
  });

  it('move to an unknown location is a content error', () => {
    expect(() => run(s, [{ k: 'move', to: 'loc_nowhere' }])).toThrow(/loc_nowhere/);
  });
});

describe('chain, setAct, end', () => {
  it('chain records the next card; the last one wins', () => {
    expect(run(s, [{ k: 'chain', event: 'a1.next' }]).out.chain).toBe('a1.next');
    expect(
      run(s, [
        { k: 'chain', event: 'a1.first' },
        { k: 'chain', event: 'a1.second' },
      ]).out.chain,
    ).toBe('a1.second');
  });

  it('setAct also records each act start under its own flag, so a later act does not overwrite it (6.5)', () => {
    const at12 = produce(s, (d) => {
      d.turn = 12;
    });
    const in2 = run(at12, [{ k: 'setAct', act: 2 }]).next;
    const at25 = produce(in2, (d) => {
      d.turn = 25;
    });
    const in3 = run(at25, [{ k: 'setAct', act: 3 }]).next;
    expect(in3.flags[actStartedFlag(2)]).toBe(12);
    expect(in3.flags[actStartedFlag(3)]).toBe(25);
    expect(in3.flags[ACT_STARTED_FLAG]).toBe(25);
  });

  it('setAct sets the act', () => {
    expect(run(s, [{ k: 'setAct', act: 2 }]).next.act).toBe(2);
  });

  it('setAct records the turn the act began; setting the same act again keeps it', () => {
    const at12 = produce(s, (d) => {
      d.turn = 12;
    });
    const next = run(at12, [{ k: 'setAct', act: 2 }]).next;
    expect(next.flags[ACT_STARTED_FLAG]).toBe(12);
    const again = run(
      produce(next, (d) => {
        d.turn = 15;
      }),
      [{ k: 'setAct', act: 2 }],
    ).next;
    expect(again.flags[ACT_STARTED_FLAG]).toBe(12);
  });

  it('end sets the status and records the ending', () => {
    const { next, out } = run(s, [{ k: 'end', status: 'dead', text: 'The mine takes you.' }]);
    expect(next.status).toBe('dead');
    expect(out.end).toEqual({ status: 'dead', text: 'The mine takes you.' });
  });

  it('end can be a quiet life, which is not a defeat', () => {
    const { next, out } = run(s, [{ k: 'end', status: 'quiet', text: 'You go back down into the dark.' }]);
    expect(next.status).toBe('quiet');
    expect(out.end?.status).toBe('quiet');
  });
});

describe('chronicle', () => {
  it('records a story line, player scope by default, its text rendered with the cast', () => {
    const { events } = run(s, [{ k: 'chronicle', text: '{friend.name} sang the forbidden song.' }]);
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ type: 'story', scope: 'player', text: 'Mara sang the forbidden song.' });
    expect(events[0]?.refs).toEqual(['npc_mara', 'npc_nero', 'npc_tobin']);
  });

  it("cites the card's causes, as every chronicle line the card writes does", () => {
    const caused: EventContext = { ...ctx, causes: ['we_00042'] };
    const out = newResolution();
    const next = produce(s, (d) => {
      applyEffects(
        d,
        [
          { k: 'chronicle', text: 'The bells rang.' },
          { k: 'loc', loc: 'here', field: 'unrest', d: 5 },
          { k: 'kill', role: 'rival', cause: 'fell' },
        ],
        caused,
        out,
      );
    });
    const added = next.chronicle.slice(s.chronicle.length);
    expect(added).toHaveLength(3);
    for (const e of added) expect(e.causes).toEqual(['we_00042']);
  });

  it('can be world scope', () => {
    expect(run(s, [{ k: 'chronicle', text: 'The bells rang.', scope: 'world' }]).events[0]?.scope).toBe('world');
  });
});

describe('rollChance and oddsWord', () => {
  it('is the share of die faces that reach the dc', () => {
    expect(rollChance(5, 11)).toBeCloseTo(5 / ROLL_DIE_SIDES);
    expect(rollChance(5, 6)).toBe(1);
    expect(rollChance(5, 5 + ROLL_DIE_SIDES)).toBeCloseTo(1 / ROLL_DIE_SIDES);
    expect(rollChance(5, 6 + ROLL_DIE_SIDES)).toBe(0);
    expect(rollChance(1, -3)).toBe(1);
  });

  it('names the odds by the thresholds', () => {
    for (let dc = 0; dc <= 22; dc++) {
      const p = rollChance(4, dc);
      const expected = p >= ODDS_LIKELY_MIN ? 'likely' : p >= ODDS_RISKY_MIN ? 'risky' : 'desperate';
      expect(oddsWord(4, dc)).toBe(expected);
    }
    expect(oddsWord(10, 8)).toBe('likely');
    expect(oddsWord(1, 16)).toBe('desperate');
  });
});

describe('roll', () => {
  const roll = (stat: 'might' | 'lore', dc: number): Effect => ({
    k: 'roll',
    stat,
    dc,
    pass: [{ k: 'flag', flag: 'passed', v: true }],
    fail: [{ k: 'flag', flag: 'failed', v: true }],
    passText: 'You hold.',
    failText: 'You slip.',
  });

  it('a sure roll applies pass effects and pushes passText', () => {
    const { next, out } = run(s, [roll('might', 1)]);
    expect(next.flags).toEqual({ passed: true });
    expect(out.texts).toEqual(['You hold.']);
  });

  it('a hopeless roll applies fail effects and pushes failText', () => {
    const { next, out } = run(s, [roll('lore', player(s).stats.lore + ROLL_DIE_SIDES + 1)]);
    expect(next.flags).toEqual({ failed: true });
    expect(out.texts).toEqual(['You slip.']);
  });

  it('pushes no text when none is given, and nests', () => {
    const nested: Effect = {
      k: 'roll',
      stat: 'might',
      dc: 1,
      pass: [{ k: 'roll', stat: 'might', dc: 1, pass: [{ k: 'chain', event: 'deep' }], fail: [] }],
      fail: [],
    };
    const { out } = run(s, [nested]);
    expect(out.texts).toEqual([]);
    expect(out.chain).toBe('deep');
  });

  it('is deterministic: the same state gives the same outcome', () => {
    const fair = roll('might', 11);
    for (let t = 0; t < 10; t++) {
      const st = gameState((d) => {
        d.turn = t;
      });
      expect(run(st, [fair]).next.flags).toEqual(run(st, [fair]).next.flags);
    }
  });

  it('a different turn can give a different outcome', () => {
    const fair = roll('might', 11);
    const outcomes = new Set<string>();
    for (let t = 0; t < 20; t++) {
      const st = gameState((d) => {
        d.turn = t;
      });
      outcomes.add(JSON.stringify(run(st, [fair]).next.flags));
    }
    expect(outcomes.size).toBe(2);
  });

  it('two rolls in one card roll different dice', () => {
    const count = (p: string): Effect => ({
      k: 'roll',
      stat: 'might',
      dc: 11,
      pass: [{ k: 'flag', flag: p, v: true }],
      fail: [],
    });
    let differ = 0;
    for (let seed = 1; seed <= 50; seed++) {
      const st = gameState((d) => {
        d.seed = seed;
      });
      const f = run(st, [count('a'), count('b')]).next.flags;
      if ((f.a === true) !== (f.b === true)) differ += 1;
    }
    expect(differ).toBeGreaterThan(0);
  });

  it('passes at about rollChance over many seeds', () => {
    const seeds = 2000;
    for (const dc of [8, 11, 14]) {
      let passes = 0;
      for (let seed = 1; seed <= seeds; seed++) {
        const st = gameState((d) => {
          d.seed = seed;
        });
        if (run(st, [roll('might', dc)]).next.flags.passed === true) passes += 1;
      }
      expect(passes / seeds).toBeCloseTo(rollChance(player(s).stats.might, dc), 1);
    }
  });
});

describe('effects apply in order', () => {
  it('later effects see earlier ones', () => {
    const { next } = run(s, [
      { k: 'move', to: 'loc_phobos' },
      { k: 'loc', loc: 'here', field: 'unrest', d: 5 },
    ]);
    expect(next.world.locations.loc_phobos?.unrest).toBe((s.world.locations.loc_phobos?.unrest ?? 0) + 5);
    expect(next.world.locations.loc_lykos?.unrest).toBe(s.world.locations.loc_lykos?.unrest);
  });
});

describe('world-only mode (no player)', () => {
  const worldOnly = fixtureState();

  it.each<[string, Effect]>([
    ['stat', { k: 'stat', stat: 'might', d: 1 }],
    ['player', { k: 'player', field: 'health', d: 1 }],
    ['rep', { k: 'rep', fac: 'fac_sons', d: 1 }],
    ['move', { k: 'move', to: 'loc_luna' }],
    ['carve', { k: 'carve', presentAs: 'gold' }],
    ['loc here', { k: 'loc', loc: 'here', field: 'unrest', d: 1 }],
    ['roll', { k: 'roll', stat: 'might', dc: 5, pass: [], fail: [] }],
  ])('%s throws a clear error', (_name, e) => {
    expect(() => run(worldOnly, [e])).toThrow(/no player/);
  });

  it('player-free effects still work', () => {
    const { next } = run(worldOnly, [
      { k: 'flag', flag: 'x', v: 1 },
      { k: 'loc', loc: 'loc_lykos', field: 'unrest', d: 1 },
    ]);
    expect(next.flags.x).toBe(1);
  });
});

describe('bump', () => {
  it('adds to a numeric flag, an unset flag counting as 0, clamped to min..max', () => {
    const once = run(s, [{ k: 'bump', flag: 'a3.trust', d: 2, min: 0, max: 3 }]).next;
    expect(once.flags['a3.trust']).toBe(2);
    expect(run(once, [{ k: 'bump', flag: 'a3.trust', d: 5, min: 0, max: 3 }]).next.flags['a3.trust']).toBe(3);
    expect(run(once, [{ k: 'bump', flag: 'a3.trust', d: -9, min: 0, max: 3 }]).next.flags['a3.trust']).toBe(0);
  });

  it('a flag holding something that is not a number is a content error', () => {
    const odd = produce(s, (d) => {
      d.flags['a3.trust'] = 'high';
    });
    expect(() => run(odd, [{ k: 'bump', flag: 'a3.trust', d: 1, min: 0, max: 3 }])).toThrow(/a3\.trust/);
  });
});
