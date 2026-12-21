// Small event content for the selection and turn tests (ticket 3.3). Card ids start with 't.' so they never look like
// real content. `card()` builds one EventDef with two plain choices; `fixtureEvents` is a whole tiny act that always
// has an eligible ambient card, for the property test. Use with gameState() from ./game.

import type { EventDef } from '../../src/sim/events/dsl';

/** One EventDef: an Act 1 ambient card with two do-nothing choices unless the overrides say otherwise. */
export function card(id: string, overrides: Partial<EventDef> = {}): EventDef {
  return {
    id,
    act: 1,
    kind: 'ambient',
    title: `Title of ${id}`,
    text: `Text of ${id}`,
    choices: [
      { label: 'First', effects: [] },
      { label: 'Second', effects: [] },
    ],
    ...overrides,
  };
}

/** Spine beat one: always open until it has fired. */
export const spineOne = card('t.spine.01', {
  kind: 'spine',
  unique: true,
  choices: [
    { label: 'Go down the shaft', effects: [{ k: 'flag', flag: 't.beat1', v: true }] },
    { label: 'Stay above', effects: [{ k: 'flag', flag: 't.beat1', v: true }] },
  ],
});

/** Spine beat two: gated by beat one's flag and a turn; choice one opens a two-card scene. */
export const spineTwo = card('t.spine.02', {
  kind: 'spine',
  unique: true,
  conditions: [
    { k: 'flag', flag: 't.beat1' },
    { k: 'turn', op: '>=', v: 2 },
  ],
  choices: [
    {
      label: 'Follow the Helldiver',
      effects: [
        { k: 'flag', flag: 't.scene', v: true },
        { k: 'chain', event: 't.chain.02b' },
      ],
    },
    { label: 'Go home', effects: [{ k: 'flag', flag: 't.beat2', v: true }] },
  ],
});

/** The second card of beat two's scene: only reachable through the chain. */
export const chainCard = card('t.chain.02b', {
  conditions: [{ k: 'flag', flag: 't.scene', op: '==', v: true }],
  choices: [
    {
      label: 'Hold the line',
      effects: [
        { k: 'flag', flag: 't.scene', v: false },
        { k: 'flag', flag: 't.beat2', v: true },
      ],
    },
    {
      label: 'Run',
      effects: [
        { k: 'flag', flag: 't.scene', v: false },
        { k: 'flag', flag: 't.beat2', v: true },
      ],
    },
  ],
});

/** A world reaction: a revolt at the player's location last season. Its chronicle line cites the revolt. */
export const revoltNews = card('t.world.revolt', {
  act: 'any',
  kind: 'world',
  cooldown: 2,
  conditions: [{ k: 'happened', type: 'revolt', at: 'here' }],
  title: 'Fire in {here.name}',
  choices: [
    {
      label: 'Join the crowd',
      effects: [
        { k: 'chronicle', text: '{player.name} marched with the rebels.' },
        { k: 'player', field: 'morale', d: 5 },
      ],
      resultText: 'You march.',
    },
    { label: 'Keep your head down', effects: [{ k: 'player', field: 'morale', d: -5 }] },
  ],
});

/** Another world reaction, to a war anywhere. */
export const warNews = card('t.world.war', {
  act: 'any',
  kind: 'world',
  cooldown: 2,
  conditions: [{ k: 'happened', type: 'war_declared' }],
});

/** The ambient card that is always eligible: work (a roll) or rest. */
export const commonDay = card('t.amb.common', {
  weight: 10,
  choices: [
    {
      label: 'Work the drill',
      effects: [
        {
          k: 'roll',
          stat: 'might',
          dc: 8,
          pass: [{ k: 'player', field: 'morale', d: 4 }],
          fail: [{ k: 'player', field: 'health', d: -6 }],
          passText: 'The drill sings for {player.name}.',
          failText: 'The drill bucks.',
        },
      ],
      resultText: 'The shift ends.',
    },
    {
      label: 'Rest',
      effects: [
        { k: 'player', field: 'morale', d: -3 },
        { k: 'player', field: 'health', d: 3 },
      ],
    },
  ],
});

/** Rare, unless the player is hurt: then its weight is multiplied. */
export const hurtDay = card('t.amb.hurt', {
  weight: 1,
  weightMods: [{ when: { k: 'player', field: 'health', op: '<', v: 50 }, mul: 50 }],
  choices: [
    { label: 'See the healer', effects: [{ k: 'player', field: 'health', d: 10 }] },
    { label: 'Push on', effects: [{ k: 'player', field: 'health', d: -10 }] },
  ],
});

/** Fires once. */
export const onceOnly = card('t.amb.once', { unique: true, weight: 4 });

/** Waits three seasons between showings. */
export const slowCard = card('t.amb.slow', { cooldown: 3, weight: 4 });

/** Needs a family member who likes the player; its first choice needs more than that. */
export const friendCard = card('t.amb.friend', {
  weight: 6,
  cast: { friend: { tags: ['family'], sameLocationAsPlayer: true, opinion: [50, 100] } },
  title: '{friend.name} at the door',
  text: '{friend.firstName} brings you bread in {here.name}.',
  choices: [
    {
      label: 'Ask {friend.name} to hide you',
      requires: [{ k: 'cast', role: 'friend', field: 'opinion', op: '>=', v: 80 }],
      effects: [{ k: 'opinion', role: 'friend', d: -5 }],
    },
    {
      label: 'Lift the haul',
      requires: [{ k: 'stat', stat: 'might', op: '>=', v: 9 }],
      effects: [{ k: 'roll', stat: 'might', dc: 15, pass: [], fail: [] }],
    },
    {
      label: 'Thank them',
      effects: [
        { k: 'opinion', role: 'friend', d: 5 },
        { k: 'roll', stat: 'cunning', dc: 6, pass: [], fail: [] },
        { k: 'roll', stat: 'lore', dc: 12, pass: [], fail: [] },
      ],
    },
  ],
});

/** Act 2 only: never drawn in Act 1. */
export const actTwoCard = card('t.amb.act2', { act: 2, weight: 1000 });

/** The whole fixture act. */
export const fixtureEvents: readonly EventDef[] = [
  spineOne,
  spineTwo,
  chainCard,
  revoltNews,
  warNews,
  commonDay,
  hurtDay,
  onceOnly,
  slowCard,
  friendCard,
  actTwoCard,
];
