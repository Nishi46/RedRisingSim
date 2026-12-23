// Act 3's orders into the live world (ticket 6.1): the FacRef resolver ('patron', 'patronEnemy'), the atWar condition,
// and the force, garrison and war effects, each written to the chronicle with the card's causes.

import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { PATRON_FLAG, PEACE_RELATION_GAIN, PLAYER_METER_MAX } from '../../../src/sim/constants';
import { atWar, resolveFac } from '../../../src/sim/events/command';
import { evaluateCondition } from '../../../src/sim/events/conditions';
import { describeCondition } from '../../../src/sim/events/describe';
import type { Condition, Effect, EventContext } from '../../../src/sim/events/dsl';
import { applyEffects, newResolution } from '../../../src/sim/events/effects';
import type { Conflict, GameState, Player, WorldEvent } from '../../../src/sim/types';
import { relation } from '../../../src/sim/world/helpers';
import { worldTick } from '../../../src/sim/world/tick';
import { gameState } from '../../fixtures/game';

const ctx: EventContext = { event: 'a3.test.order', cast: { lord: 'npc_nero' }, causes: ['we_root'] };

const war = (over: Partial<Conflict> & Pick<Conflict, 'id' | 'attacker' | 'defender' | 'target'>): Conflict => ({
  kind: 'war',
  startedTurn: 0,
  defenderLossStreak: 0,
  origin: 'we_origin',
  ...over,
});

/** Act 3, the player sworn to `patron` (unset when undefined), with these conflicts. */
function act3(patron?: string, conflicts: Conflict[] = [], mutate?: (d: GameState) => void): GameState {
  return gameState((d) => {
    d.act = 3;
    if (patron !== undefined) d.flags[PATRON_FLAG] = patron;
    d.world.conflicts = conflicts;
    mutate?.(d);
  });
}

function run(state: GameState, effects: readonly Effect[]): { next: GameState; events: WorldEvent[] } {
  const next = produce(state, (d) => {
    applyEffects(d, effects, ctx, newResolution());
  });
  return { next, events: next.chronicle.slice(state.chronicle.length) };
}

const holds = (state: GameState, c: Condition): boolean => evaluateCondition(state, c, ctx);
const player = (state: GameState): Player => {
  if (!state.player) throw new Error('no player');
  return state.player;
};

describe('resolveFac', () => {
  it('passes a living faction id through', () => {
    expect(resolveFac(act3(), 'fac_bellona')).toBe('fac_bellona');
  });

  it("reads 'patron' from the patron flag", () => {
    expect(resolveFac(act3('fac_augustus'), 'patron')).toBe('fac_augustus');
    expect(resolveFac(act3('fac_sovereign'), 'patron')).toBe('fac_sovereign');
  });

  it("resolves 'patron' to nobody for the Sons, an unset flag, or an unknown id", () => {
    expect(resolveFac(act3('sons'), 'patron')).toBeNull();
    expect(resolveFac(act3(), 'patron')).toBeNull();
    expect(resolveFac(act3('fac_ghosts'), 'patron')).toBeNull();
  });

  it("resolves 'patronEnemy' to the opponent in the patron's oldest war, either side, wars only", () => {
    const conflicts = [
      war({ id: 'cfl_9_fac_augustus', attacker: 'fac_augustus', defender: 'fac_sovereign', target: 'loc_phobos' }),
      war({ id: 'cfl_3_fac_bellona', attacker: 'fac_bellona', defender: 'fac_augustus', target: 'loc_lykos' }),
      war({
        id: 'cfl_1_loc_lykos',
        kind: 'revolt',
        attacker: 'fac_sons',
        defender: 'fac_augustus',
        target: 'loc_lykos',
      }),
    ];
    expect(resolveFac(act3('fac_augustus', conflicts), 'patronEnemy')).toBe('fac_bellona');
    expect(resolveFac(act3('fac_augustus'), 'patronEnemy')).toBeNull();
    expect(resolveFac(act3(undefined, conflicts), 'patronEnemy')).toBeNull();
  });

  it('resolves a fallen faction to nobody, as patron, enemy or id', () => {
    const conflicts = [
      war({ id: 'cfl_3_fac_bellona', attacker: 'fac_bellona', defender: 'fac_augustus', target: 'loc_lykos' }),
    ];
    const fallen = act3('fac_augustus', conflicts, (d) => {
      const bellona = d.world.factions.fac_bellona;
      if (bellona) bellona.alive = false;
    });
    expect(resolveFac(fallen, 'fac_bellona')).toBeNull();
    expect(resolveFac(fallen, 'patronEnemy')).toBeNull();
    const patronFell = act3('fac_bellona', [], (d) => {
      const bellona = d.world.factions.fac_bellona;
      if (bellona) bellona.alive = false;
    });
    expect(resolveFac(patronFell, 'patron')).toBeNull();
  });
});

describe('atWar condition', () => {
  const conflicts = [
    war({ id: 'cfl_3_fac_bellona', attacker: 'fac_bellona', defender: 'fac_augustus', target: 'loc_lykos' }),
    war({ id: 'cfl_4_loc_luna', kind: 'revolt', attacker: 'fac_sons', defender: 'fac_sovereign', target: 'loc_luna' }),
  ];
  const s = act3('fac_augustus', conflicts);

  it('holds for either side of a war, not for a revolt', () => {
    expect(atWar(s, 'fac_bellona')).toBe(true);
    expect(holds(s, { k: 'atWar', fac: 'fac_augustus' })).toBe(true);
    expect(holds(s, { k: 'atWar', fac: 'patron' })).toBe(true);
    expect(holds(s, { k: 'atWar', fac: 'patronEnemy' })).toBe(true);
    expect(holds(s, { k: 'atWar', fac: 'fac_sovereign' })).toBe(false);
    expect(holds(s, { k: 'atWar', fac: 'fac_sons' })).toBe(false);
  });

  it('is false for nobody', () => {
    expect(holds(act3('sons', conflicts), { k: 'atWar', fac: 'patron' })).toBe(false);
    expect(holds(act3(undefined, conflicts), { k: 'atWar', fac: 'patronEnemy' })).toBe(false);
  });

  it("describes itself with the faction's name, or 'your patron' for nobody", () => {
    expect(describeCondition(s, { k: 'atWar', fac: 'fac_augustus' }, {})).toBe('House Augustus at war');
    expect(describeCondition(s, { k: 'atWar', fac: 'patron' }, {})).toBe('House Augustus at war');
    expect(describeCondition(s, { k: 'atWar', fac: 'patronEnemy' }, {})).toBe('House Bellona at war');
    expect(describeCondition(act3('sons'), { k: 'atWar', fac: 'patron' }, {})).toBe('your patron at war');
    expect(describeCondition(act3(), { k: 'atWar', fac: 'patronEnemy' }, {})).toBe("your patron's enemy at war");
    expect(describeCondition(s, { k: 'not', c: { k: 'atWar', fac: 'fac_bellona' } }, {})).toBe(
      'not House Bellona at war',
    );
  });
});

describe('the command meter', () => {
  it('reads as 0 when unset, in conditions and effects', () => {
    const s = act3();
    expect(player(s).command).toBeUndefined();
    expect(holds(s, { k: 'player', field: 'command', op: '==', v: 0 })).toBe(true);
    expect(player(run(s, [{ k: 'player', field: 'command', d: 15 }]).next).command).toBe(15);
    expect(player(run(s, [{ k: 'player', field: 'command', d: -5 }]).next).command).toBe(0);
    expect(player(run(s, [{ k: 'player', field: 'command', d: 500 }]).next).command).toBe(PLAYER_METER_MAX);
  });
});

describe('force effect', () => {
  it("changes a faction's reserve, power or wealth and writes it to the chronicle with the card's causes", () => {
    const s = act3('fac_augustus');
    const before = s.world.factions.fac_augustus;
    const { next, events } = run(s, [{ k: 'force', fac: 'patron', field: 'reserve', d: 10 }]);
    expect(next.world.factions.fac_augustus?.reserve).toBe((before?.reserve ?? 0) + 10);
    expect(events).toHaveLength(1);
    const e = events[0];
    expect(e?.type).toBe('story');
    expect(e?.scope).toBe('player');
    expect(e?.text).toContain('House Augustus');
    expect(e?.refs).toEqual(['fac_augustus', 'npc_nero']);
    expect(e?.causes).toEqual(['we_root']);
    expect(e?.tags).toContain('event:a3.test.order');
    expect(e?.deltas).toEqual([
      { entity: 'fac_augustus', field: 'reserve', from: before?.reserve, to: (before?.reserve ?? 0) + 10 },
    ]);
  });

  it('clamps reserve and wealth at 0 and power to 0..100', () => {
    const s = act3();
    expect(
      run(s, [{ k: 'force', fac: 'fac_bellona', field: 'reserve', d: -999 }]).next.world.factions.fac_bellona?.reserve,
    ).toBe(0);
    expect(
      run(s, [{ k: 'force', fac: 'fac_bellona', field: 'wealth', d: -1e9 }]).next.world.factions.fac_bellona?.wealth,
    ).toBe(0);
    expect(
      run(s, [{ k: 'force', fac: 'fac_bellona', field: 'power', d: 999 }]).next.world.factions.fac_bellona?.power,
    ).toBe(100);
    expect(
      run(s, [{ k: 'force', fac: 'fac_bellona', field: 'power', d: -999 }]).next.world.factions.fac_bellona?.power,
    ).toBe(0);
  });

  it('does nothing for nobody, a fallen faction, or no change', () => {
    expect(run(act3('sons'), [{ k: 'force', fac: 'patron', field: 'power', d: 5 }]).events).toEqual([]);
    const fallen = act3(undefined, [], (d) => {
      const b = d.world.factions.fac_bellona;
      if (b) b.alive = false;
    });
    const { next, events } = run(fallen, [{ k: 'force', fac: 'fac_bellona', field: 'power', d: 5 }]);
    expect(events).toEqual([]);
    expect(next).toBe(fallen);
    const capped = act3(undefined, [], (d) => {
      const b = d.world.factions.fac_bellona;
      if (b) b.power = 100;
    });
    expect(run(capped, [{ k: 'force', fac: 'fac_bellona', field: 'power', d: 5 }]).events).toEqual([]);
  });
});

describe('garrison effect', () => {
  it("changes a place's garrison, 'here' included, with a chronicle line", () => {
    const s = act3();
    const { next, events } = run(s, [{ k: 'garrison', loc: 'here', d: -5 }]);
    expect(next.world.locations.loc_lykos?.garrison).toBe((s.world.locations.loc_lykos?.garrison ?? 0) - 5);
    expect(events).toHaveLength(1);
    expect(events[0]?.text).toContain('Lykos');
    expect(events[0]?.refs).toEqual(['fac_augustus', 'loc_lykos', 'npc_nero']);
    expect(events[0]?.causes).toEqual(['we_root']);
  });

  it('clamps at 0', () => {
    expect(
      run(act3(), [{ k: 'garrison', loc: 'loc_olympia', d: -999 }]).next.world.locations.loc_olympia?.garrison,
    ).toBe(0);
  });
});

describe('war effect: start', () => {
  it('opens a normal war over the given place, written as war_declared caused by the card', () => {
    const s = act3('fac_augustus');
    const { next, events } = run(s, [
      { k: 'war', op: 'start', attacker: 'patron', defender: 'fac_bellona', target: 'loc_olympia' },
    ]);
    expect(events).toHaveLength(1);
    const e = events[0];
    expect(e?.type).toBe('war_declared');
    expect(e?.causes).toEqual(['we_root']);
    expect(e?.refs).toEqual(['fac_augustus', 'fac_bellona', 'loc_olympia', 'npc_nero']);
    expect(next.world.conflicts).toEqual([
      {
        id: `cfl_${String(s.turn)}_fac_augustus_fac_bellona_card`,
        kind: 'war',
        attacker: 'fac_augustus',
        defender: 'fac_bellona',
        target: 'loc_olympia',
        startedTurn: s.turn,
        defenderLossStreak: 0,
        origin: e?.id,
      },
    ]);
    // The world tick fights it like any other war.
    const ticked = worldTick(next);
    const battle = ticked.chronicle.find((x) => x.type === 'battle' && x.turn === next.turn);
    expect(battle?.causes).toContain(e?.id);
  });

  it("'contested' picks the defender's place with the lowest garrison, ties by id", () => {
    const s = act3('fac_bellona', [], (d) => {
      const luna = d.world.locations.loc_luna;
      const phobos = d.world.locations.loc_phobos;
      if (luna && phobos) luna.garrison = phobos.garrison;
    });
    const { next } = run(s, [
      { k: 'war', op: 'start', attacker: 'patron', defender: 'fac_sovereign', target: 'contested' },
    ]);
    expect(next.world.conflicts[0]?.target).toBe('loc_luna');
    const t = act3('fac_bellona');
    expect(
      run(t, [{ k: 'war', op: 'start', attacker: 'patron', defender: 'fac_sovereign', target: 'contested' }]).next.world
        .conflicts[0]?.target,
    ).toBe('loc_phobos');
  });

  it('does nothing for nobody, the same side twice, a place the defender does not hold, a landless defender, or an existing war', () => {
    const none = (s: GameState, e: Effect): void => {
      expect(run(s, [e]).next).toBe(s);
    };
    none(act3('sons'), { k: 'war', op: 'start', attacker: 'patron', defender: 'fac_bellona', target: 'contested' });
    none(act3('fac_augustus'), {
      k: 'war',
      op: 'start',
      attacker: 'patronEnemy',
      defender: 'fac_bellona',
      target: 'contested',
    });
    none(act3('fac_augustus'), {
      k: 'war',
      op: 'start',
      attacker: 'patron',
      defender: 'fac_augustus',
      target: 'contested',
    });
    none(act3('fac_augustus'), {
      k: 'war',
      op: 'start',
      attacker: 'patron',
      defender: 'fac_bellona',
      target: 'loc_luna',
    });
    none(act3('fac_augustus'), {
      k: 'war',
      op: 'start',
      attacker: 'patron',
      defender: 'fac_sons',
      target: 'contested',
    });
    const fighting = act3('fac_augustus', [
      war({ id: 'cfl_3_fac_bellona', attacker: 'fac_bellona', defender: 'fac_augustus', target: 'loc_lykos' }),
    ]);
    none(fighting, { k: 'war', op: 'start', attacker: 'patron', defender: 'patronEnemy', target: 'contested' });
  });
});

describe('war effect: end', () => {
  const conflicts = [
    war({
      id: 'cfl_3_fac_bellona',
      attacker: 'fac_bellona',
      defender: 'fac_augustus',
      target: 'loc_lykos',
      origin: 'we_a',
    }),
    war({
      id: 'cfl_5_fac_augustus',
      attacker: 'fac_augustus',
      defender: 'fac_bellona',
      target: 'loc_olympia',
      origin: 'we_b',
    }),
    war({
      id: 'cfl_6_fac_sovereign',
      attacker: 'fac_sovereign',
      defender: 'fac_augustus',
      target: 'loc_lykos',
      origin: 'we_c',
    }),
  ];

  it('ends every war between the two as peace, caused by the card and the war, and warms their relation', () => {
    const s = act3('fac_augustus', conflicts);
    const { next, events } = run(s, [{ k: 'war', op: 'end', between: ['patron', 'patronEnemy'] }]);
    expect(next.world.conflicts.map((c) => c.id)).toEqual(['cfl_6_fac_sovereign']);
    expect(events.map((e) => e.type)).toEqual(['peace', 'peace']);
    expect(events[0]?.causes).toEqual(['we_root', 'we_a']);
    expect(events[1]?.causes).toEqual(['we_root', 'we_b']);
    expect(events[0]?.refs).toEqual(['fac_bellona', 'fac_augustus', 'loc_lykos', 'npc_nero']);
    expect(relation(next.world, 'fac_augustus', 'fac_bellona')).toBe(
      relation(s.world, 'fac_augustus', 'fac_bellona') + 2 * PEACE_RELATION_GAIN,
    );
  });

  it('does nothing when there is no war between them, or a side is nobody', () => {
    const s = act3('fac_augustus', conflicts);
    expect(run(s, [{ k: 'war', op: 'end', between: ['fac_bellona', 'fac_sovereign'] }]).next).toBe(s);
    const sons = act3('sons', conflicts);
    expect(run(sons, [{ k: 'war', op: 'end', between: ['patron', 'fac_bellona'] }]).next).toBe(sons);
  });
});
