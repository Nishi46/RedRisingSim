import { SUSPICION_EXPOSURE } from '../../../sim/constants';
import type { Condition, Effect, EventDef } from '../../../sim/events/dsl';
import { BLOOD_GRUDGE_TAG } from '../darrow/tags';
import { KEEPER_TAG } from './ambient';

// Act 2 callbacks (ticket 7.2, docs/CONTENT_GUIDE.md "Memory"): the people the player saved, spared, owed or wronged
// coming back at the Institute. Lykos can't walk into the Institute, so the Reds of Act 1 reach the player through a
// work gang, a Sons cipher or a scrap of a letter; the classmates of Act 2 come in person. Each card casts its person
// with `remembers`, is unique, and waits for the Arrival (a2.beat1). Anyone who learns the secret here is tagged
// 'a2-keeper', so the keeper cards of Acts 2 and 3 can find them again. Darrow's wife (the tag 'wife', his game only) and
// a classmate with a blood grudge against him have scenes of their own in darrow/later.ts, so these cards leave them out.

const health = (d: number): Effect => ({ k: 'player', field: 'health', d });
const morale = (d: number): Effect => ({ k: 'player', field: 'morale', d });
const exposure = (d: number): Effect => ({ k: 'player', field: 'exposure', d });
const opinion = (role: string, d: number): Effect => ({ k: 'opinion', role, d });
const learns = (role: string): Effect[] => [
  { k: 'reveal', role },
  { k: 'npcTag', role, tag: KEEPER_TAG },
];

const AT_INSTITUTE: Condition = { k: 'flag', flag: 'a2.beat1' };
const SUSPECTED: Condition = { k: 'player', field: 'exposure', op: '>=', v: SUSPICION_EXPOSURE };
const CALLBACK_WEIGHT = 15;

// ---- Lykos, from a distance ----

const drainageGang: EventDef = {
  id: 'a2.memory.drainage_gang',
  act: 2,
  kind: 'ambient',
  unique: true,
  weight: CALLBACK_WEIGHT,
  cast: { friend: { color: ['red'], notTags: ['wife'], remembers: ['saved', 'owed', 'spared'] } },
  conditions: [AT_INSTITUTE],
  title: 'The drainage gang',
  text:
    'The spring floods have cracked the aqueduct under your castle, and the Proctors have flown in a gang of Reds to ' +
    'dig it clear. One of them is {friend.name} of Lykos. Your face is not the face it was, but your walk is, and ' +
    '{friend.firstName} has seen it. When a Proctor asks the gang whether any student has been down to talk to them, ' +
    '{friend.firstName} answers before anyone else can: "No, my lord. None of them ever look at us."',
  choices: [
    {
      label: 'Walk past, as a Gold walks past a work gang',
      effects: [exposure(-8), morale(-6)],
      resultText: 'You do not slow down. Behind you, {friend.firstName} bends back to the shovel.',
    },
    {
      label: 'Leave your rations where the gang will find them',
      tags: ['redInstinct'],
      effects: [
        exposure(5),
        health(-4),
        morale(8),
        opinion('friend', 15),
        { k: 'remember', role: 'friend', kind: 'owed', note: 'you left your rations by their trench at the Institute' },
      ],
      resultText:
        'The bread is gone by morning. So is the gang. A Proctor asks the kitchen why a student is eating so little.',
    },
    {
      label: 'Find {friend.firstName} after dark and ask for news of home',
      tags: ['redInstinct'],
      effects: [exposure(6), morale(10), opinion('friend', 25), ...learns('friend')],
      resultText:
        'In the dark by the trench you say your old name aloud for the first time in a year. {friend.firstName} ' +
        'tells you who has died, who has married, and that Lykos still sings. Now one more person knows.',
    },
  ],
};

const questionFromLykos: EventDef = {
  id: 'a2.memory.question_from_lykos',
  act: 2,
  kind: 'ambient',
  unique: true,
  weight: CALLBACK_WEIGHT,
  cast: { wronged: { color: ['red'], notTags: ['wife'], remembers: ['betrayed', 'wronged'] } },
  conditions: [AT_INSTITUTE],
  title: 'A question from Lykos',
  text:
    'A Sons cipher comes folded inside a ration tin. {wronged.name} of Lykos has been asking the cell where you went, ' +
    'and why, and has not stopped asking. The cell has said nothing yet. They want to know whether to tell ' +
    '{wronged.firstName} the truth, or that you died in the deep seams.',
  choices: [
    {
      label: 'Tell the cell to say you are dead',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 9,
          pass: [exposure(-5), morale(-4)],
          fail: [exposure(8), opinion('wronged', -10)],
          passText: 'The lie goes down the chain. Somewhere in Lykos, {wronged.firstName} stops asking.',
          failText:
            'The lie is clumsy, and {wronged.firstName} does not believe it. Now there is a Red in Lykos asking ' +
            'louder, and the cell has to move a safe house because of it.',
        },
      ],
    },
    {
      label: 'Send an apology down the chain, with everything you can spare',
      effects: [health(-6), morale(4), opinion('wronged', 25)],
      resultText: 'No answer comes back. The questions, the cell says, have stopped.',
    },
    {
      label: 'Let the cell tell {wronged.firstName} the truth',
      effects: [morale(6), opinion('wronged', 40), exposure(3), ...learns('wronged')],
      resultText: 'Whatever {wronged.firstName} does with it, at least this time it is the truth.',
    },
  ],
};

const theyStillTalk: EventDef = {
  id: 'a2.memory.they_still_talk',
  act: 2,
  kind: 'ambient',
  unique: true,
  weight: CALLBACK_WEIGHT,
  cast: { kin: { color: ['red'], tags: ['player-family'], remembers: ['witnessed'] } },
  conditions: [AT_INSTITUTE],
  title: 'They still talk about it',
  text:
    'A scrap of paper reaches you through a servant who will not meet your eye, in a hand you know: ' +
    '{kin.firstName}’s. {player.clan} still talks about what you did on the day the clan lost one of its own, it says. ' +
    'The Grays cannot stop the talk. {kin.firstName} is proud of you, wherever you are.',
  choices: [
    {
      label: 'Burn it, and keep the words',
      effects: [exposure(-3), morale(6)],
      resultText: 'The paper goes into the brazier. The words do not go anywhere.',
    },
    {
      label: 'Write back a single line in the miners’ cant',
      tags: ['redInstinct'],
      effects: [exposure(8), morale(12), opinion('kin', 15)],
      resultText:
        'The servant takes it without a word. A week later a Proctor asks your house who has been writing in ' +
        'some lowColor scrawl.',
    },
    {
      label: 'Ask the Sons to keep watch over {kin.firstName}',
      effects: [
        { k: 'rep', fac: 'fac_sons', d: -5 },
        morale(4),
        exposure(-2),
        { k: 'remember', role: 'kin', kind: 'owed', note: 'you asked the Sons to keep them safe' },
      ],
      resultText: 'The courier promises. Whether the Sons keep promises to lowColors is another question.',
    },
  ],
};

// ---- The class ----

const lifeForALife: EventDef = {
  id: 'a2.memory.life_for_a_life',
  act: 2,
  kind: 'ambient',
  unique: true,
  weight: CALLBACK_WEIGHT,
  cast: { spared: { tags: ['542nd-class'], notTags: [BLOOD_GRUDGE_TAG], remembers: ['spared'] } },
  conditions: [AT_INSTITUTE],
  title: 'A life for a life',
  text:
    '{spared.name} finds you alone by the river, where nobody will see the two of you talk. "You could have ruined ' +
    'me, and you didn’t. I don’t like owing anyone." {spared.firstName} drops a scrap of hide on the rock between ' +
    'you: a map of the pass where another house means to catch your scouts.',
  choices: [
    {
      label: 'Take the map, and call it even',
      effects: [morale(8), health(4), exposure(-4), opinion('spared', 5)],
      resultText: 'Your scouts take the long way round. The trap closes on nothing, and your house thinks you clever.',
    },
    {
      label: 'Ask for another payment: a good word among their house',
      effects: [exposure(-10), opinion('spared', -5)],
      resultText:
        'Within a week a whole house is repeating that you were raised on a great estate. {spared.firstName} has ' +
        'a gift for it.',
    },
    {
      label: 'Say there is no debt: you do not kill what you can spare',
      tags: ['redInstinct'],
      effects: [exposure(6), morale(6), opinion('spared', 20)],
      resultText:
        '{spared.firstName} looks at you as if you had spoken another language. "No Gold says that," and then, ' +
        'slowly: "Who taught you that?"',
    },
  ],
};

const squareDebt: EventDef = {
  id: 'a2.memory.square_debt',
  act: 2,
  kind: 'ambient',
  unique: true,
  weight: CALLBACK_WEIGHT,
  weightMods: [{ when: SUSPECTED, mul: 2 }],
  cast: { ally: { tags: ['542nd-class'], notTags: [BLOOD_GRUDGE_TAG], remembers: ['owed'] } },
  conditions: [AT_INSTITUTE],
  title: 'Square',
  text:
    'A Proctor is going through the house asking who crossed the lines last night, and the answer is you. Before you ' +
    'can speak, {ally.firstName} claims the night watch and swears nobody passed. Later, at the fire, ' +
    '{ally.firstName} only says: "You stood by me once. Now we’re square."',
  choices: [
    {
      label: 'Accept it, and say nothing more',
      effects: [exposure(-8)],
      resultText: 'The Proctor moves on to the next house. {ally.firstName} never mentions it again.',
    },
    {
      label: 'Tell the Proctor the truth yourself',
      effects: [exposure(3), morale(5), opinion('ally', 10), health(-4)],
      resultText:
        'A night tied to a post in the cold for crossing the lines. {ally.firstName} brings you a cloak at dawn, ' +
        'and a new kind of respect.',
    },
    {
      label: 'Ask {ally.firstName} why they would lie for you',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 9,
          pass: [opinion('ally', 10), exposure(-6)],
          fail: [exposure(4), opinion('ally', 20), ...learns('ally')],
          passText: '"Because you would have done it for me." It is the best thing anyone has said to you here.',
          failText:
            'Your answer to theirs is too honest, and too low. {ally.firstName} goes quiet, and then says: "So that ' +
            'is what you are." It is not said unkindly. It is said.',
        },
      ],
    },
  ],
};

const someoneAsking: EventDef = {
  id: 'a2.memory.someone_asking',
  act: 2,
  kind: 'ambient',
  unique: true,
  weight: CALLBACK_WEIGHT,
  cast: { enemy: { tags: ['542nd-class'], notTags: [BLOOD_GRUDGE_TAG], remembers: ['wronged', 'betrayed'] } },
  conditions: [AT_INSTITUTE],
  title: 'Someone is asking',
  text:
    '{enemy.name} has not forgotten whose word turned the Proctors against them. Now {enemy.firstName} is asking ' +
    'questions in turn: which estate you were raised on, who your tutors were, why no letter from your family ever ' +
    'comes. Each question is a little closer to the right one.',
  choices: [
    {
      label: 'Make it right: own what you did, in front of the house',
      effects: [opinion('enemy', 25), morale(-6)],
      resultText: '{enemy.firstName} accepts it coldly. The questions stop. The look does not, quite.',
    },
    {
      label: 'Bury the questions under a worse rumour about {enemy.firstName}',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 10,
          pass: [
            exposure(-10),
            opinion('enemy', -15),
            { k: 'remember', role: 'enemy', kind: 'wronged', note: 'you buried their questions under a worse rumour' },
          ],
          fail: [exposure(10), opinion('enemy', -20), ...learns('enemy')],
          passText: 'In a week nobody listens to {enemy.firstName} about anything.',
          failText:
            'The rumour comes back to you with your name on it. Worse, it gives {enemy.firstName} the last piece. ' +
            'They know, and they make sure you see that they know.',
        },
      ],
    },
    {
      label: 'Answer every question, calm and bored',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 10,
          pass: [exposure(-6)],
          fail: [exposure(8)],
          passText: 'Your answers are dull and perfect. {enemy.firstName} runs out of questions.',
          failText: 'One answer is too quick, one too slow. {enemy.firstName} writes both of them down.',
        },
      ],
    },
  ],
};

export const act2Memory: readonly EventDef[] = [
  drainageGang,
  questionFromLykos,
  theyStillTalk,
  lifeForALife,
  squareDebt,
  someoneAsking,
];
