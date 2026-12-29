import { FATE_FLAG, SIDE_FLAG, WAR_ENDING_FLAG } from '../../../sim/constants';
import type { CastRole, ChoiceDef, Condition, Effect, EventDef, TextVariant } from '../../../sim/events/dsl';
import type { MemoryKind } from '../../../sim/types';
import {
  BUILT_FLAG,
  beatFlag,
  DIED,
  DOOR_FLAG,
  DOOR_TAG,
  flagIs,
  gate,
  HOME_FLAG,
  KIN_FLAG,
  not,
  set,
  STORY_ENDS,
  TOLD_FLAG,
} from './shared';

// The original Red's and Darrow's years after the war (docs/EPILOGUE_STORY.md, ticket E.2). Darrow's own versions are in
// darrow.ts and come first; fallback.ts takes whatever is left.
//
// The six ways to have lived come down to three ways of living, and every card after the first asks only which:
// - OPEN: everybody knows who you are (you led the rising to a freed Mars or a truce, or took off the coat);
// - HIDDEN: under a dead man's number, in a mine (the rising was crushed);
// - MASKED: still a Gold to everyone but yourself (on Luna, or on Mars after a truce or a triumph).
// The endings don't say which town you live in, or who holds it, so no text here does. Only a post in Agea moves the
// player: a freed Mars always has Agea.

const HIDDEN: Condition = flagIs(FATE_FLAG, 'underground');
const FLED: Condition = flagIs(FATE_FLAG, 'fled');
const GOLD_SIDE: Condition = flagIs(SIDE_FLAG, 'gold');
const MASKED: Condition = {
  k: 'any',
  of: [FLED, flagIs(FATE_FLAG, 'signed'), { k: 'all', of: [GOLD_SIDE, flagIs(FATE_FLAG, 'won')] }],
};
const OPEN: Condition[] = [not(HIDDEN), not(MASKED)];
export { HIDDEN, MASKED, FLED, OPEN };

const ended = (outcome: 'freed' | 'truce' | 'crushed'): Condition => flagIs(WAR_ENDING_FLAG, outcome);
const fate = (f: 'won' | 'signed' | 'unmasked'): Condition => flagIs(FATE_FLAG, f);
const rising: Condition = flagIs(SIDE_FLAG, 'rising');

export const spine = { act: 5, kind: 'spine', unique: true } as const;
export const opinion = (role: string, d: number): Effect => ({ k: 'opinion', role, d });
export const remember = (role: string, kind: MemoryKind, note: string): Effect => ({ k: 'remember', role, kind, note });
const line = (text: string): Effect => ({ k: 'chronicle', text });
const news = (text: string): Effect => ({ k: 'chronicle', text, scope: 'world' });

// ---------------------------------------------------------------------------------------------------------------
// The page for the dead. A Red dies at the reading in two ways: with the rising, or in a Gold's coat on the wrong side.

const theChildren: ChoiceDef = {
  label: 'Listen to the children',
  effects: [
    {
      k: 'close',
      text:
        'They are playing it in the gallery. Whoever is you has to die at the end, and they all want to be you, ' +
        'so there are five of them lying on the floor with their arms out, trying not to laugh.',
    },
  ],
};
const FORBIDDEN =
  'It has been some years, and it is against the law to say your name. So they say it all the time, for other things. It is what you shout when you drop something on your foot. There is a knot called after you, and it holds. The Copper has asked what the word means, and has been told that it is the old word for Thursday.';

const pages: EventDef[] = [
  {
    ...spine,
    id: 'a5.spine.00_page_a_kin',
    cast: { kin: { color: ['red'], tags: ['player-family'] } },
    conditions: [DIED, rising],
    title: 'Some years on',
    text: `${FORBIDDEN} {kin.name} never says it at all.`,
    choices: [
      {
        label: 'Listen to {kin.firstName}',
        effects: [
          {
            k: 'close',
            text:
              '"They’ll tell you about the whistling," says {kin.firstName}, over the mending. "How you’d hear ' +
              'that whistling in the dark, and know it was all right. That was me. That one never could whistle." ' +
              'It is said quite crossly. Then {kin.firstName} gets up, and leaves the door on the latch.',
          },
        ],
      },
      theChildren,
    ],
  },
  {
    ...spine,
    id: 'a5.spine.00_page_b_name',
    conditions: [DIED, rising],
    title: 'Some years on',
    text: FORBIDDEN,
    choices: [
      {
        label: 'Ask what the knot is for',
        effects: [
          {
            k: 'close',
            text:
              'It is the one that gets tighter, they say. An old driller is showing it to a new boy, slowly, ' +
              'twice. "Who was it, though?" says the boy. The driller looks at the lamp, and at the lift, and at ' +
              'the Gray beside the lift. "Pull that end," he says.',
          },
        ],
      },
      theChildren,
    ],
  },
  {
    ...spine,
    id: 'a5.spine.00_page_c_doorway',
    conditions: [DIED, GOLD_SIDE],
    title: 'Some years on',
    text:
      'It has been some years, and the house is a bakery. The doorway is still there. The officers who made their ' +
      'stand in it are at the end of the garden, under numbers, since nobody who came through had asked for ' +
      'names. The numbers are in a book. Against one of them whoever washed the dead has put a question mark, ' +
      'very small, as if it might be rude.',
    choices: [
      {
        label: 'Ask about the question mark',
        effects: [
          {
            k: 'close',
            text:
              '"Oh, that one," says the baker. That one fought like a miner. Everybody here has the story, and ' +
              'nobody has an end for it. On cold mornings somebody puts yesterday’s loaf by the number. The baker ' +
              'used to think it was for the birds.',
          },
        ],
      },
      {
        label: 'Stay by the door for a while',
        effects: [
          {
            k: 'close',
            text:
              'In the evening, when the ovens are shut down, the baker’s boy comes and sits in the doorway, ' +
              'because the stone keeps the heat. He is out of the wind there. He has his back against the side ' +
              'that you had yours against. He is eating a bun.',
          },
        ],
      },
    ],
  },
];

// ---------------------------------------------------------------------------------------------------------------
// Beat 1: the next morning. The war's ending has just been read, so the text begins after it, and says nothing it said.

type Home = 'post' | 'trade' | 'away';
const live = (home: Home, label: string, resultText: string, ...more: Effect[]): ChoiceDef => ({
  label,
  effects: [set(beatFlag(1)), set(HOME_FLAG, home), ...more],
  resultText,
});
const storyEnds: ChoiceDef = { label: STORY_ENDS, effects: [{ k: 'close' }] };
const morning = (key: string, conditions: Condition[], text: string, choices: ChoiceDef[]): EventDef => ({
  ...spine,
  id: `a5.spine.01_${key}`,
  conditions: [...gate(1), ...conditions],
  title: 'The next morning',
  text,
  choices: [...choices, storyEnds],
});

const mornings: EventDef[] = [
  morning(
    'a_freed',
    [rising, ended('freed')],
    'There comes a morning with nothing in it. No map, no messages, nobody at the door holding their hat. You ' +
      'wake up braced for all of it anyway. Down in the yard two of your old fighters are arguing about a ladder. ' +
      'Neither of them is armed. You lie there for some time, waiting for it to get worse. Then one of them holds ' +
      'the ladder, and the other one goes up it, and that seems to be the whole of it.',
    [
      live(
        'post',
        'Take a desk in Agea, with a number on the door like anybody’s',
        'It is Drains. People come in ready to meet {player.name}, and are asked which street. By the autumn ' +
          'somebody has shouted at you about a culvert, really shouted, and you walk home very nearly happy.',
        { k: 'move', to: 'loc_agea' },
      ),
      live(
        'trade',
        'Ask the two with the ladder if they want a third',
        'You put on roofs. You are stronger than anybody for miles, and you break a great many slates. After a ' +
          'year the older one lets you do a corner by yourself, and does it again when you have gone.',
      ),
      live(
        'away',
        'Get on a train, and stay on it until it stops',
        'It stops at a place with one street and a pump. They know who you are by supper, since everyone has seen ' +
          'that face. They give you until morning to be interesting. After that you are the person at number four.',
      ),
    ],
  ),
  morning(
    'b_truce',
    [rising, ended('truce')],
    'There is a truce, and then there is a morning in it. Nobody has shelled anything. You go out to look at the ' +
      'line, from habit, and there is a goat on it. It has its front half in one country and its back half in the ' +
      'other, and it is eating. The sentries on both sides are looking at you, to find out if this is an incident.',
    [
      live(
        'post',
        'Say that it isn’t, and write it down',
        'That turns out to be the work. There is an office for it, with two doors, one in each country. You spend ' +
          'your days on goats, and wells, and a man whose bed is over here and whose stove is over there.',
      ),
      live(
        'trade',
        'Leave them to it, and learn to mend something',
        'Pumps, as it happens. Pumps don’t care who won. You are bad at it for a year. Then one comes over the ' +
          'line on a handcart, with a note about the noise it makes, and no name at the bottom.',
      ),
      live(
        'away',
        'Walk away from the line until you can’t see it',
        'It isn’t a large country. In a few days you have run out of it. There is a village there that has had ' +
          'your face on a wall. They give you the house with the bad chimney, and leave you alone in it.',
      ),
    ],
  ),
  morning(
    'c_underground',
    [HIDDEN],
    'You come off the night shift with the others, and stand in the queue to wash. That is all that happens. ' +
      'Nobody has asked for your number twice since the winter. There is a peg for your lamp, and the lamp has ' +
      'begun to fit your hand. Somebody behind you says the dead man’s name, and says to move up, not unkindly. You ' +
      'have moved up before you notice that you answered to it.',
    [
      live(
        'post',
        'Put in for shift boss, so that somebody careful has it',
        'They give it to you because you never complain. In a year you don’t lose anybody. The Copper puts it ' +
          'down to a new kind of prop. Every night you sign for the lamps, and your writing has begun to look like ' +
          'the dead man’s.',
      ),
      live(
        'trade',
        'Keep your head down, and mend the drills',
        'There is a bench behind the pump room. People bring you what won’t go, and stand about. Nobody asks ' +
          'where you learned it. An old driller watches your hands for a whole evening, and the next day he brings ' +
          'you half his tobacco.',
      ),
      live(
        'away',
        'Go up with the pipe gang, where there is only weather',
        'You lay water pipe across nothing, toward a city that somebody means to build. There are nine of you and ' +
          'a stove. You see the sky every day for a year, and never mention that you aren’t used to it. Then they ' +
          'want you below again.',
      ),
    ],
  ),
  morning(
    'd_luna',
    [FLED],
    'The pension comes on the first of the month. Nobody on Luna has wanted you for anything since the last ' +
      'dinner. This morning your man has put out three coats for you to choose from, and you stand and look at ' +
      'them. Somewhere under the floor there is a pump with a worn bearing. You have been listening to it for a ' +
      'week. You could tell him which bearing. You could tell him the size of the wrench.',
    [
      live(
        'post',
        'Take a seat on the committee for getting Mars back',
        'It meets on Tuesdays. There are eleven of you, and there is always cake. You vote for whatever will take ' +
          'the longest, and you are thought to be the most serious person on it.',
      ),
      live(
        'trade',
        'Send the servants out, and mend the pump',
        'It takes all day and ruins a shirt. You say that it is a hobby. Golds are allowed hobbies. By the next ' +
          'year you have done every pump in the building, and people put it down to grief.',
      ),
      live(
        'away',
        'Move to the side that looks at nothing',
        'There is a house at the edge of the dust, with a good lock. The grocer comes on Fridays. In a whole year ' +
          'he asks you one question, which is whether you want the big tin or the small one.',
      ),
    ],
  ),
  morning(
    'e_unmasked',
    [fate('unmasked')],
    'They have given you a bunk in a school hall, between a family of six and a man who talks in his sleep. When ' +
      'you are asked for your own name you give it, and it still comes out like something stolen. Nobody has hit ' +
      'you yet. This morning they are finding everybody work. The girl with the ink has got as far as Skills, and ' +
      'is waiting with her pen up. There are four hundred people behind you.',
    [
      live(
        'post',
        'Say that you know how the houses keep their books',
        'It is true, and they need it, and nobody thanks you. You sit in a cellar in Agea with somebody else’s ' +
          'ledgers. After a year a Red you don’t know brings down a second chair, and starts from the other end.',
        { k: 'move', to: 'loc_agea' },
      ),
      live(
        'trade',
        'Say that you can drill',
        'There is a laugh, all the way down the queue. Then they give you one. It is heavier than it was, or you ' +
          'are softer. By spring your hands have come back. You look at them in the evenings, when nobody is there.',
      ),
      live(
        'away',
        'Say that you can’t think of any',
        'She writes that down. They send you where they send everybody who can’t think of any, up a valley, to ' +
          'dig a canal. It is good cold water when it comes. You had forgotten that you could be one of forty.',
      ),
    ],
  ),
  morning(
    'f_signed',
    [fate('signed')],
    'Nobody needs you until Thursday. There is a house, and a hill, and a great deal of breakfast. From the ' +
      'terrace you can see the road that goes to the line you signed, and how it stops. A gardener is tying up ' +
      'something that came down in the night. You have been watching his knot for a while. It is a bad knot. It ' +
      'will be down again by dark.',
    [
      live(
        'post',
        'Take the post they have offered: Inspector of the Line',
        'You ride along it twice a year, with a flag and a clerk. The sentries on the other side have a name for ' +
          'you, and one day you hear it. It isn’t polite. It is in your own tongue, and very good, and you have to ' +
          'look at the horizon.',
      ),
      live(
        'trade',
        'Go down, and show him the knot',
        'He thinks that you are making fun of him. Then he tries it. You are in the garden most days, after that, ' +
          'and the neighbours say how sad it is. Things stay up. At dinner you keep your nails under the cloth.',
      ),
      live(
        'away',
        'Ask for the farthest house they have',
        'It is on the shore of a lake that nobody has filled yet. They mean to, says the agent. You like it as it ' +
          'is. In a year there is one visitor, a surveyor, who puts the house on his map, and leaves you off it.',
      ),
    ],
  ),
  morning(
    'g_hero',
    [GOLD_SIDE, ended('crushed')],
    'They have made a day of it, and the day is over, and this is the one after. There is a street full of ' +
      'trodden flowers. Reds have been sent up with brooms before it is light, to have it clean by breakfast. You ' +
      'watch them from a balcony. Nobody looks up. One of them finds a flower that is hardly marked. She looks both ' +
      'ways, and puts it inside her shirt.',
    [
      live(
        'post',
        'Take a post: somebody has to inspect the mines',
        'You are the first inspector who has ever gone down. The magistrates find it alarming. You run your hand ' +
          'along a prop, not thinking, and say that it is rotten, and one of them asks how on Mars you can tell.',
      ),
      live(
        'trade',
        'Take up something that you do with your hands',
        'You make chairs. Everybody is given one. They are quite bad, and people sit in them at dinner, very ' +
          'upright, and say that it is a gift. You know what a chair is for. You keep at it.',
      ),
      live(
        'away',
        'Ask for a house where there is nobody to wave at',
        'There is one up by the ice, with a door that sticks. You have it nearly a year before they put up a bust ' +
          'of you at the crossroads. It faces the other way. You get quite fond of the back of its head.',
      ),
    ],
  ),
];

// ---------------------------------------------------------------------------------------------------------------
// Beat 2: somebody at the door. Whoever remembers you most, by what it is that they remember.

const ALL_KINDS: MemoryKind[] = ['saved', 'betrayed', 'spared', 'wronged', 'owed', 'witnessed'];
const VISITOR: CastRole = { closest: true, remembers: ALL_KINDS, notTags: ['player-family'] };
export const answer = (door: 'settled' | 'open', role: string, ...more: Effect[]): Effect[] => [
  set(beatFlag(2)),
  set(DOOR_FLAG, door),
  { k: 'npcTag', role, tag: DOOR_TAG },
  ...more,
];
const knows: Condition = { k: 'cast', role: 'visitor', field: 'knowsSecret', op: '==', v: true };

interface Visit {
  key: string;
  kinds: MemoryKind[];
  open: string;
  hidden: string;
  masked: string;
  choices: ChoiceDef[];
}
const visit = (v: Visit): EventDef => ({
  ...spine,
  id: `a5.spine.02_${v.key}`,
  cast: { visitor: VISITOR },
  conditions: [...gate(2), { k: 'remembers', role: 'visitor', kinds: v.kinds }],
  title: 'Somebody at the door',
  text: v.open,
  variants: [
    { when: [HIDDEN], text: v.hidden },
    { when: [MASKED], text: v.masked },
  ],
  choices: v.choices,
});

const visits: EventDef[] = [
  {
    ...spine,
    // A lowColor who only knows a Gold, or who once knew a Red and can't be sure. The card can't be sure either.
    // Whoever planned the Carving knows, and comes as anybody would.
    id: 'a5.spine.02_a_petition',
    cast: { visitor: { ...VISITOR, color: ['red', 'brown', 'pink'], notTags: ['player-family', 'carve-plan'] } },
    conditions: [...gate(2), MASKED, not(knows)],
    title: 'Somebody at the door',
    text:
      'On the first of the month there is a queue at your back door, with petitions, and today {visitor.name} is ' +
      'in it. There was a day, once, that {visitor.firstName} has good reason to remember, and so have you. Now ' +
      '{visitor.firstName} looks at the floor, as they all do, and holds out a paper about a boiler. You can’t ' +
      'tell how much {visitor.firstName} knows. The clerk is waiting. He has his pen over the box for No.',
    choices: [
      {
        label: 'Give {visitor.firstName} the boiler',
        effects: answer('open', 'visitor', opinion('visitor', 10)),
        resultText:
          'You sign for the best one there is. {visitor.firstName} reads the paper twice, and thanks you, and ' +
          'gets as far as the gate. Then there is a look back, up at the window. It goes on for exactly as long ' +
          'as yours does.',
      },
      {
        label: 'Hand the paper back, and say the old thing in the old voice',
        effects: answer(
          'settled',
          'visitor',
          { k: 'reveal', role: 'visitor' },
          remember('visitor', 'witnessed', 'you spoke to them like a miner, over a paper about a boiler'),
        ),
        resultText:
          'It is only what you say in a mine when you pass somebody a lamp. {visitor.firstName} doesn’t start, or ' +
          'look up. "Mind your fingers," says {visitor.firstName}, very low, which is what you say back, and goes ' +
          'out past the clerk.',
      },
      {
        label: 'Go in, and let the clerk deal with it',
        effects: answer('open', 'visitor', opinion('visitor', -10)),
        resultText:
          'He ticks No, since his pen is there. You had told him that you wanted something from the next room. ' +
          'You stand in it, and listen to the queue move up by one.',
      },
    ],
  },
  visit({
    key: 'b_wronged',
    kinds: ['betrayed', 'wronged'],
    open:
      'There is a knock, late, when the stove has gone down. It is {visitor.name}. You did {visitor.firstName} a ' +
      'wrong once, and there was always something more urgent to see to. {visitor.firstName} looks past you, into ' +
      'the room, at the one chair and the one cup, and you can see them being counted. "I had a speech," says ' +
      '{visitor.firstName}. "I’ve been saying it the whole way here. I thought you’d have more than this."',
    hidden:
      'Somebody is asking for you behind the pump room, and by the wrong name. It is your own. {visitor.name} is ' +
      'sitting on an upturned bucket. You did {visitor.firstName} a wrong once, and here is how to pay you back ' +
      'for it: one word to the Grays at the lift. You look at the lift. "I know," says {visitor.firstName}. "I ' +
      'had a speech about it. I’ve been saying it the whole way here. I thought you’d look better than this."',
    masked:
      'They have put somebody in the blue room who will not give a reason. It is {visitor.name}. You did ' +
      '{visitor.firstName} a wrong once, and there was always something more urgent to see to. ' +
      '{visitor.firstName} has not sat down, and is looking at the ceiling, which is painted. "I had a speech," ' +
      'says {visitor.firstName}. "I’ve been saying it the whole way here. Then there was all this."',
    choices: [
      {
        label: 'Say what you did, and don’t say why',
        effects: answer(
          'settled',
          'visitor',
          opinion('visitor', 20),
          remember('visitor', 'witnessed', 'you said out loud what you had done to them'),
          line('{visitor.name} came to see {player.name}, a long time after, and stayed to eat.'),
        ),
        resultText:
          'It takes less time than you had thought. {visitor.firstName} listens to the end, and says that you ' +
          'have one part of it wrong. You get it right the second time. There is a long silence. "Have you got ' +
          'anything to eat?" says {visitor.firstName}.',
      },
      {
        label: 'Ask what would make it even',
        effects: answer('open', 'visitor', opinion('visitor', 5)),
        resultText:
          '{visitor.firstName} thinks about it, quite fairly, and looks round for something the right size. There ' +
          'isn’t anything. In the end {visitor.firstName} takes a box of matches, so as not to have come for ' +
          'nothing. "It isn’t that," says {visitor.firstName}.',
      },
      {
        label: 'Say that it was the war',
        effects: answer('open', 'visitor', opinion('visitor', -20)),
        resultText:
          '"Yes," says {visitor.firstName}. "I was in it too." Then there is only the sound of somebody walking ' +
          'away, not fast. It stops, once. You wait. It goes on.',
      },
    ],
  }),
  visit({
    key: 'c_saved',
    kinds: ['saved', 'spared'],
    open:
      '{visitor.name} is on the step, with a hen under one arm. The hen is for you. There was a day, in the bad ' +
      'years, when it might have gone the other way for {visitor.firstName}, and it was you who saw to it that it ' +
      'didn’t. "I’ve had all the time since," says {visitor.firstName}. "I thought somebody ought to come and ' +
      'say." It is a good hen. You have both started looking at it instead.',
    hidden:
      '{visitor.name} is waiting beside the lamp racks, with a hen inside a coat. There was a day, in the bad ' +
      'years, when it might have gone the other way for {visitor.firstName}, and it was you who saw to it that it ' +
      'didn’t. "I wasn’t sure it was you," says {visitor.firstName}, not loudly. "You keep your head down now. ' +
      'I’ve had all the time since. I thought somebody ought to come and say." The hen is for you. You both look ' +
      'at the hen.',
    masked:
      'Your steward, in some pain, announces {visitor.name}, and a hen. The hen is for you. There was a day, in ' +
      'the bad years, when it might have gone the other way for {visitor.firstName}, and it was you who saw to it ' +
      'that it didn’t. "I’ve had all the time since," says {visitor.firstName}. "I thought somebody ought to come ' +
      'and say." The hen walks out across a very old carpet, and all three of you look at it.',
    choices: [
      {
        label: 'Ask what became of all that time',
        effects: answer('settled', 'visitor', opinion('visitor', 10)),
        resultText:
          'It takes until morning. There was a roof, and a fever, and a bad year, and somebody’s wedding. You ' +
          'couldn’t put any of it on a banner. You want to go back to the roof, and hear what happened about the ' +
          'roof.',
      },
      {
        label: 'Say that anybody would have done it',
        effects: answer('open', 'visitor'),
        resultText:
          '"There were others there," says {visitor.firstName}. "They didn’t." So you talk about the hen. It is ' +
          'still there the next day, when {visitor.firstName} isn’t, and it looks at you with one eye and then ' +
          'with the other.',
      },
      {
        label: 'Tell {visitor.firstName} about one you were too late for',
        effects: answer(
          'settled',
          'visitor',
          opinion('visitor', 10),
          remember('visitor', 'witnessed', 'you told them the name of somebody you were too late for'),
        ),
        resultText:
          'You haven’t said the name aloud before. {visitor.firstName} doesn’t tell you that it’s all right. ' +
          'After a while {visitor.firstName} says the name too, trying the sound of it, and gets it right. The ' +
          'hen has gone to sleep.',
      },
    ],
  }),
  visit({
    key: 'd_owed',
    kinds: ['owed'],
    open:
      '{visitor.name} has come to pay you back. It was a small thing that you did, and you had honestly forgotten ' +
      'about it, and {visitor.firstName} has not. It has been worked out, with interest, and it is in a tin. "I ' +
      'said I would," says {visitor.firstName}, and puts the tin on your table, and stands well back from it. It ' +
      'is a great deal too much. {visitor.firstName} looks like somebody who has practised this.',
    hidden:
      'There is a tin on your bunk, and {visitor.name} is standing beside it. It must have taken half the mines ' +
      'on Mars to find you. It was a small thing that you did, and you had honestly forgotten about it, and ' +
      '{visitor.firstName} has not. It has been worked out, with interest, and it is in the tin. "I said I ' +
      'would," says {visitor.firstName}, "so I looked." It is a great deal too much.',
    masked:
      '{visitor.name} has been shown in, and has come to pay you back. It was a small thing that you did, and you ' +
      'had honestly forgotten about it, and {visitor.firstName} has not. It has been worked out, with interest, ' +
      'and it is in a tin. "I said I would," says {visitor.firstName}, and puts the tin down on a table that cost ' +
      'more than a street. It is a great deal too much.',
    choices: [
      {
        label: 'Count out what it was worth, and give back the rest',
        effects: answer('settled', 'visitor', opinion('visitor', 15)),
        resultText:
          'It was worth about a loaf. You count it out, coin by coin, and {visitor.firstName} checks. Then you ' +
          'shake hands on it, like two people in a shop. {visitor.firstName} goes away with a tin that weighs ' +
          'nearly the same, and a good deal taller.',
      },
      {
        label: 'Say that there was never any debt',
        effects: answer('open', 'visitor', opinion('visitor', -5)),
        resultText:
          '"There was to me," says {visitor.firstName}, and picks up the tin. You have got something wrong, and ' +
          'can’t find out what. A month later the tin comes to you by somebody else’s hand. It is empty, and it ' +
          'has been polished.',
      },
      {
        label: 'Ask for an evening instead, and get out the cards',
        effects: answer('settled', 'visitor', opinion('visitor', 15)),
        resultText:
          '{visitor.firstName} sits down on the very edge of the seat. You play for what is in the tin. By ' +
          'midnight you owe {visitor.firstName} more than was ever in it, and you have both been shouting.',
      },
    ],
  }),
  visit({
    key: 'e_witnessed',
    kinds: ['witnessed'],
    open:
      '{visitor.name} was there, on a day you don’t talk about. You could count on your fingers who else was. So ' +
      'neither of you says anything for a while, on the step, with the door open and the warm going out. ' +
      '"Somebody’s writing a book," says {visitor.firstName} at last. "They’ve been to see me. They want to know ' +
      'what you did, that time. I said that I’d have to ask you."',
    hidden:
      '{visitor.name} was there, on a day you don’t talk about, and is here now, in the canteen, across the ' +
      'table, with a bowl of the same soup. Neither of you says anything for a while. "Somebody’s writing a ' +
      'book," says {visitor.firstName}, into the bowl. "Not the sort you can buy. They’ve been to see me. They ' +
      'think you’re dead. They want to know what you did, that time. I said that I’d have to think about it."',
    masked:
      '{visitor.name} was there, on a day you don’t talk about. You could count on your fingers who else was. The ' +
      'servants bring something to drink, and go out again, and neither of you has touched it. "Somebody is ' +
      'writing a book," says {visitor.firstName} at last. "About you, naturally. They’ve been to see me. They ' +
      'want to know what you did, that time. I said that I should have to ask you."',
    choices: [
      {
        label: 'Say: tell them what you saw',
        effects: answer(
          'settled',
          'visitor',
          opinion('visitor', 10),
          line(
            '{visitor.name} told a stranger with a notebook what {player.name} had done, and was not asked to stop.',
          ),
        ),
        resultText:
          '"All of it?" says {visitor.firstName}. All of it, you say. {visitor.firstName} goes through it with ' +
          'you then and there, to be sure of having it straight, and there is one thing in it that you never knew.',
      },
      {
        label: 'Ask {visitor.firstName} to leave it out',
        effects: answer('open', 'visitor', opinion('visitor', -10)),
        resultText:
          '{visitor.firstName} says that of course it can be left out. It is no trouble at all. Then the two of ' +
          'you sit there, with it on the table between you, until it is late enough for one of you to go.',
      },
      {
        label: 'Ask what {visitor.firstName} thinks that you did',
        effects: answer('settled', 'visitor', opinion('visitor', 5)),
        resultText:
          'Nobody has asked before, says {visitor.firstName}. It takes some time. It isn’t what you would have ' +
          'said, and it isn’t worse. It is only from the other side of the room.',
      },
    ],
  }),
];

// ---------------------------------------------------------------------------------------------------------------
// Beat 3: the place. Enough for one thing.

type Built = 'school' | 'names' | 'machine' | 'bread';
const build = (what: Built, label: string, resultText: string, chronicle: Effect): ChoiceDef => ({
  label,
  effects: [set(beatFlag(3)), set(BUILT_FLAG, what), chronicle],
  resultText,
});

const places: EventDef[] = [
  {
    ...spine,
    id: 'a5.spine.03_a_free',
    conditions: [...gate(3), ...OPEN, ended('freed')],
    title: 'Enough for one',
    text:
      'There is some money, for the first time that anybody can remember, and there has been a meeting about it ' +
      'since noon. It will do for one thing. The school is forty children and a curtain. The old pump, which ' +
      'keeps everybody’s feet dry, wants a new heart. A woman with a list would like a wall for the names. And ' +
      'there is always bread. They have run out of shouting, and somebody has asked what you think, and it has ' +
      'gone quiet. You preferred the shouting.',
    choices: [
      build(
        'school',
        'The school',
        'It has a stove and eleven windows. On the first morning the teacher asks who can tell her what a window ' +
          'is for. There is a long silence, and then somebody says: for getting out of.',
        line('{player.name} spoke for a school, and it was built, with eleven windows.'),
      ),
      build(
        'names',
        'The wall, for the names',
        'There are more than will fit. The mason goes round the back of it, and then along the top. A Gray’s ' +
          'mother asks if there is room for one of theirs. That is a week of shouting, and then there is room.',
        line('{player.name} spoke for a wall with the names of the dead on it, and it was built.'),
      ),
      build(
        'machine',
        'The old pump',
        'It takes a year, and all the money, and one of your fingernails. When it starts, nobody cheers. They ' +
          'stand and listen. A woman says that she hadn’t known she was waiting for it to stop.',
        line('{player.name} spoke for the old pump, and it was given a new heart.'),
      ),
      build(
        'bread',
        'Bread, until it runs out',
        'It lasts two winters. Afterwards there is nothing to put a plaque on. The woman with the list asks what ' +
          'she should write down, for the money, and you tell her: Tuesday, Wednesday, Thursday.',
        line('{player.name} spoke for bread, and nobody went hungry for two winters.'),
      ),
    ],
  },
  {
    ...spine,
    id: 'a5.spine.03_b_border',
    conditions: [...gate(3), ...OPEN, ended('truce')],
    title: 'Within sight of the pole',
    text:
      'There is a commission for the line, and it has some money left, which has upset everybody. It has to be ' +
      'spent by the last day of the year, on one thing, within sight of the pole. Your side have sent you. The ' +
      'other side have sent a Copper with a cold. You have a list with four things on it. It is the first piece ' +
      'of paper that both countries have written together, and somebody has put a cup down on it.',
    choices: [
      build(
        'school',
        'A school, with a door on each side',
        'There is a line painted down the middle of the floor, because it says so in the paper. By the third week ' +
          'it has been worn away. Each side reports this to the commission as the work of the other.',
        news('A school was opened on the line, with a door on each side.'),
      ),
      build(
        'names',
        'A wall, with everybody’s names',
        'Theirs go on one face, and yours on the other. Then it turns out that there are families with one on ' +
          'each. By the spring they have worn a path round the end of it.',
        news('A wall was put up on the line, with the dead of both sides on it.'),
      ),
      build(
        'machine',
        'The old tram, that used to go straight through',
        'It runs as far as the pole. Then everybody gets out, walks round the pole, and gets in again. A visitor ' +
          'asks the driver why they do that. He says that he only drives it.',
        news('The old tram was mended, and ran as far as the line, and then on.'),
      ),
      build(
        'bread',
        'A kitchen, for whoever is hungry',
        'It has one pot, and no flag, after some discussion. The sentries from both sides eat there. They find ' +
          'out that they have been paid, all this time, in the same bad flour.',
        news('A kitchen was opened on the line, and did not ask which side anybody came from.'),
      ),
    ],
  },
  {
    ...spine,
    id: 'a5.spine.03_c_mine',
    conditions: [...gate(3), HIDDEN],
    title: 'The tin',
    text:
      'There is a tin that everybody puts something in, for whoever gets hurt. This year nobody has been. So ' +
      'there is a tinful, and nobody knows what you do with one. They have been talking about it for an hour with ' +
      'their voices down. You aren’t anybody, and you don’t say much at meetings. But they have got used to ' +
      'looking round, before they settle a thing, to see what your face is doing.',
    choices: [
      build(
        'school',
        'Slates, for the little ones',
        'It meets on rest days, and calls itself a choir. Whenever the Copper puts his head in, they sing. They ' +
          'have got quite good at the singing, which nobody had planned.',
        line('In a mine on Mars the children were taught to read, and nobody reported it.'),
      ),
      build(
        'names',
        'Paint, for the wall of the old gallery',
        'It is done at night, in red, where the seam is finished and no inspector goes. Everybody who didn’t come ' +
          'back from the rising is there. Somebody has put you up as well. You stand in front of it with your lamp. ' +
          'They have even spelled it right.',
        line('In a worked-out gallery on Mars somebody painted up the names of the rising’s dead.'),
      ),
      build(
        'machine',
        'A gas gauge that works',
        'It hangs beside the lamps, and it is right every time, which the old one never was. The Copper wants to ' +
          'know who authorised it. Forty people tell him that it has always been there.',
        line('In a mine on Mars a gas gauge appeared that nobody had authorised, and nobody choked that year.'),
      ),
      build(
        'bread',
        'Meat, once, for everybody',
        'Nobody talks at all until it is gone. A boy asks what it was. Then the cook goes to wash the pot, and ' +
          'finds a queue, quite an orderly one, of people who would like to smell it first.',
        line('In a mine on Mars everybody had meat, once, and it was talked about for years.'),
      ),
    ],
  },
  {
    ...spine,
    id: 'a5.spine.03_d_luna',
    conditions: [...gate(3), FLED],
    title: 'The fund',
    text:
      'The exiles have a fund for the rescue of Mars, and it has come to light that nobody has ever spent any. ' +
      'The chairman has had a price for a gun. It would only be one gun, he says, but it would be a beginning. ' +
      'People look at the cake. There are some other suggestions, all of them worse. Then somebody says that you ' +
      'were there, after all, and at the end, and they agree to leave it to you, and are happier at once.',
    choices: [
      build(
        'school',
        'A school, for the servants’ children',
        'You tell them that every army needs clerks. They nod for some time. The children sit in rows, in rooms ' +
          'where you used to hear about strategy, and one of them has written on the wall that the chairman smells.',
        line('{player.name} spent the exiles’ war fund on a school for their servants’ children.'),
      ),
      build(
        'names',
        'A stone, for the ones who didn’t get on the ship',
        'It says only that, and not which ones. The exiles bring wreaths, on the day. Early the next morning ' +
          'there are other flowers, small ones, and your own cook is walking away from it with her hat pulled down.',
        line('{player.name} spent the exiles’ war fund on a stone for those who did not get away.'),
      ),
      build(
        'machine',
        'An old drill, for the museum',
        'They think that it is a trophy. It stands on a plinth with its teeth polished. The attendant finds you ' +
          'there one afternoon, with a hand on the grip, and tells you, quite rightly, not to touch.',
        line('{player.name} spent the exiles’ war fund on a drill out of a Martian mine.'),
      ),
      build(
        'bread',
        'Soup, for whoever is at the docks',
        'You enter it in the accounts as reconnaissance. Every night there are four hundred spoons going. The ' +
          'committee ask what has been learned, and you are able to tell them, truthfully, that people like it with ' +
          'pepper.',
        line('{player.name} spent the exiles’ war fund on soup, and wrote it down as something else.'),
      ),
    ],
  },
  {
    ...spine,
    id: 'a5.spine.03_e_estate',
    conditions: [...gate(3), MASKED],
    title: 'The fountain',
    text:
      'Your steward has brought the accounts. It has been a good year, he says, by which he means for you, and ' +
      'there is something over. He suggests a fountain. He has a drawing of it, with dolphins. Behind him a Red ' +
      'is seeing to the fire, and has stopped, with the tongs in the air, for as long as it takes to breathe in ' +
      'and out. Then the tongs go on. "Or was there something else?" says your steward.',
    choices: [
      build(
        'school',
        'A schoolroom, for the ones who work here',
        'It is thought peculiar, and then charming, and then two other houses have one. They are only to be ' +
          'taught sums. Nobody has asked you what else a person can do with letters, and you don’t bring it up.',
        line('{player.name} had a schoolroom built for the lowColors of the house.'),
      ),
      build(
        'names',
        'A stone, with nothing on it to say what it is for',
        'It is twelve feet high and quite blank. Your guests admire it, and call it modern. Every year, on the ' +
          'same morning, there are small red flowers at the foot. Your steward has them cleared. You tell him not ' +
          'to.',
        line('{player.name} put up a tall stone with nothing written on it, and would not explain.'),
      ),
      build(
        'machine',
        'New lamps and cable, for a mine',
        'You go to see it opened. They are lined up for you with clean faces. The lift man runs his thumb down ' +
          'the new cable, and stops. Somebody has asked for the good kind. He looks at you, and then very hard at ' +
          'the cable.',
        line('{player.name} paid for new lamps and good cable in a mine, and went to see them.'),
      ),
      build(
        'bread',
        'Double the ration, and call it a clerk’s mistake',
        'The mistake is found in the spring, and put right. By the next winter it has been made again. The clerk ' +
          'has begun to look at you strangely. You raise his pay.',
        line('Through a clerk’s mistake, the lowColors under {player.name} were given twice their ration.'),
      ),
    ],
  },
];

// ---------------------------------------------------------------------------------------------------------------
// Beat 4: home. Who comes depends on where you live, if they are there to come: a trade brings your mother, going away
// brings your brother, and otherwise it is the one you loved.

export const home = (kin: 'kept' | 'apart' | 'none', ...more: Effect[]): Effect[] => [
  set(beatFlag(4)),
  set(KIN_FLAG, kin),
  ...more,
];
const family = (tag: string): CastRole => ({ color: ['red'], tags: [tag, 'player-family'] });
/** Steps aside for the one this home brings, if they are alive. */
const unless = (at: Home, role: string): Condition => ({
  k: 'any',
  of: [not(flagIs(HOME_FLAG, at)), not({ k: 'cast', role, field: 'alive', op: '==', v: true })],
});
const optional = (r: CastRole): CastRole => ({ ...r, optional: true });

const homes: EventDef[] = [
  {
    ...spine,
    id: 'a5.spine.04_a_beloved',
    cast: { kin: family('beloved'), mother: optional(family('parent')), brother: optional(family('sibling')) },
    conditions: [...gate(4), not(MASKED), unless('trade', 'mother'), unless('away', 'brother')],
    title: 'Somebody on the wall',
    text:
      'When you come home {kin.name} is sitting on your wall, swinging her heels, the way she did when there was ' +
      'only a pipe to sit on. There was going to be a whole life. You both remember it quite well. "You’ve got ' +
      'older," says {kin.firstName}. "I’m glad. I couldn’t be doing with that face the way it was." She has three ' +
      'of somebody’s buttons in her hand, and is passing them from one hand to the other. She says that she was ' +
      'only going by. Nobody goes by here.',
    variants: [
      {
        when: [HIDDEN],
        text:
          'They have brought in some women to sort the ore, and the third one along the belt is {kin.name}. There ' +
          'was going to be a whole life. You both remember it quite well. You have your scarf up, and that other ' +
          'face behind it, and you haven’t said a word. She goes on sorting. "I had you down as dead," says ' +
          '{kin.firstName}, to the belt. "It took me years. I’d got quite good at it."',
      },
    ],
    choices: [
      {
        label: 'Ask her to stay',
        effects: home('kept', opinion('kin', 15)),
        resultText:
          'She says that she’ll see how it goes, and hangs her coat on your nail. The next day she moves the ' +
          'table. You walk into it for a month, and neither of you says another word about staying.',
      },
      {
        label: 'Tell her about the years she wasn’t in',
        effects: home(
          'kept',
          opinion('kin', 15),
          remember('kin', 'witnessed', 'you told them about all the lost years'),
        ),
        resultText:
          'You tell her who you had to be. She wants to know if any of them ever washed up. She is back on the ' +
          'next free day, to hear what happened, and the one after that. It is a long story. You have started ' +
          'making it longer.',
      },
      {
        label: 'Let her go, while it is still a good evening',
        effects: home('apart'),
        resultText:
          'She kisses you on the forehead, as if you were somebody’s child, and then on the mouth, as if you ' +
          'weren’t. You can hear her for a long way, humming. She has left you one of the buttons.',
      },
    ],
  },
  {
    ...spine,
    id: 'a5.spine.04_b_mother',
    cast: { kin: family('parent'), brother: optional(family('sibling')) },
    conditions: [...gate(4), not(MASKED), unless('away', 'brother')],
    title: 'A towel round your neck',
    text:
      'Your mother came for three days, and that was a month ago. {kin.name} has moved everything on your shelves ' +
      'to where she can reach it. She doesn’t say much about your face. She made the first one, after all, and ' +
      'had been pleased with it. Tonight she has sat you down with a towel round your neck, and is cutting your ' +
      'hair. Her thumb goes down behind your ear, and stops there. "That’s mine," she says. "They missed a bit."',
    variants: [
      {
        when: [HIDDEN],
        text:
          'Your mother has walked in at the gate with a basket of mending, and told the Grays that she has a ' +
          'nephew on nights. She has never had a nephew. {kin.name} sits you down behind the pump room, puts a ' +
          'towel round your neck, and cuts your hair, because it looks as if nobody has. She hasn’t asked you ' +
          'anything. Her thumb goes down behind your ear, and stops there. "That’s mine," she says. "They missed ' +
          'a bit."',
      },
    ],
    choices: [
      {
        label: 'Ask her what the first one looked like',
        effects: home('kept', opinion('kin', 10)),
        resultText:
          '"Cross," she says, and thinks. "As if somebody had sat in your chair. You’ve got it on now." She takes ' +
          'off a good deal more than you asked for. When she holds up the glass, there it is.',
      },
      {
        label: 'Say that you are sorry about it',
        effects: home('kept', opinion('kin', 10)),
        resultText:
          '"I should think so," she says. "It took me nine hours." She turns your head to the light and does the ' +
          'other side. When she sweeps up she puts some of the hair in her pocket, and sees you see, and dares ' +
          'you to say anything.',
      },
      {
        label: 'Say nothing, and let her finish',
        effects: home('apart'),
        resultText:
          'She does the rest without talking. In the morning she has gone. There is a pie, and a list of how you ' +
          'are to look after yourself, in capitals, and she has signed it with her whole name.',
      },
    ],
  },
  {
    ...spine,
    id: 'a5.spine.04_c_brother',
    cast: { kin: family('sibling') },
    conditions: [...gate(4), not(MASKED)],
    title: 'The box',
    text:
      'Your brother has brought a box, and will not say what is in it until he has eaten. {kin.name} eats as he ' +
      'always did, with one arm round the plate. Then he takes off the lid. It is your old frysuit, with the ' +
      'patch on the elbow. He has had it all this time. He told people that it was his, he says, and that he had ' +
      'grown. "Go on, then," says {kin.firstName}. You hold it up against you. It comes to about your ribs.',
    variants: [
      {
        when: [HIDDEN],
        text:
          'There is a pedlar at the gate with a box of old suits, and he is telling everybody how little they ' +
          'have been worn. It is {kin.name}, your brother. He comes down the line, holding suits up against ' +
          'people, and shaking his head, until he gets to you. "This one," says {kin.firstName}. It has a patch ' +
          'on the elbow. It was yours. It comes to about your ribs. He is grinning at the suit, and his hands ' +
          'aren’t steady.',
      },
    ],
    choices: [
      {
        label: 'Put it on anyway',
        effects: home('kept', opinion('kin', 15)),
        resultText:
          'You get one leg in as far as the knee, and go over like a prop. He has to sit down on the ground. He ' +
          'is making a noise that you last heard when you were both small, and had been told to be quiet.',
      },
      {
        label: 'Ask him who had it after you',
        effects: home('kept', opinion('kin', 10)),
        resultText:
          '"Nobody," he says. "They asked." He folds it along the old folds. He could come by again next week, he ' +
          'says, if you were going to be in. You are going to be in.',
      },
      {
        label: 'Tell him to give it to somebody it fits',
        effects: home('apart', opinion('kin', -5)),
        resultText:
          'He says that he will, and puts the lid on. He tells you about a roof he is doing. You say that it ' +
          'sounds like a good roof. A long time after, you hear that he has still got the box.',
      },
    ],
  },
  {
    ...spine,
    // Whoever else there is: for Darrow a sister, a cousin, an uncle. Mother, brother and wife are all dead by now.
    id: 'a5.spine.04_d_kin',
    cast: { kin: { color: ['red'], tags: ['player-family'] } },
    conditions: [...gate(4), not(MASKED)],
    title: 'The end of the table',
    text:
      'There was a whole table of you once. There are a good many gaps in it now. {kin.name} has come to see you, ' +
      'with a bag, and the bag is on the chair in between. You have done the weather. {kin.firstName} remembers ' +
      'the table as longer than you do. "Who was it sat at the end?" says {kin.firstName}. You both look at the ' +
      'end of this one. It has become quite important.',
    variants: [
      {
        when: [HIDDEN],
        text:
          'There was a whole table of you once. There are a good many gaps in it now. {kin.name} has got into ' +
          'your mine on a stranger’s pass, with a bag, and you are sitting at the far end of the canteen like two ' +
          'people who have never met. {kin.firstName} remembers the table as longer than you do. "Who was it sat ' +
          'at the end?" says {kin.firstName}, not moving much. You both look at the end of this one.',
      },
    ],
    choices: [
      {
        label: 'Say who it was',
        effects: home('kept', opinion('kin', 15)),
        resultText:
          '"No," says {kin.firstName}. "By the stove." You are at it until two in the morning, moving the dead ' +
          'from chair to chair, and getting quite heated. It is the best evening that you have had for years.',
      },
      {
        label: 'Put out a cup for each of them',
        effects: home('kept', opinion('kin', 10)),
        resultText:
          'It takes every cup that you can find, and two lids. {kin.firstName} says who took it sweet. You leave ' +
          'them there until the lamp is low, and then the two of you drink the lot.',
      },
      {
        label: 'Say that you don’t remember',
        effects: home('apart', opinion('kin', -5)),
        resultText:
          'It isn’t true, and {kin.firstName} knows that. The bag never gets unpacked. On the way out ' +
          '{kin.firstName} tells you who it was, very quickly, and goes.',
      },
    ],
  },
  {
    ...spine,
    id: 'a5.spine.04_e_letter',
    cast: { kin: { color: ['red'], tags: ['player-family'] } },
    conditions: [...gate(4), FLED],
    title: 'Round a shirt',
    text:
      'Your shirts come back from the laundry wrapped in old notices, and this one is from Mars. The servants pin ' +
      'them up down there. {kin.name}, of Lykos, would be glad to hear from anybody who knew {player.name}. That ' +
      'is all it says. It was paid for by the word, and you can see where the money ran out. There is a place to ' +
      'write to. {kin.firstName} is one of your own. You read it standing up, with the shirt over your arm.',
    choices: [
      {
        label: 'Write back, as somebody who knew you',
        effects: home('kept', opinion('kin', 10)),
        resultText:
          'You say that the person in question was well thought of, and got enough to eat. It is half a year ' +
          'before there is an answer. There are four questions in it. The last is about a scar that nobody else ' +
          'ever saw.',
      },
      {
        label: 'Write back, and sign it',
        effects: home(
          'kept',
          { k: 'reveal', role: 'kin' },
          remember('kin', 'witnessed', 'you wrote to them from Luna, and signed it'),
        ),
        resultText:
          'It takes you eleven days to write nine words. The answer is one line long. It must have cost a good ' +
          'deal, because it is made up entirely of things that you can’t say in front of a clerk.',
      },
      {
        label: 'Put it in a drawer',
        effects: home('apart'),
        resultText:
          'You always know where it is, as you would with a missing stair. After a time your man begins to wrap ' +
          'the shirts in something else. You don’t ask him why, and he doesn’t say.',
      },
    ],
  },
  {
    ...spine,
    id: 'a5.spine.04_f_fair',
    cast: { kin: { color: ['red'], tags: ['player-family'] } },
    conditions: [...gate(4), MASKED],
    title: 'The fair',
    text:
      'There is a fair where two roads cross, and all the Colors are allowed at it until dark. You have had the ' +
      'car stopped. Across from you, with a paper of hot dough, is {kin.name}, one of your own. You had thought ' +
      'that you remembered that face, and you had left out the ears. {kin.firstName} has looked up, as anyone ' +
      'would, to see what a car like that can want here. You don’t know what {kin.firstName} was told about you. ' +
      'It won’t have been this.',
    variants: [
      {
        when: [{ k: 'cast', role: 'kin', field: 'knowsSecret', op: '==', v: true }],
        text:
          'There is a fair where two roads cross, and all the Colors are allowed at it until dark. You have had ' +
          'the car stopped. Across from you, with a paper of hot dough, is {kin.name}, one of your own. You had ' +
          'thought that you remembered that face, and you had left out the ears. {kin.firstName} has known for ' +
          'years what face to look for, and has looked up, and seen it, and is not looking away.',
      },
    ],
    choices: [
      {
        label: 'Buy the same, and eat it standing next to {kin.firstName}',
        effects: home('kept', opinion('kin', 15)),
        resultText:
          'It is much too hot. You both burn your mouths, and you both make the same noise. {kin.firstName} looks ' +
          'at you sideways. "There was somebody used to do that," says {kin.firstName}, and moves along the bench ' +
          'to make room.',
      },
      {
        label: 'Send the driver over with a purse',
        effects: home('apart'),
        resultText:
          '{kin.firstName} asks who it is from, and he isn’t able to say. He brings the purse back. It has all ' +
          'the money in it, and also a piece of dough, folded in paper, still warm.',
      },
      {
        label: 'Look, for as long as there is light',
        effects: home('apart'),
        resultText:
          '{kin.firstName} laughs at something, and pays, and counts the change twice. You had forgotten the ' +
          'counting. Then there is a crowd, and then there isn’t. Your driver doesn’t talk on the way home, which ' +
          'isn’t like him.',
      },
    ],
  },
  {
    ...spine,
    id: 'a5.spine.04_g_suit',
    cast: { keeper: { color: ['red'], tags: ['clan'], notTags: ['player-family'] } },
    conditions: [...gate(4), ...OPEN],
    title: 'The patch on the elbow',
    text:
      'There is nobody left at home, so you have stopped going. {keeper.name} has come instead, who used to live ' +
      'along the tunnel from you, with something over one arm. It is your old frysuit. It still has the patch on ' +
      'the elbow. "There’s three have had it since," says {keeper.firstName}, "and all three came back. They ' +
      'think it’s lucky." {keeper.firstName} holds it out to you by the shoulders. "I thought you’d like to see ' +
      'it. They want it again on Monday."',
    choices: [
      {
        label: 'Ask who the three were',
        effects: home('none', opinion('keeper', 10)),
        resultText:
          'You are told, with their mothers, and what they do now. One keeps bees. {keeper.firstName} has never ' +
          'seen a bee, and does you an impression of one, going by what was said.',
      },
      {
        label: 'Mend the other elbow',
        effects: home('none', opinion('keeper', 10)),
        resultText:
          'It is going at the seam. You sit and do it, with your big hands, while {keeper.firstName} holds the ' +
          'lamp. Whoever sewed the first patch did it a great deal better. You both know who that was.',
      },
      {
        label: 'Say that it had better go back, then',
        effects: home('none'),
        resultText:
          '{keeper.firstName} folds it up. At the turn of the road it gets put on, for the cold, and for a moment ' +
          'there you are, about the right height, going home.',
      },
    ],
  },
];

// ---------------------------------------------------------------------------------------------------------------
// Beat 5: the one who asks

export const told = (how: 'true' | 'kind' | 'other', label: string, resultText: string): ChoiceDef => ({
  label,
  effects: [set(beatFlag(5)), set(TOLD_FLAG, how)],
  resultText,
});

const askers: EventDef[] = [
  {
    ...spine,
    id: 'a5.spine.05_a_stick',
    conditions: [...gate(5), ...OPEN],
    title: 'The one who asks',
    text:
      'They are playing the war in the road again. Somebody has to be the Golds, and it is always the smallest, ' +
      'and today she has had enough of it, and has come to sit by you. She is about seven. She has never belonged ' +
      'to anybody. She has a stick. "Did you have one of these?" she says. "In the real one? What did you do?" ' +
      'The others have stopped, and are all looking very hard for a ball.',
    choices: [
      told(
        'true',
        'Tell her what you did',
        'You tell her, and only leave out the smell. She asks how many. You say the number. She looks at the ' +
          'stick for a while, and then puts it down on the ground, quite gently, as if it were asleep.',
      ),
      told(
        'kind',
        'Tell her about the cook who burned the porridge',
        'It is true, and there was a great deal of porridge, and you tell it well. She has to hold on to your ' +
          'sleeve. By supper it is all over the street, and it was soup, and there was an explosion.',
      ),
      told(
        'other',
        'Say that it was somebody else, who looked like you',
        '"Where are they now?" she says. You say that you haven’t seen them for years. She pats you on the knee. ' +
          '"They’ll turn up," she says, and goes back to being the Golds.',
      ),
    ],
  },
  {
    ...spine,
    id: 'a5.spine.05_b_picture',
    conditions: [...gate(5), HIDDEN],
    title: 'The one who asks',
    text:
      'They have put the new boy with you, to learn. He is fourteen, and has talked all the way down from the ' +
      'lift. At the first rest he looks over his shoulder, and unfolds a piece of paper that he could be hanged ' +
      'for. It is a picture of {player.name}. It isn’t like. They have given you a better chin. "You’d have been ' +
      'about, then," he says. "In the rising. Did you ever see them?"',
    choices: [
      told(
        'true',
        'Take off the scarf',
        'He looks from you to the picture, and back again. He takes his time, to be fair to both. Then he folds ' +
          'it up very small. "What do I do when the drill sticks?" he says, and his voice cracks, and you show him.',
      ),
      told(
        'kind',
        'Say that you did once, a long way off',
        'He wants to know what they were like. Cold, you say. Always looking for something to eat. He had been ' +
          'hoping for something else, and this is better. By the end of the week he is telling it as his own.',
      ),
      told(
        'other',
        'Say that there was never any such person',
        '"Somebody did it, though," he says. You say that somebody always does. He thinks about that for the rest ' +
          'of the shift. At the end of it you see him look along the bench, one face at a time, wondering which.',
      ),
    ],
  },
  {
    ...spine,
    id: 'a5.spine.05_c_dinner',
    conditions: [...gate(5), MASKED],
    title: 'The one who asks',
    text:
      'There is a child at dinner: somebody’s youngest, about nine, all Gold and elbows, and put next to you by ' +
      'mistake. "I’m not to ask you about the war," says the child, and waits for as long as a fork takes to go ' +
      'up and down. "What were they like? The Reds. Did you ever see one close to?" The girl who is pouring your ' +
      'water goes on pouring it, a little way past the top.',
    choices: [
      told(
        'true',
        'Say that you were one',
        '"No, really," says the child. Really, you say. It is a very long table, and it has gone very quiet. Then ' +
          'somebody laughs, and they all do. For years afterwards it is agreed that nobody tells a joke like you. ' +
          'The child didn’t laugh.',
      ),
      told(
        'kind',
        'Say that they sang',
        '"What about?" says the child. Supper, you say, and who had whose boots. The child thinks it over. "We ' +
          'don’t," says the child. Later on, passing the room where the coats are, you hear somebody small having a ' +
          'try.',
      ),
      told(
        'other',
        'Say that you were never near enough to see',
        'The child is disappointed, and goes back to the fish. You lift the glass, which is much too full, and ' +
          'you don’t spill any. Your hand is quite steady. It has had years of practice, and nobody has told it ' +
          'that it can stop.',
      ),
    ],
  },
];

// ---------------------------------------------------------------------------------------------------------------
// Beat 6: the last page, put together from every answer: one sentence or two for each flag, in the order of a walk home.

export interface PageParts {
  home: Record<Home, string>;
  built: Record<Built, string>;
  told: Record<'true' | 'kind' | 'other', string>;
  door: Record<'settled' | 'open' | 'nobody', string>;
  kin: Partial<Record<'kept' | 'apart' | 'none', string>>;
}

/** One wording for each combination of answers (at most 4 × 3 × 3 × 3 × 3), each fitting only its own. */
export function pageWords(p: PageParts): TextVariant[] {
  let out: { when: Condition[]; words: string[] }[] = [{ when: [], words: [] }];
  const parts: [string, Partial<Record<string, string>>][] = [
    [HOME_FLAG, p.home],
    [BUILT_FLAG, p.built],
    [TOLD_FLAG, p.told],
    [DOOR_FLAG, p.door],
    [KIN_FLAG, p.kin],
  ];
  for (const [f, words] of parts) {
    out = out.flatMap((o) =>
      Object.entries(words).flatMap(([v, w]) =>
        w === undefined ? [] : [{ when: [...o.when, flagIs(f, v)], words: [...o.words, w] }],
      ),
    );
  }
  return out.map((o) => ({ when: o.when, text: o.words.join(' ') }));
}

export const OPEN_PAGE: PageParts = {
  home: {
    post:
      'It has been ten years. You lock the office, which has a better lock than it needs, and take the long way ' +
      'back.',
    trade: 'It has been ten years. You wash your hands, which doesn’t do much any more, and take the long way back.',
    away: 'It has been ten years, and in the evenings your legs still want to be going somewhere. You let them.',
  },
  built: {
    school: 'They are letting the school out, and you stand against a wall until it has gone by.',
    names: 'There are two people at the wall with the names, not together, and you go round by the other side.',
    machine: 'You can hear the old machine from here, and that somebody has remembered to oil it.',
    bread: 'A gang of boys goes past, shoving. They are all so tall. That will be the bread.',
  },
  told: {
    true: 'A child who once asked you something nods to you, as you do to a person you know something about.',
    kind: 'A child you once told a story to is telling it to a smaller one, with improvements.',
    other: 'A child you once didn’t quite answer has grown a foot, and is still looking at you.',
  },
  door: {
    settled: 'You left the door unlocked. You do, now.',
    open: 'You look to see if there is anybody on the step. There might be, one day.',
    nobody: 'There is nobody on the step. You have stopped expecting it.',
  },
  kin: {
    kept: 'You can smell supper, and hear that it is being argued about.',
    apart: 'There is a letter from your family, about the weather, and you will read it twice.',
    none: 'You say good evening to the room. It has got used to it.',
  },
};
const HIDDEN_PAGE: PageParts = {
  home: {
    post:
      'It has been ten years. You sign in the last of the lamps, in a dead man’s name. He has very good writing ' +
      'now.',
    trade: 'It has been ten years. You wipe down the bench, and hang up each thing on the nail where it goes.',
    away: 'It has been ten years. You still look up, on the way to the lift, to see what the weather is doing.',
  },
  built: {
    school: 'The choir is practising. In the gaps you can hear somebody spelling.',
    names: 'In the old gallery the paint has been gone over, and there are flowers, and nobody knows whose.',
    machine: 'The gauge says that the air is good. People tap it as they go past, for luck.',
    bread: 'They are talking about the meat again. It was this big, they say. It was bigger than that.',
  },
  told: {
    true: 'Somebody young has kept you a place on the bench, and has never told the others why.',
    kind: 'Somebody young is telling your story about the rising. There is a dog in it now.',
    other: 'Somebody young looks at you for a moment too long, and passes you the salt.',
  },
  door: {
    settled: 'You sit with your back to the door. It took you a long time to learn to.',
    open: 'You still sit where you can see the door.',
    nobody: 'Nobody has ever come down here and asked for you by the old name.',
  },
  kin: {
    kept: 'On rest days there is one person who calls you by your own name, and brings too much food.',
    apart: 'There is a face that you look for, whenever a new shift comes down.',
    none: 'Going down, you say over the names of your own people, one to each level. It comes out even.',
  },
};
const MASKED_PAGE: PageParts = {
  home: {
    post:
      'It has been ten years. You put your initials on the last report, and tell them to send the car home. You ' +
      'will walk.',
    trade: 'It has been ten years. You put your tools away yourself, which people still remark on.',
    away: 'It has been ten years, and nobody has driven out here for months. You see to the lamps yourself.',
  },
  built: {
    school: 'There is a letter from the school. It is beautifully spelled, and it doesn’t ask for anything.',
    names: 'There were flowers at the stone again this morning, the small kind.',
    machine: 'Somebody has sent you a picture of the machine, with children in front of it, squinting.',
    bread: 'The food has gone out again tonight, and been written down as something else.',
  },
  told: {
    true: 'The child who asked you a question once is a head taller, and still looks at you as if you had answered it.',
    kind: 'The child who asked you a question once is a head taller, and hums.',
    other: 'The child who asked you a question once is a head taller, and doesn’t ask them now.',
  },
  door: {
    settled: 'There is a key to the back door on a nail outside. Somebody has used it.',
    open: 'Whenever anybody comes to the back door, you go to the window.',
    nobody: 'In all this time nobody has come to the door and said it.',
  },
  kin: {
    kept: 'On the hall table there is something from home, very badly wrapped.',
    apart: 'On the hall table is the thing you were going to send home.',
    none: 'There is nobody to be late for.',
  },
};

export const lastPage = (
  id: string,
  conditions: Condition[],
  parts: PageParts,
  choices: ChoiceDef[],
  cast?: Record<string, CastRole>,
): EventDef => ({
  ...spine,
  id,
  ...(cast ? { cast } : {}),
  conditions: [...gate(6), ...conditions],
  title: 'The last page',
  // Only for a game whose answers are not all there, which the beats before never leave.
  text: 'It has been ten years. It is evening, and somebody is calling somebody else in to eat.',
  variants: pageWords(parts),
  choices,
});
export const close = (label: string, text: string): ChoiceDef => ({ label, effects: [{ k: 'close', text }] });

const lastPages: EventDef[] = [
  lastPage('a5.spine.06_a_open', OPEN, OPEN_PAGE, [
    close(
      'Go in',
      'You have to lift the door a little to get it to shut. You have been meaning to see to that. There’s no ' +
        'hurry. You could do it tomorrow.',
    ),
    close(
      'Sit on the step until it gets dark',
      'The stone is still warm. Across the way somebody has lit a lamp, and somebody else is calling a name, and ' +
        'it isn’t yours. They call it twice more. Then whoever it is comes in.',
    ),
  ]),
  lastPage('a5.spine.06_b_hidden', [HIDDEN], HIDDEN_PAGE, [
    close(
      'Go up, for once, and look at the evening',
      'The lift man doesn’t ask. It is nearly dark up there, and colder than you had thought, and there is a ' +
        'wind. You take off the scarf and stand in it. Then you go back down, because you are on at six.',
    ),
    close(
      'Take your lamp, and go down with the shift',
      'The cage drops, and the light goes up past you a level at a time. Somebody at the back has begun to hum ' +
        'the one that isn’t allowed. You don’t know who comes in on the second line. It might be you.',
    ),
  ]),
  lastPage('a5.spine.06_c_masked', [MASKED], MASKED_PAGE, [
    close(
      'Go in to dinner',
      'They have laid one place, with six forks. You know what every one of them is for. You look at them for a ' +
        'bit, and then you pick up the bread, and tear it, and eat it over the plate, with your elbows out.',
    ),
    close(
      'Sit on the kitchen stairs, where you can hear them',
      'Somebody in there is telling a story, and stops, and you hear them find out that it is only you. Nobody ' +
        'gets up. After a moment the story goes on. It is about a man who married a goat.',
    ),
  ]),
];

/** The original Red's and Darrow's shared beats. */
export const act5Red: readonly EventDef[] = [
  ...pages,
  ...mornings,
  ...visits,
  ...places,
  ...homes,
  ...askers,
  ...lastPages,
];
