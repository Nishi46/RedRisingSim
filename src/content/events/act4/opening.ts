import { RISING_HOME, RISING_THEATRE, TRUST_FLAG } from '../../../sim/constants';
import type { CastRole, ChoiceDef, Condition, Effect, EventDef, TextVariant } from '../../../sim/events/dsl';
import type { LocId, MemoryKind } from '../../../sim/types';
import { lanes } from '../../lanes';
import { KNIFE_FLAG } from '../act3/spine';
import {
  BEAT_FROM,
  command,
  exposure,
  flag,
  force,
  fromSeason,
  gate,
  health,
  morale,
  notFlag,
  onSide,
  opinion,
  optional,
  set,
  story,
  tag,
  trust,
  type Side,
} from './shared';

// Act 4, beats 1 to 4 (ticket A4.2, docs/ACT4_STORY.md): the morning after, the first march, the mask, and what winning
// costs, each from the rising side and from the Gold side.
//
// The Strike (act3/spine.ts) has already set the side, begun Act 4 and started the war, so beat 1 comes the next season.
// Its last choice ends the game with Act 3's own ending; the others set a4.beat1 and play on. Later beats use gate().
//
// Variants. The spine draws the first eligible card in id order, so a beat's cards are lettered in the order they are
// tried, and 'z' needs no one, no place and nothing of the map. 'y' is for a map where the Sons hold nothing.
// - beat 1 rising: the magistrate of Lykos, else his empty chair, else (Lykos already lost) the old galleries.
//   Gold: after the Sons' knife, else after a quiet night.
// - beat 2 rising: the lieutenant, else a Sons fighter, else alone, each with one road or two (TWO_ROADS: the other road
//   is a chained card). Gold: a place to hold, else one to retake. Whoever is with the player is tagged 'a4-second'.
// - beat 3 rising: a cell leader and the player's mother, else the cell leader, else nobody by name. Gold: a Sons
//   fighter from Lykos, else a clansman, else a voice. They are tagged 'a4-rival'.
// - beat 4 rising: a place with its servants in front of the guns. Gold: gas for Lykos, else for a place the Sons hold.
//
// NPC pronouns: only the magistrate and the player's mother have any; everyone else is worded around.

// ---------------------------------------------------------------------------------------------------------------
// Numbers

export const DC = {
  /** Beat 1, Gold: talking the table out of its example. */
  porters: 11,
  /** Beat 2, rising: people inside the place first; the road nobody expects; back up through the floor of Lykos. */
  inside: 12,
  otherRoad: 12,
  floor: 12,
  /** Beat 2, Gold: a town that wants to be held; a gate left weak; a door left open. */
  stores: 12,
  weakGate: 12,
  openDoor: 13,
  /** Beat 3: the names of your crew; a Gold's answer to a Red's question. */
  names: 12,
  deny: 12,
  /** Beat 4, rising: the servants out by night; terms for the Golds. Gold: refusing well; an empty gallery. */
  byNight: 12,
  terms: 14,
  /** Beat 4, rising, with no city to take: a body in your clothes; a lamp on the line. */
  body: 13,
  lamp: 12,
  refuse: 13,
  empty: 13,
} as const;
/** What a full march costs in command, and what a small one does. */
export const MARCH_COST = { full: 14, small: 7 } as const;
/** The garrison a Lykos won back from below begins with: thinner than the rising's first one. */
export const FLOOR_GARRISON = 12;

// ---------------------------------------------------------------------------------------------------------------
// Conditions and small builders

const HOLDS_NOTHING: Condition = { k: 'holds', fac: 'fac_sons', op: '==', v: 0 };
const held = (loc: LocId): Condition => ({ k: 'holds', fac: 'fac_sons', among: [loc], op: '>=', v: 1 });
const LYKOS_HELD = held(RISING_HOME);
const DARROW: Condition = { k: 'playing', npc: 'npc_darrow' };
/** Hanged at Lykos and cut down by the Sons, as in Act 3. */
const HANGED: Condition = { k: 'any', of: [flag('a1.cut_down'), flag('d1.hanged')] };
const SONS_DOUBT: Condition = { k: 'flag', flag: TRUST_FLAG, op: '<=', v: 1 };

/** The Sons could march on this place: they don't hold it, and hold one a lane away. */
const inReach = (loc: LocId): Condition => ({
  k: 'all',
  of: [
    { k: 'not', c: held(loc) },
    {
      k: 'holds',
      fac: 'fac_sons',
      among: lanes
        .flatMap((l) => (l.a === loc ? [l.b] : l.b === loc ? [l.a] : []))
        .filter((l) => RISING_THEATRE.includes(l)),
      op: '>=',
      v: 1,
    },
  ],
});
/** At least two places to march on, so that the card about the other road (rank 1) always has one. */
export const TWO_ROADS: Condition = {
  k: 'any',
  of: RISING_THEATRE.flatMap((a, i) =>
    RISING_THEATRE.slice(i + 1).map((b): Condition => ({ k: 'all', of: [inReach(a), inReach(b)] })),
  ),
};

const loc = (where: LocId | 'place' | 'here', field: 'unrest' | 'oppression' | 'resentment', d: number): Effect => ({
  k: 'loc',
  loc: where,
  field,
  d,
});
const garrison = (where: LocId | 'place', d: number): Effect => ({ k: 'garrison', loc: where, d });
const march: Effect = { k: 'march', on: 'place' };
const remember = (role: string, kind: MemoryKind, note: string): Effect => ({ k: 'remember', role, kind, note });
const roll = (
  stat: 'might' | 'cunning' | 'bearing',
  dc: number,
  passed: [Effect[], string],
  failed: [Effect[], string],
): Effect => ({ k: 'roll', stat, dc, pass: passed[0], passText: passed[1], fail: failed[0], failText: failed[1] });

const SPINE = { act: 4, kind: 'spine', unique: true } as const;

// ---------------------------------------------------------------------------------------------------------------
// Beat 1: the morning after

const morningGate = (side: Side): Condition[] => [onSide(side), notFlag('a4.beat1'), fromSeason(BEAT_FROM.morning)];
export const STORY_ENDS = 'Let the story end here';
/** The tag the game screen sets the last choice of beat 1 apart by. */
export const ENDS_STORY_TAG = 'endsStory';

/** Act 3's endings, as they were before Act 4 followed them. */
export const RISING_END =
  'The rising starts with you and does not stop. Lykos is the first mine to stop digging, and not the last. You will ' +
  'not live to see where it ends. You lived to see it start.';
export const GOLD_END =
  'You keep your rank, your ships and your face, and leave the war in the mines to others. You do good where a Gold ' +
  'can, quietly, and it is never enough. Some nights you dream of the dark under Lykos, and wake in silk, and cannot ' +
  'say which is the dream.';
export const KNIFE_END =
  'They came for you in the night, Reds with your old accent, and your guards killed them all. The mines have risen ' +
  'since, and others are sent to see to it. You keep your rank and your face. You do not keep the names of the dead. ' +
  'You never asked them.';

const endHere = (text: string): ChoiceDef => ({
  label: STORY_ENDS,
  tags: [ENDS_STORY_TAG],
  effects: [{ k: 'end', status: 'won', text }],
});

/** Every rising answer but the last takes the player down to Lykos. */
const inLykos = (extra: Effect[]): Effect[] => [set('a4.beat1'), { k: 'move', to: RISING_HOME }, ...extra];

const morningRising: EventDef[] = [
  {
    ...SPINE,
    id: 'a4.spine.01_morning_a_magistrate',
    title: 'The morning after',
    cast: { magistrate: { color: ['copper'], tags: ['mine-magistrate'] } },
    conditions: [...morningGate('rising'), LYKOS_HELD],
    text:
      'Lykos is yours, and nobody knows what that means yet. The drills are off. Children are riding the lift cage up ' +
      'and down. In the common they have stood {magistrate.name} on a crate with his chain of office still on, and ' +
      'they have waited for you to come before doing anything else. There are two questions, the elders say. What ' +
      'happens to him? And when Lykos wants something now, who says so?',
    variants: [
      {
        when: [HANGED],
        text:
          'You come back to the common at Lykos, where they hanged you. The scaffold is still up. Somebody has put ' +
          '{magistrate.name} on it, with his chain of office round his neck and nothing else round it so far. The ' +
          'drills are off, and every clan is here. They have waited for you, the elders say, because there are two ' +
          'questions. What happens to him? And who speaks for Lykos, now that he doesn’t?',
      },
      {
        when: [DARROW],
        text:
          'You learned to walk in this common. Your father was hanged in it. This morning the drills are off, ' +
          'Gamma and Lambda are sharing a bench, and {magistrate.name} stands on a crate with his chain of office ' +
          'still on. They have waited for you. There are two questions, the elders say. What happens to him? And ' +
          'when Lykos wants something now, who says so?',
      },
    ],
    choices: [
      {
        label: 'Leave him to the common, and let the crowd speak for Lykos',
        effects: inLykos([
          { k: 'kill', role: 'magistrate', cause: 'was hanged by the crowd in the common at Lykos' },
          command(6),
          morale(-10),
          loc(RISING_HOME, 'resentment', -10),
          loc(RISING_HOME, 'unrest', 12),
        ]),
        resultText:
          'It is quick, and very loud. Afterwards the crowd stays where it is and looks about for something else to ' +
          'decide.',
      },
      {
        label: 'Give him a trial, with the elders for judges',
        effects: inLykos([
          command(-10),
          morale(6),
          loc(RISING_HOME, 'unrest', -10),
          opinion('magistrate', 10),
          remember('magistrate', 'spared', 'you gave them a trial when Lykos wanted a rope'),
        ]),
        resultText:
          'It takes nine days and eighty witnesses, and the army sits and eats while it waits. The elders give him a ' +
          'drill and a quota. The next time Lykos wants something, it goes to the elders.',
      },
      {
        label: 'Put him back at his desk: he knows where the food is',
        effects: inLykos([
          force('fac_sons', 'reserve', 8),
          command(4),
          trust(-1),
          loc(RISING_HOME, 'resentment', 10),
          opinion('magistrate', 20),
          remember('magistrate', 'owed', 'you kept them at their desk when Lykos wanted a rope'),
        ]),
        resultText:
          'He finds you four months of flour that were never in the ledgers. He finds it in one afternoon. You speak ' +
          'for Lykos, then, and he counts for it, and people cross the road from you both.',
      },
      endHere(RISING_END),
    ],
  },
  {
    ...SPINE,
    id: 'a4.spine.01_morning_b_chair',
    title: 'The morning after',
    conditions: [...morningGate('rising'), LYKOS_HELD],
    text:
      'Lykos is yours, and nobody knows what that means yet. The drills are off. Children are riding the lift cage up ' +
      'and down. The magistrate’s house stands open, and there is a queue outside it all the same, because for as ' +
      'long as anyone remembers that is where you went to ask for things. They ask you instead. Bread, lamp oil, a ' +
      'cousin in the cells. When Lykos wants something now, who says so?',
    variants: [
      {
        when: [HANGED],
        text:
          'You come back to the common at Lykos, where they hanged you, and find it full of washing. The drills are ' +
          'off. The magistrate’s house is empty, and there is a queue at the door all the same, because that is ' +
          'where you have always gone to ask for things. When they see you the queue turns round. Somebody has to ' +
          'speak for Lykos, says the woman at the front, and is it you?',
      },
    ],
    choices: [
      {
        label: 'Let the clan elders speak for it',
        effects: inLykos([command(-8), morale(6), loc(RISING_HOME, 'unrest', -10)]),
        resultText:
          'They meet for six hours and agree about the lamp oil. It is slow, and it is theirs. Your captains ask ' +
          'whether the war is going to have to wait for them.',
      },
      {
        label: 'Put the Sons in the magistrate’s house',
        effects: inLykos([
          command(6),
          trust(1),
          { k: 'garrison', loc: RISING_HOME, d: 6 },
          loc(RISING_HOME, 'oppression', 12),
          loc(RISING_HOME, 'resentment', 6),
        ]),
        resultText:
          'By evening there is a list, a guard on the flour and a curfew, for now. The queue moves faster. It has ' +
          'stopped talking.',
      },
      endHere(RISING_END),
    ],
  },
  {
    ...SPINE,
    id: 'a4.spine.01_morning_z',
    title: 'The morning after',
    conditions: morningGate('rising'),
    text:
      'You spend the morning in an old gallery under Lykos, counting. So many rifles, so many people who can use one, ' +
      'so many days of flour. It has gone round the mines by now that a Red put on a Gold face and turned it on them, ' +
      'and nobody can agree on what comes next. One by one they stop arguing, and look at you.',
    choices: [
      {
        label: 'Keep them hidden, and keep counting',
        effects: inLykos([force('fac_sons', 'reserve', 8), command(-5), morale(-5)]),
        resultText: 'Every night a few more come down the old shafts. Every night there is a little less in the pot.',
      },
      {
        label: 'Send word to every mine that this is only the start',
        effects: inLykos([command(6), force('fac_sons', 'reserve', -5), loc(RISING_HOME, 'unrest', 15)]),
        resultText:
          'The runners go out by the vents. Not all of them come back. The ones who do say people were listening.',
      },
      endHere(RISING_END),
    ],
  },
];

const goldMorningChoices = (end: string): ChoiceDef[] => [
  {
    label: 'Give them their example',
    effects: [
      set('a4.beat1'),
      exposure(-12),
      command(6),
      morale(-16),
      trust(-1),
      loc(RISING_HOME, 'resentment', 10),
      loc('here', 'resentment', 8),
      story('Nineteen Red porters were hanged from a gate at {here.name}, with the leave of {player.name}.', 'world'),
    ],
    resultText:
      'You nod, and go on nodding until somebody leaves to see to it. The pictures go down to the mines that evening. ' +
      'You are careful to look at one, since the others are looking.',
  },
  {
    label: 'Ask who will carry the crates when they have hanged the porters',
    effects: [
      set('a4.beat1'),
      roll(
        'bearing',
        DC.porters,
        [
          [exposure(-3), trust(1), morale(4)],
          'You sound bored, and a little hungry. Somebody laughs. The porters are back at work by noon, and nobody at ' +
            'the table remembers whose idea it was.',
        ],
        [
          [exposure(9), command(-6)],
          'You say it a shade too fast. They hang four, as a compromise, and a captain asks where you learned to ' +
            'worry about porters.',
        ],
      ),
    ],
  },
  {
    label: 'Change the subject: ask for the command against Lykos',
    effects: [set('a4.beat1'), command(12), exposure(3), morale(-8), trust(-1)],
    resultText:
      'They are so pleased to give it to somebody that the porters are forgotten, and let out two days later by a ' +
      'clerk who needs the room. You have an army now, and you know which way it is pointed.',
  },
  endHere(end),
];

const morningGold: EventDef[] = [
  {
    ...SPINE,
    id: 'a4.spine.01_morning_g1_knife',
    title: 'The morning after',
    conditions: [...morningGate('gold'), flag(KNIFE_FLAG)],
    text:
      'They have changed the carpet where the Sons died. Nobody at breakfast mentions it. The mines have risen, there ' +
      'is an army in Lykos, and down in the yard they have locked up nineteen Red porters, because somebody let those ' +
      'men in and the porters were on shift. "Hang them from the gate," a captain says, "and send the pictures down." ' +
      'It is your life they were after, so they look to you.',
    choices: goldMorningChoices(KNIFE_END),
  },
  {
    ...SPINE,
    id: 'a4.spine.01_morning_g2',
    title: 'The morning after',
    conditions: morningGate('gold'),
    text:
      'It is on every screen at breakfast. The mines have risen, and there is an army in Lykos. The officers at your ' +
      'table have stopped eating. Down in the yard are nineteen Red porters, taken off the night shift and locked in ' +
      'a pen for being Red. "Hang them from the gate," a captain says, "and send the pictures down." Then they wait, ' +
      'because you outrank them and you have not said anything.',
    variants: [
      {
        when: [HANGED],
        text:
          'The mines have risen, and there is an army in Lykos. The officers at your table have stopped eating to ' +
          'watch it. Down in the yard are nineteen Red porters, locked in a pen for being Red. "Hang them from the ' +
          'gate," a captain says, "and send the pictures down. They mind a hanging." You know a good deal about ' +
          'that. You have your hand flat on the table, away from your neck, when they turn to hear what you think.',
      },
    ],
    choices: goldMorningChoices(GOLD_END),
  },
];

// ---------------------------------------------------------------------------------------------------------------
// Beat 2: the first march

const marched = set('a4.beat2');
const SECOND = 'a4-second';
const marchGate = (side: Side): Condition[] => [onSide(side), ...gate('a4.beat1', 'a4.beat2', BEAT_FROM.march)];
const OTHER_ROAD = 'a4.spine.02_march_other';

/** Whoever has not come to dislike the player. */
const LIEUTENANT: CastRole = { tags: ['a3-lieutenant'], opinion: [0, 100] };
const CELL: CastRole = { tags: ['sons-cell'], notTags: ['etiquette-tutor', 'carver'] };

const digIn: ChoiceDef = {
  label: 'Stay, drill, and make them come to you',
  effects: [marched, tag('second', SECOND), force('fac_sons', 'reserve', 10), garrison('place', 8), command(-3)],
  resultText:
    'You give the order to dig instead. By the season’s end your people can load in the dark. So, the scouts say, can ' +
    'the garrison at {place}, which is a good deal bigger than it was.',
};

const marchChoices = (roads: boolean): ChoiceDef[] => [
  {
    label: 'March on {place} with everyone who can carry a rifle',
    effects: [marched, tag('second', SECOND), garrison('place', -5), march, command(-MARCH_COST.full), morale(5)],
    resultText:
      'The column goes out on the {place} road singing. You let them. They will stop by themselves when they see it.',
  },
  {
    label: 'Get people inside {place} first, with mops and trays',
    effects: [
      marched,
      tag('second', SECOND),
      command(-MARCH_COST.small),
      roll(
        'cunning',
        DC.inside,
        [
          [garrison('place', -10), march],
          'Nobody looks at a sweeper. By the time the column sets out, half the guns on that side of {place} will not ' +
            'fire, and the sweepers have gone home.',
        ],
        [
          [garrison('place', 5), force('fac_sons', 'reserve', -6), morale(-6), march],
          'One of them is asked for a pass. The rest are found by supper. The column goes anyway, and {place} knows ' +
            'which road to watch.',
        ],
      ),
    ],
  },
  digIn,
  ...(roads
    ? [
        {
          label: 'Ask where the other road goes',
          effects: [tag('second', SECOND), { k: 'chain', event: OTHER_ROAD }],
        } satisfies ChoiceDef,
      ]
    : []),
];

const marchText = (named: boolean): string =>
  (named
    ? '{second.name} turns a mine map over and draws the surface on the back of it. '
    : 'You turn a mine map over and draw the surface on the back of it. ') +
  'Your thumb covers everything the Sons hold. The road out of it goes to {place}, which is the thinnest held of ' +
  'anything you can reach, and still held by people who do this for a living. Yours have been soldiers for about as ' +
  'long as the bread in their packs. ' +
  (named
    ? '"If we wait, they come to us," says {second.firstName}. "If we go, we pick the day."'
    : 'If you wait, they will come to you. If you go, you get to pick the day.');

const marchVariants = (named: boolean): TextVariant[] => [
  {
    when: [SONS_DOUBT],
    text:
      'The cells have sent you a map with {place} already ringed in red. Nobody will say who ringed it. ' +
      (named
        ? '{second.name} turns it round, and round again. "They’re right, though," says {second.firstName}. "It’s '
        : 'They are right, all the same. It is ') +
      'the thinnest held of anything you can reach.' +
      (named ? '" ' : ' ') +
      'It is still held by people who do this for a living, and yours learned to load a rifle this month. The cells ' +
      'would like an answer soon. They would like it to be yes.',
  },
  {
    when: [DARROW],
    text:
      'It is a little like a drill crew. You have the reach of the thing in your head, and forty people behind you ' +
      'waiting to be told it is safe. ' +
      (named ? '{second.name} puts a finger on the map' : 'You put a finger on the map') +
      ', on {place}: the thinnest held of anything you can reach, and held all the same by people who do this for a ' +
      'living. No Helldiver ever got paid for looking at a seam. Plenty got buried for not looking.',
  },
];

const marchRising: EventDef[] = [
  { key: 'a_lieutenant', role: LIEUTENANT },
  { key: 'b_cell', role: CELL },
  { key: 'c_alone', role: null },
].flatMap(({ key, role }) =>
  [true, false].map((roads): EventDef => ({
    ...SPINE,
    id: `a4.spine.02_march_${key}_${roads ? '1_roads' : '2_road'}`,
    title: 'The first march',
    place: { pick: 'march' },
    // With nobody to name, 'second' is a role that can't be filled, and its effects do nothing.
    cast: { second: role ?? optional(CELL) },
    conditions: [...marchGate('rising'), ...(roads ? [TWO_ROADS] : [])],
    text: marchText(role !== null),
    variants: marchVariants(role !== null),
    choices: marchChoices(roads),
  })),
);

const otherRoad: EventDef = {
  ...SPINE,
  id: OTHER_ROAD,
  trigger: 'chain',
  title: 'The other road',
  place: { pick: 'march', rank: 1 },
  cast: { second: optional({ tags: [SECOND] }) },
  text:
    'The other road goes to {place}. It is no softer than the first, and the way there is worse. Nobody would choose ' +
    'it. That is the case for it: nobody in {place} thinks you will either, and people who are not expecting anyone ' +
    'sleep with their boots off.',
  choices: [
    {
      label: 'March on {place}, fast and at night',
      effects: [
        marched,
        tag('second', SECOND),
        command(-MARCH_COST.full),
        roll(
          'might',
          DC.otherRoad,
          [
            [garrison('place', -14), march, morale(6)],
            'You walk at the front for three nights, so nobody can say it can’t be done. The outposts at {place} are ' +
              'taken in their socks.',
          ],
          [
            [garrison('place', -4), march, health(-15)],
            'The road is worse than the map. You reach {place} a day late, in daylight, and they have had their ' +
              'breakfast.',
          ],
        ),
      ],
    },
    {
      label: 'Send a small column, and keep the rest back',
      effects: [
        marched,
        tag('second', SECOND),
        command(-MARCH_COST.small),
        force('fac_sons', 'reserve', -6),
        garrison('place', -3),
        march,
      ],
      resultText:
        'Six hundred go down the {place} road and you are not one of them. You had not known how long it takes six ' +
        'hundred people to pass a door.',
    },
    digIn,
  ],
};

const marchLost: EventDef = {
  ...SPINE,
  id: 'a4.spine.02_march_y_lost',
  title: 'Under the wire',
  cast: { second: optional(CELL) },
  conditions: [...marchGate('rising'), HOLDS_NOTHING],
  text:
    'It has not gone as you told people it would. The Sons do not hold a single town tonight. Lykos is behind somebody ' +
    'else’s wire, and what is left of the army lives in the galleries nobody ever mapped, right underneath it. ' +
    'Through the rock you can hear boots, and a kettle. There is a way up. Miners made it, so it comes out in a ' +
    'pantry.',
  choices: [
    {
      label: 'Go up through the floor of Lykos',
      effects: [
        marched,
        tag('second', SECOND),
        command(-MARCH_COST.small),
        roll(
          'might',
          DC.floor,
          [
            [{ k: 'take', loc: RISING_HOME, by: 'fac_sons', garrison: FLOOR_GARRISON }, morale(12)],
            'You come up among the flour sacks with a drill bit in your hand. By morning the wire round Lykos is ' +
              'facing the other way.',
          ],
          [
            [force('fac_sons', 'reserve', -10), health(-20), morale(-5)],
            'Somebody is in the pantry. You get most of them back down the hole, and pull the shelf over it yourself.',
          ],
        ),
      ],
    },
    {
      label: 'Stay down there and grow',
      effects: [
        marched,
        tag('second', SECOND),
        force('fac_sons', 'reserve', 12),
        morale(-10),
        loc(RISING_HOME, 'unrest', 5),
      ],
      resultText:
        'They come down in ones and twos, with a blanket and a grudge each. It is a bigger army every week, and it ' +
        'has not seen the sky since you promised it one.',
    },
    {
      label: 'Cut throats at the wire, a few each night',
      effects: [
        marched,
        tag('second', SECOND),
        garrison(RISING_HOME, -7),
        command(4),
        morale(-6),
        loc(RISING_HOME, 'oppression', 10),
      ],
      resultText:
        'It works. They hang somebody for each of theirs, out of the nearest doorway, and it goes on working.',
    },
  ],
};

const marchIdle: EventDef = {
  ...SPINE,
  id: 'a4.spine.02_march_z',
  title: 'What the army is for',
  cast: { second: optional(CELL) },
  conditions: marchGate('rising'),
  text:
    'You have an army, and this season nobody can show you a road worth sending it down. That turns out to be harder ' +
    'on it than marching. There have been fights over boots. A cook has been made a captain by the people who like ' +
    'his soup. Your real captains want to know what the army is for until you need it.',
  choices: [
    {
      label: 'Drill it until it is too tired to fight itself',
      effects: [marched, tag('second', SECOND), command(8), morale(-6)],
      resultText: 'They hate you by name now, and in step.',
    },
    {
      label: 'Send it home to dig, plant and mend until you call',
      effects: [marched, tag('second', SECOND), command(-8), morale(8), force('fac_sons', 'reserve', 6)],
      resultText: 'Two in three come back when you call, and each of them brings a cousin. You try not to do the sum.',
    },
  ],
};

/** Act 3's lieutenant, unless that was a fighter of the Sons, who has gone where you would expect. */
const OFFICER: CastRole = { tags: ['a3-lieutenant'], notTags: ['sons-cell'] };
const GOLD_SECOND: readonly { key: string; role: CastRole | null }[] = [
  { key: 'a_lieutenant', role: OFFICER },
  { key: 'b_sergeant', role: { color: ['gray'], tags: ['garrison'], notTags: ['garrison-captain'] } },
  { key: 'c_alone', role: null },
];

/** Holding a town means going there, if you are not in it already. */
const thither: Effect = { k: 'move', to: 'place' };

const holdTown: EventDef[] = GOLD_SECOND.map(({ key, role }): EventDef => ({
  ...SPINE,
  id: `a4.spine.02_hold_${key}`,
  title: 'A town to hold',
  place: { pick: 'threatened' },
  cast: { second: role ?? optional(OFFICER) },
  conditions: marchGate('gold'),
  text:
    'The order is two lines long. The rising wants {place}, and you are to see that it doesn’t get it. ' +
    (role
      ? '{second.name} reads it over your arm and goes to look at the walls. '
      : 'You read it twice, for company. ') +
    'The lowColors of {place} have been told that a Peerless will keep them safe. They will look at the scar and ' +
    'step off the pavement to let you by, and there is not one of them you will be able to tell.',
  variants: [
    {
      when: [SONS_DOUBT],
      text:
        'You are to hold {place}, says the order, and there is a map with it, and a list of the people there who are ' +
        'thought to be waiting for the Sons. It is a long list. ' +
        (role ? '{second.name} asks how long you mean to be at it. ' : 'It is most of a street. ') +
        'You look down it for a name you know, and then for what you would do if you found one. The rising is not ' +
        'far off. You have until it gets there.',
    },
  ],
  choices: [
    {
      label: 'Hold it the Gold way: wire, curfew, a gun on every roof',
      effects: [
        marched,
        thither,
        tag('second', SECOND),
        garrison('place', 12),
        loc('place', 'oppression', 15),
        loc('place', 'resentment', 10),
        exposure(-8),
        morale(-9),
        trust(-1),
      ],
      resultText:
        'By the third night {place} is so safe that nobody in it goes outside. Your report is passed round as an ' +
        'example of how these things are done.',
    },
    {
      label: 'Open the stores, and ask the town to hold itself',
      effects: [
        marched,
        thither,
        tag('second', SECOND),
        roll(
          'bearing',
          DC.stores,
          [
            [garrison('place', 10), loc('place', 'unrest', -15), command(5), exposure(3)],
            'You make it sound like strategy. They eat, they sandbag their own street, and some of them will stand ' +
              'on it with your soldiers when the Sons come. You had half hoped they would say no.',
          ],
          [
            [garrison('place', 3), exposure(9), command(-6)],
            'They take the bread and wait for the trick. Your officers watch a Peerless hand out loaves, and one of ' +
              'them writes home about it.',
          ],
        ),
      ],
    },
    {
      label: 'Hold it badly: leave one gate to the wrong company',
      effects: [
        marched,
        thither,
        tag('second', SECOND),
        roll(
          'cunning',
          DC.weakGate,
          [
            [garrison('place', -10), trust(1), exposure(3)],
            'It looks like an ordinary mistake, three signatures deep, and none of them yours. The Sons will find ' +
              'the gate. They find everything else.',
          ],
          [
            [garrison('place', -4), exposure(14), command(-8)],
            'A sergeant finds it first, and mends it, and asks you in front of the others who drew up the roster.',
          ],
        ),
      ],
    },
    {
      label: 'Send your regrets, and take to your bed',
      effects: [marched, tag('second', SECOND), command(-15), exposure(6), morale(4)],
      resultText:
        'A fever, you write. They put somebody else over {place}. Half your officers go too, and are not in a hurry to ' +
        'come back to a Peerless who gets fevers.',
    },
  ],
}));

const retakeTown: EventDef = {
  ...SPINE,
  id: 'a4.spine.02_hold_d_retake',
  title: 'A town to take back',
  place: { pick: 'held' },
  cast: { second: optional(OFFICER) },
  conditions: [...marchGate('gold'), { k: 'faction', fac: 'fac_sovereign', field: 'alive', op: '==', v: true }],
  text:
    'There is nothing left for you to hold, so you are given {place} to take back. The Sons have it. The order comes ' +
    'from the Sovereign’s own staff, with a drawing of the streets, the wells marked in blue, and a note to say that ' +
    'the inhabitants may be regarded as the enemy. It does not say from what age.',
  choices: [
    {
      label: 'Take it back street by street',
      effects: [
        marched,
        tag('second', SECOND),
        { k: 'war', op: 'start', attacker: 'fac_sovereign', defender: 'fac_sons', target: 'place' },
        garrison('place', -6),
        command(6),
        exposure(-6),
        morale(-12),
        trust(-1),
      ],
      resultText:
        'You go in with the first company. A window at a time, a stair at a time. They shout to each other as they ' +
        'fall back, and you understand every word.',
    },
    {
      label: 'Sit outside, and let hunger do it',
      effects: [
        marched,
        tag('second', SECOND),
        force('fac_sons', 'reserve', -8),
        loc('place', 'unrest', 15),
        loc('place', 'resentment', 8),
        command(-3),
        morale(-5),
      ],
      resultText: 'It is very quiet work. The wind is from {place} most evenings, and nobody there is cooking.',
    },
    {
      label: 'Lose your way to it',
      effects: [marched, tag('second', SECOND), command(-12), exposure(8), trust(1)],
      resultText:
        'A bridge out, a wrong valley, a week of fog that nobody else seems to have had. Word of it reaches the Sons, ' +
        'who are not sure what to make of you.',
    },
  ],
};

const holdOver: EventDef = {
  ...SPINE,
  id: 'a4.spine.02_hold_y_over',
  title: 'They say it is over',
  cast: { second: optional(OFFICER) },
  conditions: [...marchGate('gold'), HOLDS_NOTHING],
  text:
    'It is over, they say at dinner. The Sons do not hold a town anywhere. You are given the watch on Lykos, which is ' +
    'what you give an officer when there is nothing left to do: a wire fence, a gatehouse, and a hole in the ground ' +
    'with everyone who ever knew you at the bottom of it. The gate is locked at ten. You have the key.',
  choices: [
    {
      label: 'Double the watch, and keep the key',
      effects: [
        marched,
        tag('second', SECOND),
        garrison(RISING_HOME, 10),
        loc(RISING_HOME, 'oppression', 10),
        exposure(-8),
        morale(-8),
      ],
      resultText: 'You sleep with it round your neck. Nothing happens, every night, for the whole of the season.',
    },
    {
      label: 'Leave the gate off the latch, one night',
      effects: [
        marched,
        tag('second', SECOND),
        roll(
          'cunning',
          DC.openDoor,
          [
            [{ k: 'take', loc: RISING_HOME, by: 'fac_sons', garrison: FLOOR_GARRISON }, trust(1), exposure(8)],
            'By morning Lykos is theirs again, and a lock has been found to be faulty. You sign the report on the lock.',
          ],
          [
            [exposure(16), command(-8)],
            'A corporal tries the gate at eleven, because he is a careful man. He locks it, and tells you so, and ' +
              'waits to see if you will say anything.',
          ],
        ),
      ],
    },
    {
      label: 'Have bread left at the fence',
      tags: ['redInstinct'],
      effects: [
        marched,
        tag('second', SECOND),
        exposure(8),
        morale(8),
        loc(RISING_HOME, 'unrest', -8),
        loc(RISING_HOME, 'resentment', -6),
      ],
      resultText: 'It is gone each morning. On the fourth there is a paper flower on the wire where the bread was.',
    },
  ],
};

const holdIdle: EventDef = {
  ...SPINE,
  id: 'a4.spine.02_hold_z',
  title: 'No orders',
  cast: { second: optional(OFFICER) },
  conditions: marchGate('gold'),
  text:
    'The staff has no town for you this season. It has a great many maps, and an argument about whose fault they are. ' +
    'Your soldiers clean their rifles and read the lists of the dead. You are asked for your view of the war, in ' +
    'writing, by somebody who has already written his own.',
  choices: [
    {
      label: 'Write what they want to read',
      effects: [marched, tag('second', SECOND), exposure(-8), command(4), morale(-8), trust(-1)],
      resultText: 'More wire, more rope, less soup. It is the easiest thing you have ever written, and it is adopted.',
    },
    {
      label: 'Write that a fed mine does not rise',
      effects: [marched, tag('second', SECOND), exposure(8), command(-5), morale(8)],
      resultText: 'It comes back with one word underlined. The word is "fed", and there is a question mark after it.',
    },
  ],
};

// ---------------------------------------------------------------------------------------------------------------
// Beat 3: the mask

const masked = set('a4.beat3');
const RIVAL = 'a4-rival';
const maskGate = (side: Side): Condition[] => [onSide(side), ...gate('a4.beat2', 'a4.beat3', BEAT_FROM.mask)];

/** Someone in the cells who never saw the Carver's work done, and isn't already the player's right hand. */
const CELL_LEADER: CastRole = {
  color: ['red'],
  tags: ['sons-cell'],
  notTags: ['carve-plan', 'player-family', SECOND],
  opinion: [-100, 60],
};
const MOTHER: CastRole = { color: ['red'], tags: ['player-family', 'parent'], sameLocationAsPlayer: true };

/** What a card does to its rival, left out when it has none. */
const toRival = (named: boolean, ...effects: Effect[]): Effect[] => (named ? [tag('rival', RIVAL), ...effects] : []);

const TOUCH = (named: boolean): ChoiceDef => ({
  label: 'Let them come up and touch it, everyone who wants to',
  effects: [masked, morale(-9), trust(1), command(3), ...toRival(named, opinion('rival', 5))],
  resultText:
    'It takes until midnight. They press the cheekbones and look at their fingers. A child asks if it comes off. Some ' +
    'of them say sorry afterwards, and you are never sure what for.',
});
const NAMES = (named: boolean): ChoiceDef => ({
  label: 'Say the names of your old crew, and how each of them died',
  effects: [
    masked,
    ...toRival(named),
    roll(
      'bearing',
      DC.names,
      [
        [command(12), ...(named ? [opinion('rival', 15)] : [])],
        'You say them the way it is done below, last down first. By the fourth name people are saying them with you.' +
          (named ? ' {rival.firstName} does not, but takes off the cap.' : ''),
      ],
      [
        [command(-10), morale(-5), ...(named ? [opinion('rival', -15)] : [])],
        'The names are right. The mouth is wrong. You can hear yourself, a Gold reading out a list of dead Reds, and ' +
          'they have all heard that before.',
      ],
    ),
  ],
});

const maskChoices: ChoiceDef[] = [
  TOUCH(true),
  NAMES(true),
  {
    label: 'Take {rival.firstName}’s people away, and give them to somebody else',
    effects: [
      masked,
      tag('rival', RIVAL),
      command(9),
      trust(-1),
      opinion('rival', -40),
      remember('rival', 'wronged', 'you took their cell from them in front of everyone'),
    ],
    resultText:
      'It is done in a minute, by people with rifles, in front of everyone. Nobody else has anything to say about ' +
      'your face. {rival.firstName} looks at it a last time, to be sure of knowing it again.',
  },
  {
    label: 'Let {rival.firstName} go, with whoever wants to follow',
    effects: [
      masked,
      tag('rival', RIVAL),
      command(-8),
      force('fac_sons', 'reserve', -5),
      morale(3),
      opinion('rival', 15),
      remember('rival', 'spared', 'you let them walk out with their own people and their rifles'),
    ],
    resultText:
      'About one in ten get up. They take their rifles, and you let them. It is still the same war, {rival.firstName} ' +
      'says at the door. It just won’t be yours.',
  },
];

const maskVariants: TextVariant[] = [
  {
    when: [HANGED],
    text:
      'Some of the people in this hall were in the common the day you were hanged. They have been sorry about it ever ' +
      'since. Now a Gold stands up and says it is all right, it was you. Nobody knows where to look. {rival.name}, who ' +
      'leads a cell and has lost half of it, gets up at the back. "I went to that hanging," says {rival.firstName}. ' +
      '"I’ll fight for the one who was on the rope. I won’t take orders from that."',
  },
  {
    when: [DARROW],
    text:
      'They remember a Helldiver, a skinny one with quick red hands, who thought well of himself. They have been told ' +
      'that this is him. A hall full of people looks from the scar to the hands, which are the wrong size now, and ' +
      'waits for somebody to say it. {rival.name}, who leads a cell, does. "I’d follow Lambda’s boy anywhere," says ' +
      '{rival.firstName}. "You show me where he is."',
  },
];

const maskRising: EventDef[] = [
  {
    ...SPINE,
    id: 'a4.spine.03_mask_a_mother',
    title: 'The mask',
    cast: { mother: MOTHER, rival: CELL_LEADER },
    conditions: maskGate('rising'),
    text:
      'They have all heard about it. Seeing it is different. When you take the helmet off the hall goes quiet, and your ' +
      'mother walks up through the middle of it. {mother.firstName} looks at what the Carver made for as long as she ' +
      'needs to, and does up your collar. That settles it for some. Not for {rival.name}, who leads a cell. "I’d follow ' +
      '{player.clan}," says {rival.firstName}. "I won’t follow that face. I’ve seen what it does."',
    variants: [
      {
        when: [HANGED],
        text:
          'Your mother has already been to your hanging. She was told since that you lived, and told about the face, ' +
          'and she walks up through the quiet hall to see for herself. She ' +
          'looks for as long as she needs to. Then she does up your collar. That settles it for some. Not for ' +
          '{rival.name}, who leads a cell. "I’d follow {player.clan}," says {rival.firstName}. "I won’t follow that ' +
          'face. I’ve seen what it does."',
      },
    ],
    choices: maskChoices,
  },
  {
    ...SPINE,
    id: 'a4.spine.03_mask_b_cell',
    title: 'The mask',
    cast: { rival: CELL_LEADER },
    conditions: maskGate('rising'),
    text:
      'They have all heard about it. Seeing it is different. When you take the helmet off the hall goes quiet, and the ' +
      'people in front lean back, all together, as you would from a stove. A Gold is looking at them, a head taller ' +
      'than anyone, with a scar on its cheek. {rival.name}, who leads a cell, stays standing when the rest sit. "I’d ' +
      'follow {player.clan}," says {rival.firstName}. "I won’t follow that face. I’ve seen what it does."',
    variants: maskVariants,
    choices: maskChoices,
  },
  {
    ...SPINE,
    id: 'a4.spine.03_mask_z',
    title: 'The mask',
    conditions: maskGate('rising'),
    text:
      'They have all heard about it. Seeing it is different. When you take the helmet off the hall goes quiet, and the ' +
      'people in front lean back, all together, as you would from a stove. A Gold is looking at them, a head taller ' +
      'than anyone, with a scar on its cheek. Then a voice from the back, not even angry: "How do we know?" A third of ' +
      'the hall is already looking at the door.',
    choices: [
      TOUCH(false),
      NAMES(false),
      {
        label: 'Let the ones who are leaving leave',
        effects: [masked, command(-8), force('fac_sons', 'reserve', -5), morale(3)],
        resultText:
          'You hold the door yourself. A few of them, close to, look at you again and go back to their seats.',
      },
    ],
  },
];

/** Reds of Lykos who only ever knew the player's old face, if any. The Sons there, then the clans. */
const LISTENERS: readonly { key: string; role: CastRole; who: string }[] = [
  {
    key: 'a_cell',
    role: { color: ['red'], tags: ['sons-cell', 'secret-member'], notTags: ['carve-plan', 'player-family'] },
    who: 'a fighter from Lykos',
  },
  {
    key: 'b_clan',
    role: { color: ['red'], tags: ['clan'], notTags: ['player-family'] },
    who: 'a driller from Lykos',
  },
];

const goldMaskChoices = (named: boolean): ChoiceDef[] => {
  const them = named ? '{rival.firstName}' : 'the bearer';
  return [
    {
      label: 'Look through them, and ask your sergeant what it said',
      effects: [
        masked,
        ...toRival(named),
        morale(-4),
        roll(
          'bearing',
          DC.deny,
          [
            [exposure(-7), ...(named ? [opinion('rival', -10)] : [])],
            `"It", you say, and your sergeant laughs. The look on the other face closes like a door. Whatever ${them} ` +
              'thought they had heard, a Gold has just explained that they didn’t.',
          ],
          [
            [exposure(10), ...(named ? [{ k: 'reveal', role: 'rival' } satisfies Effect] : [])],
            'You leave it a breath too long, and your voice comes out careful. Nobody is careful with a Red. ' +
              `You see ${them} see it, and carry it away with the stretcher.`,
          ],
        ),
      ],
    },
    {
      label: 'Answer in the old speech, too low for the others',
      tags: ['redInstinct'],
      effects: [
        masked,
        exposure(11),
        morale(12),
        trust(1),
        ...toRival(
          named,
          opinion('rival', 35),
          { k: 'reveal', role: 'rival' },
          remember('rival', 'witnessed', 'you answered them in the speech of the deep galleries, with a Gold’s mouth'),
        ),
      ],
      resultText:
        'Four words. It is like putting down something heavy. The stretcher goes back across with one end lower than ' +
        'the other, because one of the people carrying it has stopped paying attention.',
    },
    {
      label: 'Forget the truce, and have the Red shot',
      effects: [
        masked,
        ...toRival(named, {
          k: 'kill',
          role: 'rival',
          cause: 'was shot under a flag of truce, carrying the wounded',
        }),
        exposure(-12),
        morale(-17),
        trust(-1),
        loc(RISING_HOME, 'resentment', 10),
        force('fac_sons', 'reserve', 6),
      ],
      resultText:
        'One shot, and the white cloth goes down with the pole. Your officers are startled, and then impressed. The ' +
        'other side will be telling people about it for years. They will leave out why, because they don’t know.',
    },
    {
      label: 'Hand over all the wounded, theirs and more, and end the talk',
      effects: [
        masked,
        command(-10),
        exposure(2),
        force('fac_sons', 'reserve', 5),
        ...toRival(
          named,
          opinion('rival', 15),
          remember('rival', 'owed', 'you gave them back their wounded, when you could have kept them'),
        ),
      ],
      resultText:
        'There are a great many, and carrying takes breath. Nobody says anything else. Your sergeant counts them out ' +
        'and writes the number down, and then looks at the number.',
    },
  ];
};

const maskGold: EventDef[] = [
  ...LISTENERS.map(({ key, role, who }): EventDef => ({
    ...SPINE,
    id: `a4.spine.03_voice_${key}`,
    title: 'Ten words',
    cast: { rival: role },
    // Someone who already knows would have nothing to hear.
    conditions: [...maskGate('gold'), { k: 'cast', role: 'rival', field: 'knowsSecret', op: '==', v: false }],
    text:
      'There is an hour’s truce, to carry off the wounded. The Red who comes for theirs is ' +
      `${who}, {rival.name}, with a white cloth on a drill rod. You say perhaps ten words, about stretchers. ` +
      '{rival.firstName} stops. "Say that again," and then, slower, "The way you said that." There is a way ' +
      '{player.clan} has of leaving the end off a word. You have left the end off a word.',
    variants: [
      {
        when: [{ k: 'remembers', role: 'rival', kinds: ['saved', 'owed', 'spared', 'witnessed'] }],
        text:
          'There is an hour’s truce, to carry off the wounded, and the Red who comes for theirs is somebody you once ' +
          'did a good turn. {rival.name} has a white cloth on a drill rod and does not know you. Why would anyone? ' +
          'You say perhaps ten words, about stretchers. {rival.firstName} looks up. "I used to know somebody who ' +
          'talked like that," {rival.firstName} says. "From {player.clan}. Where did you get it?"',
      },
    ],
    choices: goldMaskChoices(true),
  })),
  {
    ...SPINE,
    id: 'a4.spine.03_voice_z',
    title: 'Ten words',
    conditions: maskGate('gold'),
    text:
      'There is an hour’s truce, to carry off the wounded. A Red comes across for theirs, bandaged to the eyes, with a ' +
      'white cloth on a drill rod. You say perhaps ten words, about stretchers. The bearer stops. "Say that again," ' +
      'and then, slower, "The way you said that." There is a way {player.clan} has of leaving the end off a word. You ' +
      'have left the end off a word.',
    choices: goldMaskChoices(false),
  },
];

// ---------------------------------------------------------------------------------------------------------------
// Beat 4: what winning costs

const paid = set('a4.beat4');
const costGate = (side: Side): Condition[] => [onSide(side), ...gate('a4.beat3', 'a4.beat4', BEAT_FROM.cost)];
const WITH_SECOND: CastRole = { tags: [SECOND] };

const costRising: EventDef[] = [true, false].map((named): EventDef => ({
  ...SPINE,
  id: named ? 'a4.spine.04_cost_a_second' : 'a4.spine.04_cost_b',
  title: 'In front of the guns',
  place: { pick: 'march' },
  cast: { second: named ? WITH_SECOND : optional(WITH_SECOND) },
  conditions: costGate('rising'),
  text:
    'Everything your people need is on the other side of {place}: the road, the grain, enough beds. The Golds ' +
    'there have read about you. This morning they have stood their cooks and sweepers and laundry girls in a line, in ' +
    'front of their own guns, just where yours would have to fire. ' +
    (named
      ? '{second.name} hands you the glasses. "They think you won’t," says {second.firstName}, and does not say what ' +
        'the army thinks.'
      : 'You look at them through the glasses for a long time. Somebody has let them bring chairs.'),
  variants: [
    {
      when: [{ k: 'holds', fac: 'fac_sons', op: '>=', v: 3 }],
      text:
        'You have towns to feed now, and the flour runs out first in the ones that trusted you soonest. The rest of ' +
        'it is behind {place}. So are the cooks and sweepers of {place}, or rather they are in front: the Golds have ' +
        'lined them up before their own guns, just where yours would have to fire. ' +
        (named
          ? '{second.name} hands you the glasses. "Somebody told them about you," says {second.firstName}.'
          : 'Through the glasses you can see one of them is knitting.'),
    },
  ],
  choices: [
    {
      label: 'Fire',
      effects: [
        paid,
        garrison('place', -15),
        march,
        loc('place', 'resentment', 20),
        command(5),
        morale(-20),
        trust(-1),
        opinion('second', -15),
        remember('second', 'witnessed', 'you gave the order to fire with the servants still in front of the guns'),
        story('The rising’s guns opened on {place} with its servants standing before the walls.', 'world'),
      ],
      resultText:
        'You say it yourself, so that nobody else has to have said it. The Golds were wrong about you. By noon there is ' +
        'a gap in the line in front of {place}, and the army goes forward through it, looking straight ahead.',
    },
    {
      label: 'Go in by night and bring the servants out',
      effects: [
        paid,
        roll(
          'cunning',
          DC.byNight,
          [
            [garrison('place', -4), march, command(-6), trust(1), morale(8)],
            'They come out holding hands, in their aprons, past sentries who are looking for soldiers. When it is ' +
              'light there is nothing in front of the guns but chairs.',
          ],
          [
            [garrison('place', 4), march, force('fac_sons', 'reserve', -12), health(-12), morale(-6)],
            'A dog, then a lamp, then all the lamps. You bring back eleven of them, and leave a good many more of ' +
              'your own. The attack has to go in anyway.',
          ],
        ),
        remember('second', 'witnessed', 'you went in by night for the servants instead of firing'),
      ],
    },
    {
      label: 'Offer the Golds safe passage if they leave the place standing',
      effects: [
        paid,
        roll(
          'bearing',
          DC.terms,
          [
            [garrison('place', -18), march, trust(-1), force('fac_sons', 'wealth', 10)],
            'They go out by the far gate, with their silver, their swords and their children. Most of the garrison ' +
              'goes with them. Your people line the road and watch who you have let live.',
          ],
          [
            [garrison('place', 5), command(-10), morale(-5)],
            'They keep your messenger for two days and send back your letter, corrected for grammar.',
          ],
        ),
      ],
    },
    {
      label: 'Turn back, and be hungry',
      effects: [
        paid,
        command(-12),
        force('fac_sons', 'reserve', -10),
        garrison('place', 6),
        morale(6),
        opinion('second', 5),
      ],
      resultText:
        'You take the army home the way it came. The old and the very young go first, as they do. Nobody ' +
        'lines them up for you to look at.',
    },
  ],
}));

const costLost: EventDef = {
  ...SPINE,
  id: 'a4.spine.04_cost_y_lost',
  title: 'Ten a day',
  cast: { second: optional(WITH_SECOND) },
  conditions: [...costGate('rising'), HOLDS_NOTHING],
  text:
    'The Sons hold nothing now but the dark. Up in Lykos there is a notice on the lift gate. Ten people will hang each ' +
    'morning until you are given up, and they are to be taken from the ration list in order, so that everyone can work ' +
    'out their day. Nobody has given you up. Somebody has copied out the list, and left it where you would find it.',
  choices: [
    {
      label: 'Go up through the floor tonight, ready or not',
      effects: [
        paid,
        roll(
          'might',
          DC.floor,
          [
            [
              { k: 'take', loc: RISING_HOME, by: 'fac_sons', garrison: FLOOR_GARRISON },
              force('fac_sons', 'reserve', -8),
              morale(10),
            ],
            'It costs more than you had. At dawn the lift gate at Lykos is guarded by a baker, and people are reading ' +
              'the notice aloud to each other, and laughing in the wrong places.',
          ],
          [
            [force('fac_sons', 'reserve', -14), health(-22), garrison(RISING_HOME, -4)],
            'You get as far as the lift gate. You get back. The notice says fifteen now.',
          ],
        ),
      ],
    },
    {
      label: 'Stay where you are, and let the list go on',
      effects: [
        paid,
        morale(-20),
        trust(-1),
        force('fac_sons', 'reserve', 12),
        loc(RISING_HOME, 'resentment', 15),
        loc(RISING_HOME, 'unrest', 10),
        story('Ten a day were hanged at Lykos, and the one they were hanged for did not come.', 'world'),
      ],
      resultText:
        'It goes on for sixteen days. After each of them, more people come down the old shafts to join you than hanged ' +
        'that morning. You have never told anyone you counted.',
    },
    {
      label: 'Send them a body in your clothes',
      effects: [
        paid,
        roll(
          'cunning',
          DC.body,
          [
            [loc(RISING_HOME, 'oppression', -10), command(-8), morale(4)],
            'A tall man, dead of the cough, with the scar cut in by someone who used to mend boots. They hang him ' +
              'anyway. The list comes down. Half your own army thinks it was you.',
          ],
          [
            [loc(RISING_HOME, 'oppression', 10), command(-6), morale(-10)],
            'They look at his hands, and send him back. The next morning they start the list again from the top.',
          ],
        ),
      ],
    },
  ],
};

const costIdle: EventDef = {
  ...SPINE,
  id: 'a4.spine.04_cost_z',
  title: 'The grain train',
  cast: { second: optional(WITH_SECOND) },
  conditions: costGate('rising'),
  text:
    'A grain train is coming through at dusk for the Golds’ tables, forty cars of it. Your people have been eating ' +
    'lamp oil and bark. If the bridge goes, the train goes, and what is left can be picked up with shovels. There is a ' +
    'crew of thirty on board, Oranges and Browns. The one time you stopped a train politely, it did not stop.',
  choices: [
    {
      label: 'Blow the bridge',
      effects: [
        paid,
        force('fac_sons', 'reserve', 12),
        command(6),
        morale(-18),
        trust(-1),
        remember('second', 'witnessed', 'you blew the bridge with the train crew still aboard'),
        story('A grain train went into a gorge on the word of {player.name}, with its crew aboard.', 'world'),
      ],
      resultText:
        'It is a good clean job. For a month there is bread, and it has grit in it, and nobody asks you what sort.',
    },
    {
      label: 'Stand on the line with a lamp',
      effects: [
        paid,
        roll(
          'bearing',
          DC.lamp,
          [
            [force('fac_sons', 'reserve', 8), trust(1), morale(8)],
            'It stops eleven paces from you. The driver climbs down to shout at a madman, and finds a Gold standing ' +
              'there holding a lamp, asking for help to unload.',
          ],
          [
            [health(-20), morale(-4)],
            'It slows, and thinks about it, and does not stop. You get most of the way off the line.',
          ],
        ),
      ],
    },
    {
      label: 'Let it go by',
      effects: [paid, command(-12), force('fac_sons', 'reserve', -8), morale(4)],
      resultText: 'Forty cars. Everyone counts them. That night the soup is hot water, and it is very well salted.',
    },
  ],
};

interface Tunnel {
  key: string;
  /** Extra conditions on the card. */
  when: Condition[];
  place?: EventDef['place'];
  cast?: EventDef['cast'];
  where: LocId | 'place';
  text: string;
  variants?: TextVariant[];
  /** Fighters lost when the gas goes in, and who else. */
  toll: number;
  dead: Effect[];
  line: string;
}

const TUNNELS: readonly Tunnel[] = [
  {
    key: 'a_lykos',
    when: [LYKOS_HELD],
    where: RISING_HOME,
    // Someone of the clans, who may be below when it happens. Never named on the card, so it comes without them too.
    cast: { below: optional({ color: ['red'], tags: ['clan'], notTags: ['player-family', RIVAL, SECOND] }) },
    text:
      'The order comes in a flat white envelope. The Sons are using the deep galleries of Lykos to sleep in, some ' +
      'four hundred of them, and whoever came down with them. The big fans still run from the surface. Someone has ' +
      'worked out how much gas it would take, and shown the working. It needs a field officer’s name and an hour. You ' +
      'know those galleries. There is one way out of them, and it is slow.',
    variants: [
      {
        when: [DARROW],
        text:
          'The order comes in a flat white envelope. Some four hundred of the Sons are sleeping in the deep galleries ' +
          'of Lykos, with whoever came down with them, and the big fans still run from the surface. Someone has ' +
          'worked out how much gas it would take. They have drawn the galleries, too, and drawn them well. You cut ' +
          'that rock. You could tell them where the air goes and how long it takes. All they want is a name and an ' +
          'hour.',
      },
    ],
    toll: -14,
    dead: [{ k: 'kill', role: 'below', cause: 'was gassed in the deep galleries of Lykos' }],
    line: 'Gas was put into the deep galleries of Lykos on the order of {player.name}.',
  },
  {
    key: 'b_held',
    when: [],
    place: { pick: 'held' },
    where: 'place',
    text:
      'The order comes in a flat white envelope. The Sons are sleeping in the service tunnels under {place}, some four ' +
      'hundred of them, and whoever lives down there in the ordinary way. The pumps can still be worked from outside. ' +
      'Someone has calculated how much gas it would take, and shown the working. It needs a field officer’s name and ' +
      'an hour. There is a box to tick if you would like the bodies photographed.',
    toll: -14,
    dead: [],
    line: 'Gas was put into the tunnels under {place} on the order of {player.name}.',
  },
  {
    key: 'z',
    when: [],
    where: RISING_HOME,
    text:
      'The order comes in a flat white envelope. There are Sons in the old workings outside Lykos, some four hundred of ' +
      'them, with their families, in galleries nobody has dug for a century. One vent goes down. Someone has worked ' +
      'out how much gas it would take, and shown the working. It needs a field officer’s name and an hour. You read it ' +
      'standing up. You know what that air is like already.',
    toll: 0,
    dead: [],
    line: 'Gas was put into the old workings outside Lykos on the order of {player.name}.',
  },
];

const costGold: EventDef[] = TUNNELS.map((t): EventDef => {
  const toll: Effect[] = [
    ...(t.toll === 0 ? [] : [garrison(t.where, t.toll)]),
    force('fac_sons', 'reserve', -10),
    loc(t.where, 'resentment', 20),
    ...t.dead,
  ];
  return {
    ...SPINE,
    id: `a4.spine.04_gas_${t.key}`,
    title: 'One name and an hour',
    ...(t.place ? { place: t.place } : {}),
    cast: { ...t.cast, second: optional(WITH_SECOND), rival: optional({ tags: [RIVAL] }) },
    conditions: [...costGate('gold'), ...t.when],
    text: t.text,
    ...(t.variants ? { variants: t.variants } : {}),
    choices: [
      {
        label: 'Sign it',
        effects: [
          paid,
          ...toll,
          exposure(-14),
          command(8),
          morale(-24),
          trust(-1),
          opinion('rival', -40),
          remember('second', 'witnessed', 'you signed for the gas'),
          remember('rival', 'wronged', 'you signed for the gas'),
          story(t.line, 'world'),
        ],
        resultText:
          'It takes less time than signing for boots. You are told afterwards that it went very smoothly, and that ' +
          'the fans were switched off at the end to save power.',
      },
      {
        label: 'Refuse, as a Gold would refuse bad wine',
        effects: [
          paid,
          roll(
            'bearing',
            DC.refuse,
            [
              [command(-8), exposure(3), trust(1), morale(6)],
              'Rats are gassed, you say. An enemy is fought. They are ashamed enough to put the envelope away, and ' +
                'they will remember who made them ashamed.',
            ],
            [
              [...toll, command(-16), exposure(12), morale(-8)],
              'They hear you out. Then the envelope goes to the officer in the next tent, who has a pen. You have ' +
                'saved nobody, and they have your reasons in writing.',
            ],
          ),
          remember('second', 'witnessed', 'you would not sign for the gas'),
        ],
      },
      {
        label: 'Sign, and send the gas down a gallery you know is empty',
        effects: [
          paid,
          roll(
            'cunning',
            DC.empty,
            [
              [exposure(5), trust(1), morale(5)],
              'On paper it is a complete success. There are no bodies to photograph, and you say that gas is like ' +
                'that. Nobody at the staff has ever been down a hole to know.',
            ],
            [
              [...toll, exposure(17), command(-8), morale(-12)],
              'An engineer corrects the valve. He mentions it at dinner, as a funny story, how you nearly gassed an ' +
                'empty hole. Two people at the table don’t laugh.',
            ],
          ),
        ],
      },
      {
        label: 'Knock on the pipes tonight: three, and two, and three',
        tags: ['redInstinct'],
        effects: [
          paid,
          exposure(13),
          trust(1),
          morale(12),
          command(-6),
          opinion('rival', 25),
          remember('rival', 'saved', 'you knocked on the pipes the night before the gas'),
          story('Someone knocked the old gas warning on the pipes, and the tunnels were empty by morning.', 'world'),
        ],
        resultText:
          'Every child below learns it before they learn to read: bad air, get out. In the morning the gas goes down ' +
          'to nobody. There is an inquiry. It wants to know who among you could have known a thing like that.',
      },
    ],
  };
});

export const act4Opening: readonly EventDef[] = [
  ...morningRising,
  ...morningGold,
  ...marchRising,
  otherRoad,
  marchLost,
  marchIdle,
  ...holdTown,
  retakeTown,
  holdOver,
  holdIdle,
  ...maskRising,
  ...maskGold,
  ...costRising,
  costLost,
  costIdle,
  ...costGold,
];
