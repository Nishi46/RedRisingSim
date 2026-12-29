import { ENDING_FLAG, FAMILY_PAID_TAG, PATRON_FLAG, TRUST_FLAG, SUSPICION_EXPOSURE } from '../../../sim/constants';
import type { CastRole, Condition, EventDef } from '../../../sim/events/dsl';
import { flag, morale, notFlag, set } from '../act1/spine';
import { command, fromSeason, sonsStand } from '../act3/spine';
import {
  BOOKS_LOST,
  MISGIVING,
  LET_DOWN,
  MOTHER_OR_FATHER,
  NOT_THEM,
  OLD_NURSE,
  SIB,
  patronIsSons,
  trust,
} from './act3Spine';
import {
  DIGGER,
  GUILTY,
  MATCH_FLAG,
  MATCH_TAG,
  NURSE,
  NURSE_GONE,
  PRICE_FLAG,
  SONS_FLAG,
  any,
  apartFromSons,
  debt,
  doubt,
  exposure,
  flagIs,
  lykos,
  lykosHeld,
  not,
  nurseAtHome,
  opinion,
  owesAtLeast,
  personal,
  remember,
  rep,
  siblingDoubts,
  treason,
  withSons,
} from './shared';

// The heir's Act 3 between the beats: the family as it looks from a court, the match, the debts, the people at Lykos who
// know your hand, and the news. The shared court cards (act3/gold.ts) come beside these. The player may be at Agea,
// Olympia, Phobos or a cellar in Yorkton, so the family is met by letter, on leave, or in an anteroom.

const card = { act: 3, kind: 'ambient', unique: true } as const;
const world = { act: 3, kind: 'world', unique: true } as const;
const SWORN = flag('a3.beat1');
const ownHouse = not(patronIsSons);
/** Whoever keeps the Society's books keeps Lykos's: a rival house has only heard of it. */
const AT_THE_BOOKS: Condition = any(flagIs(PATRON_FLAG, 'fac_augustus'), flagIs(PATRON_FLAG, 'fac_sovereign'));
const LOYAL = [SWORN, apartFromSons, not(GUILTY)];
const MATCH: CastRole = { tags: [MATCH_TAG], notTags: NOT_THEM };

// ---- The family ----

const elbows: EventDef = {
  ...card,
  id: 'h3.home.elbows',
  weight: 26,
  cast: { parent: MOTHER_OR_FATHER },
  conditions: [SWORN, ownHouse],
  title: 'The good coat',
  text:
    '{parent.name} has come up to see you at court, in the good coat. They’ve been in your anteroom since nine, because they ' +
    'didn’t like to say who they were. They’ve brought you a cake. A person with a very new cloak has asked them, twice, to ' +
    'see about the fire. "I didn’t mind," says {parent.firstName}. "I’m rather good at fires." They’ve got coal on one cuff.',
  choices: [
    {
      label: 'Walk them the length of the hall, on your arm',
      effects: [
        opinion('parent', 14),
        {
          k: 'roll',
          stat: 'bearing',
          dc: 10,
          pass: [morale(8), command(2)],
          fail: [morale(-3), command(-3)],
          passText:
            'It’s eighty yards. You tell everybody who they are. {parent.firstName} has the cake with them, and won’t put it ' +
            'down, and bows over it.',
          failText:
            'Somebody asks {parent.firstName} what they do. "I do the figures for Lykos," says {parent.firstName}. It’s perfectly ' +
            'clear and carries very well. Somebody else asks if it isn’t damp.',
        },
      ],
    },
    {
      label: 'Give them lunch in your room, with the door shut',
      effects: [opinion('parent', -6), morale(-6)],
      resultText:
        '"Much nicer," says {parent.firstName}. You have the cake. You both talk rather low. They’ve noticed about the door, ' +
        'and they have two slices, so that you won’t notice that they have.',
    },
    {
      label: 'Buy them a coat',
      effects: [debt(1), opinion('parent', 5), morale(2)],
      resultText:
        'They stroke the sleeve all the way to the shuttle. They’ll keep it for best, they say. A month later you’re sent the ' +
        'receipt, and a note. They’ve taken it back, and paid some of the coal.',
    },
  ],
};

/** One homecoming: how they did there doesn't change if they change their mind later. */
const HOME = 'h3.sibling_home';
const razorBelieves: EventDef = {
  ...card,
  id: 'h3.home.razor_believes',
  weight: 26,
  cast: { sibling: SIB },
  conditions: [SWORN, notFlag(HOME), fromSeason(5), not(siblingDoubts)],
  title: 'First in the class',
  text:
    '{sibling.name} came out of the Institute with a higher place than you, and doesn’t mention it more than twice. They have a ' +
    'way now of standing with their back to a wall. "Did you find it hard?" says {sibling.firstName}. "The first night?" You ' +
    'say yes. "I didn’t," they say. They’ve cut up all the meat on their plate, very small, and haven’t eaten any.',
  choices: [
    {
      label: 'Ask what the name was',
      tags: ['conscience'],
      effects: [set(HOME), doubt(1), opinion('sibling', 5), morale(-4)],
      resultText:
        '"I don’t know," says {sibling.firstName}. "They did say." They go on cutting. "They did say it," they tell you. "They ' +
        'said, hello, I’m, and then the bell went."',
    },
    {
      label: 'Drink to the higher place',
      effects: [set(HOME), doubt(-1), opinion('sibling', 12), morale(-2)],
      resultText:
        '{sibling.firstName} drinks it straight off. They want to show you a thing with the razor. It’s very good, and takes ' +
        'the top off a candle, and they laugh, and look round quickly to see who’s behind them.',
    },
    {
      label: 'Tell them it gets easier',
      effects: [set(HOME), opinion('sibling', 4), morale(-6)],
      resultText:
        '"Does it?" says {sibling.firstName}, with such interest that you have to get up and see to the window.',
    },
  ],
};

const razorDoubts: EventDef = {
  ...card,
  id: 'h3.home.razor_doubts',
  weight: 26,
  cast: { sibling: SIB },
  conditions: [SWORN, notFlag(HOME), fromSeason(5), siblingDoubts],
  title: 'Second from last',
  text:
    '{sibling.name} came out of the Institute second from last, and has been asked not to discuss it. They’ve grown. They ' +
    'sit on the end of your bed in the dark, as they used to. "You told me things," says {sibling.firstName}. "All the time. ' +
    'About Lykos. I’d be about to do something, in there, and I’d hear you saying them." You wait. "It was very ' +
    'inconvenient," they say.',
  choices: [
    {
      label: 'Say that you’re sorry',
      effects: [set(HOME), opinion('sibling', 6), morale(3)],
      resultText:
        '"No," says {sibling.firstName}. "Don’t be that." They stay until it’s light. They sleep with one hand on the wall, and ' +
        'when you move, it closes.',
    },
    {
      label: 'Tell them the rest of it',
      tags: ['conscience'],
      requires: [GUILTY],
      effects: [
        set(HOME),
        { k: 'reveal', role: 'sibling' },
        exposure(5),
        doubt(1),
        opinion('sibling', 10),
        remember('sibling', 'witnessed', 'you told them the rest of it, in the dark'),
        morale(6),
      ],
      resultText:
        'It takes an hour. {sibling.firstName} asks two questions, and they’re both good ones. Then they say, "So it could be all ' +
        'of us." You say yes. "You might have asked," says {sibling.firstName}. You can’t see what their face is doing.',
    },
    {
      label: 'Tell them they must learn to stop listening',
      effects: [set(HOME), doubt(-1), opinion('sibling', -8), command(2), morale(-5)],
      resultText:
        '"Did you?" says {sibling.firstName}. You say of course. They think it over. "I don’t believe that’s what you did," they ' +
        'say, and go off to their own room, and you hear the bolt.',
    },
  ],
};

const nurseHome: EventDef = {
  ...card,
  id: 'h3.home.nurse',
  weight: 24,
  cast: { nurse: OLD_NURSE },
  conditions: [SWORN, ownHouse, nurseAtHome],
  title: 'A parcel from home',
  text:
    'There’s a parcel from {nurse.name}. It’s vests. You are an officer of the Society, with a scar, and it’s eleven vests, with ' +
    'your name sewn into each, in red thread, in case you’re mixed up with somebody. {nurse.firstName} is seventy now, and has ' +
    'written to say that the stairs are the same as ever, only there are more of them. They ask if you’re eating.',
  choices: [
    {
      label: 'Write back, and say that you are',
      effects: [opinion('nurse', 8), morale(6)],
      resultText:
        'You can’t think what to put after that. You put that it’s cold. By the end of the month you’ve been sent a twelfth, ' +
        'and a hat.',
    },
    {
      label: 'Ask your family to give {nurse.firstName} a room on the ground floor',
      effects: [opinion('nurse', 10), debt(1), morale(3)],
      resultText:
        'It’s done. It was the room with the piano in it, when there was a piano. {nurse.firstName} writes that it’s far too good, ' +
        'and that they can’t sleep for thinking who might want it.',
    },
    {
      label: 'Give the vests to your soldiers',
      effects: [command(3), opinion('nurse', -4), morale(-2)],
      resultText:
        'They’re glad of them. For the rest of that winter there are eleven Grays going about with your name on them, and when ' +
        'two of them are killed, it’s your name that is sent up to the office, and you have to write in and say no.',
    },
  ],
};

const nurseGone: EventDef = {
  ...card,
  id: 'h3.home.nurse_gone',
  weight: 24,
  // Still alive, wherever they are: somebody is filling in the page.
  cast: { nurse: { ...NURSE, notTags: [FAMILY_PAID_TAG] } },
  conditions: [SWORN, flag(NURSE_GONE)],
  title: 'One Brown, elderly',
  text:
    'You can read almost anybody’s file now, if you sign for it. You’ve signed for your nurse’s. It’s two pages. The Board sent ' +
    'them to a laundry, in the south, where the sheets for the fleet are done. "One Brown, elderly," it says. "Sings." There’s a ' +
    'number for the number of sheets. It goes up for five years. Then it comes down a bit. It’s still being filled in.',
  choices: [
    {
      label: 'Have them moved somewhere warmer',
      effects: [morale(4), exposure(-1), rep('fac_augustus', -3), debt(1)],
      resultText:
        'It can be done. It takes a form, and a gift. They’re in a sewing room now. You don’t write, because you’d have to say who ' +
        'you were. A season later the page says, "Has stopped singing."',
    },
    {
      label: 'Put it back',
      effects: [morale(-8), command(1)],
      resultText:
        'The clerk asks if you found what you wanted. After that, when you get into bed, you look at the corner of the sheet, ' +
        'where the laundry puts its mark.',
    },
    {
      label: 'Ask them what they want',
      tags: ['conscience'],
      effects: [MISGIVING, morale(-3), { k: 'stat', stat: 'lore', d: 1 }],
      resultText:
        'It goes through the proper office, and comes back with a stamp. In the box for the answer somebody has written it out ' +
        'for them, in capitals. A DOOR THAT SHUTS. AND ARE YOU EATING.',
    },
  ],
};

// ---- The match ----

const spouse: EventDef = {
  ...card,
  id: 'h3.match.home',
  weight: 26,
  cast: { match: MATCH },
  conditions: [flagIs(MATCH_FLAG, 'married')],
  title: 'The side by the wall',
  text:
    'You and {match.name} take it in turns to have the side by the wall. Otherwise you’re both very polite. Tonight ' +
    '{match.firstName} says, to the ceiling, "You say names. In your sleep. It’s like being married to a register." They don’t ' +
    'sound cross. "I only wondered whose they were," says {match.firstName}. "I say some myself, I expect."',
  choices: [
    {
      label: 'Tell them: they’re from Lykos',
      effects: [opinion('match', 12), morale(5)],
      resultText:
        '"All of them?" says {match.firstName}. After a while they tell you theirs. It’s only the one. It was in the first week, ' +
        'at the Institute, and there had been a bell. You say that you think you’ve got a warmer blanket somewhere.',
    },
    {
      label: 'Say that it’s a sort of counting',
      effects: [opinion('match', -4), exposure(-3), morale(-3)],
      resultText:
        '"Do you ever get to the end?" says {match.firstName}. You both lie there on your backs. In the morning they’ve had a ' +
        'second bed made up, in the dressing room, and there’s a flower on it.',
    },
    {
      label: 'Ask what you’ve been saying, exactly',
      effects: [opinion('match', -7), { k: 'stat', stat: 'cunning', d: 1 }, morale(-4)],
      resultText:
        '{match.firstName} tells you. They have it word for word, and in order. "Why?" says {match.firstName}. "Should I not know?" ' +
        'You’ve begun to sleep with a cloth between your teeth.',
    },
  ],
};

const promisedYear: EventDef = {
  ...card,
  id: 'h3.match.year',
  weight: 26,
  cast: { match: MATCH },
  conditions: [flagIs(MATCH_FLAG, 'promised')],
  title: 'Is it chairs?',
  text:
    '{match.name} has sent you a chair. It’s a good one. There’s a card tied to the arm. "That’s one," it says. By the next week ' +
    'there are four. Everybody at court knows about it, and asks how you’re getting on. {match.firstName} means it kindly, and ' +
    'also they would like to know. They’ve turned down somebody else, you hear, whose house has a lake.',
  choices: [
    {
      label: 'Write that eight would do',
      effects: [opinion('match', 12), morale(4), debt(-1)],
      resultText:
        'The other four come the same night, by the same van, so they must have been waiting in it. You sit in each of them in ' +
        'turn. It’s a small room, and there isn’t anywhere now to stand.',
    },
    {
      label: 'Send them back, with a kind letter',
      effects: [
        set(MATCH_FLAG, 'refused'),
        opinion('match', -20),
        morale(-3),
        debt(1),
        personal('{player.name} sent back four chairs, and would not marry {match.name}.'),
      ],
      resultText:
        'It’s a very kind letter. You did four drafts. {match.firstName} has it framed, somebody tells you, and hung where ' +
        'visitors can see it.',
    },
    {
      label: 'Say nothing, and use the chairs',
      effects: [opinion('match', -6), exposure(-3), morale(-2)],
      resultText:
        'They’re extremely comfortable. When people come to see you they look at the chairs first, and then at you, and go away ' +
        'thinking that they know what you’re worried about.',
    },
  ],
};

const refusedMatch: EventDef = {
  ...card,
  id: 'h3.match.refused',
  weight: 22,
  cast: { match: MATCH },
  conditions: [flagIs(MATCH_FLAG, 'refused')],
  title: 'Across the salt',
  text:
    'They’ve put you beside {match.name} at dinner. It’s either a mistake or a joke, and people are watching to see which. ' +
    '"I’ve been trying to work out what I’d say," says {match.firstName}, and unfolds their napkin. "I had something quite ' +
    'good, on the stairs. It’s gone." There are seven courses. They’ve just brought in the first.',
  choices: [
    {
      label: 'Tell them that it wasn’t to do with them',
      effects: [opinion('match', 12), morale(3)],
      resultText:
        '"No," says {match.firstName}, "I’d have preferred it if it was." But they pass you the salt before you ask for it, and by ' +
        'the fifth course they’ve remembered the thing from the stairs, and it is quite good.',
    },
    {
      label: 'Talk about the fish',
      effects: [opinion('match', -4), command(2), morale(-3)],
      resultText:
        'There’s a lot to be said about it. You say all of it. When it’s taken away you both look at the place where it was.',
    },
    {
      label: 'Ask to be moved',
      effects: [opinion('match', -14), command(-2)],
      resultText:
        'They have to move eleven people. Everybody gets up, and goes round, and sits down again. {match.firstName} stays where ' +
        'they are, and has some bread.',
    },
  ],
};

// ---- The money, and the books ----

const debts: EventDef = {
  ...card,
  id: 'h3.debt.reminder',
  weight: 22,
  conditions: [SWORN, ownHouse, owesAtLeast(2)],
  title: 'A reminder',
  text:
    'The Silver who holds your family’s debts has come to court, on other business. The Silver is delighted to see you. They ' +
    'ask after the roof. They know which tiles. "I tell everyone I’ve a share in you," says the Silver, in front of nine ' +
    'people, and lays a hand on your sleeve, and turns the cuff back a little to see how it’s lined.',
  choices: [
    {
      label: 'Laugh, and pay something on account',
      effects: [debt(-1), command(-3), morale(-3)],
      resultText:
        'It’s what you were going to have boots with. The Silver writes you a receipt, leaning on your back, as there isn’t a ' +
        'table.',
    },
    {
      label: 'Ask what they’d take for a year’s silence',
      effects: [debt(1), exposure(-6), morale(-3)],
      resultText:
        '"Oh, silence," says the Silver, pleased. "That’s a different department." There’s a form for it. There are already ' +
        'several people’s names on the form.',
    },
    {
      label: 'Take the hand off your sleeve',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 11,
          pass: [morale(6), command(4)],
          fail: [debt(1), morale(-4)],
          passText:
            'You do it with two fingers, as you’d move a cat. All nine of them see. The Silver looks at the hand, and puts it in a ' +
            'pocket, and says that there’s no hurry at all.',
          failText: 'The Silver lets you. "Fourteen per cent," the Silver says, quite gently. "It was twelve."',
        },
      ],
    },
  ],
};

const paidOff: EventDef = {
  ...card,
  id: 'h3.debt.gone',
  weight: 22,
  cast: { parent: MOTHER_OR_FATHER },
  conditions: [SWORN, ownHouse, lykosHeld, notFlag(BOOKS_LOST), flag('a3.beat5'), not(owesAtLeast(1))],
  title: 'Nothing owing',
  text:
    'Your family doesn’t owe anybody anything. {parent.name} has written to tell you what it’s like. They wake up at four, to do ' +
    'the sum, and there isn’t a sum. They’ve bought a goose. They had it put on the table and couldn’t think of anyone to ask, so ' +
    'they looked at it. "I thought we might stop doing the Lykos books," they write. "One could, now. What do you think?"',
  choices: [
    {
      label: 'Write back: stop',
      tags: ['conscience'],
      effects: [
        MISGIVING,
        set(BOOKS_LOST),
        opinion('parent', 5),
        rep('fac_augustus', -5),
        lykos('oppression', 4),
        lykos('resentment', 4),
        morale(4),
        personal('{player.name}’s family gave up the quota books of Lykos.'),
      ],
      resultText:
        'It’s given to a house in Olympia, who are very modern. They’ve never been hungry themselves, or known anybody who was, ' +
        'and in the first month they find another six in the hundred.',
    },
    {
      label: 'Write back: somebody has to, and you do it kindly',
      effects: [opinion('parent', 10), rep('fac_augustus', 4), morale(-6)],
      resultText:
        '"That’s what I thought," writes {parent.firstName}, by return. You can tell how pleased they are. They’ve pressed so ' +
        'hard that you can read it from the back.',
    },
    {
      label: 'Say that you’ll come and help with the goose',
      effects: [opinion('parent', 8), command(-3), morale(6)],
      resultText:
        'You get one day. It’s an enormous goose. You both eat until you have to undo things. Neither of you brings up the ' +
        'letter, and it’s on the mantelpiece the whole time, with your name on it.',
    },
  ],
};

const fromAbove: EventDef = {
  ...card,
  id: 'h3.books.from_above',
  weight: 24,
  conditions: [SWORN, AT_THE_BOOKS, lykosHeld, notFlag(BOOKS_LOST)],
  title: 'Line two hundred and six',
  text:
    'There’s a room at court where all the mines are written down together, one line each. You find Lykos. It’s line two hundred ' +
    'and six. All the breakfasts, and the bread, and forty years of your family’s sevens, come out as one figure, and somebody ' +
    'has rounded it. "Was there something wrong with it?" asks the clerk. "You can have it changed. Nobody ever has."',
  choices: [
    {
      label: 'Have it changed, by a little, downwards',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 11,
          pass: [lykos('oppression', -5), lykos('unrest', -4), morale(6)],
          fail: [lykos('oppression', 4), command(-3), morale(-5)],
          passText:
            'The clerk rubs it out, and blows on the paper. It’s four hundred loaves a week. It took less time than your tea.',
          failText:
            'It makes the column wrong. They trace it back, line by line, for two days, and to be on the safe side they make it up ' +
            'out of line two hundred and six.',
        },
      ],
    },
    {
      label: 'Ask what line one is',
      effects: [{ k: 'stat', stat: 'lore', d: 1 }, morale(-4)],
      resultText:
        'It’s candles. The whole of the page, all four hundred mines, is carried over to a bigger book, and comes in there under ' +
        'the candles, and above the horses.',
    },
    {
      label: 'Say that there’s nothing wrong with it',
      effects: [command(3), rep('fac_augustus', 3), morale(-4)],
      resultText:
        'The clerk is glad. It’s one of the tidy ones, they tell you. They’ve often wondered who does it. They thought it must be ' +
        'somebody nice.',
    },
  ],
};

// ---- Lykos knows your hand ----

const HAND_TEXT =
  'There’s a Red doing the lamps in your corridor who can’t stop looking at your hands. {digger.firstName} was let out of ' +
  'Lykos to carry for an officer. "It’s you that does the sevens," says {digger.firstName}. "With the little tail. It’s on the ' +
  'bread notice. My sister learned to read off you." They wait, with the ladder. ';
const hand: EventDef = {
  ...card,
  id: 'h3.lykos.hand',
  weight: 30,
  cast: { digger: DIGGER },
  conditions: [SWORN, ownHouse, apartFromSons, sonsStand, notFlag(LET_DOWN), notFlag('a3.beat7')],
  title: 'The sevens',
  text: HAND_TEXT + '"There’s some who’d still like a word with you," they say, to the lamp. "If you wanted one."',
  variants: [
    {
      when: [flagIs('h1.list', 'signed')],
      text:
        HAND_TEXT +
        '"You signed for one of ours," they say. "I used to think what I’d do. There’s some who’d sooner have a word with you, if ' +
        'you wanted one."',
    },
  ],
  choices: [
    {
      label: 'Say that you want one',
      tags: ['treason'],
      effects: [
        set(SONS_FLAG, 'with'),
        set(TRUST_FLAG, 1),
        ...treason(12),
        opinion('digger', 10),
        rep('fac_sons', 8),
        morale(6),
        personal('{player.name} sent word to the Sons of Ares, by a lamp.'),
      ],
      resultText:
        '{digger.firstName} nods, and does the lamp, and moves the ladder on. Two nights later there’s a strip of cloth in your ' +
        'glove. It’s blank. You think that they must want to see whether you’d tell anyone about a blank one.',
    },
    {
      label: 'Ask what the sister reads now',
      tags: ['conscience'],
      effects: [MISGIVING, opinion('digger', 5), morale(3)],
      resultText:
        '"Notices," says {digger.firstName}. "It’s all there is." You find that you have three books in your room that aren’t about ' +
        'war. {digger.firstName} looks at them, and says that she’d be hanged for the second one, but the others would be nice.',
    },
    {
      label: 'Have {digger.firstName} sent back down',
      effects: [
        opinion('digger', -30),
        exposure(-6),
        command(2),
        morale(-9),
        remember('digger', 'betrayed', 'you had them sent back to Lykos, over a lamp'),
      ],
      resultText:
        'It’s only one line. You sign it. They’ll pin it up by the bread notice, so the two of them will be side by side, and ' +
        'anyone who cares to can compare the sevens.',
    },
  ],
};

const handSworn: EventDef = {
  ...card,
  id: 'h3.lykos.hand_sworn',
  weight: 22,
  cast: { digger: DIGGER },
  conditions: [SWORN, withSons, GUILTY],
  title: 'The sevens',
  text:
    'The one the Sons have sent to carry your messages is from Lykos. {digger.firstName} takes the paper from you, and reads the ' +
    'number at the bottom of it, and doesn’t go. "I know these," says {digger.firstName}. "This is off the bread notice." They ' +
    'turn it to the light. "I thought you’d be older. I’ve hated these sevens since I was six."',
  variants: [
    {
      when: [flagIs('h1.list', 'signed')],
      text:
        'The one the Sons have sent to carry your messages is from Lykos. {digger.firstName} takes the paper, and reads the number ' +
        'at the bottom, and doesn’t go. "I know these," says {digger.firstName}. "They were on the list, for one of ours. It was up ' +
        'by the lifts a whole week." They fold the paper small, and hold it. "Do they know about that? Them that sent me?"',
    },
  ],
  choices: [
    {
      label: 'Say that they’re yours, and you’re sorry',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 10,
          pass: [opinion('digger', 15), trust(1), morale(6)],
          fail: [opinion('digger', -10), exposure(6), morale(-7)],
          passText:
            '"I don’t want it," says {digger.firstName}. "What would I do with it?" But they take the message. They’re back the next ' +
            'week, and the week after, and they say good evening.',
          failText:
            '"Say it to my mother," says {digger.firstName}. You ask where she is, and that’s how you find out. The message is a ' +
            'week late, and it has been opened, and there’s a thumb mark on the seven.',
        },
      ],
    },
    {
      label: 'Ask them to teach you another way of making them',
      effects: [opinion('digger', 6), exposure(-7), morale(2)],
      resultText:
        'They do it on the wall, with a wet finger. It’s a stroke across the middle, as they do below. You practise. It looks like ' +
        'somebody else’s, and it’s a week before you see that that was what you wanted.',
    },
    {
      label: 'Say that it’s your parent’s hand',
      effects: [opinion('digger', -4), exposure(-3), morale(-7)],
      resultText:
        '"Is it," says {digger.firstName}. They think about that. "Where do they live, then?" they ask, and it isn’t a threat, ' +
        'they only want to picture it, and you tell them about the breakfast room.',
    },
  ],
};

// ---- Keeping it down ----

const anecdote: EventDef = {
  ...card,
  unique: false,
  cooldown: 4,
  id: 'h3.secret.anecdote',
  weight: 34,
  conditions: [SWORN, GUILTY, { k: 'player', field: 'exposure', op: '>=', v: SUSPICION_EXPOSURE - 5 }],
  title: 'People have been wondering',
  text:
    'People have been wondering about you. It’s nothing you could answer. A chair is moved. Somebody stops telling a story as ' +
    'you come in, and starts another, about a dog. You’ve seen it done to other people, and you know that it wants something ' +
    'to eat. You might feed it.',
  variants: [
    {
      text:
        'Your letters have been arriving a day late, and very neatly stuck down. Someone has asked your tailor about your ' +
        'pockets. Nobody’s being rude. If anything they’re a little too interested in how you are. It would be as well to be ' +
        'interesting about something else.',
    },
  ],
  choices: [
    {
      label: 'Tell them about your family’s debts',
      effects: [exposure(-15), command(-3), morale(-5)],
      resultText:
        'They’re so relieved. That’s what it was. By the next day it’s all over the building, with the roof in it, and you ' +
        'are asked to sit down by people who only want to know what you got for the pictures.',
    },
    {
      label: 'Wonder aloud about somebody else',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 10,
          pass: [exposure(-22), morale(-9)],
          fail: [exposure(8), morale(-4)],
          passText:
            'You only say that they’re often tired. That’s all that you say. It’s wonderful how it goes round. They’re moved to ' +
            'the outer stations by the end of the month, and they come and say goodbye to you, as you’d always been nice.',
          failText:
            '"How odd," they say. "They were just saying the same of you." It turns out that you’ve both been saying it for a ' +
            'week.',
        },
      ],
    },
    {
      label: 'Give a party, and be looked at',
      effects: [
        debt(1),
        {
          k: 'roll',
          stat: 'bearing',
          dc: 10,
          pass: [exposure(-18), command(3)],
          fail: [exposure(4), morale(-5)],
          passText:
            'There’s a swan made of ice. Everybody has a good look at you, and what they see is somebody who’d order a swan.',
          failText:
            'It’s a very good party. In the morning your desk drawers are all shut, and you never shut the bottom one, because it ' +
            'sticks.',
        },
      ],
    },
  ],
};

const strip: EventDef = {
  ...card,
  unique: false,
  cooldown: 4,
  id: 'h3.sons.strip',
  weight: 24,
  conditions: [SWORN, GUILTY, withSons, sonsStand, { k: 'flag', flag: TRUST_FLAG, op: '>=', v: 1 }],
  title: 'In the glove',
  text:
    'There’s a strip of cloth in your left glove. You never find out who puts them there, and you’ve begun to be careful with ' +
    'the gloves. They’d like the hours of the harbour watch. It’s for one night. They don’t say what the night is for, and there’s ' +
    'a school by the harbour, and you put that at the bottom, in case it’s news to them.',
  variants: [
    {
      text:
        'It’s in the glove again. They want a seal this time, any seal, for a week. You’re to leave it under the third stair. You ' +
        'know the person that it belongs to. They’ll be asked where it was. They have a bad stammer, and you’ve seen what happens ' +
        'when somebody asks them anything quickly.',
    },
  ],
  choices: [
    {
      label: 'Do it',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 10,
          pass: [trust(1), exposure(6), rep('fac_sons', 5), morale(-3)],
          fail: [exposure(16), rep('fac_sons', 2), morale(-5)],
          passText:
            'It’s easy. It’s always easy. Afterwards you sit through a whole dinner, listening for a bang, and someone tells you ' +
            'about their knees.',
          failText:
            'You’re on the stairs when a steward asks if you’ve lost something. You say a button. The steward gets down on their ' +
            'hands and knees, and looks for it with you, for a quarter of an hour.',
        },
      ],
    },
    {
      label: 'Send back that you can’t',
      effects: [exposure(-5), trust(-1)],
      resultText: 'There’s nothing in the glove for a long time. You keep finding that you’ve put your hand in to see.',
    },
    {
      label: 'Send back that you’ve finished with them',
      effects: [
        set(SONS_FLAG, 'apart'),
        set(LET_DOWN),
        set(TRUST_FLAG, 0),
        exposure(-14),
        rep('fac_sons', -20),
        morale(-6),
        personal('{player.name} wrote to the Sons of Ares that it was over.'),
      ],
      // The Sons are all the patron somebody in the cellar has.
      requires: [ownHouse],
      resultText:
        'You put it as civilly as you can. The answer’s on the same strip, so somebody carried it a long way to say so little. ' +
        '"You swore," it says. In the morning you find that both of your gloves have been turned inside out.',
    },
  ],
};

// ---- With nothing to hide ----

const example: EventDef = {
  ...card,
  id: 'h3.loyal.example',
  weight: 28,
  conditions: LOYAL,
  title: 'An example to others',
  text:
    'You are to be an example. There’s a small ceremony, for people whose files have nothing in them. They’ve read yours aloud, ' +
    'and it took four minutes. "Never a word out of place," they say. There’s a medal. It has a picture on it of a person ' +
    'standing beside a door. They’d like you to say a few words to the children.',
  choices: [
    {
      label: 'Tell the children to work hard',
      effects: [command(5), morale(-5)],
      resultText:
        'They clap when they’re told to, and stop when they’re told to. One of the small ones asks what the door is. You look at ' +
        'the medal. You say that you suppose that it’s so nobody gets out.',
    },
    {
      label: 'Tell them you were frightened',
      tags: ['conscience'],
      effects: [
        MISGIVING,
        {
          k: 'roll',
          stat: 'bearing',
          dc: 11,
          pass: [morale(8), command(1)],
          fail: [morale(-4), command(-4)],
          passText:
            'It’s very quiet. A teacher has half got up. "So are we," says a child, in a matter of fact way, and you talk about it ' +
            'for ten minutes, until somebody finds the bell.',
          failText:
            'They laugh. They think that it’s the funny part. You see that you’re going to have to be funny again, and tell them ' +
            'about a horse.',
        },
      ],
    },
    {
      label: 'Say that you’ve a cold, and only bow',
      effects: [morale(1), command(1)],
      resultText: 'It’s much admired. "So modest," they say. The medal has a pin, and it’s gone through to your shirt.',
    },
  ],
};

const vouch: EventDef = {
  ...card,
  id: 'h3.loyal.vouch',
  weight: 26,
  cast: {
    friend: { color: ['gold'], tags: ['542nd-class', 'filler'], notTags: [...NOT_THEM, 'a3-rival', MATCH_TAG] },
  },
  conditions: LOYAL,
  title: 'As you’re so reliable',
  text:
    'Since you are so reliable, you’ve been asked about somebody else. It’s {friend.name}, from your year. They gave a coat to a ' +
    'Red. It was cold, and it was an old coat. The office doesn’t think that there’s anything in it. They’d just like a line from ' +
    'you, one way or the other, and whatever you put is what they’ll put.',
  choices: [
    {
      label: 'Write that it was only a coat',
      effects: [
        opinion('friend', 10),
        {
          k: 'roll',
          stat: 'bearing',
          dc: 10,
          pass: [morale(5)],
          fail: [command(-6), morale(-3)],
          passText:
            'They take your word. It’s a strange feeling, like leaning on something and finding that it’s only been painted there, ' +
            'and that it holds.',
          failText:
            '"Only," says the office. It has a second folder brought in, with your name on it, new, with nothing in it, and puts ' +
            'your line in that.',
        },
      ],
    },
    {
      label: 'Write that you couldn’t say',
      effects: [opinion('friend', -12), command(2), morale(-7)],
      resultText:
        'It’s true, too. {friend.firstName} is sent to count nets on Europa. They write to you every month. They’ve no idea. It’s ' +
        'terribly cold there, they say, and it’s funny, but they could do with that coat.',
    },
    {
      label: 'Write what the office would like',
      effects: [
        opinion('friend', -35),
        remember('friend', 'betrayed', 'you wrote what the office would like about a coat'),
        command(6),
        rep('fac_augustus', 3),
        morale(-13),
      ],
      resultText:
        'You find that you know what it is, and how long, and where the commas go. They send you a basket of fruit. It’s out of ' +
        'season, and you can’t think where they could have got it.',
    },
  ],
};

const inspection: EventDef = {
  ...card,
  id: 'h3.loyal.inspection',
  weight: 28,
  cast: { parent: MOTHER_OR_FATHER },
  conditions: [...LOYAL, AT_THE_BOOKS, lykosHeld, notFlag(BOOKS_LOST)],
  title: 'Five in the hundred',
  text:
    'Your patron has had an idea. All of the mines are to give five in the hundred more. Somebody has to say to the mines’ ' +
    'families how good an idea it is, and one of the families is yours. {parent.name} has been keeping Lykos just alive on what ' +
    'there is for forty years. They’ll sit in the third row, and look at you. You’ve been given a pointer.',
  choices: [
    {
      label: 'Say how good an idea it is',
      effects: [
        lykos('oppression', 6),
        lykos('resentment', 6),
        opinion('parent', -8),
        command(6),
        rep('fac_augustus', 4),
        morale(-9),
      ],
      resultText:
        'You do it very clearly. {parent.firstName} puts up a hand, and asks you, as they’d ask anyone, where you’d take it from. ' +
        'You use the pointer. "I see," says {parent.firstName}, and writes it down.',
    },
    {
      label: 'Put up the real figures, and let them read',
      tags: ['conscience'],
      effects: [
        MISGIVING,
        opinion('parent', 14),
        {
          k: 'roll',
          stat: 'cunning',
          dc: 11,
          pass: [morale(7), lykos('oppression', -2)],
          fail: [command(-7), lykos('oppression', 5), morale(-2)],
          passText:
            'You say nothing at all. After a bit an old Gold at the back, who has never been known to speak, says, "But they’d be ' +
            'dead." So that’s left out, for this year. Everybody thinks that it was the old Gold’s idea.',
          failText:
            'Somebody at the front sees at once what the trouble is. You’ve got it upside down. They’re very decent about it, and ' +
            'turn it over for you, and it’s seven in the hundred.',
        },
      ],
    },
    {
      label: 'Ask {parent.firstName} to do it instead',
      effects: [opinion('parent', 4), command(-2), lykos('oppression', 4), lykos('resentment', 3), morale(-5)],
      resultText:
        'They’re so honoured that they forget to be frightened. They do it from memory. They explain how it can be got out of the ' +
        'lamps, and at the end they say, "It’s quite all right, really, if you don’t go down there."',
    },
  ],
};

const loyalLetters: EventDef = {
  ...card,
  id: 'h3.loyal.box',
  weight: 24,
  conditions: [...LOYAL, flag('a3.beat2')],
  title: 'For the box',
  text:
    'There’s a brass box outside your door now, with a slot. People may put in it anything that they’ve noticed. It was your ' +
    'patron’s present to you, for being trusted. On the first morning there’s a button in it. On the second there are forty-one ' +
    'letters, and nine are about each other, and one’s about you.',
  choices: [
    {
      label: 'Read the one about you',
      effects: [morale(-6), { k: 'stat', stat: 'lore', d: 1 }],
      resultText:
        'It says that you’re kind to people, and it’s spelt all wrong, and it isn’t signed. It’s meant well. You see how it would ' +
        'look, and you burn it before the clerk gets in.',
    },
    {
      label: 'Send all of them on, unopened',
      effects: [command(5), morale(-9)],
      resultText:
        'It’s what one does. By the end of the week there’s a different person doing the lamps, and nobody whistles on your stairs. ' +
        'You hadn’t known that somebody used to.',
    },
    {
      label: 'Lose the key',
      tags: ['conscience'],
      effects: [MISGIVING, command(-3), morale(5)],
      resultText:
        'They keep on putting them in. In time the slot is full, and there’s a letter sticking out of it, like a tongue. "How’s the ' +
        'box?" your patron asks. You say that it’s very popular.',
    },
  ],
};

// ---- The news, as it reaches a court. (The shared reactions to the world are the Red's.) ----

const revolt: EventDef = {
  ...world,
  id: 'h3.world.revolt',
  conditions: [SWORN, { k: 'happened', type: 'revolt' }],
  title: 'During the soup',
  text:
    'There’s a rising somewhere. You hear about it during the soup. It has gone along the table to you from the top, and by the ' +
    'time it gets there it’s "some trouble with the staff". Nobody puts a spoon down. "They’ll want your sort," says the person on ' +
    'your left, quite nicely. "You know what they eat."',
  variants: [
    {
      when: [{ k: 'happened', type: 'revolt', at: 'loc_lykos' }],
      text:
        'Lykos has risen. You hear about it during the soup. It has come along the table to you from the top, and by the time it ' +
        'gets there it’s "some trouble at one of the holes". Nobody puts a spoon down. "Isn’t that one of yours?" says the person ' +
        'on your left. They seem to think that you might have left a tap on.',
    },
  ],
  choices: [
    {
      label: 'Tell them how long it can last on what’s in the stores',
      effects: [command(6), morale(-10), exposure(-5)],
      resultText:
        'You say eleven weeks, with the children. You know it straight off. Somebody writes it on a cuff. After that they send you ' +
        'the fish first.',
    },
    {
      label: 'Ask what it is they want',
      tags: ['conscience'],
      effects: [MISGIVING, command(-3), morale(4)],
      resultText:
        '"Who?" they say. It goes back up the table, the question, from one to the next. You can see it getting shorter. When it ' +
        'reaches the top they all laugh, and somebody raises a glass to you.',
    },
    {
      label: 'Finish the soup',
      effects: [morale(-4), command(2)],
      resultText: 'It’s leek.',
    },
  ],
};

const shortfall: EventDef = {
  ...world,
  id: 'h3.world.shortfall',
  cast: { parent: MOTHER_OR_FATHER },
  conditions: [
    SWORN,
    AT_THE_BOOKS,
    lykosHeld,
    notFlag(BOOKS_LOST),
    { k: 'happened', type: 'quota_shortfall', at: 'loc_lykos', within: 2 },
  ],
  title: 'Short',
  text:
    'Lykos is short this quarter. At court it’s a red dot on a map, and somebody has put a wine glass on it. {parent.name} has ' +
    'been sent for to account for it, and is outside on the bench with the ledger on their knees. They’ve got here four hours ' +
    'early. You could do something. Everybody in the room knows whose parent it is, and they’re all being very careful not to say.',
  choices: [
    {
      label: 'Go in and account for it yourself',
      effects: [
        opinion('parent', 12),
        {
          k: 'roll',
          stat: 'bearing',
          dc: 11,
          pass: [command(-2), morale(5)],
          fail: [command(-7), debt(1), morale(-4)],
          passText:
            'You tell them that it was the pumps. It was the pumps. They move the glass, and look at the dot, and put the glass ' +
            'back. {parent.firstName} has fallen asleep on the bench, sitting quite straight.',
          failText:
            '"But you’re not the one who signs," they say. It has to be paid for by whoever signs. When you come out ' +
            '{parent.firstName} gets up, and holds out the ledger to you, open at the place.',
        },
      ],
    },
    {
      label: 'Let them send for {parent.firstName}',
      effects: [opinion('parent', -8), debt(1), command(3), morale(-8)],
      resultText:
        'They keep them standing. They’re only being thorough. {parent.firstName} looks for you once, along the row, and finds you, ' +
        'and after that looks at the lamp, so as not to be a nuisance.',
    },
    {
      label: 'Say that it can come off next quarter’s bread',
      effects: [
        lykos('oppression', 7),
        lykos('resentment', 7),
        opinion('parent', 5),
        command(4),
        exposure(-4),
        morale(-10),
      ],
      resultText:
        '"There," they say. "It’s in the blood." The glass is moved. You take {parent.firstName} to lunch, and there’s a basket of ' +
        'rolls, and both of you look at it, and neither of you says anything, and they’re still warm.',
    },
  ],
};

const fall: EventDef = {
  ...world,
  id: 'h3.world.fall',
  conditions: [SWORN, { k: 'happened', type: 'house_fall', within: 2 }],
  title: 'Everything with a ticket on',
  text:
    'A great house has fallen. You’ll have had its name in your prayers, as a child, among the ones to be polite to. Everything ' +
    'they had is laid out in a hall, with tickets on, and the court’s going round it with catalogues. The family are there as ' +
    'well, at the end, on a bench. They haven’t got tickets. One of them, who’s about six, has hold of a wooden horse.',
  choices: [
    {
      label: 'Buy the horse, and leave it where it is',
      effects: [debt(1), morale(5)],
      resultText:
        'The clerk is puzzled, but it’s a sale. You get a receipt for one horse. The child has watched all this, and takes a better ' +
        'grip on it, and looks at you as you’d look at anyone who had just bought your horse.',
    },
    {
      label: 'See what they’d put against the debts',
      effects: [debt(-1), morale(-6)],
      resultText:
        'The spoons go for almost nothing. You do well out of it. At home they’re very good spoons. They’ve somebody’s letter on ' +
        'the handle, and you turn them over when there are guests.',
    },
    {
      label: 'Ask the family how it happened',
      effects: [{ k: 'stat', stat: 'lore', d: 1 }, morale(-3)],
      resultText:
        '"We were told on a Tuesday," says the eldest. They’ve obviously been trying to think of something else to say about it. ' +
        '"We had people coming to dinner."',
    },
  ],
};

const lie: EventDef = {
  // Not a world reaction: the Sons' broadcast comes in nearly every world, about when the Institute lets out.
  ...card,
  weight: 40,
  id: 'h3.world.lie',
  conditions: [SWORN, { k: 'happened', type: 'lie_revealed', at: 'loc_lykos', within: 2 }],
  title: 'They’ve been told',
  text:
    'The mines have been told. Someone has shown them the sky, and the cities, and what the helium was for. At court it’s ' +
    'discussed as one discusses a servant who has read one’s letters. "I only hope that they won’t be unhappy," says a person in ' +
    'pearls. "They were so happy." Then it goes quiet, and one after another they think of where the lifts come up.',
  choices: [
    {
      label: 'Say that your family has always known it would come',
      effects: [command(-3), morale(5)],
      resultText:
        '"Did they?" they say. "And what did they do?" You find that you’re holding a small cake. You say that they had kept very ' +
        'careful books.',
    },
    {
      label: 'Tell them there are gates on the lifts',
      effects: [command(5), morale(-6), exposure(-4)],
      resultText:
        'You see it go through the room, like somebody opening a window. There are, too. You’ve seen the bill. You’ve just ' +
        'remembered that it was never paid.',
    },
    {
      label: 'Go and look at the sky',
      effects: [morale(1)],
      resultText: 'It’s about the same. You try to see it as though somebody had kept it from you.',
    },
  ],
};

/** After the price: what the sibling is like to share a house with. */
const afterPen: EventDef = {
  ...card,
  id: 'h3.home.after_pen',
  weight: 24,
  cast: { sibling: SIB },
  conditions: [flag('a3.beat5'), notFlag(ENDING_FLAG), flagIs(PRICE_FLAG, 'let')],
  title: 'Practising',
  text:
    '{sibling.name} has sent you a letter. It isn’t about anything. It’s the weather, and the roof, and at the bottom they’ve ' +
    'signed it in full, with the family name, and a line under. They’ve never done that before. It’s in the same hand as the ' +
    'list. You find that they have been doing it on the blotter as well, all the way round the edge, to get it right.',
  choices: [
    {
      label: 'Answer it, and sign yours with only your first name',
      effects: [opinion('sibling', 6), doubt(1), morale(2)],
      resultText:
        'It takes them a month to write again. It’s signed with an initial. You can see where the pen stopped, and thought about ' +
        'going on.',
    },
    {
      label: 'Tell them that it’s a good clear hand',
      effects: [opinion('sibling', 8), doubt(-1), command(1), morale(-7)],
      resultText:
        'They’re pleased. They ask if you’d a hard time with the capital, too, at first. You did. You tell them how it’s done. ' +
        'You start from the bottom.',
    },
    {
      label: 'Put it in a drawer',
      effects: [opinion('sibling', -5), morale(-3)],
      resultText:
        'The drawer’s got the others in it. You hadn’t noticed, until you had them all together, when the names began to grow.',
    },
  ],
};

export const heirAct3Ambient: readonly EventDef[] = [
  elbows,
  razorBelieves,
  razorDoubts,
  afterPen,
  nurseHome,
  nurseGone,
  spouse,
  promisedYear,
  refusedMatch,
  debts,
  paidOff,
  fromAbove,
  hand,
  handSworn,
  anecdote,
  strip,
  example,
  vouch,
  inspection,
  loyalLetters,
  revolt,
  shortfall,
  fall,
  lie,
];
