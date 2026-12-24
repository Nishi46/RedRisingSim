import type { Condition, Effect, EventDef } from '../../../sim/events/dsl';
import { BLOOD_GRUDGE_TAG } from '../darrow/tags';

// Act 2 new heads: the world's successions reach the Institute. The world decides who dies and who inherits
// (src/sim/world/npcs.ts); these cards cast whoever has just taken a seat with `newHead`, so a classmate who becomes the
// head of a great house does it in front of the player, and remembers how the player took it. Each card is unique and
// waits for the Arrival (a2.beat1). A classmate with a blood grudge has scenes of their own (darrow/later.ts).

const health = (d: number): Effect => ({ k: 'player', field: 'health', d });
const morale = (d: number): Effect => ({ k: 'player', field: 'morale', d });
const exposure = (d: number): Effect => ({ k: 'player', field: 'exposure', d });
const opinion = (role: string, d: number): Effect => ({ k: 'opinion', role, d });

const AT_INSTITUTE: Condition = { k: 'flag', flag: 'a2.beat1' };
/** A new head is news for a few seasons only, so these cards come well ahead of the ordinary pool. */
const NEWS_WEIGHT = 500;
/** Seasons back for a card set on the very day or night it happened; the rest use NEW_HEAD_WITHIN. */
const JUST_NOW = 2;
const base = { act: 2, kind: 'ambient', unique: true, weight: NEWS_WEIGHT } as const;

const newSovereign: EventDef = {
  ...base,
  conditions: [AT_INSTITUTE],
  id: 'a2.heads.new_sovereign',
  cast: { sovereign: { newHead: { of: 'fac_sovereign', how: 'inherited', within: JUST_NOW } } },
  title: 'The Sovereign is dead',
  text:
    'The bells ring until dark. The old Sovereign is dead on Luna, and {sovereign.name} rules in their place. The ' +
    'Proctors stop the war for an hour and line up every student in the valley, enemies shoulder to shoulder, to ' +
    'swear to the new name. Some of the Golds beside you are weeping. You are supposed to be one of them.',
  choices: [
    {
      label: 'Swear it louder than anyone',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 9,
          pass: [exposure(-10), { k: 'rep', fac: 'fac_sovereign', d: 3 }],
          fail: [exposure(6)],
          passText:
            'Your voice carries down the line, and others lift theirs to match it. A Proctor writes something down.',
          failText:
            'You put the stress on the wrong word. Every child of a great house has known that oath since the cradle.',
        },
      ],
    },
    {
      label: 'Murmur to your neighbor: who gains by it?',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 10,
          pass: [exposure(-6), morale(4)],
          fail: [exposure(5), { k: 'rep', fac: 'fac_sovereign', d: -3 }],
          passText:
            'It is exactly what a Gold would ask. By supper the whole valley is asking it, and nobody is watching you.',
          failText:
            'Your neighbor only stares. There are questions one asks, and questions one asks on the day of the funeral.',
        },
      ],
    },
    {
      label: 'Move your lips, and be glad',
      tags: ['redInstinct'],
      effects: [exposure(5), morale(10)],
      resultText:
        'One of them is dead, and the sky has not fallen. You keep your head bowed so that nobody can see your face. ' +
        'Somebody wonders why you are hiding it.',
    },
  ],
};

const classmateCrowned: EventDef = {
  ...base,
  conditions: [AT_INSTITUTE],
  id: 'a2.heads.classmate_crowned',
  cast: {
    lord: {
      newHead: { of: 'house', within: JUST_NOW },
      tags: ['542nd-class'],
      notTags: [BLOOD_GRUDGE_TAG, 'carved'],
      opinion: [0, 100],
    },
  },
  title: 'A letter with a black border',
  text:
    'A Proctor brings the letter in person. {lord.name} reads it standing, folds it small, and looks at the fire. ' +
    'Yesterday {lord.firstName} was a student with cold feet, like you. Tonight a great house has a new head, and it ' +
    'is the person across the fire. The rules let nobody leave the valley, not even for this.',
  choices: [
    {
      label: 'Kneel, before anyone else thinks of it',
      effects: [exposure(-6), opinion('lord', 10), morale(-4)],
      resultText:
        'One by one the others kneel behind you. {lord.firstName} looks down at all of you as if from a long way off, ' +
        'and tells you to get up. But you were first, and it was seen.',
    },
    {
      label: 'Sit up with {lord.firstName} through the night, and ask nothing',
      effects: [
        opinion('lord', 20),
        health(-3),
        morale(4),
        {
          k: 'remember',
          role: 'lord',
          kind: 'owed',
          note: 'you sat up with them the night they became the head of their house',
        },
      ],
      resultText:
        'Neither of you says a word. Near dawn {lord.firstName} says thank you, once, and never speaks of it again.',
    },
    {
      label: 'Tell {lord.firstName} how you buried your own',
      tags: ['redInstinct'],
      effects: [exposure(7), opinion('lord', 25), morale(8)],
      resultText:
        'It comes out before you can dress it as a Gold’s story: the dust, the singing, how small the grave was. ' +
        '{lord.firstName} listens to all of it. It is only later that you think about what they heard.',
    },
  ],
};

const classmateEnemy: EventDef = {
  ...base,
  conditions: [AT_INSTITUTE],
  id: 'a2.heads.classmate_enemy',
  cast: {
    lord: {
      newHead: { of: 'house', within: JUST_NOW },
      tags: ['542nd-class'],
      notTags: [BLOOD_GRUDGE_TAG, 'carved'],
      opinion: [-100, -1],
    },
  },
  title: 'An empty bench',
  text:
    'At breakfast the bench on either side of you is empty. {lord.name}, who has never liked you, had a letter in the ' +
    'night. The head of a great house now sleeps in this valley, with soldiers and lawyers waiting outside it, and ' +
    'everyone has worked out where not to sit.',
  choices: [
    {
      label: 'Cross the hall and make your peace',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 10,
          pass: [exposure(-6), opinion('lord', 25)],
          fail: [exposure(6), opinion('lord', -5)],
          passText:
            'You bend your neck exactly as far as one proud house bends to another. {lord.firstName} lets you wait, ' +
            'then moves a cup aside to make room.',
          failText:
            'You bow too low. {lord.firstName} tilts their head at it, like a jeweler with a stone that is slightly wrong.',
        },
      ],
    },
    {
      label: 'Start a rumor that the inheritance is not so certain',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 10,
          pass: [exposure(-10), opinion('lord', -10)],
          fail: [
            exposure(6),
            opinion('lord', -20),
            {
              k: 'remember',
              role: 'lord',
              kind: 'wronged',
              note: 'you spread talk about their inheritance the week it came',
            },
          ],
          passText: 'By evening {lord.firstName} is writing letters home and has no time to wonder about you.',
          failText: 'It takes {lord.firstName} an hour to follow the rumor back to your bench.',
        },
      ],
    },
    {
      label: 'Eat alone, and give them nothing to look at',
      effects: [exposure(-4), morale(-6)],
      resultText:
        'You finish the bowl. You finish every bowl alone, for a while. A person nobody sits with is a person nobody studies.',
    },
  ],
};

const newLord: EventDef = {
  ...base,
  conditions: [AT_INSTITUTE],
  id: 'a2.heads.new_lord',
  cast: { lord: { newHead: { of: 'house' }, notTags: ['542nd-class'] } },
  title: 'A new face among the drafters',
  text:
    'The great houses watch the valley from behind glass. Today there is a new face in the best seat: {lord.name}, ' +
    'who has not been the head of a house for long. A new head wants new swords, the Proctors say, ones that never ' +
    'belonged to the old one. Everyone fights a little harder where the glass can see them.',
  choices: [
    {
      label: 'Pick a fight where {lord.firstName} can see it',
      effects: [
        {
          k: 'roll',
          stat: 'might',
          dc: 10,
          pass: [opinion('lord', 20), morale(6), exposure(-3)],
          fail: [health(-8), opinion('lord', 5)],
          passText:
            'You put a larger student on their back in the mud and do not look up at the glass. You are told it was noticed.',
          failText: 'You lose, slowly, in front of everybody. You are told that the getting up was noticed.',
        },
      ],
    },
    {
      label: 'Send up a few lines of condolence, in the old style',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 9,
          pass: [exposure(-8), opinion('lord', 10)],
          fail: [exposure(5)],
          passText: 'The answer is one line long, on good paper. Your housemates pass it around as if it were a medal.',
          failText: 'The form you used went out of fashion a century ago. You learned it from a book, and it shows.',
        },
      ],
    },
    {
      label: 'Watch the Reds who carry the wine',
      tags: ['redInstinct'],
      effects: [exposure(5), morale(8)],
      resultText:
        'One of them is humming under his breath, a tune you know. You hum the next bar without thinking. He nearly ' +
        'drops the tray.',
    },
  ],
};

export const act2Heads: readonly EventDef[] = [newSovereign, classmateCrowned, classmateEnemy, newLord];
