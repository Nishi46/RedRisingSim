import { describe, expect, it } from 'vitest';
import { LINT_DC_MAX, LINT_DC_MIN } from '../../../src/sim/constants';
import type { Condition, Effect, EventDef } from '../../../src/sim/events/dsl';
import { lintEvents, lintWorldOf, type LintWorld } from '../../../src/sim/events/lint';
import { BORN_TAG } from '../../../src/sim/world/npcs';
import { gameState } from '../../fixtures/game';

const event = (over: Partial<EventDef> = {}): EventDef => ({
  id: 'a1.test.card',
  act: 1,
  kind: 'ambient',
  title: 'A test',
  text: 'Dust hangs in the tunnel.',
  choices: [
    { label: 'Dig', effects: [] },
    { label: 'Rest', effects: [] },
  ],
  ...over,
});

/** A card whose first choice has these effects. */
const withEffects = (effects: Effect[], over: Partial<EventDef> = {}): EventDef =>
  event({
    choices: [
      { label: 'Act', effects },
      { label: 'Wait', effects: [] },
    ],
    ...over,
  });

const world: LintWorld = {
  locations: ['loc_lykos', 'loc_agea'],
  factions: ['fac_augustus', 'fac_sons'],
  npcTags: ['family', 'lambda', 'sons-cell'],
};

const errorsOf = (defs: EventDef[], w?: LintWorld) => lintEvents(defs, w).errors;
const warningsOf = (defs: EventDef[], w?: LintWorld) => lintEvents(defs, w).warnings;

describe('lintEvents: a clean event', () => {
  it('has no errors or warnings', () => {
    expect(lintEvents([event()], world)).toEqual({ errors: [], warnings: [] });
  });

  it('accepts no events', () => {
    expect(lintEvents([])).toEqual({ errors: [], warnings: [] });
  });

  it('accepts a flag that is both set and read', () => {
    const setter = withEffects([{ k: 'flag', flag: 'a1.beat1', v: true }], { id: 'a1.spine.01' });
    const reader = event({ id: 'a1.spine.02', kind: 'spine', conditions: [{ k: 'flag', flag: 'a1.beat1' }] });
    expect(lintEvents([setter, reader], world)).toEqual({ errors: [], warnings: [] });
  });
});

describe('lintEvents: ids', () => {
  it('flags a duplicate id', () => {
    const errors = errorsOf([event(), event()]);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatch(/^a1\.test\.card: .*duplicate id/);
  });

  it.each(['cave_in', 'A1.mine', 'a1..mine', 'a1.mine.', 'a1.cave-in', 'a1 .mine', ''])('rejects the id %j', (id) => {
    expect(errorsOf([event({ id })]).some((e) => e.includes('id') && e.startsWith(`${id}:`))).toBe(true);
  });

  it.each(['a1.mine.cave_in', 'world.revolt', 'a1.spine.03_tragedy'])('accepts the id %j', (id) => {
    expect(errorsOf([event({ id })])).toEqual([]);
  });
});

describe('lintEvents: choices and numbers', () => {
  it.each([0, 1, 5])('rejects %i choices', (n) => {
    const choices = Array.from({ length: n }, (_, i) => ({ label: `Choice ${String(i)}`, effects: [] }));
    const errors = errorsOf([event({ choices })]);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatch(/^a1\.test\.card: choices: .*2\.\.4/);
  });

  it.each([2, 3, 4])('accepts %i choices', (n) => {
    const choices = Array.from({ length: n }, (_, i) => ({ label: `Choice ${String(i)}`, effects: [] }));
    expect(errorsOf([event({ choices })])).toEqual([]);
  });

  it.each([0, -1, Number.NaN])('rejects weight %d', (weight) => {
    expect(errorsOf([event({ weight })])).toEqual([expect.stringMatching(/^a1\.test\.card: weight: /)]);
  });

  it('rejects a negative weightMod mul but allows 0', () => {
    const when: Condition = { k: 'turn', op: '>', v: 3 };
    const errors = errorsOf([
      event({
        weightMods: [
          { when, mul: 0 },
          { when, mul: -0.5 },
        ],
      }),
    ]);
    expect(errors).toEqual([expect.stringMatching(/^a1\.test\.card: weightMod 2: mul/)]);
  });

  it('rejects a negative cooldown but allows 0', () => {
    expect(errorsOf([event({ cooldown: 0 })])).toEqual([]);
    expect(errorsOf([event({ cooldown: -2 })])).toEqual([expect.stringMatching(/^a1\.test\.card: cooldown: /)]);
  });
});

describe('lintEvents: chains', () => {
  it('flags a chain to an unknown id, even inside a roll', () => {
    const roll: Effect = { k: 'roll', stat: 'might', dc: 10, pass: [], fail: [{ k: 'chain', event: 'a1.gone' }] };
    const errors = errorsOf([withEffects([{ k: 'chain', event: 'a1.missing' }, roll])]);
    expect(errors).toHaveLength(2);
    expect(errors[0]).toMatch(/^a1\.test\.card: choice 1 effect 1 \(chain\): .*'a1\.missing'/);
    expect(errors[1]).toMatch(/^a1\.test\.card: choice 1 effect 2 \(roll\) fail effect 1 \(chain\): .*'a1\.gone'/);
  });

  it('accepts a chain to a known id', () => {
    const next = event({ id: 'a1.test.next' });
    expect(errorsOf([withEffects([{ k: 'chain', event: 'a1.test.next' }]), next])).toEqual([]);
  });
});

describe('lintEvents: templates', () => {
  it('reports every templateProblems message', () => {
    const errors = errorsOf([event({ text: '{friend.name} waves. {player.age}' })]);
    expect(errors).toHaveLength(2);
    expect(errors.every((e) => e.startsWith('a1.test.card: text: '))).toBe(true);
  });
});

describe('lintEvents: roles', () => {
  const cast = { friend: { tags: ['family'] } };

  it.each<[string, Effect]>([
    ['opinion', { k: 'opinion', role: 'ghost', d: 5 }],
    ['npcTag', { k: 'npcTag', role: 'ghost', tag: 'lambda' }],
    ['kill', { k: 'kill', role: 'ghost', cause: 'fell' }],
    ['reveal', { k: 'reveal', role: 'ghost' }],
  ])('flags an undeclared role in a %s effect', (kind, effect) => {
    const errors = errorsOf([withEffects([effect], { cast })], world);
    expect(errors).toEqual([expect.stringMatching(new RegExp(`choice 1 effect 1 \\(${kind}\\): .*'ghost'`))]);
  });

  it('flags an undeclared role in a roll branch', () => {
    const roll: Effect = { k: 'roll', stat: 'might', dc: 10, pass: [{ k: 'reveal', role: 'ghost' }], fail: [] };
    expect(errorsOf([withEffects([roll], { cast })], world)).toEqual([
      expect.stringMatching(/choice 1 effect 1 \(roll\) pass effect 1 \(reveal\): .*'ghost'/),
    ]);
  });

  it('flags an undeclared role in conditions, weightMods and requires, however deeply nested', () => {
    const ghost: Condition = { k: 'cast', role: 'ghost', field: 'alive', op: '==', v: true };
    const def = event({
      cast,
      conditions: [{ k: 'all', of: [{ k: 'not', c: ghost }] }],
      weightMods: [{ when: { k: 'any', of: [ghost] }, mul: 2 }],
      choices: [
        { label: 'Go', effects: [], requires: [ghost] },
        { label: 'Stay', effects: [] },
      ],
    });
    const errors = errorsOf([def], world);
    expect(errors).toHaveLength(3);
    expect(errors[0]).toMatch(/condition 1 \(all\) of 1 \(not\) c \(cast\): .*'ghost'/);
    expect(errors[1]).toMatch(/weightMod 1 when \(any\) of 1 \(cast\): .*'ghost'/);
    expect(errors[2]).toMatch(/choice 1 requires 1 \(cast\): .*'ghost'/);
  });

  it('accepts declared roles, optional ones included', () => {
    const def = withEffects(
      [
        { k: 'opinion', role: 'friend', d: 5 },
        { k: 'reveal', role: 'stranger' },
      ],
      {
        cast: { ...cast, stranger: { optional: true } },
        conditions: [{ k: 'cast', role: 'friend', field: 'opinion', op: '>', v: 0 }],
      },
    );
    expect(lintEvents([def], world)).toEqual({ errors: [], warnings: [] });
  });
});

describe('lintEvents: rolls', () => {
  it('flags a roll with no pass and no fail effects', () => {
    const roll: Effect = { k: 'roll', stat: 'cunning', dc: 10, pass: [], fail: [], passText: 'Yes.' };
    expect(errorsOf([withEffects([roll])])).toEqual([
      expect.stringMatching(/^a1\.test\.card: choice 1 effect 1 \(roll\): .*no pass and no fail/),
    ]);
  });

  it.each([LINT_DC_MIN - 1, LINT_DC_MAX + 1, 10.5])('flags dc %d', (dc) => {
    const roll: Effect = { k: 'roll', stat: 'cunning', dc, pass: [{ k: 'player', field: 'morale', d: 5 }], fail: [] };
    expect(errorsOf([withEffects([roll])])).toEqual([expect.stringMatching(/choice 1 effect 1 \(roll\): dc /)]);
  });

  it.each([LINT_DC_MIN, LINT_DC_MAX])('accepts dc %d', (dc) => {
    const roll: Effect = { k: 'roll', stat: 'cunning', dc, pass: [], fail: [{ k: 'player', field: 'health', d: -5 }] };
    expect(errorsOf([withEffects([roll])])).toEqual([]);
  });
});

describe('lintEvents: world references', () => {
  const unknownRefs = withEffects(
    [
      { k: 'loc', loc: 'loc_mars', field: 'unrest', d: 5 },
      { k: 'move', to: 'loc_venus' },
      { k: 'rep', fac: 'fac_nobody', d: 5 },
      { k: 'loc', loc: 'here', field: 'unrest', d: 5 },
    ],
    {
      cast: { lord: { faction: 'fac_ghosts' } },
      conditions: [
        { k: 'loc', loc: 'loc_mars', field: 'garrison', op: '>', v: 0 },
        { k: 'faction', fac: 'fac_nobody', field: 'alive', op: '==', v: true },
        { k: 'rep', fac: 'fac_ghosts', op: '>', v: 0 },
        { k: 'happened', type: 'revolt', at: 'loc_mars' },
        { k: 'happened', type: 'revolt', at: 'here' },
        { k: 'loc', loc: 'here', field: 'unrest', op: '>', v: 0 },
      ],
      text: '{lord.name} frowns.',
    },
  );

  it('flags every unknown location and faction when a world is given', () => {
    const errors = errorsOf([unknownRefs], world);
    expect(errors).toEqual([
      expect.stringMatching(/cast role 'lord': .*faction 'fac_ghosts'/),
      expect.stringMatching(/condition 1 \(loc\): .*location 'loc_mars'/),
      expect.stringMatching(/condition 2 \(faction\): .*faction 'fac_nobody'/),
      expect.stringMatching(/condition 3 \(rep\): .*faction 'fac_ghosts'/),
      expect.stringMatching(/condition 4 \(happened\): .*location 'loc_mars'/),
      expect.stringMatching(/choice 1 effect 1 \(loc\): .*location 'loc_mars'/),
      expect.stringMatching(/choice 1 effect 2 \(move\): .*location 'loc_venus'/),
      expect.stringMatching(/choice 1 effect 3 \(rep\): .*faction 'fac_nobody'/),
    ]);
  });

  it('checks nothing about ids without a world', () => {
    expect(errorsOf([unknownRefs])).toEqual([]);
  });

  it('accepts known ids', () => {
    const def = withEffects(
      [
        { k: 'move', to: 'loc_agea' },
        { k: 'rep', fac: 'fac_sons', d: 5 },
      ],
      {
        conditions: [{ k: 'happened', type: 'revolt', at: 'loc_lykos' }],
      },
    );
    expect(lintEvents([def], world)).toEqual({ errors: [], warnings: [] });
  });
});

describe('lintEvents: spine progress', () => {
  it('flags a spine event gated on a flag nothing sets', () => {
    const def = event({ kind: 'spine', conditions: [{ k: 'flag', flag: 'a1.beat9' }] });
    const { errors, warnings } = lintEvents([def]);
    expect(errors).toEqual([
      expect.stringMatching(/^a1\.test\.card: condition 1 \(flag\): .*'a1\.beat9'.*no event ever sets.*spine/),
    ]);
    expect(warnings).toEqual([]);
  });

  it('flags a spine event gated on a value nothing sets the flag to', () => {
    const setter = withEffects([{ k: 'flag', flag: 'a1.path', v: 'sons' }], { id: 'a1.spine.01' });
    const def = event({
      id: 'a1.spine.02',
      kind: 'spine',
      conditions: [{ k: 'all', of: [{ k: 'flag', flag: 'a1.path', op: '==', v: 'gold' }] }],
    });
    expect(errorsOf([setter, def])).toEqual([
      expect.stringMatching(/^a1\.spine\.02: condition 1 \(all\) of 1 \(flag\): .*'a1\.path'.*"gold"/),
    ]);
  });

  it('accepts the value when some event sets it, even inside a roll', () => {
    const roll: Effect = {
      k: 'roll',
      stat: 'might',
      dc: 8,
      pass: [{ k: 'flag', flag: 'a1.path', v: 'gold' }],
      fail: [],
    };
    const def = event({
      id: 'a1.spine.02',
      kind: 'spine',
      conditions: [{ k: 'flag', flag: 'a1.path', op: '==', v: 'gold' }],
    });
    expect(errorsOf([withEffects([roll], { id: 'a1.spine.01' }), def])).toEqual([]);
  });

  it('only warns for non-spine events and for flags under any/not', () => {
    const ambient = event({ id: 'a1.amb.one', conditions: [{ k: 'flag', flag: 'a1.never' }] });
    const spine = event({
      id: 'a1.spine.01',
      kind: 'spine',
      conditions: [{ k: 'not', c: { k: 'flag', flag: 'a1.never2' } }],
    });
    const { errors, warnings } = lintEvents([ambient, spine]);
    expect(errors).toEqual([]);
    expect(warnings).toEqual([
      expect.stringMatching(/^a1\.amb\.one: condition 1 \(flag\): .*'a1\.never'.*no event ever sets/),
      expect.stringMatching(/^a1\.spine\.01: condition 1 \(not\) c \(flag\): .*'a1\.never2'.*no event ever sets/),
    ]);
  });
});

describe('lintEvents: warnings', () => {
  it('warns about a flag set but never read', () => {
    expect(warningsOf([withEffects([{ k: 'flag', flag: 'a1.lonely', v: 1 }])])).toEqual([
      expect.stringMatching(/^a1\.test\.card: choice 1 effect 1 \(flag\): .*'a1\.lonely'.*no event ever reads/),
    ]);
  });

  it('counts a read in weightMods and requires', () => {
    const setter = withEffects([
      { k: 'flag', flag: 'a1.a', v: 1 },
      { k: 'flag', flag: 'a1.b', v: 1 },
    ]);
    const reader = event({
      id: 'a1.test.reader',
      weightMods: [{ when: { k: 'flag', flag: 'a1.a' }, mul: 2 }],
      choices: [
        { label: 'Go', effects: [], requires: [{ k: 'flag', flag: 'a1.b', op: '>', v: 0 }] },
        { label: 'Stay', effects: [] },
      ],
    });
    expect(lintEvents([setter, reader])).toEqual({ errors: [], warnings: [] });
  });

  it('warns about a cast tag no NPC has', () => {
    const def = event({ cast: { friend: { tags: ['family', 'ghost-tag'] } }, text: '{friend.name} nods.' });
    expect(warningsOf([def], world)).toEqual([
      expect.stringMatching(/^a1\.test\.card: cast role 'friend': .*'ghost-tag'/),
    ]);
  });

  it('counts a tag that an npcTag effect adds as one an NPC can have', () => {
    const tagger = withEffects([{ k: 'npcTag', role: 'friend', tag: 'sworn' }], { cast: { friend: {} } });
    const user = event({ id: 'a1.test.user', cast: { brother: { tags: ['sworn'] } } });
    expect(warningsOf([tagger, user], world)).toEqual([]);
  });

  it('does not check tags without npcTags', () => {
    const def = event({ cast: { friend: { tags: ['ghost-tag'] } } });
    expect(warningsOf([def], { locations: [], factions: [] })).toEqual([]);
  });

  it('warns about an act that can never come', () => {
    const def = event({ act: 7 as unknown as EventDef['act'] });
    expect(warningsOf([def])).toEqual([expect.stringMatching(/^a1\.test\.card: act: 7 /)]);
  });
});

describe('lintWorldOf', () => {
  it('lists the ids and every NPC tag of a world, plus the tag births add', () => {
    const state = gameState();
    const w = lintWorldOf(state);
    expect(w.locations).toEqual(Object.keys(state.world.locations).sort());
    expect(w.factions).toEqual(Object.keys(state.world.factions).sort());
    const tags = new Set(Object.values(state.npcs).flatMap((n) => n.tags));
    tags.add(BORN_TAG);
    expect(w.npcTags).toEqual([...tags].sort());
  });
});

describe('lintEvents: the Institute cohort (enrol, sort)', () => {
  const enrolCard = withEffects([{ k: 'enrol' }], { id: 'a2.spine.01_arrival', act: 2 });
  const sortCard = withEffects([{ k: 'sort', house: 'drawn' }], { id: 'a2.spine.02_sorting', act: 2 });

  it('flags a sort with no enrol in its act', () => {
    expect(errorsOf([sortCard])).toEqual([
      "a2.spine.02_sorting: choice 1 effect 1 (sort): sorts the class, but no event of act 2 enrols it ({ k: 'enrol' })",
    ]);
    expect(errorsOf([withEffects([{ k: 'enrol' }], { id: 'a1.test.enrol' }), sortCard])).toHaveLength(1);
  });

  it('accepts a sort when its act, or any act, enrols the class', () => {
    expect(lintEvents([enrolCard, sortCard], world)).toEqual({ errors: [], warnings: [] });
    const anyAct = withEffects([{ k: 'enrol' }], { id: 'any.test.enrol', act: 'any' });
    expect(errorsOf([anyAct, sortCard])).toEqual([]);
  });

  it('knows the tags and the house flag sorting gives', () => {
    const cast = withEffects([], {
      id: 'a2.spine.03_factions',
      act: 2,
      kind: 'spine',
      conditions: [{ k: 'flag', flag: 'a2.house', op: '==', v: 'pluto' }],
      cast: {
        mate: { tags: ['housemate', 'inst-mars'] },
        rival: { tags: ['house-leader'], notTags: ['housemate'] },
        proctor: { tags: ['house-proctor'] },
      },
    });
    expect(lintEvents([enrolCard, sortCard, cast], world)).toEqual({ errors: [], warnings: [] });
    expect(warningsOf([cast], world)).toEqual(
      expect.arrayContaining([
        "a2.spine.03_factions: cast role 'rival': no NPC has the tag 'housemate', and no event adds it",
      ]),
    );
  });
});
