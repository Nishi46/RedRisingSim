import { PATRON_FLAG } from '../../../sim/constants';
import type { Condition, Effect, EventDef } from '../../../sim/events/dsl';
import { COMMAND_GAIN, TRUST_UP } from './ambient';

// Act 3 regents: a seat held for a child while the player serves at court. In play it is nearly always the throne's
// (about 4 in 10 Act 3 games), with an heir who is 14 or 15 by then, so the cards follow that child: a secret letter, a
// regent who is counting birthdays, and the day the child comes of age. One more is for a patron ruled by a regent (the
// throne for the fleet). What the player does is remembered by the child, who may soon rule.

const morale = (d: number): Effect => ({ k: 'player', field: 'morale', d });
const exposure = (d: number): Effect => ({ k: 'player', field: 'exposure', d });
/** Command gains are scaled as in the ambient pool (ticket 6.6); losses are not. */
const command = (d: number): Effect => ({ k: 'player', field: 'command', d: d > 0 ? Math.round(d * COMMAND_GAIN) : d });
const opinion = (role: string, d: number): Effect => ({ k: 'opinion', role, d });

const SWORN: Condition = { k: 'flag', flag: 'a3.beat1' };
/** The first command is given: the player has soldiers to lend. */
const COMMANDING: Condition = { k: 'flag', flag: 'a3.beat2' };
const SERVES_GOLD: Condition = { k: 'not', c: { k: 'flag', flag: PATRON_FLAG, op: '==', v: 'sons' } };
/** A regency lasts for years, so these need less of a push than the news in heads.ts. */
const REGENCY_WEIGHT = 40;
/** A regent over the player's own patron, or the day it ends, should hardly ever be missed. */
const RARE_WEIGHT = 500;
/** The heir is nearly grown: the regent's time is running out. */
const NEARLY_GROWN: [number, number] = [14, 15];
/** Old enough to write, stand at a ceremony and remember a face. */
const CHILD: [number, number] = [5, 15];
const WARD_FOND_OPINION = 20;
const base = { act: 3, kind: 'ambient', unique: true } as const;

const secretLetter: EventDef = {
  ...base,
  id: 'a3.regents.secret_letter',
  weight: REGENCY_WEIGHT,
  cast: {
    heir: { regency: { of: 'fac_sovereign', as: 'heir' }, age: CHILD },
    regent: { regency: { of: 'fac_sovereign', as: 'regent' } },
  },
  conditions: [SWORN],
  title: 'Folded very small',
  text:
    'A dispatch comes from Luna under the great seal. Behind the map there is a second page, folded very small, in a ' +
    'careful young hand. "{regent.firstName} reads my letters, so I hid this. Everyone here says yes to me. How do ' +
    'you tell when someone is lying?" It is signed by {heir.name}, for whom the throne is being kept.',
  choices: [
    {
      label: 'Write back, and teach them how',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 10,
          pass: [
            exposure(-7),
            morale(5),
            opinion('heir', 25),
            {
              k: 'remember',
              role: 'heir',
              kind: 'owed',
              note: 'you answered their secret letter, and taught them how to spot a liar',
            },
          ],
          fail: [exposure(6), opinion('heir', 10), opinion('regent', -15)],
          passText:
            'You hide the answer behind another map. "Watch what they do with their hands," you write, and look at ' +
            'your own. You have a friend on Luna now, and it is known that the child speaks well of you.',
          failText: 'The answer is found. {regent.firstName} sends it back to you with the spelling corrected.',
        },
      ],
    },
    {
      label: 'Send the page to {regent.firstName}',
      effects: [
        exposure(-10),
        morale(-8),
        opinion('regent', 20),
        opinion('heir', -30),
        { k: 'remember', role: 'heir', kind: 'betrayed', note: 'you gave their secret letter to their regent' },
      ],
      resultText:
        '{regent.firstName} is grateful, and says so where it counts. There are no more letters behind the maps.',
    },
    {
      label: 'Tell them about a child of the same age, who works underground',
      tags: ['redInstinct'],
      effects: [exposure(7), morale(9), opinion('heir', 15), TRUST_UP],
      resultText:
        'You write that you met such a child once. You put in the dark, and the heat, and what is in the lunch tin. It ' +
        'is far too exact, and you send it anyway.',
    },
  ],
};

const countingBirthdays: EventDef = {
  ...base,
  id: 'a3.regents.counting_birthdays',
  weight: REGENCY_WEIGHT * 2,
  cast: {
    heir: { regency: { of: 'fac_sovereign', as: 'heir' }, age: NEARLY_GROWN },
    regent: { regency: { of: 'fac_sovereign', as: 'regent' } },
  },
  conditions: [COMMANDING, SERVES_GOLD],
  title: 'Counting birthdays',
  text:
    'At sixteen {heir.name} takes the throne, and {regent.name} goes back to being nobody in particular. It is not ' +
    'long now. {regent.firstName} has begun asking captains for the loan of their soldiers, "to keep the peace on ' +
    'the day". Today the letter comes to you. It does not say whose peace.',
  choices: [
    {
      label: 'Lend the soldiers',
      effects: [
        exposure(-11),
        command(-8),
        opinion('regent', 25),
        opinion('heir', -20),
        { k: 'force', fac: 'fac_sovereign', field: 'reserve', d: 3 },
        {
          k: 'remember',
          role: 'heir',
          kind: 'wronged',
          note: 'you lent their regent soldiers, the year they were to take the throne',
        },
      ],
      resultText:
        'They march out in good order. Nobody asks you questions this season. The regent’s friends do not get asked ' +
        'questions.',
    },
    {
      label: 'Promise them, and be very slow about it',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 10,
          pass: [exposure(-7), command(3)],
          fail: [exposure(7), opinion('regent', -20)],
          passText:
            'There is a fever in the barracks, then a missing seal, then a feast day. {regent.firstName} thanks you ' +
            'for trying.',
          failText: '"What a lot of bad luck you have," writes {regent.firstName}, and copies in your enemies.',
        },
      ],
    },
    {
      label: 'Answer that they will be there on the day, for {heir.firstName}',
      effects: [
        exposure(5),
        morale(8),
        command(3),
        opinion('regent', -25),
        opinion('heir', 25),
        {
          k: 'remember',
          role: 'heir',
          kind: 'owed',
          note: 'you refused their regent, and kept your soldiers for them',
        },
      ],
      resultText:
        'You read it to the ranks before you send it, and they cheer. It is a fine thing to have said. It is also now ' +
        'in writing.',
    },
  ],
};

const smallerChair: EventDef = {
  ...base,
  id: 'a3.regents.smaller_chair',
  weight: RARE_WEIGHT,
  cast: {
    heir: { regency: { of: 'patron', as: 'heir' }, age: CHILD },
    regent: { regency: { of: 'patron', as: 'regent' } },
  },
  conditions: [SWORN],
  title: 'The smaller chair',
  // The regency may be older than the player's oath (often so in the fleet), so the text says nothing of a new death.
  text:
    'You are called to renew your oath, and the seat you swore it to belongs to a child. {heir.name} sits very straight ' +
    'in a small chair, next to the high seat. {regent.name} is in the high seat. The sworn come forward one by one, ' +
    'and each of them has to decide, in front of everybody, which way to bow first.',
  choices: [
    {
      label: 'To {regent.firstName}, who can hurt you',
      effects: [exposure(-8), command(2), opinion('regent', 15), opinion('heir', -10)],
      resultText: 'So did almost everyone. {heir.firstName} is watching each face, and seems to be counting.',
    },
    {
      label: 'To {heir.firstName}, exactly as the law says',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 10,
          pass: [exposure(-11), command(3), opinion('heir', 20)],
          fail: [exposure(6), opinion('regent', -10)],
          passText:
            'It is so correct that nobody can object to it. Two old captains behind you change their minds and do the same.',
          failText: 'You turn to the wrong chair, then the right one, then the wrong one. {regent.firstName} smiles.',
        },
      ],
    },
    {
      label: 'Go down on one knee, so that the child can see your face',
      tags: ['redInstinct'],
      effects: [
        exposure(6),
        morale(10),
        opinion('heir', 25),
        opinion('regent', -5),
        {
          k: 'remember',
          role: 'heir',
          kind: 'owed',
          note: 'you knelt to look them in the eye, when the others looked over their head',
        },
      ],
      resultText:
        'It is how you would talk to any child in a room full of tall people. "Thank you for coming," whispers ' +
        '{heir.firstName}, who has been told to say it to everyone, and this once means it.',
    },
  ],
};

const ofAge: EventDef = {
  ...base,
  id: 'a3.regents.of_age',
  weight: RARE_WEIGHT,
  cast: { lord: { newHead: { of: 'fac_sovereign', how: 'of-age' } } },
  conditions: [SWORN],
  title: 'Sixteen',
  text:
    'The bells ring all day, and this time nobody has died. {lord.name} has come of age, and rules the Society in ' +
    'their own name. The new Sovereign receives the court standing up, having had enough of chairs. When you reach ' +
    'the front, you are looked at with real interest, by someone who has spent years learning to look at people.',
  choices: [
    {
      label: 'Let them remember you',
      requires: [
        {
          k: 'any',
          of: [
            { k: 'remembers', role: 'lord', kinds: ['owed', 'saved'] },
            { k: 'cast', role: 'lord', field: 'opinion', op: '>=', v: WARD_FOND_OPINION },
          ],
        },
      ],
      effects: [exposure(-12), command(5), { k: 'rep', fac: 'fac_sovereign', d: 5 }],
      resultText:
        '"This one never lied to me," says {lord.firstName}, to the whole room. It is not true. It is the kindest ' +
        'thing that anyone at court has ever said of you.',
    },
    {
      label: 'Swear the oath as if it were new',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 9,
          pass: [exposure(-9), opinion('lord', 10)],
          fail: [exposure(6)],
          passText: 'You say it slowly, and to them, not to the crown. {lord.firstName} listens to the end.',
          failText: '"You were looking at your hands," says {lord.firstName}. "People do that when they lie."',
        },
      ],
    },
    {
      label: 'Wish them a happy birthday',
      tags: ['redInstinct'],
      effects: [exposure(5), morale(9), opinion('lord', 20)],
      resultText:
        'There is a silence. "You are the first," says {lord.firstName}. "I have been waiting all day to see if ' +
        'anybody would."',
    },
  ],
};

export const act3Regents: readonly EventDef[] = [secretLetter, countingBirthdays, smallerChair, ofAge];
