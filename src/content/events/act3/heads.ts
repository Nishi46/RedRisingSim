import { PATRON_FLAG } from '../../../sim/constants';
import type { Condition, Effect, EventDef } from '../../../sim/events/dsl';
import { BLOOD_GRUDGE_TAG } from '../darrow/tags';
import { COMMAND_GAIN, TRUST_DOWN, TRUST_UP } from './ambient';

// Act 3 new heads: a house or the throne changes hands while the player serves at court. The world decides who dies and
// who inherits or usurps (src/sim/world/npcs.ts); these cards cast whoever has just taken a seat with `newHead`. The
// player's own patron (a house, or the throne for the fleet) comes first when it happens, which is rare: one card for an
// heir who doesn't mind the player, one for an heir who does, one for a usurper. The rest are other houses' heads and a
// new Sovereign. Each card is unique, waits for the oath (a3.beat1), and offers a way to bring exposure down.
// The patron cards say nothing of a "house", since the fleet's patron is the throne.

const morale = (d: number): Effect => ({ k: 'player', field: 'morale', d });
const exposure = (d: number): Effect => ({ k: 'player', field: 'exposure', d });
/** Command gains are scaled as in the ambient pool (ticket 6.6); losses are not. */
const command = (d: number): Effect => ({ k: 'player', field: 'command', d: d > 0 ? Math.round(d * COMMAND_GAIN) : d });
const opinion = (role: string, d: number): Effect => ({ k: 'opinion', role, d });

const SWORN: Condition = { k: 'flag', flag: 'a3.beat1' };
const NOT_IN_FLEET: Condition = { k: 'not', c: { k: 'flag', flag: PATRON_FLAG, op: '==', v: 'fac_sovereign' } };
/** A new head is news for a few seasons only, so these cards come well ahead of the ordinary pool. */
const NEWS_WEIGHT = 500;
/** Seasons back for a card set on the very day or night it happened; the rest use NEW_HEAD_WITHIN. */
const JUST_NOW = 2;
/** The player's own patron changing hands should hardly ever be missed. */
const PATRON_WEIGHT = 2000;
const OLD_FRIEND_OPINION = 20;
const base = { act: 3, kind: 'ambient', unique: true } as const;

// ---- Other seats ----

const newSovereign: EventDef = {
  ...base,
  id: 'a3.heads.new_sovereign',
  weight: NEWS_WEIGHT,
  cast: { sovereign: { newHead: { of: 'fac_sovereign', how: 'inherited', within: JUST_NOW } } },
  conditions: [SWORN, NOT_IN_FLEET],
  title: 'A new Sovereign',
  text:
    'Every screen in the city goes black, then gold. The Sovereign is dead, and {sovereign.name} rules the Society. ' +
    'The court mourns for exactly as long as the law asks. Then it begins to count who stood where, who wept, and ' +
    'who was slow to swear.',
  choices: [
    {
      label: 'Swear in the first hour, in front of everyone',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 9,
          pass: [exposure(-10), { k: 'rep', fac: 'fac_sovereign', d: 5 }],
          fail: [exposure(6)],
          passText: 'You are the ninth name on the list. The first eight are all older than the building.',
          failText: 'You are so quick that people ask what you were afraid of.',
        },
      ],
    },
    {
      label: 'Let the Sons know which posts stand empty while the captains mourn',
      tags: ['treason'],
      effects: [exposure(5), morale(6), TRUST_UP],
      resultText:
        'For three nights the Society watches a funeral. Things go missing from its depots, and are not found.',
    },
    {
      label: 'Drill your soldiers through the mourning',
      effects: [exposure(-3), command(4), { k: 'rep', fac: 'fac_sovereign', d: -3 }],
      resultText:
        'It is not respectful. It is noticed that yours are the only ranks in the city that are not hung over.',
    },
  ],
};

const classmate: EventDef = {
  ...base,
  id: 'a3.heads.classmate',
  weight: NEWS_WEIGHT,
  cast: { lord: { newHead: { of: 'house' }, tags: ['542nd-class'], notTags: [BLOOD_GRUDGE_TAG, 'carved'] } },
  conditions: [SWORN],
  title: 'Someone you knew in the mud',
  text:
    'The hall stands up. {lord.name} has come to court as the head of a great house, and people twice their age step ' +
    'out of the way. The last time you looked at {lord.firstName} this closely, you were both filthy, starving and ' +
    'nobody. Now {lord.firstName} has seen you, and is crossing the floor.',
  choices: [
    {
      label: 'Call in an old debt: their word for yours, in public',
      requires: [
        {
          k: 'any',
          of: [
            { k: 'remembers', role: 'lord', kinds: ['saved', 'owed', 'spared'] },
            { k: 'cast', role: 'lord', field: 'opinion', op: '>=', v: OLD_FRIEND_OPINION },
          ],
        },
      ],
      effects: [exposure(-12), command(3), opinion('lord', -10)],
      resultText:
        '"I would have died in that valley without this one," {lord.firstName} tells the hall, a hand on your ' +
        'shoulder. The hand is heavy. That is the debt paid.',
    },
    {
      label: 'Bow as if you had never met',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 9,
          pass: [exposure(-8), opinion('lord', 5)],
          fail: [exposure(6), opinion('lord', -5)],
          passText: '{lord.firstName} looks almost sorry, and then relieved, and returns the bow to the inch.',
          failText: '"So stiff," says {lord.firstName}, loudly enough. "What are you hiding under there?"',
        },
      ],
    },
    {
      label: 'Grin, and ask if they still talk in their sleep',
      tags: ['redInstinct'],
      effects: [exposure(5), morale(8), opinion('lord', 15)],
      resultText:
        'There is a terrible silence. Then {lord.firstName} laughs, really laughs, for perhaps the last time. No ' +
        'Peerless in the room would have dared, and all of them noticed that you did.',
    },
  ],
};

const rivalLord: EventDef = {
  ...base,
  id: 'a3.heads.rival_lord',
  weight: NEWS_WEIGHT,
  cast: { lord: { newHead: { of: 'house' }, notTags: ['542nd-class'] } },
  conditions: [SWORN],
  title: 'A gift from a new house head',
  text:
    '{lord.name} has not led a great house for long, and is finding out who can be bought. Your turn comes with the ' +
    'evening post: a razor in a velvet case, old and very fine, and a card that says only, "For when you are tired ' +
    'of where you are."',
  choices: [
    {
      label: 'Send it back, with thanks',
      effects: [exposure(-7), opinion('lord', -5)],
      resultText: 'You make sure that the case is seen going out of the door. Nobody doubts your loyalty this week.',
    },
    {
      label: 'Keep it, and send back a secret that is not true',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 10,
          pass: [exposure(-5), command(3), { k: 'force', fac: 'patron', field: 'power', d: 2 }],
          fail: [exposure(7), opinion('lord', -20)],
          passText:
            '{lord.firstName} spends a month acting on it. You are thought to have been very clever, which you were.',
          failText: 'The lie comes back to you in another velvet case, with the mistakes underlined.',
        },
      ],
    },
    {
      label: 'Sell the razor, and pass the money down to the Sons',
      tags: ['treason'],
      effects: [exposure(4), morale(6), opinion('lord', -5), TRUST_UP],
      resultText:
        'It buys medicine for a whole township. You think about that every time you are asked where the razor went.',
    },
  ],
};

// ---- The player's patron ----

const patronHeir: EventDef = {
  ...base,
  id: 'a3.heads.patron_heir',
  weight: PATRON_WEIGHT,
  cast: { lord: { newHead: { of: 'patron', how: 'inherited' }, opinion: [0, 100] } },
  conditions: [SWORN],
  title: 'The oath outlives the lord',
  text:
    'The one who ruled when you swore your oath is dead. {lord.name} sits in the high seat now, in clothes cut for a ' +
    'funeral, while the sworn file past to be looked at. When your turn comes, {lord.firstName} leans forward. "And ' +
    'you. Were you theirs, or are you mine?"',
  choices: [
    {
      label: 'Kneel, and swear the whole oath again',
      effects: [
        opinion('lord', 10),
        {
          k: 'roll',
          stat: 'bearing',
          dc: 9,
          pass: [exposure(-12), command(3)],
          fail: [exposure(5)],
          passText:
            'You give every word its weight. Those behind you in the line are made to do the same, and do it worse.',
          failText: 'You lose a line in the middle, and find it again. {lord.firstName} waits, and does not help you.',
        },
      ],
    },
    {
      label: 'Say nothing, and set your soldiers to guard the doors that night',
      effects: [exposure(-4), opinion('lord', 15), command(4), { k: 'force', fac: 'patron', field: 'power', d: 2 }],
      resultText:
        'The first night is when new rulers die. In the morning {lord.firstName} is alive, and knows who stood outside.',
    },
    {
      label: 'Ask what will change for those at the bottom',
      tags: ['redInstinct'],
      effects: [exposure(8), morale(10), opinion('lord', -5), TRUST_UP],
      resultText:
        'It is not a question the sworn ask. {lord.firstName} considers you for a long moment. "What an odd thing to ' +
        'care about," they say. They do not say no.',
    },
  ],
};

const patronHeirCold: EventDef = {
  ...base,
  id: 'a3.heads.patron_heir_cold',
  weight: PATRON_WEIGHT,
  cast: { lord: { newHead: { of: 'patron', how: 'inherited' }, opinion: [-100, -1] } },
  conditions: [SWORN],
  title: 'Your name on the roll',
  text:
    'The one who took your oath is dead, and the high seat has gone to {lord.name}, who has never cared for you. The ' +
    'roll of the sworn is read aloud. At your name {lord.firstName} raises a finger, and the reading stops. "This one ' +
    'came from nowhere," says {lord.firstName}. "Remind me why we keep it."',
  choices: [
    {
      label: 'Hand over half your soldiers, as a gift for the new reign',
      effects: [
        exposure(-10),
        command(-10),
        opinion('lord', 25),
        { k: 'force', fac: 'patron', field: 'reserve', d: 3 },
      ],
      resultText:
        'It is a good answer. The finger comes down, the reading goes on, and you walk out lighter by half a company.',
    },
    {
      label: 'Name three enemies in the room, and offer to watch them',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 10,
          pass: [exposure(-12), opinion('lord', 15), command(2)],
          fail: [exposure(8), opinion('lord', -10)],
          passText: 'Two of them really were. You have made yourself useful, which is safer than being liked.',
          failText: '"Those are my cousins," says {lord.firstName}. "Keep reading. Mark the name."',
        },
      ],
    },
    {
      label: 'Hold {lord.firstName}’s eye, and say nothing at all',
      tags: ['redInstinct'],
      effects: [exposure(8), morale(10), opinion('lord', -10), command(3)],
      resultText:
        'A Helldiver learns not to look away from the thing that can kill you. The hall goes very quiet. Your soldiers ' +
        'hear of it by nightfall, and stand straighter.',
    },
  ],
};

const patronUsurper: EventDef = {
  ...base,
  id: 'a3.heads.patron_usurper',
  weight: PATRON_WEIGHT,
  cast: { lord: { newHead: { of: 'patron', how: 'usurped', within: JUST_NOW } } },
  conditions: [SWORN],
  title: 'Locks changed in the night',
  text:
    'You wake to new guards on the stairs. {lord.name} has taken the high seat, and the one who sat in it yesterday ' +
    'was put out by the servants’ gate with one coat. {lord.firstName} is receiving the sworn over breakfast, and ' +
    'would like to know, before the eggs are cold, whose soldiers yours are.',
  choices: [
    {
      label: '“Yours,” and sit down to eat',
      effects: [exposure(-10), opinion('lord', 20), morale(-8), TRUST_DOWN],
      resultText: 'The eggs are very good. Nobody at the table mentions the empty chair, and so neither do you.',
    },
    {
      label: '“Mine. But they can be hired.”',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 10,
          pass: [exposure(-5), command(6), opinion('lord', 5)],
          fail: [exposure(7), command(-6), opinion('lord', -15)],
          passText: '{lord.firstName} laughs, and pays. Someone who has just stolen a throne understands a price.',
          failText: '"Everyone I hired last night," says {lord.firstName}, "is standing behind you."',
        },
      ],
    },
    {
      label: 'Excuse yourself, and send a cart and blankets after the one at the gate',
      tags: ['redInstinct'],
      effects: [exposure(7), morale(10), opinion('lord', -10)],
      resultText:
        'You know what it is to be put out in the cold with one coat. The driver is told not to say who sent him. He is ' +
        'asked, of course, and he is only a driver.',
    },
  ],
};

export const act3Heads: readonly EventDef[] = [
  newSovereign,
  classmate,
  rivalLord,
  patronHeir,
  patronHeirCold,
  patronUsurper,
];
