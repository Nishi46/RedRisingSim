// Act 4's rising (ARCHITECTURE.md §7.4, ticket A4.1): the Sons as an army that holds land, marches and can lose.

import { describe, expect, it } from 'vitest';
import { emit } from '../../src/sim/chronicle';
import {
  CAPTURE_STREAK,
  COMMAND_PIVOT,
  COMMAND_SWAY,
  COMMIT_FRACTION,
  LOSER_LOSS_RATE,
  MARCH_RESERVE_MIN,
  RIOT_UNREST,
  RISING_BREAK_OFF_ODDS,
  RISING_GARRISON,
  RISING_GARRISON_FLOOR,
  RISING_LEVY_MAX,
  RISING_MARCHES_MAX,
  RISING_OPPRESSION,
  RISING_REINFORCE_PER_SEASON,
  RISING_RESERVE,
  SIDE_FLAG,
  WAR_WEARINESS,
} from '../../src/sim/constants';
import type { Conflict, FacId, GameState, LocId, Location, WorldEvent } from '../../src/sim/types';
import { economyTick } from '../../src/sim/world/economy';
import { executeOption, scoreOptions } from '../../src/sim/world/factionAI';
import { getFaction, getLocation } from '../../src/sim/world/helpers';
import {
  commandSway,
  heldPlaces,
  levyFighters,
  levyOf,
  marchTargets,
  openMarch,
  RISING_THEATRE,
  risingOutcome,
  startRising,
  takePlace,
  threatenedPlaces,
} from '../../src/sim/world/rising';
import { societyTick } from '../../src/sim/world/society';
import { warTick } from '../../src/sim/world/war';
import { fixtureState, runSystem } from '../fixtures/world';

const SONS: FacId = 'fac_sons';
const fac = (s: GameState, id: FacId) => getFaction(s.world, id);
const loc = (s: GameState, id: LocId) => getLocation(s.world, id);
const ofType = (s: GameState, type: WorldEvent['type']) => s.chronicle.filter((e) => e.type === type);

function addPlace(d: GameState, id: LocId, name: string, controller: FacId, garrison: number): void {
  const place: Location = { ...loc(d, 'loc_olympia'), id, name, controller, homeOf: controller, garrison };
  d.world.locations[id] = { ...place, population: { brown: 100 } };
}

/** Mars in small: Lykos – Yorkton – Agea – Phobos – Luna, with Olympia off Agea. */
const mars = (mutate?: (d: GameState) => void): GameState =>
  fixtureState((d) => {
    addPlace(d, 'loc_yorkton', 'Yorkton', 'fac_augustus', 12);
    addPlace(d, 'loc_agea', 'Agea', 'fac_augustus', 30);
    d.world.lanes = [
      { a: 'loc_lykos', b: 'loc_yorkton', kind: 'surface' },
      { a: 'loc_agea', b: 'loc_yorkton', kind: 'surface' },
      { a: 'loc_agea', b: 'loc_olympia', kind: 'surface' },
      { a: 'loc_agea', b: 'loc_phobos', kind: 'orbit' },
      { a: 'loc_luna', b: 'loc_phobos', kind: 'deep' },
    ];
    mutate?.(d);
  });

const root = (d: GameState) => emit(d, { type: 'story', text: 'The Strike.', refs: ['loc_lykos'] });

/** mars() with the rising begun. */
const rising = (mutate?: (d: GameState) => void): GameState =>
  mars((d) => {
    startRising(d, [root(d)]);
    mutate?.(d);
  });

const hold = (d: GameState, ...ids: LocId[]) => {
  for (const id of ids) loc(d, id).controller = SONS;
};

function war(d: GameState, attacker: FacId, defender: FacId, target: LocId, streak = 0): Conflict {
  const c: Conflict = {
    id: `cfl_t_${attacker}_${target}`,
    kind: 'war',
    attacker,
    defender,
    target,
    startedTurn: d.turn,
    defenderLossStreak: streak,
    origin: emit(d, { type: 'war_declared', text: 'war', refs: [attacker, defender, target] }),
  };
  d.world.conflicts.push(c);
  return c;
}

describe('startRising', () => {
  it('gives the Sons Lykos, a garrison and an army, and records why', () => {
    const before = mars();
    const s = rising();
    expect(loc(s, 'loc_lykos').controller).toBe(SONS);
    expect(loc(s, 'loc_lykos').garrison).toBe(RISING_GARRISON);
    expect(fac(s, SONS).reserve).toBe(fac(before, SONS).reserve + RISING_RESERVE);
    const [origin] = ofType(s, 'revolt');
    expect(s.world.rising).toEqual({ since: s.turn, origin: origin?.id });
    expect(origin?.refs).toEqual(expect.arrayContaining(['loc_lykos', SONS, 'fac_augustus']));
    expect(origin?.causes).toHaveLength(1);
    expect(origin?.deltas.length).toBeGreaterThan(0);
    expect(ofType(s, 'control_change')[0]?.causes).toEqual([origin?.id]);
  });

  it('does nothing when it is already on, or the Sons are dead or missing', () => {
    runSystem(rising(), (d) => {
      const n = d.chronicle.length;
      expect(startRising(d, [])).toBeNull();
      expect(d.chronicle).toHaveLength(n);
    });
    for (const gone of [
      mars((d) => void (fac(d, SONS).alive = false)),
      mars((d) => {
        delete d.world.factions.fac_sons;
      }),
    ]) {
      const after = runSystem(gone, (d) => {
        expect(startRising(d, [])).toBeNull();
      });
      expect(after).toEqual(gone);
    }
  });

  it('ends the fighting over Lykos: its enemy no longer holds it', () => {
    const s = mars((d) => {
      war(d, 'fac_bellona', 'fac_augustus', 'loc_lykos', 2);
      startRising(d, [root(d)]);
    });
    expect(s.world.conflicts).toEqual([]);
    expect(ofType(s, 'peace')).toHaveLength(1);
  });

  it('when the Sons already hold Lykos, a siege goes on but has its battles to win again', () => {
    const s = mars((d) => {
      hold(d, 'loc_lykos');
      war(d, 'fac_augustus', SONS, 'loc_lykos', CAPTURE_STREAK - 1);
      startRising(d, [root(d)]);
    });
    expect(s.world.conflicts).toMatchObject([{ attacker: 'fac_augustus', defenderLossStreak: 0 }]);
    expect(loc(s, 'loc_lykos').garrison).toBeGreaterThanOrEqual(RISING_GARRISON);
    expect(ofType(s, 'control_change')).toHaveLength(0);
  });
});

describe('takePlace', () => {
  it('changes hands at once and ends the taker’s own war without a peace', () => {
    const s = rising((d) => {
      war(d, SONS, 'fac_augustus', 'loc_yorkton');
      expect(takePlace(d, 'loc_yorkton', SONS, 7, [root(d)], ['card'])).not.toBeNull();
    });
    expect(loc(s, 'loc_yorkton')).toMatchObject({ controller: SONS, garrison: 7 });
    expect(s.world.conflicts).toEqual([]);
    expect(ofType(s, 'peace')).toHaveLength(0);
    expect(ofType(s, 'control_change').at(-1)?.tags).toContain('card');
  });

  it('is null when already held, and for a dead or unknown taker or place', () => {
    runSystem(rising(), (d) => {
      expect(takePlace(d, 'loc_lykos', SONS, 7, [])).toBeNull();
      expect(takePlace(d, 'loc_nowhere', SONS, 7, [])).toBeNull();
      fac(d, 'fac_bellona').alive = false;
      expect(takePlace(d, 'loc_lykos', 'fac_bellona', 7, [])).toBeNull();
    });
  });
});

describe('reading the map', () => {
  it('marchTargets: one lane from held land, weakest garrison first, never off the theatre', () => {
    expect(marchTargets(rising().world)).toEqual(['loc_yorkton']);
    const s = rising((d) => {
      hold(d, 'loc_yorkton', 'loc_agea', 'loc_phobos');
    });
    expect(marchTargets(s.world)).toEqual(['loc_olympia']); // not Luna, one lane from Phobos
    const two = rising((d) => {
      hold(d, 'loc_agea');
      loc(d, 'loc_lykos').controller = 'fac_augustus';
      for (const id of ['loc_yorkton', 'loc_phobos', 'loc_olympia'] as const) loc(d, id).garrison = 5;
      loc(d, 'loc_yorkton').garrison = 4;
    });
    expect(marchTargets(two.world)).toEqual(['loc_yorkton', 'loc_olympia', 'loc_phobos']);
  });

  it('threatenedPlaces: places under attack first, each named once', () => {
    const s = rising((d) => {
      hold(d, 'loc_agea');
      loc(d, 'loc_olympia').garrison = 99;
      war(d, SONS, 'fac_bellona', 'loc_olympia');
    });
    expect(threatenedPlaces(s.world)).toEqual(['loc_olympia', 'loc_phobos', 'loc_yorkton']);
  });

  it('heldPlaces: under attack first, then the thinnest garrison', () => {
    const s = rising((d) => {
      hold(d, 'loc_yorkton', 'loc_agea', 'loc_luna');
      loc(d, 'loc_lykos').garrison = loc(d, 'loc_yorkton').garrison + 5;
      war(d, 'fac_bellona', SONS, 'loc_agea');
    });
    expect(heldPlaces(s.world)).toEqual(['loc_agea', 'loc_yorkton', 'loc_lykos']);
  });

  it('risingOutcome reads the map', () => {
    expect(risingOutcome(mars().world)).toBeNull();
    expect(risingOutcome(rising().world)).toBe('truce');
    expect(risingOutcome(rising((d) => void (loc(d, 'loc_lykos').controller = 'fac_augustus')).world)).toBe('crushed');
    const three = rising((d) => {
      hold(d, 'loc_agea', 'loc_phobos', 'loc_luna'); // Luna doesn't count
    });
    expect(risingOutcome(three.world)).toBe('truce');
    const four = rising((d) => {
      hold(d, 'loc_agea', 'loc_phobos', 'loc_yorkton');
    });
    expect(risingOutcome(four.world)).toBe('freed');
    const noLift = rising((d) => {
      hold(d, 'loc_agea', 'loc_olympia', 'loc_yorkton');
    });
    expect(risingOutcome(noLift.world)).toBe('truce');
  });
});

describe('openMarch', () => {
  it('opens an ordinary war, traced to the rising', () => {
    const s = rising((d) => {
      const order = root(d);
      const id = openMarch(d, 'loc_yorkton', [order], ['card']);
      const e = d.chronicle.find((x) => x.id === id);
      expect(e).toMatchObject({ type: 'war_declared' });
      expect(e?.causes).toContain(order);
      expect(e?.causes.length).toBeGreaterThan(1);
      expect(e?.tags).toContain('card');
    });
    expect(s.world.conflicts).toMatchObject([
      { kind: 'war', attacker: SONS, defender: 'fac_augustus', target: 'loc_yorkton', defenderLossStreak: 0 },
    ]);
  });

  it('is null for an illegal or contested target, or with no rising', () => {
    runSystem(rising(), (d) => {
      expect(openMarch(d, 'loc_agea', [])).toBeNull();
      expect(openMarch(d, 'loc_lykos', [])).toBeNull();
      war(d, 'fac_bellona', 'fac_augustus', 'loc_yorkton');
      expect(openMarch(d, 'loc_yorkton', [])).toBeNull();
    });
    runSystem(
      mars((d) => {
        hold(d, 'loc_lykos');
      }),
      (d) => {
        expect(openMarch(d, 'loc_yorkton', [])).toBeNull();
      },
    );
  });
});

describe('commandSway', () => {
  const played = (side: string | null, command: number, mutate?: (d: GameState) => void) =>
    rising((d) => {
      d.player = { command } as NonNullable<GameState['player']>;
      if (side) d.flags[SIDE_FLAG] = side;
      war(d, SONS, 'fac_augustus', 'loc_yorkton');
      mutate?.(d);
    });
  const sway = (s: GameState, by: FacId) => s.world.conflicts.map((c) => commandSway(s, c, by))[0];

  it('makes the player’s own side fight better or worse with command, and leaves the other alone', () => {
    const full = 1 + (COMMAND_SWAY * (100 - COMMAND_PIVOT)) / 100;
    expect(sway(played('rising', 100), SONS)).toBeCloseTo(full);
    expect(sway(played('rising', 100), 'fac_augustus')).toBe(1);
    expect(sway(played('gold', 100), 'fac_augustus')).toBeCloseTo(full);
    expect(sway(played('gold', 100), SONS)).toBe(1);
    expect(sway(played('rising', COMMAND_PIVOT), SONS)).toBe(1);
    expect(sway(played('rising', 0), SONS)).toBeCloseTo(1 - (COMMAND_SWAY * COMMAND_PIVOT) / 100);
  });

  it('is 1 with no side, once the story is over, and in a war that isn’t the rising’s', () => {
    expect(sway(played(null, 100), SONS)).toBe(1);
    expect(
      sway(
        played('rising', 100, (d) => void (d.status = 'won')),
        SONS,
      ),
    ).toBe(1);
    const other = played('gold', 100, (d) => {
      d.world.conflicts = [];
      war(d, 'fac_bellona', 'fac_augustus', 'loc_agea');
    });
    expect(sway(other, 'fac_bellona')).toBe(1);
  });

  it('decides a battle that is otherwise even', () => {
    const fight = (command: number) => {
      const s = played('rising', command, (d) => {
        fac(d, SONS).reserve = 60;
        fac(d, 'fac_augustus').reserve = 40;
        loc(d, 'loc_yorkton').garrison = 10;
      });
      return runSystem(s, warTick).world.conflicts[0]?.defenderLossStreak;
    };
    expect(fight(100)).toBe(1);
    expect(fight(0)).toBe(0);
  });
});

describe('the rising in the world tick', () => {
  it('held theatre places send fighters, unless they are under attack', () => {
    const s = rising((d) => {
      hold(d, 'loc_yorkton', 'loc_luna');
      war(d, 'fac_augustus', SONS, 'loc_lykos');
    });
    const after = runSystem(s, levyFighters);
    expect(fac(after, SONS).reserve).toBeCloseTo(fac(s, SONS).reserve + levyOf(loc(s, 'loc_yorkton')));
    expect(levyOf({ ...loc(s, 'loc_lykos'), population: { red: 1e6 } })).toBe(RISING_LEVY_MAX);
    expect(levyOf({ ...loc(s, 'loc_lykos'), population: { gold: 5 } })).toBe(0);
  });

  it('the Sons top up thin garrisons from their reserve', () => {
    const s = rising((d) => {
      loc(d, 'loc_lykos').garrison = 0;
    });
    const after = runSystem(s, warTick);
    expect(loc(after, 'loc_lykos').garrison).toBe(Math.min(RISING_REINFORCE_PER_SEASON, RISING_GARRISON_FLOOR));
    // Without the rising they still don't.
    const calm = mars((d) => {
      hold(d, 'loc_lykos');
      loc(d, 'loc_lykos').garrison = 0;
    });
    const calmAfter = runSystem(calm, warTick);
    expect(loc(calmAfter, 'loc_lykos').garrison).toBe(0);
    expect(fac(calmAfter, SONS).reserve).toBe(fac(calm, SONS).reserve);
  });

  it('a war with the Sons does not weary, but a hopeless attack is broken off', () => {
    const siege = (attackers: number) =>
      rising((d) => {
        fac(d, SONS).reserve = 0;
        loc(d, 'loc_lykos').garrison = 100;
        fac(d, 'fac_augustus').reserve = attackers / COMMIT_FRACTION;
        war(d, 'fac_augustus', SONS, 'loc_lykos');
        d.turn += WAR_WEARINESS + 1;
      });
    // Both lose to the garrison on any roll; only the second is hopeless.
    expect(runSystem(siege(100 * RISING_BREAK_OFF_ODDS), warTick).world.conflicts).toHaveLength(1);
    const over = runSystem(siege(100 * RISING_BREAK_OFF_ODDS * (1 - LOSER_LOSS_RATE)), warTick);
    expect(over.world.conflicts).toHaveLength(0);
    const [peace] = ofType(over, 'peace');
    expect(peace?.tags).toContain('broken_off');
    expect(peace?.causes).toContain(ofType(over, 'battle')[0]?.id);
  });

  it('a won march takes the place, and never leads on past the theatre', () => {
    const s = rising((d) => {
      hold(d, 'loc_agea', 'loc_yorkton');
      fac(d, SONS).reserve = 5000;
      war(d, SONS, 'fac_sovereign', 'loc_phobos', CAPTURE_STREAK - 1);
    });
    const after = runSystem(s, warTick);
    expect(loc(after, 'loc_phobos').controller).toBe(SONS);
    expect(after.world.conflicts).toEqual([]); // Luna is the Sovereign's, one lane on
  });

  it('the Sons march by themselves when the odds allow, up to RISING_MARCHES_MAX', () => {
    const attack = (s: GameState) => scoreOptions(s, SONS).find((o) => o.action === 'attack');
    const strong = rising((d) => {
      fac(d, SONS).reserve = 500;
    });
    const march = attack(strong);
    expect(march).toMatchObject({ target: 'fac_augustus', location: 'loc_yorkton' });
    const after = runSystem(strong, (d) => {
      if (march) executeOption(d, SONS, march);
    });
    expect(after.world.conflicts).toMatchObject([{ attacker: SONS, target: 'loc_yorkton' }]);
    expect(ofType(after, 'war_declared')[0]?.causes.length).toBeGreaterThan(0);
    expect(attack(after)).toBeUndefined(); // Yorkton is contested, and nothing else is in reach

    expect(attack(rising((d) => void (fac(d, SONS).reserve = MARCH_RESERVE_MIN - 1)))).toBeUndefined();
    const busy = rising((d) => {
      fac(d, SONS).reserve = 500;
      hold(d, 'loc_agea');
      for (const id of (['loc_olympia', 'loc_phobos'] as const).slice(0, RISING_MARCHES_MAX)) {
        war(d, SONS, loc(d, id).controller, id);
      }
    });
    expect(attack(busy)).toBeUndefined();
    const noRising = mars((d) => {
      hold(d, 'loc_lykos');
      fac(d, SONS).reserve = 500;
    });
    expect(attack(noRising)).toBeUndefined();
  });

  it('a house marches on the Sons even while they march on it, and the war has a cause', () => {
    const s = rising((d) => {
      war(d, SONS, 'fac_augustus', 'loc_yorkton');
      fac(d, SONS).reserve = 20;
    });
    const attack = scoreOptions(s, 'fac_augustus').find((o) => o.action === 'attack' && o.target === SONS);
    expect(attack?.location).toBe('loc_lykos');
    const after = runSystem(s, (d) => {
      if (attack) executeOption(d, 'fac_augustus', attack);
    });
    expect(ofType(after, 'war_declared').at(-1)?.causes.length).toBeGreaterThan(0);
    const again = scoreOptions(after, 'fac_augustus').find((o) => o.action === 'attack' && o.target === SONS);
    expect(again).toBeUndefined();
  });

  it('a place the Sons hold calms down: no riot, no revolt, no crackdown', () => {
    const s = rising((d) => {
      Object.assign(loc(d, 'loc_lykos'), { unrest: RIOT_UNREST, oppression: 60, garrison: 0 });
      d.world.sonsCells.loc_lykos = 50;
      d.world.quota = 1000;
    });
    const after = runSystem(runSystem(s, economyTick), societyTick);
    expect(ofType(after, 'crackdown')).toHaveLength(0);
    expect(ofType(after, 'riot')).toHaveLength(0);
    expect(ofType(after, 'revolt')).toHaveLength(1); // the rising's own
    expect(after.world.conflicts).toEqual([]);
    expect(loc(after, 'loc_lykos').unrest).toBeLessThan(RIOT_UNREST);
    expect(loc(after, 'loc_lykos').oppression).toBeLessThan(60);
    expect(loc(after, 'loc_lykos').oppression).toBeGreaterThan(RISING_OPPRESSION);
  });
});

it('the theatre is nine places', () => {
  expect(new Set(RISING_THEATRE).size).toBe(9);
});
