import type { EventDef } from '../../../sim/events/dsl';
import { flag, health, morale, notFlag, set } from '../act1/spine';
import {
  DIGGER,
  NURSE,
  NURSE_GONE,
  PARENT,
  debt,
  doubt,
  flagIs,
  lykos,
  lykosHeld,
  opinion,
  remember,
  rep,
  reveal,
  treason,
} from './shared';

// The heir's callbacks for Act 1: four people who remember something you did to them earlier in the act. Each is cast by
// that memory, so it can only come once it exists, and comes once.

const CALLBACK_WEIGHT = 45;
const card = { act: 1, kind: 'ambient', unique: true, weight: CALLBACK_WEIGHT } as const;

/** Whoever you handed to the Board: they are alive, and in Agea, and at work. */
const wetStep: EventDef = {
  ...card,
  id: 'h1.memory.wet_step',
  cast: { nurse: { ...NURSE, remembers: ['betrayed'] } },
  conditions: [flag(NURSE_GONE)],
  title: 'The records office steps',
  text:
    'There is a gang of them on the steps of the records office, in gray smocks with numbers, scrubbing. You are halfway up ' +
    'before you know the hands. {nurse.firstName} has been put on the fourth step. They have cut off the hair. You have the ' +
    'Lykos book under your arm, and it is due by noon, and there isn’t any way in but up.',
  choices: [
    {
      label: 'Say that you’re sorry',
      effects: [opinion('nurse', 6), morale(-6)],
      resultText:
        '{nurse.firstName} goes on scrubbing. It’s the same stroke that was used on your neck. "Mind that one," says ' +
        '{nurse.firstName}. "It’s wet."',
    },
    {
      label: 'Pay the warder to have the gang moved indoors',
      effects: [
        debt(1),
        opinion('nurse', 10),
        morale(-3),
        remember('nurse', 'owed', 'you paid a warder to have them moved indoors'),
      ],
      resultText:
        'It is surprisingly dear. They are put in the laundry, where it’s warm. That winter your shirts come home with the ' +
        'collars turned, very neatly, by someone who knows how you wear them out.',
    },
    {
      label: 'Go up the other side',
      effects: [morale(-8), opinion('nurse', -5)],
      resultText:
        'You look at the number over the door the whole way. The book is in by noon. When you come out they’ve finished, and ' +
        'you walk down through the wet, and leave a line of prints.',
    },
  ],
};

/** The miner you told about the rain, whether you said it was a joke or that it was true. */
const boiler: EventDef = {
  ...card,
  id: 'h1.memory.boiler',
  cast: { miner: { ...DIGGER, remembers: ['wronged', 'witnessed'] } },
  conditions: [lykosHeld, { k: 'world', field: 'lieRevealed', v: false }],
  title: 'Under the grating',
  text:
    'The citadel’s boiler has cracked, and a gang has been brought up from Lykos to shift it, at night, in a closed car. ' +
    'They have been told this is another mine. You’re there with the docket. One of them is {miner.firstName}, who looks at ' +
    'you across the pipe. High up in the wall is a grating, and water is coming in at it. "You said it was a joke," says ' +
    '{miner.firstName}, very low.',
  variants: [
    {
      when: [flagIs('h1.lie', 'told')],
      text:
        'The citadel’s boiler has cracked, and a gang has been brought up from Lykos to shift it, at night, in a closed car. ' +
        'They have been told this is another mine. You’re there with the docket. One of them is {miner.firstName}. "I told them at home what you said," says {miner.firstName}, across the pipe. "They won’t have me in the house." High up in the ' +
        'wall is a grating, and water is coming in at it.',
    },
  ],
  choices: [
    {
      label: 'Lift the lamp, so that they can see what it is',
      effects: [
        ...treason(15),
        reveal('miner'),
        opinion('miner', 25),
        { k: 'npcTag', role: 'miner', tag: 'h1-told' },
        lykos('resentment', 4),
        morale(8),
      ],
      resultText:
        '{miner.firstName} climbs on the pipe and puts a hand flat under the grating, and holds it there. The others have ' +
        'stopped working. "It’s only a leak," the guard says. "Yes," says {miner.firstName}, and drinks it.',
    },
    {
      label: 'Say that it’s a burst main',
      effects: [opinion('miner', -12), morale(-7), rep('fac_augustus', 2)],
      resultText:
        '"That’s it, then," says {miner.firstName}, and gets a shoulder under the pipe. They shift it in an hour. You initial ' +
        'the docket: ten, by closed car, returned.',
    },
    {
      label: 'Send for blankets, and say nothing about the grating',
      effects: [opinion('miner', 2), morale(-4), debt(1)],
      resultText:
        'The blankets are charged to your house. {miner.firstName} folds one, and puts it down on the floor, and doesn’t ' +
        'look at the wall again. All the same it’s you who has to go and stand under it, to see if it can be stopped up.',
    },
  ],
};

/** Somebody you got off the list: they are on it again. */
const nameAgain: EventDef = {
  ...card,
  id: 'h1.memory.name_again',
  weight: 60,
  cast: { spared: { color: ['red'], tags: ['h1-listed'], remembers: ['spared'] }, parent: PARENT },
  conditions: [lykosHeld],
  title: 'The same name',
  text:
    'The new list has come up from Lykos, and {spared.name} is on it. It’s the same offence. {parent.firstName} has noticed ' +
    'too. "One does see them twice," says {parent.firstName}, reaching for the salt. "It’s a kind of stubbornness, I ' +
    'suppose. I always think it’s rather a pity." The order is propped against the toast rack. There is a space at the ' +
    'bottom.',
  choices: [
    {
      label: 'Sign it this time',
      effects: [
        { k: 'kill', role: 'spared', cause: 'was hanged at Lykos, on the second order' },
        lykos('unrest', 4),
        lykos('resentment', 5),
        opinion('parent', 8),
        morale(-12),
      ],
      resultText: 'You see that you have started to put a line under your name, with a little curl to it.',
    },
    {
      label: 'Knock the coffee over it',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 11,
          pass: [...treason(15), morale(4)],
          fail: [
            ...treason(22),
            { k: 'kill', role: 'spared', cause: 'was hanged at Lykos, on the second order' },
            lykos('resentment', 5),
            opinion('parent', -10),
            morale(-8),
          ],
          passText:
            'The ink goes everywhere. By the time a clean copy has been sent for, the quarter has closed, and it can’t be ' +
            'carried over. {parent.firstName} dabs at the cloth, and looks at you, and goes on dabbing.',
          failText:
            '{parent.firstName} lifts it clear with two fingers, dry, as if they’d been waiting for it. "I did that," says ' +
            '{parent.firstName}. "At your age. It was soup." They sign it standing up.',
        },
      ],
    },
    {
      label: 'Ask for Lykos to be given a holiday instead',
      effects: [rep('fac_augustus', -10), opinion('parent', -8), debt(1), morale(-2), lykos('unrest', -4)],
      resultText:
        'You write it out properly. Half a day, for all clans, and no executions in honour of it. It’s granted, to general ' +
        'surprise, and the cost of the half day is sent to your house. {spared.firstName}’s name will keep until next quarter.',
    },
  ],
};

/** The friend from the birthday party. Who you'd least like to meet, and why. */
const friendWarns: EventDef = {
  ...card,
  id: 'h1.memory.sugar_horse',
  cast: { friend: { color: ['gold'], tags: ['h1-friend'], remembers: ['witnessed'] } },
  title: 'On the back stairs',
  text:
    '{friend.name} has come in by the kitchen, with a hood up. "I’m not supposed to sit with you any more," says ' +
    '{friend.firstName}. "It’s the money. My people think it’s catching." They’ve brought back your old skipping rope, and a ' +
    'book, and the other half of the sugar horse, which has gone gray. "I said you were the one I wouldn’t want to meet. I ' +
    'wasn’t playing."',
  choices: [
    {
      label: 'Make it easy for them',
      effects: [opinion('friend', 6), morale(-7)],
      resultText:
        'You say you have been too busy to see people anyway. {friend.firstName} looks so grateful that you go on, and make ' +
        'it quite convincing. They forget the rope. You find it on the stairs, coiled up very small.',
    },
    {
      label: 'Ask them to sit down all the same',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 11,
          pass: [
            opinion('friend', 14),
            morale(9),
            remember('friend', 'owed', 'you shared out a sugar horse with them on the kitchen stairs'),
          ],
          fail: [opinion('friend', -6), morale(-6)],
          passText:
            'You divide the horse with a bread knife. It tastes of cupboards. {friend.firstName} says that if it comes to it, ' +
            'if it’s ever the two of you, they’ll shout first. You promise the same. You shake hands on it, sticky.',
          failText: 'They sit on the edge of the step for as long as is polite. They keep the hood up.',
        },
      ],
    },
    {
      label: 'Ask what they’d do, if they did meet you',
      effects: [{ k: 'stat', stat: 'might', d: 1 }, opinion('friend', -4), morale(-4), health(-2)],
      resultText:
        'They think. Then they show you, slowly, with a wooden spoon: in under the arm, where you always drop your guard. "You ' +
        'should mend that," says {friend.firstName}. You practise it for weeks. You’re not sure which of you it was a present ' +
        'to.',
    },
  ],
};

/** The sibling who signed when you wouldn't. */
const goodPen: EventDef = {
  ...card,
  id: 'h1.memory.good_pen',
  weight: 30,
  cast: { sibling: { color: ['gold'], tags: ['younger-sibling', 'heir-house'] } },
  conditions: [flag('h1.sibling_signed'), notFlag('h1.parent_took')],
  title: 'The good pen',
  text:
    '{sibling.firstName} has been given a pen of their own for the Lykos orders. They show it to you. It fills from the ' +
    'side. "There were two last month," says {sibling.firstName}. "It gets quicker." They have been practising the capital ' +
    'on the blotter, a whole page of it, and it is very handsome. "You could have had this," says {sibling.firstName}. ' +
    'They’re trying to be kind.',
  choices: [
    {
      label: 'Take the next one off their hands, and sign it yourself',
      effects: [
        set('h1.sibling_stopped'),
        opinion('sibling', -8),
        doubt(1),
        rep('fac_augustus', 4),
        lykos('resentment', 3),
        morale(-10),
      ],
      resultText:
        '{sibling.firstName} is hurt. It was their turn. You use the kitchen pen, and it blots, and at least the name ' +
        'on it is nobody’s but yours.',
    },
    {
      label: 'Ask them to tell you the two names',
      effects: [set('h1.sibling_stopped'), doubt(2), opinion('sibling', -10), morale(-3)],
      resultText:
        '"There were two," says {sibling.firstName}. They go and look it up. They’re gone for quite some time, and ' +
        'when they come down to supper the pen is not in their pocket.',
    },
    {
      label: 'Say that it’s a handsome capital',
      effects: [opinion('sibling', 8), doubt(-1), morale(-6)],
      resultText: 'It is. They do you one, to keep: your own initial, with a tail to it.',
    },
  ],
};

export const heirAct1Memory: readonly EventDef[] = [wetStep, boiler, nameAgain, friendWarns, goodPen];
