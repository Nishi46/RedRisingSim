import { FAMILY_TAG_PREFIX, HELD_TAG } from '../../../sim/constants';
import type { CastRole, Condition, EventDef } from '../../../sim/events/dsl';
import {
  command,
  exposure,
  flag,
  force,
  health,
  morale,
  onSide,
  opinion,
  trust,
  TURNED_FLAG,
  type Side,
} from '../act4/shared';
import {
  AGEA_FREE,
  CONSCIENCE,
  CROSSED_TAG,
  HEIR_SIBLING_FLAG,
  SIBLING_FREE,
  SIGNED,
  TREASON,
  at,
  roll,
} from './act4Shared';
import {
  GUILTY,
  MATCH_FLAG,
  MATCH_TAG,
  NURSE,
  PARENT,
  YOUNGER,
  apartFromSons,
  doubt,
  flagIs,
  not,
  nurseAtHome,
  remember,
} from './shared';

// The heir's smaller cards in Act 4 (ticket G.6, docs/GOLD_STORY.md), between the beats and beside the shared pool:
// h4.rising.* and h4.gold.* by side, and h4.loyal.* on the Gold side for an heir who has nothing to hide. They are about
// your family and your handwriting; whatever is only about the war is in act4/ambient.ts.
//
// Prices are as there: on the rising side nothing touches exposure; on the Gold side the cold choice brings it down, and
// it rises only where a choice is tagged treason or conscience, or a roll goes wrong.

const COOLDOWN = 7;
/** They need somebody alive or a place in the right hands, so they come rather likelier than the shared pool (10). */
const WEIGHT = 16;

const once = (side: Side, ...more: Condition[]) => ({
  act: 4 as const,
  kind: 'ambient' as const,
  unique: true,
  weight: WEIGHT,
  conditions: [onSide(side), ...more],
});
const again = (side: Side, ...more: Condition[]) => ({
  act: 4 as const,
  kind: 'ambient' as const,
  cooldown: COOLDOWN,
  conditions: [onSide(side), ...more],
});

const PLAIN_RED: CastRole = {
  color: ['red'],
  tags: ['clan'],
  notTags: ['family', 'a4-second', 'a4-rival', 'h1-listed', 'h1-told', 'h1-cellar', HELD_TAG],
  age: [18, 60],
};
const AT_HOME: CastRole = { ...PARENT, notTags: [HELD_TAG, 'family-paid', 'family-renounced'] };
const NURSE_HOME: CastRole = { ...NURSE, notTags: [HELD_TAG, 'family-paid', 'family-renounced'] };
/** Nothing to hide, and nobody who ever asked them to. */
const LOYAL: Condition[] = [apartFromSons, not(GUILTY)];
const LOYAL_WEIGHT = 3 * WEIGHT;

// ---------------------------------------------------------------------------------------------------------------
// With the rising

const rope: EventDef = {
  ...once('rising'),
  id: 'h4.rising.rope',
  cast: { reader: PLAIN_RED },
  title: 'Three words',
  text:
    '{reader.name} is teaching some children their letters behind the cook tent, out of the only thing there was. It’s a ' +
    'hanging order. It had been pinned to a coat. {reader.firstName} learned to read off it, a word at a time, and knows ' +
    'about thirty words now, and most of them are your family’s. The children are doing the capital. "It goes up at the end," ' +
    'they tell you.',
  variants: [
    {
      when: [SIGNED],
      text:
        '{reader.name} is teaching some children their letters behind the cook tent, out of the only thing there was. It’s a ' +
        'hanging order. It had been pinned to a coat. {reader.firstName} learned to read off it, a word at a time. The children ' +
        'are copying the signature, with their tongues out. It’s yours. One of them has got it very nearly right. "Who is it?" ' +
        'the child asks you.',
    },
  ],
  choices: [
    {
      label: 'Write them out something else to learn from',
      effects: [morale(5), command(-3), opinion('reader', 5)],
      resultText:
        'You can’t think of anything. In the end you put down what is for dinner. They get as far as "turnip". In the morning they ' +
        'have gone back to the other one. It has better letters.',
    },
    {
      label: 'Tell {reader.firstName} whose writing it is',
      effects: [
        roll(
          'bearing',
          11,
          [
            [trust(1), morale(4), remember('reader', 'witnessed', 'you owned to the writing on the order')],
            '"I know," says {reader.firstName}. "I’ve been waiting to see if you’d say." The lesson goes on. You are asked to hold the ' +
              'slate.',
          ],
          [
            [command(-7), morale(-3), opinion('reader', -20)],
            '{reader.firstName} takes the order down, and folds it, and takes the children somewhere else. By supper it has gone ' +
              'round. Your own guard have had a look at your hands.',
          ],
        ),
      ],
    },
    {
      label: 'Say nothing, and correct a spelling',
      effects: [command(3), morale(-4)],
      resultText:
        'There is a mistake in it, in the third line. There has been for eleven years. You put it right. {reader.firstName} looks ' +
        'at the letter you have made, and then at the page, and goes on looking.',
    },
  ],
};

const twice: EventDef = {
  ...again('rising'),
  id: 'h4.rising.twice',
  title: 'Said over again',
  text:
    'You give an order, and nothing happens. Then a sergeant with one ear gives the same order, and everyone does it. It has ' +
    'been like this for weeks. It costs about a minute. This morning the minute was at a crossroads with a gun on it, and there ' +
    'are two people under a blanket. The sergeant is waiting for the next one. "Go on," says the sergeant. "I’m listening."',
  variants: [
    {
      text:
        'They have a way of not hearing you. It isn’t rude. You say that the wagons should go by the lower road, and people look ' +
        'about them, as if for a draught. Then somebody they like says it, and off go the wagons. Today nobody whom they like was ' +
        'near enough. The wagons went by the upper road. You can see the smoke of them from here.',
    },
  ],
  choices: [
    {
      label: 'Hand your orders to somebody they’ll hear, and stand behind',
      effects: [command(7), morale(-4)],
      resultText:
        'It works at once. In a week they are calling them somebody else’s orders, and saying how much better they are. You catch ' +
        'yourself being hurt about it.',
    },
    {
      label: 'Go in front, and don’t order anything',
      effects: [
        roll(
          'might',
          11,
          [
            [command(6), trust(1), health(-4)],
            'You simply go. It’s a long way over open ground, on your own, and you have time to feel a fool. Then there are boots ' +
              'behind you. Nobody says anything. One of them has brought your hat.',
          ],
          [
            [health(-14), command(-3)],
            'You simply go. It’s a long way over open ground, and it is all yours. They come and fetch you in, afterwards, with a door. ' +
              '"What did you do that for?" says the one at your feet, not unkindly.',
          ],
        ),
      ],
    },
    {
      label: 'Have the slowest one flogged for it',
      effects: [command(10), trust(-1), morale(-5)],
      resultText:
        'The next order takes four seconds. You had it done with a strap and not a whip, and thought that this would be noticed. It ' +
        'was. Somebody says that your grandparent used a strap.',
    },
  ],
};

const prisoner: EventDef = {
  ...once('rising'),
  id: 'h4.rising.prisoner',
  cast: {
    // One of the generated Golds: nobody the books have plans for, nor whoever shared a house with you for a year.
    prisoner: {
      color: ['gold'],
      tags: ['filler'],
      notTags: ['filler:rim-kin', 'housemate', 'h1-friend', 'a4-second', 'a4-rival', MATCH_TAG, HELD_TAG],
      age: [18, 45],
    },
  },

  title: 'Somebody you have danced with',
  text:
    'The patrol has brought in a Gold, with no boots on. It is {prisoner.name}. You have danced together, twice, at a thing for ' +
    'somebody’s birthday. "Oh, thank God," says {prisoner.firstName}. "Somebody one knows." The patrol look at {prisoner.firstName}, ' +
    'and then they look at you. {prisoner.firstName} has already sat down, and is asking if there might be some tea.',
  choices: [
    {
      label: 'Put {prisoner.firstName} with the other prisoners, and see that the boots come back',
      effects: [trust(1), morale(-3), opinion('prisoner', -15)],
      resultText:
        '"But I’ll be with the soldiers," says {prisoner.firstName}. The boots come back, though not the same boots. The patrol don’t ' +
        'say that you did right. They do leave you the end of the bread.',
    },
    {
      label: 'Trade {prisoner.firstName} back for forty Reds',
      effects: [force('fac_sons', 'reserve', 5), command(3), morale(-2), opinion('prisoner', 5)],
      resultText:
        'It is the going rate. You worked it out yourself. {prisoner.firstName} is flattered, and tells people about it afterwards. The ' +
        'forty walk in after dark, and nobody has told them what they cost.',
    },
    {
      label: 'Make the tea',
      effects: [
        morale(8),
        trust(-1),
        command(-4),
        opinion('prisoner', 20),
        remember('prisoner', 'spared', 'you gave them tea, and then a head start'),
      ],
      resultText:
        'It’s an hour of who has married whom. You had forgotten that you were funny. In the morning there is a flap loose at the ' +
        'back of the tent. Nobody asks you about it, which takes some doing, as there are nine of them not asking.',
    },
  ],
};

const homeTaken: EventDef = {
  ...once('rising', AGEA_FREE),
  id: 'h4.rising.home',
  weight: 2 * WEIGHT,
  title: 'Eleven families',
  text:
    'The Sons have Agea, and so they have your house. You go and see. There are eleven families in it. The dining table has been ' +
    'sawn into four, quite sensibly. A boy is minding the door, and asks you what you want. You say that you used to know somebody ' +
    'here. "They’ve gone," he says. Behind him in the hall there is a pale square on the wall, where the big picture was, and a ' +
    'child has drawn a horse in it.',
  choices: [
    {
      label: 'Ask if you can go up and get something',
      effects: [morale(8), command(-3)],
      resultText:
        'He comes with you, to see that it’s only the one thing. You can’t find it. You take the soap dish out of the ' +
        'nursery, so as to have taken something. "Is that all?" he says. He is sorry for you.',
    },
    {
      label: 'Have the house for your headquarters',
      effects: [command(8), trust(-1), morale(-4), at('loc_agea', 'resentment', 5)],
      resultText:
        'They are out by dark. They carry the table with them, in its four pieces. You sleep in your own bed, and it has been ' +
        'slept in, and it’s warm.',
    },
    {
      label: 'Say that the stove smokes unless one opens the pantry door',
      effects: [morale(3), trust(1)],
      resultText:
        '"We found that," he says. He thinks about it. "There’s a loose stair, too." You say that you know. You both stand and ' +
        'think about the stair.',
    },
  ],
};

const nurseCame: EventDef = {
  ...once('rising', {
    k: 'happened',
    type: 'story',
    who: 'npc_heir_nurse',
    tag: `${FAMILY_TAG_PREFIX}stripped`,
    within: 12,
  }),
  id: 'h4.rising.nurse',
  weight: 3 * WEIGHT,
  cast: { nurse: { ...NURSE, notTags: [HELD_TAG] } },
  title: 'Turned out',
  text:
    '{nurse.name} walks in along the wire at noon, with a carpet bag. They turned {nurse.firstName} out in the street, and nobody in ' +
    'Agea would let a room. "Forty-one years," says {nurse.firstName}, "and they went through my drawers." It took three weeks to ' +
    'get here. {nurse.firstName} looks round at your army, with its feet in rags. "Well," says {nurse.firstName}. "Who’s been seeing ' +
    'to all this?"',
  choices: [
    {
      label: 'Say that nobody has',
      effects: [morale(12), command(4), opinion('nurse', 10)],
      resultText:
        'By the evening there is a line of people waiting with their socks in their hands. {nurse.firstName} doesn’t let you to the ' +
        'front of it. You can hear being told, all down the row, about you and the ink.',
    },
    {
      label: 'Say that you are sorry',
      effects: [morale(5), opinion('nurse', -5)],
      resultText:
        '"What for?" says {nurse.firstName}. "I sent you." It’s the way it’s said that you mind. {nurse.firstName} opens the bag, and ' +
        'takes out everything there is in it, and it’s all yours.',
    },
    {
      label: 'Find a safe house, a long way back, and send {nurse.firstName} there',
      effects: [morale(-4), command(2), opinion('nurse', -20)],
      resultText:
        '"I’ve been sent somewhere already," says {nurse.firstName}, and does up the bag, and goes. The one with the cart says that ' +
        'they never turned round, and that it was seven miles.',
    },
  ],
};

const copies: EventDef = {
  // Whoever changed sides may have found the same page from the other side (h4.gold.signed_page).
  ...once('rising', not(flag(TURNED_FLAG))),
  id: 'h4.rising.copies',
  place: { pick: 'held' },
  title: 'In a fair hand',
  text:
    'They have broken into another tally office, and have sent for you, as one sends for a plumber. There are ledgers to the ' +
    'ceiling. Every house that kept a mine sent copies here. You are on the third shelf when you come to a small neat hand that ' +
    'puts a tail on its sevens. You are fifteen. You have written: "Lambda, less three. Ordinary." There is a star beside it.',
  choices: [
    {
      label: 'Tear out the page',
      effects: [morale(-5), command(2)],
      resultText:
        'It makes a good deal of noise. Nobody looks round. They all go on not looking round, for rather too long, and you put it ' +
        'in your pocket, where it stays.',
    },
    {
      label: 'Leave it, and show them how the columns work',
      effects: [trust(1), command(-4), morale(-2)],
      resultText:
        'By the third day there is a girl who can do it faster than you. "What’s the star for?" she says. You tell her. She ' +
        'doesn’t say anything. She licks her finger, and turns over.',
    },
    {
      label: 'Use what is in them to raise the levy',
      effects: [force('fac_sons', 'reserve', 7), command(4), at('place', 'resentment', 8), morale(-3)],
      resultText:
        'It has everybody’s age. Your sergeants go from door to door with the list, and know who is at home before they knock. ' +
        'People come along quite quietly. They are used to it.',
    },
  ],
};

/** Your sibling came over at beat 6, and has to be got used to. */
const besideYouNow: EventDef = {
  ...once('rising', flagIs(HEIR_SIBLING_FLAG, 'crossed')),
  id: 'h4.rising.crossed',
  weight: 6 * WEIGHT,
  cast: { sibling: { ...YOUNGER, tags: [...(YOUNGER.tags ?? []), CROSSED_TAG] } },
  title: 'The other end of the bench',
  text:
    '{sibling.name} eats with you now. They cut up their turnip small, and use a fork, and there is a yard of empty bench on ' +
    'either side. Nobody has said anything. Last night somebody put a boot in {sibling.firstName}’s soup. "I ate round it," says ' +
    '{sibling.firstName}. "Was that right?" They would like to be given some work. They have written you a list of what they can ' +
    'do, and it’s all dancing, and arrears.',
  choices: [
    {
      label: 'Put {sibling.firstName} on the arrears',
      effects: [command(5), morale(-2), opinion('sibling', 4)],
      resultText:
        'They have your stores in order inside a week. It’s beautiful. People come to the hatch, and say what they want, and it is ' +
        'written down. "It’s just like at home," says {sibling.firstName}, happily, and then hears it.',
    },
    {
      label: 'Let them find their own work',
      effects: [morale(5), command(-3), opinion('sibling', -3)],
      resultText:
        'It takes nine days. You come on them behind the cook tent, peeling, next to the one who did the boot. They aren’t talking. ' +
        '{sibling.firstName} takes it off in one long strip, the way it’s done at home, and is being watched, and is copied.',
    },
  ],
};

const theOtherBoot: EventDef = {
  ...once('rising', flagIs(HEIR_SIBLING_FLAG, 'killed')),
  id: 'h4.rising.other_boot',
  weight: 6 * WEIGHT,
  title: 'The other boot',
  text:
    'They bring you what was in the tent. It’s the custom, and it is meant kindly. There is a camp bed, and a good lamp, and a map ' +
    'with your own position marked on it, quite wrongly. And there is the other boot. Everybody has been very decent since. ' +
    'Somebody has given you their gloves. They move up for you now, on the bench. You have waited most of a year for that.',
  choices: [
    {
      label: 'Have the boot buried with the other one',
      effects: [morale(-4), command(4)],
      resultText:
        'It means opening the ground again. Two Reds do it, without a word, in the rain. One of them asks which foot. You find that ' +
        'you know. You taught them to lace it.',
    },
    {
      label: 'Say that there has been some mistake, and send it all away',
      effects: [morale(-5), trust(1)],
      resultText:
        'The lamp goes to the surgeons. The bed goes to somebody with a bad back. Nobody can use one boot. It goes about the camp for ' +
        'weeks, and turns up in odd places, with its laces done.',
    },
  ],
};

// ---------------------------------------------------------------------------------------------------------------
// With the Golds

const longerLists: EventDef = {
  ...once('gold'),
  id: 'h4.gold.longer_lists',
  weight: 2 * WEIGHT,
  cast: { parent: AT_HOME },
  title: 'A bad year for them',
  text:
    'You have four days’ leave. {parent.name} is in the study, with the lamp lit at noon. The hanging lists come weekly now, and run ' +
    'over the page. {parent.firstName} still reads every name twice. It takes until three in the morning, and {parent.firstName} has ' +
    'got quite thin. "I could sign them without," says {parent.firstName}. "People do. I went to dinner with one." There is a ' +
    'second pen in the tray, cleaned, on your side.',
  choices: [
    {
      label: 'Sit down, and read them out, so that it goes faster',
      effects: [opinion('parent', 10), exposure(-6), morale(-10)],
      resultText:
        'You read and they sign. You are done by midnight. "That was a great help," says {parent.firstName}, and sleeps, for once, ' +
        'right through. You hear the clock do every hour of it.',
    },
    {
      label: 'Ask {parent.firstName} to stop',
      effects: [
        roll(
          'bearing',
          13,
          [
            [morale(8), opinion('parent', -5), at('loc_lykos', 'oppression', -4), at('loc_lykos', 'resentment', -4)],
            '{parent.firstName} doesn’t answer. But the next week’s list goes back with a note: the names have been smudged, and ' +
              'would they kindly send a fair copy. It takes them nine days. {parent.firstName} is rather struck by it.',
          ],
          [
            [morale(-4), opinion('parent', -10)],
            '"And who do you suppose would do it then?" says {parent.firstName}. "Somebody who doesn’t read them." It’s perfectly true. ' +
              'You have never once known what to say to it.',
          ],
        ),
      ],
    },
    {
      label: 'Take a page away in your sleeve',
      tags: TREASON,
      effects: [
        roll(
          'cunning',
          12,
          [
            [exposure(4), trust(1), morale(6)],
            'Thirty-one names. Nobody can hang a page that isn’t there. In the morning {parent.firstName} counts the sheets, and counts ' +
              'them again, and squares them off, and says that it looks like rain.',
          ],
          [
            [exposure(10), morale(-6)],
            'A clerk counts them, now, at the other end. The page is asked for by name. {parent.firstName} writes it out again from ' +
              'memory, all thirty-one, and doesn’t look at you while they do it.',
          ],
        ),
      ],
    },
  ],
};

const besideYou: EventDef = {
  ...again('gold'),
  id: 'h4.gold.beside_you',
  weight: WEIGHT,
  cast: { sibling: SIBLING_FREE },
  title: 'A company of their own',
  text:
    '{sibling.name} has the company next to yours, and comes over in the evenings to ask you things. Tonight it’s a letter to a ' +
    'Gray’s mother. {sibling.firstName} has done four of them this week, and would like to know if there is a form. "I’ve put that ' +
    'he was cheerful," says {sibling.firstName}. "I don’t know if he was cheerful. He was just a Gray." The candle is nearly done. ' +
    '{sibling.firstName} has ink on their chin.',
  variants: [
    {
      text:
        'It is {sibling.name}’s turn to question the prisoners, and {sibling.firstName} has come to you instead. They have a list of ' +
        'things to ask. The first is where the others are. The second is what they were promised. "I asked one that," says ' +
        '{sibling.firstName}. "He said, a window." {sibling.firstName} sits on your bed, and picks at the blanket. "What would they ' +
        'want with a window?"',
    },
  ],
  choices: [
    {
      label: 'Tell {sibling.firstName} how it is usually done',
      effects: [doubt(-1), command(4), morale(-6), opinion('sibling', 5)],
      resultText:
        'There’s a way to do it, and you know it. {sibling.firstName} writes it down. After that they don’t come over quite so often. ' +
        'They have no need to.',
    },
    {
      label: 'Ask what {sibling.firstName} thinks',
      effects: [doubt(1), morale(5), command(-3)],
      resultText:
        '"I don’t think I ought to," says {sibling.firstName}, "or not till it’s finished." But they stay until the candle goes, and ' +
        'then go on sitting there in the dark, breathing.',
    },
    {
      label: 'Send {sibling.firstName} to bed, and do it yourself',
      effects: [opinion('sibling', 3), health(-4), morale(-2)],
      resultText:
        'You have it done by two. In the morning {sibling.firstName} has cleaned your boots. Neither of you knows how to do boots.',
    },
  ],
};

const atDinner: EventDef = {
  ...once('gold', not(flagIs(MATCH_FLAG, 'refused'))),
  id: 'h4.gold.match',
  weight: 2 * WEIGHT,
  cast: { match: { color: ['gold'], tags: [MATCH_TAG], notTags: [HELD_TAG, 'carved'] } },
  title: 'Curtains',
  text:
    '{match.name} has driven out to the lines, in a hat, with some samples of cloth. You are to have a house together, after the ' +
    'war, and it will want curtains. {match.firstName} lays the squares along your camp bed. "I know," says {match.firstName}. ' +
    '"But if one doesn’t do the curtains, one starts to listen." There are guns, some way off. {match.firstName} has a green in ' +
    'each hand.',
  variants: [
    {
      when: [flagIs(MATCH_FLAG, 'married')],
      text:
        '{match.name}, whom you married, has driven out to the lines, in a hat, with some samples of cloth. The house wants curtains. ' +
        'You have slept in it nine times. {match.firstName} lays the squares along your camp bed. "I know," says {match.firstName}. ' +
        '"But if one doesn’t do the curtains, one starts to listen." There are guns, some way off. {match.firstName} has a green in ' +
        'each hand.',
    },
  ],
  choices: [
    {
      label: 'Choose the darker one',
      effects: [opinion('match', 8), exposure(-4), morale(-3)],
      resultText:
        '"I thought so too," says {match.firstName}, and is really pleased. You talk about rails. It’s the nicest afternoon you have ' +
        'had all year, and you would rather not think why.',
    },
    {
      label: 'Say what it is that one hears',
      effects: [
        opinion('match', -4),
        morale(7),
        remember('match', 'witnessed', 'you told them what the guns were for'),
      ],
      resultText:
        'It takes about as long as a cup of tea. {match.firstName} folds up the squares, light to dark. "I had an idea that it was ' +
        'something like that," says {match.firstName}. "You might have let me have the curtains."',
    },
    {
      label: 'Ask {match.firstName} to carry a letter home, and not to read it',
      requires: [GUILTY],
      tags: TREASON,
      effects: [
        roll(
          'cunning',
          11,
          [
            [exposure(4), trust(1), opinion('match', 5)],
            'It goes through three posts in the lining of a hat. "I didn’t read it," {match.firstName} writes, a week later. "I should ' +
              'like you to know that I noticed that I could have."',
          ],
          [
            [exposure(10), opinion('match', -15)],
            'It comes back by the same car, and has been opened, and stuck down again with stamp paper. "Your handwriting is so clear," ' +
              '{match.firstName} has put on the back. Nothing else. You don’t know who else has thought so.',
          ],
        ),
      ],
    },
  ],
};

const servantsGo: EventDef = {
  ...once('gold', nurseAtHome),
  id: 'h4.gold.servants_go',
  weight: 1.5 * WEIGHT,
  cast: { nurse: NURSE_HOME },
  title: 'The keys, with labels',
  text:
    'The servants have left your house at Agea. They went in the night, and they left it clean. There are the keys on the hall ' +
    'table, all labelled, and a note saying what is in the larder and what ought to be eaten first. Only {nurse.name} has stayed. ' +
    '"They asked me along," says {nurse.firstName}. "I said, who’d do the fires." The Board has sent a form, for the names. It would ' +
    'like them by tonight.',
  choices: [
    {
      label: 'Fill in the form',
      effects: [exposure(-10), morale(-14), opinion('nurse', -20), command(3)],
      resultText:
        'It asks for distinguishing marks. You find that you know them all: the burn, the thumb, the way that one of them hums. ' +
        '{nurse.firstName} brings you your tea at four, as usual, and it’s cold.',
    },
    {
      label: 'Put down that you gave them all notice',
      tags: CONSCIENCE,
      effects: [exposure(6), morale(6), opinion('nurse', 10)],
      resultText:
        'You date it last week. You put that they were lazy. "Lazy," says {nurse.firstName}, reading it upside down. "She’ll never ' +
        'get a place again, with that." You hadn’t thought of it. You have already blotted it.',
    },
    {
      label: 'Say that you don’t know what they were called',
      effects: [exposure(-2), morale(-9), opinion('nurse', -8)],
      resultText:
        'It is entirely believed. Hardly anybody does. {nurse.firstName} has been listening from the stairs, and goes back up them, ' +
        'one at a time.',
    },
  ],
};

const signedPage: EventDef = {
  ...once('gold'),
  id: 'h4.gold.signed_page',
  place: { pick: 'threatened' },
  title: 'Fair copies',
  text:
    'The Sons got into the tally office at {place} before you got them out again. They have been through the quota books. They ' +
    'haven’t burned any. All down the margins somebody has written, in pencil, not at all well, what each person was called. On ' +
    'one page the hand is yours. You did it when you were fifteen, and there is a star. Next to "less three" it says: Dov. Mina. ' +
    'Mina’s boy.',
  choices: [
    {
      label: 'Rub out the pencil',
      effects: [exposure(-6), morale(-12), at('place', 'resentment', 5)],
      resultText:
        'It comes off quite easily. It leaves a sort of shine. If you tilt the page you can still see where it was, and you do tilt ' +
        'it, once or twice.',
    },
    {
      label: 'Put the book back on the shelf as it is',
      tags: CONSCIENCE,
      effects: [exposure(5), morale(4)],
      resultText:
        'An inspector will find it, in time, and there will be a note about standards. You put it at the end, where it sticks out a ' +
        'little.',
    },
    {
      label: 'Ink the names in',
      tags: TREASON,
      effects: [exposure(12), morale(10), trust(1)],
      resultText:
        'It takes you all night. You use the good pen. Now it is a proper entry, in a fair hand, and nobody can alter it without a ' +
        'form. You can’t find out what Mina’s boy was called. You leave a space.',
    },
  ],
};

const frontAtAgea: EventDef = {
  ...once('gold', { k: 'happened', type: 'battle', at: 'loc_agea', within: 3 }, not(AGEA_FREE)),
  id: 'h4.gold.front_at_agea',
  weight: 4 * WEIGHT,
  cast: { parent: AT_HOME },
  title: 'The house with the good view',
  text:
    'The fighting has got to Agea, and your house has the best view of it. There is a gun in the nursery. {parent.name} has asked ' +
    'the crew to wipe their feet, and is going on with the quarter’s figures in the study, with a tin bath over the desk to keep the ' +
    'plaster off. "I shan’t be long," says {parent.firstName}. "It’s only the last column." The windows go. {parent.firstName} ' +
    'moves the ink.',
  choices: [
    {
      label: 'Hold the house',
      effects: [
        roll(
          'might',
          12,
          [
            [command(8), health(-6), opinion('parent', 8)],
            'You hold it for two days, a floor at a time. Afterwards there isn’t a stair to speak of. {parent.firstName} is handed down ' +
              'through a window with the ledger, and says to the Gray who catches them that it balances.',
          ],
          [
            [health(-18), command(-4), opinion('parent', 5)],
            'They have to dig for you both. {parent.firstName} is under the bath, quite unhurt, and holding your ankle. They have been ' +
              'holding it for some time, it seems, in case it was you.',
          ],
        ),
      ],
    },
    {
      label: 'Carry {parent.firstName} out over your shoulder, ledger and all',
      effects: [opinion('parent', -5), command(-6), morale(6)],
      resultText:
        '{parent.firstName} weighs nothing. They tell you what they think of it the whole way down the hill, in full sentences. Behind ' +
        'you the roof comes down on the last column.',
    },
    {
      label: 'Finish the column with {parent.firstName}',
      effects: [opinion('parent', 14), morale(-6), command(-3)],
      resultText:
        'It’s quicker with two. You add and they check. It comes out, and {parent.firstName} rules the line, and it is quite ' +
        'straight. Then you both look up, and there is a good deal more sky than there was.',
    },
  ],
};

// ---------------------------------------------------------------------------------------------------------------
// With the Golds, and nothing to hide

const thanks: EventDef = {
  ...once('gold', ...LOYAL),
  id: 'h4.loyal.thanks',
  weight: LOYAL_WEIGHT,
  title: 'With warm thanks',
  text:
    'There is a letter for you from the ArchGovernor’s office, with a real signature. It thanks you for your loyalty. "At a time when ' +
    'so many have proved unsound," it says, "it is a comfort to know that there are some whom one need never ask." You read it ' +
    'through again. You try to remember if anybody ever did ask. On the back there is the number of a clerk to whom one may ' +
    'apply for a frame.',
  choices: [
    {
      label: 'Apply for the frame',
      effects: [command(6), morale(-5)],
      resultText:
        'It’s a very good frame. You hang it over the desk. It is just at the height of your eyes when you look up from something, and ' +
        'so you look up less.',
    },
    {
      label: 'Write back, and ask who has proved unsound',
      effects: [morale(-7), exposure(-6), command(2)],
      resultText:
        'They send you a list, by return. It’s thorough. You had supper with one of them on Tuesday, and lent them your gloves. It ' +
        'doesn’t say what has been done about it. It’s in the past tense.',
    },
    {
      label: 'Use it to light the stove',
      effects: [morale(6), command(-3)],
      resultText:
        'It’s a cold morning, and it is only a letter. Your orderly has seen the seal. He gives you a wide sort of look, and after ' +
        'that he knocks.',
    },
  ],
};

const recruits: EventDef = {
  ...again('gold', ...LOYAL),
  id: 'h4.loyal.recruits',
  weight: LOYAL_WEIGHT,
  title: 'Any questions',
  text:
    'You are giving the talk to the new Grays. It’s the usual one: order, and sacrifice, and what would become of everyone ' +
    'without them. You believe it. You have thought about it more than most people, and you do. Then you ask if there are any ' +
    'questions, and there is one. "The Reds," says a boy at the back. "Do they know that it’s for us they dig?"',
  variants: [
    {
      text:
        'They have you talking to the new Grays again, because you do it so well. You tell them that a wall is a wall because every ' +
        'brick stays where it was put. They write it down. A girl in the second row has her hand up. "What do we tell them it’s ' +
        'for?" she says. "If they ask us. The ones we’re walling up." She isn’t being clever. She has a new notebook, and wants to ' +
        'get it right.',
    },
  ],
  choices: [
    {
      label: 'Give the answer in the handbook',
      effects: [command(5), morale(-4)],
      resultText:
        'You know the page. It’s a good answer, and you give it well. You see it go down in thirty notebooks. It looks shorter than ' +
        'you remember.',
    },
    {
      label: 'Give your own',
      effects: [
        roll(
          'lore',
          11,
          [
            [morale(6), command(3)],
            'You say that it’s hard, and that it’s a debt, and that one ought to feel it. They’re very quiet. It is the best thing you ' +
              'have ever said on the subject. You go out and are sick behind a wagon, and put it down to the soup.',
          ],
          [
            [morale(-6), command(-4)],
            'You begin well. About half way along you hear yourself say "all the same". There is no way back from it that you can see, ' +
              'and thirty people watch you look for one.',
          ],
        ),
      ],
    },
    {
      label: 'Have that one moved to the kitchens',
      effects: [command(4), exposure(-4), morale(-8)],
      resultText:
        'It is no hardship. It’s warm there. There aren’t any more questions, that week or the next, and you notice how soon you have ' +
        'stopped leaving a gap for them.',
    },
  ],
};

const whyNot: EventDef = {
  ...once('gold', ...LOYAL),
  id: 'h4.loyal.why_not',
  weight: LOYAL_WEIGHT,
  cast: { prisoner: PLAIN_RED },
  title: 'A civil question',
  text:
    '{prisoner.name} is to be shot at six, for carrying messages, and has asked if you would come. It isn’t to beg. "They told us ' +
    'about you," says {prisoner.firstName}. "Your lot kept our books. They said you’d been down there, and seen it all, and gone home, and ' +
    'never been unkind. I wanted to ask you. I’m not being funny." {prisoner.firstName} has saved you half of the bench. "What did ' +
    'you think it was?"',
  choices: [
    {
      label: 'Answer honestly',
      effects: [morale(-8), opinion('prisoner', 10), exposure(-2)],
      resultText:
        'You thought that it was sad, and necessary. {prisoner.firstName} turns this over. "Necessary," says {prisoner.firstName}. "I ' +
        'never got told that. They said it was for our children." It’s ten to six. You sit there for the rest of it, not saying much.',
    },
    {
      label: 'Have it put off until it can be looked into',
      effects: [morale(4), command(-5), at('here', 'resentment', -3)],
      resultText:
        'It is looked into. It takes them a week, and it’s quite true about the messages. You are told the new time in case you should ' +
        'want to come. You have never known anybody look at you as {prisoner.firstName} did on the Thursday, hoping.',
    },
    {
      label: 'Say that it isn’t your department',
      effects: [
        morale(-10),
        command(3),
        { k: 'kill', role: 'prisoner', cause: 'was shot at six in the morning for carrying messages' },
      ],
      resultText:
        '"No," says {prisoner.firstName}. "That’s what I thought it’d be." At six you are shaving. You hear it, and wait for your hand ' +
        'to shake, and it doesn’t, and you do the other side.',
    },
  ],
};

const byWeight: EventDef = {
  ...once('gold', ...LOYAL),
  id: 'h4.loyal.by_weight',
  weight: LOYAL_WEIGHT,
  title: 'By weight',
  text:
    'They would like your opinion, as an expert. There isn’t the bread for the lowColors, with the war, and so it is to go by weight. ' +
    'A heavy worker gets a whole loaf, a light one gets half. It’s very fair. There’s a table. It is only when you have checked it ' +
    'that you see what it does. The ones who get less will weigh less, and then get less. It comes out at nothing in the ninth ' +
    'week. Nobody has noticed. It’s beautifully drawn.',
  choices: [
    {
      label: 'Point it out',
      effects: [morale(3), command(-3), at('here', 'unrest', -4)],
      resultText:
        '"Good heavens," they say, "so it does," and are grateful. They stop it at the eighth week. You are thanked in the minutes. ' +
        'You had thought that they would start again from the beginning.',
    },
    {
      label: 'Move a decimal, and say nothing',
      tags: CONSCIENCE,
      effects: [exposure(6), morale(9), at('here', 'resentment', -5)],
      resultText:
        'It’s the first time that you have ever altered a figure. It’s so easy. Everybody gets three ounces that they aren’t down for. ' +
        'You lie awake, waiting to feel like a criminal. What you feel is rather hungry.',
    },
    {
      label: 'Pass it as it is',
      effects: [command(5), exposure(-3), morale(-12), at('here', 'resentment', 10)],
      resultText:
        'The sum is correct. That was what they had asked you. In the ninth week they write to say that the figures have come out ' +
        'exactly as shown, and that they do wish everybody were so careful.',
    },
  ],
};

export const heirAct4Ambient: readonly EventDef[] = [
  rope,
  twice,
  prisoner,
  homeTaken,
  nurseCame,
  copies,
  besideYouNow,
  theOtherBoot,
  longerLists,
  besideYou,
  atDinner,
  servantsGo,
  signedPage,
  frontAtAgea,
  thanks,
  recruits,
  whyNot,
  byWeight,
];
