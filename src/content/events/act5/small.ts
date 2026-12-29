import { FATE_FLAG, PLAYER_FAMILY_TAG, SIDE_FLAG, WAR_ENDING_FLAG } from '../../../sim/constants';
import type { CastRole, ChoiceDef, Condition, Effect, EventDef, PlacePick } from '../../../sim/events/dsl';
import type { MemoryKind } from '../../../sim/types';
import { HEIR_ENDING_FLAG } from '../heir/act4Shared';
import {
  beatFlag,
  BUILT_FLAG,
  DOOR_FLAG,
  DOOR_TAG,
  flag,
  flagIs,
  HOME_FLAG,
  KIN_FLAG,
  not,
  smallGate,
  tookSmall,
} from './shared';

// The small pool of the years after the war (ticket E.4, docs/EPILOGUE_STORY.md): one card after beat 2 and one after
// beat 4 (smallGate), drawn from whatever is true of this player. Nothing here changes the story; a card may leave a
// memory, an opinion or a line in the chronicle.
//
// A small card comes in the same season as the beat before it, so none says how long ago that was. Each says itself who
// it is for: a card with no gate of its own must be true for a Red, for Darrow and for a Gold, on either side, whether
// they are famous or hidden. At least five need no earlier answer for any player who can outlive the war
// (tests/content/act5Small.test.ts), so that four are left the second time.

/** A card about something this player did, or was, comes rather than one that anybody could have. */
const OWN_WEIGHT = 14;
const ANSWER_WEIGHT = 30;

const RISING = flagIs(SIDE_FLAG, 'rising');
const GOLD_SIDE = flagIs(SIDE_FLAG, 'gold');
const TRUCE = flagIs(WAR_ENDING_FLAG, 'truce');
const HIDDEN = flagIs(FATE_FLAG, 'underground');
const FLED = flagIs(FATE_FLAG, 'fled');
const UNMASKED = flagIs(FATE_FLAG, 'unmasked');
const RED: Condition = { k: 'born', color: 'red' };
const GOLD: Condition = { k: 'born', color: 'gold' };
const all = (...of: Condition[]): Condition => ({ k: 'all', of });
/** A Gold among the Golds still, or a Red whom they take for one: nobody wonders what they used to be. */
const MASKED: Condition = all(GOLD_SIDE, not(UNMASKED));
/** The rising holds some of Mars, and the player is among the ones who rose. */
const HELD_ON: Condition[] = [RISING, not(HIDDEN)];
/** The heir who went home over the line under guard, or who is serving nine years in the tally office. */
const KEPT_IN: Condition = {
  k: 'any',
  of: [all(RISING, TRUCE, flagIs(HEIR_ENDING_FLAG, 'house')), all(GOLD, UNMASKED)],
};
/** The heir whom the treaty pardoned everybody but. */
const LEFT_OUT: Condition = all(RISING, TRUCE, flagIs(HEIR_ENDING_FLAG, 'traitor'));

/** The peace can still be nibbled at: with no town left to the Sons there is no line to stand at. */
const STILL_A_LINE: Condition = { k: 'holds', fac: 'fac_sons', op: '>=', v: 1 };

/** The people of the beats have their own scenes. */
const CLOSE = [PLAYER_FAMILY_TAG, 'heir-house', DOOR_TAG];
const remember = (role: string, kind: MemoryKind, note: string): Effect => ({ k: 'remember', role, kind, note });
const opinion = (role: string, d: number): Effect => ({ k: 'opinion', role, d });
const line = (text: string): Effect => ({ k: 'chronicle', text });

const choice = (label: string, resultText: string, ...effects: Effect[]): ChoiceDef => ({
  label,
  effects: [tookSmall, ...effects],
  resultText,
});

interface Small {
  name: string;
  when?: Condition[];
  weight?: number;
  cast?: Record<string, CastRole>;
  place?: PlacePick;
  title: string;
  text: string;
  choices: ChoiceDef[];
}
const small = ({ name, when = [], ...card }: Small): EventDef => ({
  id: `a5.small.${name}`,
  act: 5,
  kind: 'world',
  unique: true,
  conditions: [...smallGate, ...when],
  ...card,
});

// ---------------------------------------------------------------------------------------------------------------
// Anybody's

const letter = small({
  name: 'letter',
  when: [not(HIDDEN)],
  title: 'Forwarded',
  text:
    'A letter has come. The front of it is mostly crossings-out: eleven addresses, in eleven hands, and yours is the last. ' +
    'The date inside is nine years old. It’s from somebody who hoped that you could come to supper on the Tuesday. There ' +
    'would only be a few people. You weren’t to bring anything. You can read all of it but the name.',
  choices: [
    choice(
      'Write back that you’d be glad to',
      'You ask if there is really nothing that you can bring. It goes off to the address at the top. In a year or so it ' +
        'comes home again, with crossings-out of its own, and a stamp: not known here, try next door.',
    ),
    choice(
      'Work out who would have been there',
      'You do it on the back of the envelope. There would only be a few people. You get to six, and put a date beside each of ' +
        'them, and then you have to go and see to something else.',
    ),
    choice(
      'Put it with the things you mean to answer',
      'You find a box for it. It’s the only letter in there for some time. When it’s a Tuesday you catch yourself wondering ' +
        'what there would have been to eat.',
    ),
  ],
});

const gray = small({
  name: 'gray',
  cast: {
    sleeper: { color: ['gray'], tags: ['garrison'], notTags: ['garrison-captain', ...CLOSE], age: [25, 70] },
  },
  title: 'A light on',
  text:
    'It’s three in the morning, and somebody has stopped under your window, because there’s a light in it. It is a Gray, ' +
    '{sleeper.name}, out walking. {sleeper.firstName} hasn’t slept a night through since the war, and has tried milk, and ' +
    'marching, and getting married. "It’s the quiet," says {sleeper.firstName}. "You keep listening for what’s in it." ' +
    'Neither of you asks why your lamp was lit.',
  choices: [
    choice(
      'Have {sleeper.firstName} in, and sit up',
      'You sit on either side of the stove. About four, {sleeper.firstName} asks if you’d mind the door being locked twice. ' +
        'You had been wondering how to put it yourself. After that one of you snores.',
      opinion('sleeper', 20),
      remember('sleeper', 'owed', 'you sat up with them on a night when they couldn’t sleep'),
    ),
    choice(
      'Say how you do it',
      'You lie on the floor, you say, on the side away from the door, and count the ways out. "Does that work?" says ' +
        '{sleeper.firstName}. You say no. {sleeper.firstName} thanks you, and goes off looking a good deal better.',
      opinion('sleeper', 10),
    ),
    choice(
      'Mention that the bakery wants somebody for nights',
      'In a month {sleeper.firstName} is sleeping all day, like a cat. The bread is much as it was, only it has very ' +
        'straight edges now, and is put out in ranks.',
      opinion('sleeper', 15),
      line('{sleeper.name} left off soldiering, and went to work nights in a bakery.'),
    ),
  ],
});

const enemy = small({
  name: 'enemy',
  weight: OWN_WEIGHT,
  when: [not(HIDDEN)],
  cast: { foe: { tags: ['filler'], notTags: CLOSE, opinion: [-100, -20], age: [25, 80] } },
  title: 'A marrow',
  text:
    '{foe.name} was passing, and has looked in. {foe.firstName} never could stand you, and had reasons, and used to give ' +
    'them. That seems to be over. {foe.firstName} has put on a great deal of weight, and has a garden, and asks how you ' +
    'are, and waits to hear. There’s a marrow for you, in a cloth. "We were all so thin," says {foe.firstName}, looking ' +
    'round for somewhere wide enough to sit.',
  choices: [
    choice(
      'Ask about the garden',
      'It’s an hour on greenfly. On the way out {foe.firstName} says how nice it’s been, and what was it that you two fell out ' +
        'about? You both think. You know quite well. So, you see, does {foe.firstName}.',
      opinion('foe', 20),
    ),
    choice(
      'Bring up what it was about',
      '{foe.firstName} hears it out, with both hands round the cup. "Yes," says {foe.firstName}. "I was right, though." It’s ' +
        'the first thing all afternoon that has sounded like {foe.firstName}, and you’re very nearly glad.',
      opinion('foe', 10),
    ),
    choice(
      'Say that you’ve got a headache',
      '{foe.firstName} is so sorry, and goes at once, on tiptoe, which takes some time. The marrow is left on the table with ' +
        'a label round it. It tells you how long to boil it.',
      opinion('foe', -5),
    ),
  ],
});

const song = small({
  name: 'song',
  when: [not(LEFT_OUT)],
  title: 'The third verse',
  text:
    'Somebody is singing over the washing, a yard or two away, and it’s a moment before you see that you’re in it. You ' +
    'come in at the third verse, on a white mule. You have never sat on a mule in your life. There’s a river, and you say ' +
    'something very fine in the middle of it, and by the fifth verse you have drowned. It’s a good tune. The singer has a ' +
    'peg in their mouth, and is managing without the consonants.',
  choices: [
    choice(
      'Ask what happens after that',
      '"After what? That one’s drowned," says the singer. You say that you’d wondered. The singer takes the peg out, to ' +
        'think. "There’s a bit more about the mule," they say. "It gets home."',
    ),
    choice(
      'Say that there wasn’t a river',
      '"There’s always a river," says the singer. You begin to tell them how it was. They nod, and go on pegging, and by ' +
        'the second sheet they are humming it again.',
    ),
    choice(
      'Join in',
      'You don’t know the words, so you do la. You’re given the end of a sheet to hold. When it comes to the drowning you’re ' +
        'asked not to do it so sadly, as there are children about.',
    ),
  ],
});

const medal = small({
  name: 'medal',
  when: [not(KEPT_IN)],
  title: 'Between the clock and the teeth',
  text:
    'There’s a medal in the pawnshop window, between a clock and somebody’s teeth. It’s one of the Society’s, for the ' +
    'fighting on Mars, and you know what a person had to do to be given one. The ticket says four. That has been crossed ' +
    'out, and it says nine. That’s crossed out as well, and now it is ninety. The clock is only six, and it goes.',
  choices: [
    choice(
      'Ask why it’s ninety',
      '"They fetch it back by the fifteenth, as a rule, to wear on the Sunday," says the shop. "It’s the thirtieth." The shop ' +
        'breathes on it, and gives it a rub. "So I keep putting it up. In case anybody wants it."',
    ),
    choice(
      'Ask to see the back of it',
      'There’s a name on the back, done with a nail. Under it there’s another name, done with another nail. The shop has it ' +
        'out of your hand again before you’ve finished the third.',
    ),
    choice(
      'Walk on',
      'You go by it most days. Then one morning it isn’t there, and you’re pleased, all the way down the street, until it ' +
        'comes to you that the clock had gone too, and the teeth.',
    ),
  ],
});

const signature = small({
  name: 'signature',
  when: [not(HIDDEN), not(KEPT_IN)],
  title: 'All genuine',
  text:
    'There’s a table by the tram stop with autographs on it, at two a time, and yours is there, between a singer’s and a ' +
    'poisoner’s. It’s a good deal better than the one you do. It has a flourish under it, like a skater. "All genuine," ' +
    'says the person behind the table, looking at you without much interest. "That’s a popular one. Some people frame it. ' +
    'Some of them just like to have it to burn."',
  choices: [
    choice(
      'Buy one',
      'You take it home and practise. It’s harder than it looks. The next time there’s something to sign you put in the ' +
        'flourish, and it’s sent back, with a note to ask if you would kindly do your usual one.',
    ),
    choice(
      'Say that it isn’t signed like that',
      '"Go on, then," says the person behind the table, and finds you a pen. You do one. You both look at it. "No," they say, ' +
        'quite kindly. "See, you’ve lost it there, at the end."',
    ),
    choice(
      'Ask how it sells',
      '"Thirty, when it’s fine. It used to be more." They square up the pile. "I do the singer in the mornings, and that one ' +
        'after dinner. I’m thinking of dropping it. It’s a lot of wrist, for a name people have to have explained."',
    ),
  ],
});

// ---------------------------------------------------------------------------------------------------------------
// Where the rising held

const statue = small({
  name: 'statue',
  weight: OWN_WEIGHT,
  when: [...HELD_ON, not(KEPT_IN), not(LEFT_OUT)],
  place: { pick: 'held' },
  title: 'Third from the left',
  text:
    'They’ve put up something to the rising at {place}, and you have gone to see. It’s six figures in cement, all pointing. ' +
    'The third from the left is meant to be you. There’s a plaque that says so. It has a moustache, and a great deal of chest, and it’s holding a thing that could ' +
    'be a drill and could be a fish. It has a hopeful sort of face. You stand under it for some time, and nobody looks from ' +
    'the one of you to the other.',
  choices: [
    choice(
      'Ask somebody who it is',
      '"Oh, that’s what’s-the-name," says a woman with a handcart. "Died ever so young." She looks up at it. "Lovely ' +
        'looking." Then she looks at you, to see if you agree.',
    ),
    choice(
      'Point the same way',
      'You want to see what it is that they’re all pointing at. It’s the wash house. An old man stops, and looks along your ' +
        'arm, and waits there with you for a while, in case it’s something.',
    ),
    choice(
      'Write and say that there was never a moustache',
      'There’s a committee, and it is very sorry. A workman comes with a chisel and does what he can. Now you have no ' +
        'moustache, and no top lip either, and people say that it’s a stronger face.',
      line('A statue to the rising was corrected, at the request of {player.name}.'),
    ),
  ],
});

const winter = small({
  name: 'winter',
  weight: OWN_WEIGHT,
  when: [...HELD_ON, not(KEPT_IN)],
  title: 'Nought',
  text:
    'The street has done its accounts for last winter, and they’re pinned up by the pump. So much for lamp oil. So much for ' +
    'nails. Then there’s a line for people lost to the cold. There has always been a number on that line, and this time ' +
    'somebody has put a nought. People keep coming out to look at it. The gravedigger has been twice, and wants to know if ' +
    'there’s been some complaint.',
  choices: [
    choice(
      'Stand the gravedigger a drink',
      '"I’m not saying I’m sorry," says the gravedigger. "It’s only that I’d dug three, before the frost, so as to be ' +
        'ready." You ask what will become of them. There’s a silence. "Leeks," says the gravedigger.',
    ),
    choice(
      'Go round the doors, and check',
      'It takes you all day, and everybody’s in. At the last one an old woman asks what it is that you’re counting. You say ' +
        'that you have nearly finished. She gives you a hot potato to hold.',
    ),
    choice(
      'Put the date beside it',
      'By evening somebody has added a second nought, for luck, and then a third. It stays up until the paper’s yellow and ' +
        'there’s nothing on it that you can read. Nobody likes to be the one to take it down.',
      line('In the street where {player.name} lived, a winter went by and the cold took nobody.'),
    ),
  ],
});

const vote = small({
  name: 'vote',
  when: HELD_ON,
  // Somebody brings the news of it, so it isn't from where you live.
  place: { pick: 'held', away: true },
  title: 'The second candidate',
  text:
    'They have had an election at {place}. You get it from a carter who was there. Nobody was sure how one went, so they did ' +
    'it with beans, in a row of jars. A dog came second. It’s a brown dog, and sleeps outside the lamp shop, and nobody will ' +
    'say who put it up. The winner has thanked everybody for a clean fight, and has been a bit quiet since. "Is that how ' +
    'it’s supposed to go?" the carter asks you.',
  choices: [
    choice(
      'Say that it’s what the war was for',
      '"What, the dog?" says the carter. You say that you suppose so, yes. The carter gives it some thought. "Well," the ' +
        'carter says at last, "it is a good dog."',
    ),
    choice(
      'Ask how the winner is getting on',
      'Not so badly. There’s a drain been mended. The dog comes to the meetings, and lies in the doorway, and when somebody ' +
        'has gone on for too long it sighs. There’s talk of giving it a title.',
    ),
    choice(
      'Ask who came last',
      '"Fellow who did the speeches, in the war," says the carter. "You’d have cried, to hear him." There wasn’t a bean in it. ' +
        'They gave him the jar to keep, afterwards, and he said thank you, and carried it home.',
    ),
  ],
});

const hen = small({
  name: 'hen',
  weight: OWN_WEIGHT,
  when: [TRUCE, STILL_A_LINE, not(KEPT_IN), not(LEFT_OUT)],
  title: 'The hen',
  text:
    'There’s a queue at the hut on the line, and you are at the front of it, and it isn’t moving. A hen lives on the one side ' +
    'of the pole, and lays on the other. So the egg belongs to the Society, says the Gray. The hen doesn’t, says the Red. They ' +
    'have had the treaty out, and there’s nothing in it about eggs. "Whoever’s next can settle it," says the Red. They both ' +
    'look at you.',
  choices: [
    choice(
      'The egg to the Gray, and the hen to the Red',
      '"But that’s how it is already," says the Gray. Yes, you say, but now it’s official. It’s put in the book, and you have ' +
        'to sign. As treaties go, it’s a good deal better than the other one.',
    ),
    choice(
      'Ask what they’ve done with all the others',
      'There’s a pause. "Omelette," says the Red. "Fridays," says the Gray. "We take turns with the pan." They would be ' +
        'obliged to you if that didn’t get about, on either side.',
    ),
    choice(
      'Move the pole',
      'It takes all three of you, and it goes a yard to the left. The hen looks on. Somewhere there’s a country that is a ' +
        'yard shorter than it thinks, and nobody ever comes about it.',
      line('The line on Mars was moved a yard, for the convenience of a hen.'),
    ),
  ],
});

// ---------------------------------------------------------------------------------------------------------------
// In hiding

const cousin = small({
  name: 'cousin',
  weight: OWN_WEIGHT,
  when: [HIDDEN],
  title: 'A family likeness',
  text:
    'The name you use here was somebody else’s. It was going spare, and you had made sure that there was nobody to mind. ' +
    'There was a cousin. She has come two days on a cart, with a cake in her lap, and she’s standing on the step and having ' +
    'a good look at you, in the light. She takes her time. "Well," she says. "You’ve got your mother’s ears."',
  choices: [
    choice(
      'Have her in',
      'She tells you what you were like. You were a terror, and fell down a well. She cries a little, about your mother, and so, ' +
        'to your surprise, do you. Then she cuts the cake. It’s got your name on.',
    ),
    choice(
      'Tell her that there’s been a mistake',
      '"I know there has," she says. "I went to the funeral. I wanted to see who’d got it, that’s all." She looks past you, at ' +
        'how you keep the room. "You’ll do," she says, and leaves you the cake.',
    ),
  ],
});

const holiday = small({
  name: 'holiday',
  weight: OWN_WEIGHT,
  when: [HIDDEN],
  title: 'The half-day',
  text:
    'It’s a holiday. They have it every year, for the day when the rising was put down, and you get the half-day, and a bun. ' +
    'There is a band, and there is a speech about how badly you were beaten, which nobody can hear because of the band. A ' +
    'small child next to you wants to know what it’s all for. "It’s for the bun," says its mother.',
  choices: [
    choice(
      'Eat the bun',
      'You had meant to leave it, on principle. It has currants in. You stand there among everybody, beaten, with the sugar ' +
        'on your chin, and somebody moves over so that you can get the sun.',
    ),
    choice(
      'Give it to the child',
      'It’s gone in three bites. The child looks you over, and asks if you will be here next year. You say that you expect so. ' +
        '"Good," says the child. "Don’t tell the others."',
    ),
    choice(
      'Go home early',
      'You have the road to yourself. Everything’s shut in your honour. You look in at one window after another, like ' +
        'somebody with money, and by the time you’re home the band has stopped.',
    ),
  ],
});

// ---------------------------------------------------------------------------------------------------------------
// On the Society's side of it

const head = small({
  name: 'head',
  weight: OWN_WEIGHT,
  when: [GOLD_SIDE, not(UNMASKED), not(flagIs(HEIR_ENDING_FLAG, 'traitor'))],
  // One of the generated Golds: the books' own people wouldn't ask, or would ask something else.
  cast: { head: { newHead: { of: 'house', within: 16 }, tags: ['filler'], notTags: CLOSE, age: [16, 60] } },
  title: 'A list of questions',
  text:
    '{head.name} is the head of a house now, with everything that goes with it, and is calling on people who might know how it’s ' +
    'done. {head.firstName} has brought a list. The first part is about the servants, and you do your best. Then the pen ' +
    'stops. "And when one sends people," says {head.firstName}. "You know. To do it. Does one go down and see them off?"',
  choices: [
    choice(
      'Say that one does',
      '"Every time?" says {head.firstName}. Every time, you say. {head.firstName} writes it down, and looks at it, and draws a ' +
        'line under it. "And what does one wear?" says {head.firstName}.',
      opinion('head', 5),
    ),
    choice(
      'Say that one gets used to it',
      '"Oh, good," says {head.firstName}, and is so relieved that you have to look at the carpet. It’s a very good carpet. ' +
        'You were given it for the last lot.',
      opinion('head', 10),
    ),
    choice(
      'Ask if there’s going to be a war',
      '"No, no," says {head.firstName}. "It’s only so as to know." You both look at the tea. When {head.firstName} has gone ' +
        'you find the list, down the side of the chair. There are four more pages.',
    ),
  ],
});

const club = small({
  name: 'club',
  weight: OWN_WEIGHT,
  when: [FLED],
  title: 'Next year',
  text:
    'There’s a club, for people who used to have something on Mars, and you’ve been asked to it. There is a map on the wall ' +
    'with flags in, and in the evening somebody will get up and move one. At ten they all stand, and drink to next year. ' +
    'They took the room for sixty. Tonight it’s fourteen and a waiter, and the waiter has begun to sit down.',
  choices: [
    choice(
      'Drink to next year',
      'Then there’s the moment when everybody looks for somewhere to put the glass. "And where were you?" somebody asks. You ' +
        'go to the map, and point. It’s all under the end of your finger.',
    ),
    choice(
      'Get up and move a flag',
      'You have Agea back between the fish and the coffee, and there’s some applause. In the morning it’s been dusted. ' +
        'Somebody has put all the flags away in a saucer, by colour, and nobody mentions it for a week.',
    ),
    choice(
      'Ask the waiter about Mars',
      '"I’d a room in Agea," says the waiter. "It had a window." It’s the first thing you’ve heard all evening that you could ' +
        'actually see. Nobody speaks for a bit. Then somebody asks if there are any more nuts.',
    ),
  ],
});

// ---------------------------------------------------------------------------------------------------------------
// What a Red still does, and a Gold

const dark = small({
  name: 'dark',
  weight: OWN_WEIGHT,
  when: [not(HIDDEN), RED],
  title: 'A quarter of an hour',
  text:
    'The lamps go out, all along the row, and in the rooms as well. It’s as black as the inside of a boot. You can hear ' +
    'people walking into their own furniture. Somebody is calling for matches, over and over, in a high voice. A good minute ' +
    'goes by before you notice that you’ve gone straight on with what you were doing. You have threaded the needle.',
  choices: [
    choice(
      'Go out and bring people in',
      'You go along with one hand on the wall, and collect nine of them. They hold on to each other’s coats. "How can you tell ' +
        'where we are?" says the one at the back. You say that it smells of wall.',
    ),
    choice(
      'See to the lamps',
      'It’s a wire in a box, and you do it by feel. When they come on there’s a cheer, and everybody’s standing out there in ' +
        'their nightclothes, blinking. You’re the only one who has had their eyes shut.',
    ),
    choice(
      'Sit on in it',
      'There’s a drip somewhere, and people breathing, and nobody can see what you look like. It’s only a quarter of an ' +
        'hour. When it comes to an end you find that you had your hand up, to feel for the roof.',
    ),
  ],
});

const supper = small({
  name: 'supper',
  weight: OWN_WEIGHT,
  when: [RED, not(HIDDEN)],
  title: 'The miner’s supper',
  text:
    'There’s a place that does a miner’s supper. They have lamps on hooks, and you sit on a box. It comes in a tin, at forty a ' +
    'head, and people book. It’s explained to you, while you wait, that this was all they had. It is the right tin. It’s very ' +
    'nearly the right smell. At the next table a woman shuts her eyes, and says that you can really taste the hardship.',
  choices: [
    choice(
      'Eat it',
      'It takes you four minutes, with one arm round the tin. When you look up the whole of the next table is watching. ' +
        '"There," the woman says to her husband. "That’s how you’re meant to do it."',
    ),
    choice(
      'Send it back, for not being burnt',
      'The cook comes out to have a look at you. The cook’s about sixty, and has black in the creases of both hands. Nothing is ' +
        'said. It comes back burnt underneath, as it should be, and isn’t on the bill.',
    ),
    choice(
      'Pay, and leave it',
      'You get as far as the door. Then you go back, and eat it standing up, because it’s food. Some of your forty goes in a ' +
        'jar marked For the Miners. They’re saving for more tins.',
    ),
  ],
});

const spoon = small({
  name: 'spoon',
  weight: OWN_WEIGHT,
  when: [GOLD],
  title: 'One of twelve',
  text:
    'There’s a spoon by your plate that wasn’t there yesterday. It came in a box of odd ones, from a sale. It has your crest ' +
    'on it, worn nearly flat, and a dent, where somebody once had a disagreement with an egg. Your house had twelve of them. ' +
    'They went to pay for something, long before the war, and it was put about that they were being cleaned.',
  choices: [
    choice(
      'Eat with it',
      'It’s smaller than you remember, and it drips on the left. You were sent up from the table for that, a good many times. ' +
        'You had always thought that it was you.',
    ),
    choice(
      'Give it a polish',
      'It takes an evening, and some ash. The crest comes up nicely. For the first time you can read the whole of the motto, ' +
        'and it isn’t what you were told it was.',
    ),
    choice(
      'Put it back with the others',
      'It goes in the drawer, among the tin ones. After that there’s a small business, at every meal, of not looking to see ' +
        'which you’ve been given. It comes round about once a week.',
    ),
  ],
});

const sums = small({
  name: 'sums',
  weight: OWN_WEIGHT,
  when: [GOLD],
  title: 'Out by three',
  text:
    'The grocer’s bill is wrong. It has been wrong for months, always by three, and always in your favour. You weren’t trying ' +
    'to add it up. You do the stairs as well, and the people in any queue, and what they’d want to get them through to the ' +
    'spring, and how many of them it wouldn’t stretch to. You were very well taught. The bill is on the table. Three is about ' +
    'an egg.',
  choices: [
    choice(
      'Point it out',
      '"I know," the grocer says. "You looked as if you could do with it." The next bill is right, to the egg. You hadn’t known ' +
        'that anybody was keeping an account of you.',
    ),
    choice(
      'Pay what it says',
      'You pay it, and say nothing. The month after that it’s out by four. You’ve had a good many letters in your time, and you ' +
        'can’t think of a nicer one.',
    ),
    choice(
      'Stop adding',
      'You look at the wall instead. It’s eleven tiles by nine. You shut your eyes. Somebody is going up to bed, quite slowly, ' +
        'with a candle. Fourteen, you think, and there’s one more, and they stop.',
    ),
  ],
});

// ---------------------------------------------------------------------------------------------------------------
// What you answered before

const bet = small({
  name: 'bet',
  weight: ANSWER_WEIGHT,
  when: [not(MASKED), flagIs(HOME_FLAG, 'away')],
  title: 'What you used to be',
  text:
    'They’re running a book on what you used to be. You weren’t meant to know. It is on a slate behind the bar: priest at ' +
    'evens, murderer at threes, and somebody has a week’s pay on cheese. You only came in for matches. It’s gone very quiet, ' +
    'and the slate has been turned to the wall. They are kind people. They’d honestly like to know about the cheese.',
  choices: [
    choice(
      'Put something on murderer',
      'There’s a great laugh, and it goes on for slightly too long. They give you threes. The next time you’re in, somebody ' +
        'has already paid for your matches, and the slate isn’t there.',
    ),
    choice(
      'Say that it was cheese',
      '"It’s the hands," says the one with the week’s pay. "I always said." Drinks are bought. From then on people bring you ' +
        'their cheeses, and wait for you to say something, and you’ve had to read a book.',
    ),
    choice(
      'Buy your matches',
      '"Goodnight, then," they say, all together. You aren’t ten steps off before the slate goes round again. Through the ' +
        'window you can see somebody rubbing out priest.',
    ),
  ],
});

const cup = small({
  name: 'cup',
  weight: ANSWER_WEIGHT,
  when: [flagIs(DOOR_FLAG, 'open')],
  title: 'The other cup',
  text:
    'You have got into the way of putting out two cups. It’s only in the evenings. It began with that knock at the door, and ' +
    'with its not being finished. You don’t do anything about it. You fill your own, and the other one stands across from you, ' +
    'where a person could reach it. Lately you’ve gone so far as to wonder if they take honey.',
  choices: [
    choice(
      'Put it back on the shelf',
      'By the end of the week it’s an ordinary cup again. Then somebody goes by outside, rather slowly, and you have it down, ' +
        'and have wiped it, before the steps have gone.',
    ),
    choice(
      'Fill it',
      'You drink yours. Then, as it would be a waste, you drink theirs. You go on like that for months. Theirs is always a ' +
        'little cold. You’ve begun to have it first, so that it won’t be.',
    ),
  ],
});

const wall = small({
  name: 'wall',
  weight: ANSWER_WEIGHT,
  when: [flag(beatFlag(4)), flagIs(BUILT_FLAG, 'names')],
  title: 'Somebody on the wall',
  text:
    'There is someone at the wall of names, with a finger on one of them. That’s quite usual, and it’s best to walk by. This ' +
    'one says, "Excuse me." It’s spelt right, they say, and it’s a very nice piece of work. It’s just that it’s theirs. They ' +
    'were in a hospital, and after that it was a long way to walk. "I don’t want to put anybody to any trouble," they say.',
  choices: [
    choice(
      'Have it taken off',
      'The mason fills it, and rubs it down. You can still make it out when the sun’s low. They come every year to look, and ' +
        'bring something for the one above, and something for the one below.',
    ),
    choice(
      'Ask if they’d sooner it was left',
      '"Could it be?" they say. They look along the row, to the left, and then to the right. "Only that’s everybody I know."',
    ),
    choice(
      'Take them in for something to eat',
      'They have it twice, and tell you about the walk, which was mostly boots. In the morning they’ve gone on. Beside the name ' +
        'on the wall there’s a small tick, in chalk, as if somebody had been counting.',
      line('Somebody came to the wall of names, and was on it.'),
    ),
  ],
});

const socks = small({
  name: 'socks',
  weight: ANSWER_WEIGHT,
  when: [flag(beatFlag(4)), flagIs(KIN_FLAG, 'apart'), not(HIDDEN)],
  title: 'Socks',
  text:
    'There’s a parcel, from your own people. There isn’t a note. You shake out the paper, and then you look on the back of the ' +
    'paper. It’s socks: thick ones, grey, a good pair. Somebody has taken trouble over the heel. They’re the size that you took ' +
    'when you were sixteen.',
  choices: [
    choice(
      'Get them on',
      'It can be done, if you curl your toes. You go about in them all day, like somebody with a secret, and by the evening you ' +
        'can’t feel your feet. On the Sunday you do it again.',
    ),
    choice(
      'Write and say that they fit',
      'It’s one line long, and it isn’t true. It takes you four tries. When the cold weather comes round again there’s another ' +
        'parcel, with no note, and another pair. They are the same size.',
    ),
    choice(
      'Send something back, with no note either',
      'You settle on a jar of plums. The wrapping takes a whole evening. You do the address very clearly, and then you go over ' +
        'it again, in case it should rain on the way.',
    ),
  ],
});

/** For every character. Each says itself who it is for. */
export const act5Small: readonly EventDef[] = [
  letter,
  gray,
  enemy,
  song,
  medal,
  signature,
  statue,
  winter,
  vote,
  hen,
  cousin,
  holiday,
  head,
  club,
  dark,
  supper,
  spoon,
  sums,
  bet,
  cup,
  wall,
  socks,
];
