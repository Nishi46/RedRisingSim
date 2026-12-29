// Act 4's card language (ticket A4.1): cards about a place picked from the live map, the conditions that read the war,
// the effects that start, order and win it, the player's secret going public, and the lint rules for all of them. What
// the map does with an order is the world side's (src/sim/world/rising.ts): these tests only ask it for its lists.

import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import {
  ACT_STARTED_FLAG,
  actStartedFlag,
  CONFRONT_EXPOSURE,
  CONFRONT_RESET,
  EXPOSURE_PER_LOOSE_KEEPER_ACT3,
  EXPOSURE_PER_LOOSE_KEEPER_ACT4,
  PASSING_STRAIN_ACT3,
  PASSING_STRAIN_ACT4,
  PATRON_FLAG,
  RISING_GARRISON,
  SUSPICION_EXPOSURE,
  UNMASKED_FLAG,
} from '../../../src/sim/constants';
import { advance, getPending, startGame } from '../../../src/sim/events/advance';
import { evaluateCondition, seasonsIntoAct } from '../../../src/sim/events/conditions';
import { describeCondition } from '../../../src/sim/events/describe';
import type { Condition, Effect, EventContext, EventDef, PlacePick } from '../../../src/sim/events/dsl';
import { applyEffects, newResolution } from '../../../src/sim/events/effects';
import {
  CONFRONTED_FLAG,
  confrontationCard,
  driftExposure,
  isPassing,
  noteSuspicion,
} from '../../../src/sim/events/exposure';
import { lintEvents, type LintWorld } from '../../../src/sim/events/lint';
import { buildRegistry } from '../../../src/sim/events/registry';
import { replayRun } from '../../../src/sim/events/replay';
import { eligible, eligibleCast, pendingFor, weightOf } from '../../../src/sim/events/select';
import { render } from '../../../src/sim/events/template';
import type { GameState, Lane, LocId, NpcId, WorldEvent } from '../../../src/sim/types';
import { heldPlaces, marchTargets, risingOutcome, threatenedPlaces } from '../../../src/sim/world/rising';
import { card } from '../../fixtures/events';
import { gameState } from '../../fixtures/game';

const reg = (...defs: EventDef[]) => buildRegistry(defs);
const lanes: Lane[] = [
  { a: 'loc_luna', b: 'loc_phobos', kind: 'deep' },
  { a: 'loc_lykos', b: 'loc_olympia', kind: 'surface' },
  { a: 'loc_lykos', b: 'loc_phobos', kind: 'orbit' },
];

/** Act 4 before the rising: Lykos is still a house's. */
const before = (mutate?: (d: GameState) => void): GameState =>
  gameState((d) => {
    d.act = 4;
    d.turn = 20;
    d.world.lanes = lanes;
    mutate?.(d);
  });

/** Act 4 with the rising on and Lykos held by the Sons: Phobos (garrison 10) and Olympia (30) are a lane away. */
const risen = (mutate?: (d: GameState) => void): GameState =>
  before((d) => {
    const lykos = d.world.locations.loc_lykos;
    if (lykos) lykos.controller = 'fac_sons';
    d.world.rising = { since: 20, origin: 'we_00000' };
    mutate?.(d);
  });

const ctx: EventContext = {
  event: 'a4.test.order',
  cast: { friend: 'npc_mara' },
  causes: ['we_root'],
  place: 'loc_phobos',
};

function run(state: GameState, effects: readonly Effect[], c = ctx): { next: GameState; events: WorldEvent[] } {
  const next = produce(state, (d) => {
    applyEffects(d, effects, c, newResolution());
  });
  return { next, events: next.chronicle.slice(state.chronicle.length) };
}

const holds = (state: GameState, c: Condition, x = ctx): boolean => evaluateCondition(state, c, x);
const exposureOf = (s: GameState): number => s.player?.exposure ?? NaN;
const first = (list: LocId[]): LocId => {
  const id = list[0];
  if (id === undefined) throw new Error('the fixture map has no such place');
  return id;
};
const pick = (place: PlacePick, over: Partial<EventDef> = {}): EventDef =>
  card('a4.t.place', { act: 4, place, ...over });
const drawn = (state: GameState, def: EventDef): LocId | undefined => startGame(state, reg(def)).pending?.place;

describe('EventDef.place: the pick', () => {
  it("takes each list's first place, and `rank` places down it", () => {
    const s = risen();
    expect(marchTargets(s.world).length).toBeGreaterThan(1);
    expect(drawn(s, pick({ pick: 'march' }))).toBe(marchTargets(s.world)[0]);
    expect(drawn(s, pick({ pick: 'march', rank: 1 }))).toBe(marchTargets(s.world)[1]);
    expect(drawn(s, pick({ pick: 'threatened' }))).toBe(threatenedPlaces(s.world)[0]);
    expect(drawn(s, pick({ pick: 'held' }))).toBe(heldPlaces(s.world)[0]);
  });

  it('with no such place the card is ineligible', () => {
    const s = risen();
    expect(eligible(s, pick({ pick: 'held' }))).toBe(true);
    expect(eligible(s, pick({ pick: 'held', rank: 1 }))).toBe(false);
    expect(eligible(s, pick({ pick: 'march', rank: 9 }))).toBe(false);
  });

  it('conditions and weightMods are judged with the place known', () => {
    const s = risen();
    const garrison = s.world.locations[first(marchTargets(s.world))]?.garrison ?? NaN;
    const at = (v: number): Condition => ({ k: 'loc', loc: 'place', field: 'garrison', op: '==', v });
    expect(eligible(s, pick({ pick: 'march' }, { conditions: [at(garrison)] }))).toBe(true);
    expect(eligible(s, pick({ pick: 'march' }, { conditions: [at(garrison + 1)] }))).toBe(false);
    const modded = pick({ pick: 'march' }, { weight: 2, weightMods: [{ when: at(garrison), mul: 3 }] });
    expect(weightOf(s, modded, {})).toBe(6);
  });

  it("a 'happened' at the place matches, and the card cites it", () => {
    const s = risen();
    const def = pick({ pick: 'march' }, { conditions: [{ k: 'happened', type: 'battle', at: 'place' }] });
    expect(eligible(s, def)).toBe(false);
    const battle = (loc: LocId): GameState =>
      produce(s, (d) => {
        d.chronicle.push({
          id: 'we_00042',
          turn: d.turn,
          type: 'battle',
          scope: 'world',
          text: 'They fought.',
          refs: [loc],
          causes: [],
          deltas: [],
          tags: [],
        });
      });
    expect(eligible(battle('loc_luna'), def)).toBe(false);
    expect(startGame(battle(first(marchTargets(s.world))), reg(def)).pending?.causes).toEqual(['we_00042']);
  });

  it('a card without `place` is drawn exactly as before: no `place` key, and the same cast and pick', () => {
    const plain = card('a4.t.plain', { act: 4, cast: { friend: { color: ['red'] } } });
    const other = card('a4.t.other', { act: 4 });
    const placed = pick({ pick: 'held', rank: 5 });
    for (let seed = 0; seed < 20; seed++) {
      const s = { ...risen(), seed };
      const alone = startGame(s, reg(plain, other));
      expect(alone.pending).not.toHaveProperty('place');
      expect(startGame(s, reg(plain, other, placed)).pending).toEqual(alone.pending);
    }
  });
});

describe('the place on the card', () => {
  const marching = pick(
    { pick: 'march' },
    {
      title: '{place}',
      text: 'The road to {place} is open.',
      variants: [{ when: [{ k: 'loc', loc: 'place', field: 'garrison', op: '>', v: 1000 }], text: 'Never.' }],
      choices: [
        {
          label: 'March on {place}',
          effects: [
            { k: 'march', on: 'place' },
            { k: 'chronicle', text: '{player.name} looked at {place}.' },
            { k: 'roll', stat: 'might', dc: 2, pass: [], fail: [], passText: '{place} is quiet.' },
          ],
          resultText: 'They go to {place}.',
        },
        {
          label: 'Wait',
          requires: [{ k: 'loc', loc: 'place', field: 'garrison', op: '>', v: 1000 }],
          effects: [],
        },
      ],
    },
  );

  it('is named in every text the card shows, and in the reason a choice is shut', () => {
    const s = startGame(risen(), reg(marching));
    const place = first(marchTargets(risen().world));
    const name = s.world.locations[place]?.name ?? '';
    const view = getPending(s, reg(marching));
    expect(view?.title).toBe(name);
    expect(view?.text).toBe(`The road to ${name} is open.`);
    expect(view?.choices[0]?.label).toBe(`March on ${name}`);
    expect(view?.choices[0]?.odds).toEqual(['likely']);
    expect(view?.choices[1]?.reason).toBe(`Needs garrison at ${name} more than 1000`);
  });

  it('stays the same to the end of the card, whatever the map does meanwhile, and through a save', () => {
    const s = startGame(risen(), reg(marching));
    const place = s.pending?.place;
    if (place === undefined) throw new Error('no place');
    const saved = JSON.parse(JSON.stringify(s)) as GameState;
    const shifted = produce(saved, (d) => {
      const loc = d.world.locations[place];
      if (loc) loc.garrison = 500;
    });
    expect(marchTargets(shifted.world)[0]).not.toBe(place);
    const next = advance(shifted, { choice: 0 }, reg(marching));
    const name = s.world.locations[place]?.name ?? '';
    expect(next.lastResult?.texts).toEqual([`They go to ${name}.`, `${name} is quiet.`]);
    const line = next.chronicle.find((e) => e.type === 'story' && e.text === `Ash of Lykos looked at ${name}.`);
    expect(line?.refs).toContain(place);
    // The march itself may be broken off by the time the season has been fought.
    expect(next.chronicle.some((e) => e.type === 'war_declared' && e.refs.includes(place))).toBe(true);
  });

  it('replays to the same seasons', () => {
    const quiet = card('a4.t.quiet', { act: 4 });
    const events = reg(marching, quiet);
    const play = () => replayRun(risen(), [0, 0, 0], events);
    expect(play()).toEqual(play());
  });
});

describe('chained and forced cards', () => {
  const opener = (chain: string, over: Partial<EventDef> = {}): EventDef =>
    pick(
      { pick: 'march' },
      {
        choices: [
          {
            label: 'Take it',
            effects: [
              { k: 'take', loc: 'place', by: 'fac_sons' },
              { k: 'chain', event: chain },
            ],
          },
          { label: 'Wait', effects: [] },
        ],
        ...over,
      },
    );

  it('a chained card without its own `place` keeps the place, even through two links', () => {
    const second = card('a4.t.second', {
      act: 4,
      trigger: 'chain',
      conditions: [{ k: 'loc', loc: 'place', field: 'garrison', op: '==', v: RISING_GARRISON }],
      choices: [
        { label: 'On', effects: [{ k: 'chain', event: 'a4.t.third' }] },
        { label: 'Stop', effects: [] },
      ],
    });
    const third = card('a4.t.third', { act: 4, trigger: 'chain', text: 'In {place}.' });
    const events = reg(opener(second.id), second, third);
    const s = startGame(risen(), events);
    const place = s.pending?.place;
    expect(place).toBeDefined();
    const two = advance(s, { choice: 0 }, events);
    expect(two.pending).toMatchObject({ event: second.id, place });
    const three = advance(two, { choice: 0 }, events);
    expect(three.pending).toMatchObject({ event: third.id, place });
  });

  it('a chained card with its own `place` picks again, from the map as the choice left it', () => {
    const next = card('a4.t.next', { act: 4, trigger: 'chain', place: { pick: 'march' } });
    const events = reg(opener(next.id), next);
    const s = startGame(risen(), events);
    const after = advance(s, { choice: 0 }, events);
    expect(after.pending?.place).toBe(marchTargets(after.world)[0]);
    expect(after.pending?.place).not.toBe(s.pending?.place);
  });

  it("a trigger 'chain' card is never drawn as an ordinary card", () => {
    const second = card('a4.t.second', { act: 4, trigger: 'chain' });
    const plain = card('a4.t.plain', { act: 4, weight: 0.001 });
    for (let seed = 0; seed < 10; seed++) {
      expect(startGame({ ...risen(), seed }, reg(second, plain)).pending?.event).toBe(plain.id);
    }
  });

  it('a confrontation picks its place too, and is passed over when there is none', () => {
    const s = risen((d) => {
      if (d.player) {
        d.player.presentedColor = 'gold';
        d.player.exposure = CONFRONT_EXPOSURE;
      }
    });
    const forced = pick({ pick: 'held' }, { trigger: 'confrontation' });
    expect(confrontationCard(s, reg(forced))?.place).toBe(heldPlaces(s.world)[0]);
    expect(confrontationCard(s, reg({ ...forced, place: { pick: 'held', rank: 7 } }))).toBeNull();
  });
});

describe('{place} in text', () => {
  const s = gameState((d) => {
    d.world.locations.loc_institute = {
      ...(d.world.locations.loc_phobos as NonNullable<GameState['world']['locations'][LocId]>),
      id: 'loc_institute',
      name: 'The Institute',
    };
  });
  const at = (text: string): string => render(text, s, {}, 'loc_institute');

  it('lowers "The" inside a sentence and keeps it at the start of one', () => {
    expect(at('The road to {place} is open.')).toBe('The road to the Institute is open.');
    expect(at('{place} fell. {place} burned.')).toBe('The Institute fell. The Institute burned.');
    expect(at('She says, “{place} is ours,” of {place}.')).toBe('She says, “The Institute is ours,” of the Institute.');
    expect(at('Hold.\n\n{place} waits, and\n{place} watches!')).toBe(
      'Hold.\n\nThe Institute waits, and\nthe Institute watches!',
    );
  });

  it('throws, naming the variable, when the card has no place', () => {
    expect(() => render('To {place}.', s, {})).toThrow(/\{place\}.*no place/);
  });
});

describe("conditions 'holds', 'outcome' and 'place'", () => {
  it('holds counts the places of a faction, only those in `among` if given', () => {
    const s = risen();
    expect(holds(s, { k: 'holds', fac: 'fac_sons', op: '==', v: 1 })).toBe(true);
    expect(holds(s, { k: 'holds', fac: 'fac_sovereign', op: '==', v: 2 })).toBe(true);
    expect(holds(s, { k: 'holds', fac: 'fac_sovereign', among: ['loc_phobos', 'loc_lykos'], op: '==', v: 1 })).toBe(
      true,
    );
    expect(holds(s, { k: 'holds', fac: 'fac_sons', among: ['loc_phobos'], op: '>', v: 0 })).toBe(false);
  });

  it('holds follows the patron, and is 0 for nobody', () => {
    const s = risen((d) => {
      d.flags[PATRON_FLAG] = 'fac_bellona';
    });
    expect(holds(s, { k: 'holds', fac: 'patron', op: '==', v: 1 })).toBe(true);
    expect(holds(risen(), { k: 'holds', fac: 'patron', op: '==', v: 0 })).toBe(true);
  });

  it('outcome reads the map as it is now, and is false with no rising', () => {
    const s = risen();
    const now = risingOutcome(s.world);
    expect(now).toBe('truce');
    for (const is of ['freed', 'truce', 'crushed'] as const) {
      expect(holds(s, { k: 'outcome', is })).toBe(is === now);
      expect(holds(before(), { k: 'outcome', is })).toBe(false);
    }
  });

  it("'place' on a card with none makes a condition false", () => {
    const none: EventContext = { event: 'a4.t.none', cast: {} };
    expect(holds(risen(), { k: 'loc', loc: 'place', field: 'garrison', op: '>=', v: 0 }, none)).toBe(false);
    expect(holds(risen(), { k: 'happened', type: 'battle', at: 'place' }, none)).toBe(false);
  });

  it('describe themselves after "Needs"', () => {
    const s = risen();
    const say = (c: Condition) => describeCondition(s, c, {}, 'loc_phobos');
    expect(say({ k: 'holds', fac: 'fac_sons', op: '>=', v: 3 })).toBe('the Sons of Ares to hold at least 3 places');
    expect(say({ k: 'holds', fac: 'fac_sons', op: '<', v: 1 })).toBe('the Sons of Ares to hold less than 1 place');
    expect(say({ k: 'holds', fac: 'fac_sons', among: ['loc_phobos', 'loc_olympia'], op: '==', v: 2 })).toBe(
      'the Sons of Ares to hold exactly 2 of Phobos, Olympia',
    );
    expect(say({ k: 'outcome', is: 'crushed' })).toBe('the rising crushed');
    expect(say({ k: 'loc', loc: 'place', field: 'unrest', op: '>=', v: 5 })).toBe('unrest at Phobos at least 5');
  });
});

describe('effects on the war', () => {
  const traced = (events: WorldEvent[]): void => {
    expect(events.length).toBeGreaterThan(0);
    for (const e of events) {
      expect(e.causes).toContain('we_root');
      expect(e.tags).toContain('event:a4.test.order');
    }
  };

  it('rising starts it once, with Lykos in the hands of the Sons', () => {
    const { next, events } = run(before(), [{ k: 'rising' }]);
    expect(next.world.rising?.since).toBe(20);
    expect(next.world.locations.loc_lykos?.controller).toBe('fac_sons');
    // The card caused the rising, and the rising caused Lykos to change hands.
    traced(events.slice(0, 1));
    expect(events.slice(1).every((e) => e.causes.includes(next.world.rising?.origin ?? 'we_none'))).toBe(true);
    expect(run(next, [{ k: 'rising' }]).next).toBe(next);
  });

  it('take hands the place over, with the garrison given or RISING_GARRISON', () => {
    const { next, events } = run(risen(), [{ k: 'take', loc: 'place', by: 'fac_sons' }]);
    expect(next.world.locations.loc_phobos).toMatchObject({ controller: 'fac_sons', garrison: RISING_GARRISON });
    traced(events);
    const back = run(next, [{ k: 'take', loc: 'loc_phobos', by: 'fac_bellona', garrison: 7 }]).next;
    expect(back.world.locations.loc_phobos).toMatchObject({ controller: 'fac_bellona', garrison: 7 });
  });

  it('take by nobody does nothing', () => {
    const s = risen();
    expect(run(s, [{ k: 'take', loc: 'place', by: 'patron' }]).next).toBe(s);
  });

  it('march opens a war on the place, and nothing when it is out of reach', () => {
    const { next, events } = run(risen(), [{ k: 'march', on: 'place' }]);
    expect(next.world.conflicts).toHaveLength(1);
    expect(next.world.conflicts[0]).toMatchObject({ kind: 'war', attacker: 'fac_sons', target: 'loc_phobos' });
    traced(events);
    const s = risen();
    expect(run(s, [{ k: 'march', on: 'loc_luna' }]).next).toBe(s);
  });

  it("the other effects take 'place' too: loc, garrison, move, war", () => {
    const { next } = run(risen(), [
      { k: 'loc', loc: 'place', field: 'unrest', d: 5 },
      { k: 'garrison', loc: 'place', d: 3 },
      { k: 'move', to: 'place' },
      { k: 'war', op: 'start', attacker: 'fac_bellona', defender: 'fac_sovereign', target: 'place' },
    ]);
    const was = risen().world.locations.loc_phobos;
    expect(next.world.locations.loc_phobos).toMatchObject({
      unrest: (was?.unrest ?? 0) + 5,
      garrison: (was?.garrison ?? 0) + 3,
    });
    expect(next.player?.location).toBe('loc_phobos');
    expect(next.world.conflicts[0]?.target).toBe('loc_phobos');
  });

  it("an effect on 'place' with no place, or on an unknown one, is a content error", () => {
    const none: EventContext = { event: 'a4.t.none', cast: {} };
    expect(() => run(risen(), [{ k: 'march', on: 'place' }], none)).toThrow(/a4\.t\.none.*place/);
    expect(() => run(risen(), [{ k: 'take', loc: 'loc_nowhere', by: 'fac_sons' }])).toThrow(/loc_nowhere/);
  });

  it('setAct 4 records when the act began', () => {
    const s = gameState((d) => {
      d.act = 3;
      d.turn = 30;
      d.flags[ACT_STARTED_FLAG] = 12;
      d.flags[actStartedFlag(3)] = 12;
    });
    const { next } = run(s, [{ k: 'setAct', act: 4 }]);
    expect(next.act).toBe(4);
    expect(next.flags).toMatchObject({ [ACT_STARTED_FLAG]: 30, [actStartedFlag(3)]: 12, [actStartedFlag(4)]: 30 });
    expect(seasonsIntoAct({ ...next, turn: 33 })).toBe(3);
  });
});

describe('exposure in Act 4', () => {
  /** Passing as a Gold in Act 4, with Tobin (opinion -10) knowing. */
  const passing = (exposure: number, mutate?: (d: GameState) => void): GameState =>
    risen((d) => {
      if (d.player) {
        d.player.presentedColor = 'gold';
        d.player.exposure = exposure;
      }
      const tobin = d.npcs.npc_tobin;
      if (tobin) tobin.knowsSecret = true;
      mutate?.(d);
    });
  const drift = (s: GameState): GameState => produce(s, driftExposure);

  it('drifts by its own constants, no softer than Act 3, and without whispers', () => {
    expect(PASSING_STRAIN_ACT4).toBeGreaterThanOrEqual(PASSING_STRAIN_ACT3);
    expect(EXPOSURE_PER_LOOSE_KEEPER_ACT4).toBeGreaterThanOrEqual(EXPOSURE_PER_LOOSE_KEEPER_ACT3);
    const season = PASSING_STRAIN_ACT4 + EXPOSURE_PER_LOOSE_KEEPER_ACT4;
    expect(exposureOf(drift(passing(10)))).toBe(10 + season);
    expect(exposureOf(drift(passing(SUSPICION_EXPOSURE)))).toBe(SUSPICION_EXPOSURE + season);
  });

  it('unmask drops exposure to 0 and ends the passing for good', () => {
    const { next } = run(passing(80), [
      { k: 'unmask' },
      { k: 'player', field: 'exposure', d: 30 },
      { k: 'player', field: 'morale', d: 5 },
    ]);
    expect(next.flags[UNMASKED_FLAG]).toBe(true);
    expect(exposureOf(next)).toBe(0);
    expect(next.player?.morale).toBe(65);
    expect(isPassing(passing(80))).toBe(true);
    expect(isPassing(next)).toBe(false);
    expect(exposureOf(drift(next))).toBe(0);
  });

  it('an unmasked player draws no suspicion, no confrontation and no exposed ending', () => {
    // Exposure left at the top by hand: nothing may read it.
    const s = passing(CONFRONT_EXPOSURE, (d) => {
      d.flags[UNMASKED_FLAG] = true;
      d.flags[CONFRONTED_FLAG] = true;
    });
    let id: string | null = '';
    produce(s, (d) => {
      id = noteSuspicion(d, 0, { refs: [], causes: [] });
    });
    expect(id).toBeNull();
    const forced = card('a4.t.confront', { act: 4, trigger: 'confrontation' });
    expect(confrontationCard({ ...s, flags: { [UNMASKED_FLAG]: true } }, reg(forced))).toBeNull();
    const quiet = card('a4.t.quiet', { act: 4 });
    const next = advance(startGame(s, reg(quiet)), { choice: 0 }, reg(quiet));
    expect(next.status).toBe('playing');
    expect(next.flags).not.toHaveProperty(CONFRONTED_FLAG);
  });

  it('a confrontation can unmask: the game goes on', () => {
    const forced = card('a4.t.confront', {
      act: 4,
      trigger: 'confrontation',
      choices: [
        { label: 'Take off the face', effects: [{ k: 'unmask' }] },
        { label: 'Bluff', effects: [{ k: 'player', field: 'exposure', d: CONFRONT_RESET - CONFRONT_EXPOSURE }] },
      ],
    });
    const slip = card('a4.t.slip', {
      act: 4,
      choices: [
        { label: 'Slip', effects: [{ k: 'player', field: 'exposure', d: 100 }] },
        { label: 'Hold', effects: [] },
      ],
    });
    const events = reg(forced, slip);
    const shown = advance(startGame(passing(10), events), { choice: 0 }, events);
    expect(shown.pending?.event).toBe(forced.id);
    const after = advance(shown, { choice: 0 }, events);
    expect(after.status).toBe('playing');
    expect(exposureOf(after)).toBe(0);
    expect(after.chronicle.filter((e) => e.type === 'suspicion')).toHaveLength(1);
  });
});

describe('lintEvents: Act 4', () => {
  const world: LintWorld = {
    locations: ['loc_lykos', 'loc_agea'],
    factions: ['fac_augustus', 'fac_sons'],
    npcTags: [],
  };
  const lint = (...defs: EventDef[]) => lintEvents(defs, world);
  const doing = (id: string, effects: Effect[], over: Partial<EventDef> = {}): EventDef =>
    card(id, {
      act: 4,
      choices: [
        { label: 'Act', effects },
        { label: 'Wait', effects: [] },
      ],
      ...over,
    });
  const march: PlacePick = { pick: 'march' };

  it('passes a card that uses its place everywhere', () => {
    const def = doing(
      'a4.t.ok',
      [
        { k: 'rising' },
        { k: 'march', on: 'place' },
        { k: 'take', loc: 'place', by: 'patron', garrison: 5 },
        { k: 'chronicle', text: 'To {place}.' },
        { k: 'move', to: 'place' },
        { k: 'unmask' },
      ],
      {
        place: march,
        text: 'On to {place}.',
        conditions: [
          { k: 'loc', loc: 'place', field: 'garrison', op: '<', v: 50 },
          { k: 'holds', fac: 'fac_sons', among: ['loc_lykos'], op: '>', v: 0 },
          { k: 'outcome', is: 'truce' },
          { k: 'flag', flag: UNMASKED_FLAG, op: '!=', v: true },
        ],
      },
    );
    expect(lint(def)).toEqual({ errors: [], warnings: [] });
  });

  it("'place' or {place} on a card with none is an error, once per use", () => {
    const def = doing('a4.t.none', [{ k: 'march', on: 'place' }], {
      text: 'On to {place}.',
      conditions: [{ k: 'happened', type: 'battle', at: 'place' }],
    });
    const { errors } = lint(def);
    expect(errors).toHaveLength(3);
    for (const e of errors) expect(e).toMatch(/^a4\.t\.none: .*no `place`/);
  });

  it('a chain-only card may use the place of the cards that chain to it, if all of them have one', () => {
    const last = doing('a4.t.last', [{ k: 'march', on: 'place' }], { trigger: 'chain', text: 'In {place}.' });
    const mid = doing('a4.t.mid', [{ k: 'chain', event: last.id }], { trigger: 'chain' });
    const roll: Effect = { k: 'roll', stat: 'might', dc: 9, pass: [{ k: 'chain', event: mid.id }], fail: [] };
    const start = doing('a4.t.start', [roll], { place: march });
    expect(lint(start, mid, last).errors).toEqual([]);
    const stray = doing('a4.t.stray', [{ k: 'chain', event: last.id }]);
    expect(lint(start, mid, last, stray).errors).toHaveLength(2);
    // Without the trigger it could also be drawn on its own, with no place.
    const loose = doing('a4.t.last', [{ k: 'march', on: 'place' }]);
    expect(lint(start, mid, loose).errors).toHaveLength(1);
  });

  it("a trigger 'chain' card that nothing chains to is an error", () => {
    expect(lint(card('a4.t.lost', { act: 4, trigger: 'chain' })).errors).toEqual([
      expect.stringMatching(/^a4\.t\.lost: trigger: .*no event chains to it/),
    ]);
  });

  it('flags unknown places and factions, and numbers that make no sense', () => {
    const { errors } = lint(
      doing(
        'a4.t.bad',
        [
          { k: 'take', loc: 'loc_mars', by: 'fac_ghosts', garrison: -1 },
          { k: 'march', on: 'loc_venus' },
        ],
        {
          place: { pick: 'march', rank: 0.5 },
          conditions: [{ k: 'holds', fac: 'fac_nobody', among: ['loc_pluto'], op: '>', v: 0 }],
        },
      ),
    );
    for (const word of ['loc_mars', 'fac_ghosts', 'garrison -1', 'loc_venus', 'rank 0.5', 'fac_nobody', 'loc_pluto']) {
      expect(errors.filter((e) => e.includes(word))).toHaveLength(1);
    }
    expect(errors).toHaveLength(7);
  });

  it('a role cannot be called place, and {place} has no fields', () => {
    const def = pick(march, { cast: { place: {} }, text: 'At {place.name}.' });
    const { errors } = lint(def);
    expect(errors).toEqual([
      expect.stringMatching(/cast role 'place'/),
      expect.stringMatching(/\{place\.name\}: .*write \{place\}/),
    ]);
  });

  it("warns about an 'outcome' when no event starts the rising", () => {
    const def = card('a4.t.end', { act: 4, conditions: [{ k: 'outcome', is: 'freed' }] });
    expect(lint(def).warnings).toEqual([expect.stringMatching(/no event starts the rising/)]);
    expect(lint(def, doing('a4.t.start', [{ k: 'rising' }])).warnings).toEqual([]);
  });

  it("'patron' is fine in Act 4", () => {
    expect(lint(card('a4.t.patron', { act: 4, conditions: [{ k: 'atWar', fac: 'patron' }] })).warnings).toEqual([]);
  });
});

describe('pendingFor', () => {
  it('carries an inherited place only for a card without its own', () => {
    const s = risen();
    const plain = card('a4.t.plain', { act: 4 });
    const cast: Record<string, NpcId> = eligibleCast(s, plain) ?? {};
    expect(pendingFor(s, plain, cast, 'loc_luna').place).toBe('loc_luna');
    expect(pendingFor(s, pick({ pick: 'held' }), cast, 'loc_luna').place).toBe(heldPlaces(s.world)[0]);
  });
});
