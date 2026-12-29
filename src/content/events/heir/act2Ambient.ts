import type { CastRole, Condition, EventDef } from '../../../sim/events/dsl';
import { flag, gone, health, morale, notFlag, optional, set } from '../act1/spine';
import {
  GUILTY,
  NURSE,
  NURSE_GONE,
  PARENT,
  SONS_FLAG,
  YOUNGER,
  any,
  apartFromSons,
  debt,
  doubt,
  exposure,
  flagIs,
  nurseAtHome,
  opinion,
  owesAtLeast,
  remember,
  rep,
  treason,
  withSons,
} from './shared';

// The heir's own ambient cards for Act 2 (docs/GOLD_STORY.md): letters from home (`h2.home.*`), the class and what it
// knows about your family's money (`h2.class.*`), the valley (`h2.valley.*`), and the Sons (`h2.sons.*`), with orders for
// an heir who is with them and one more asking for an heir who isn't. All but the Sons' orders are for a loyal heir too.
// They weigh more than the shared pool, so that a game has a few of them.

const OWN_WEIGHT = 28;
const card = { act: 2, kind: 'ambient', weight: OWN_WEIGHT } as const;
const AT_INSTITUTE: Condition = flag('a2.beat1');
const SORTED: Condition = flag('a2.house');
const stat = (name: 'might' | 'cunning' | 'bearing' | 'lore', d: number) => ({ k: 'stat', stat: name, d }) as const;
/** A generated classmate, living; the books' people have their own ways of being rude about money. */
const CLASSMATE: CastRole = { color: ['gold'], tags: ['542nd-class', 'filler'], notTags: ['a2-friend'] };

// ---- Letters from home ----

const parentWrites: EventDef = {
  ...card,
  id: 'h2.home.parent',
  cooldown: 5,
  cast: { parent: PARENT },
  conditions: [AT_INSTITUTE],
  title: 'On the back',
  text:
    '{parent.firstName} writes on the back of old quota sheets, because it’s a pity to waste them. The pear tree has canker. ' +
    'The morning room has been shut up, to save the heat. They have had your school prize framed. The spring fees are "in ' +
    'hand". You turn it over, to see if there’s any more, and on the other side it’s Lykos, the winter before last. Ordinary ' +
    'losses, twenty.',
  variants: [
    {
      text:
        'There’s a parcel from {parent.firstName}. It has a cake in it, and three pairs of socks, and a letter to say that ' +
        'everyone is well and that the big carpet has gone to be cleaned. You’ve never known it cleaned. The parcel is packed ' +
        'round with crumpled paper, to save the cake, and you smooth it out on your knee, since you can’t help it. It’s last ' +
        'quarter’s. They’ve stopped asking you to check them.',
    },
    {
      when: [flagIs('h1.parent', 'quarrel')],
      text:
        '"You asked me on the steps if I read the names," {parent.firstName} writes. "I enclose some." It comes to thirty ' +
        'sheets. They’re copied out by hand, every one since they were given the book, with the dates, very neat. Here and ' +
        'there is a word in the margin. *Tall. Sang. Had been ill.* "I thought that you might like to check it," says the ' +
        'letter. "I hope you are wearing the socks."',
    },
  ],
  choices: [
    {
      label: 'Write that you are warm, and eating',
      effects: [opinion('parent', 6), exposure(-6), morale(-2)],
      resultText:
        'You do it on the back of the same sheet, so that it goes home with Lykos on the other side. It crosses with another ' +
        'cake.',
    },
    {
      label: 'Ask what has been sold',
      effects: [opinion('parent', -4), morale(-4), stat('lore', 1)],
      resultText:
        'You get a list, by return, with the prices. It’s a relief to both of you. Your bed fetched less than ' +
        'the coal scuttle.',
    },
    {
      label: 'Send them the money for your winter boots',
      effects: [debt(-1), health(-9), opinion('parent', 3), morale(4)],
      resultText:
        'You tie the old ones up with cord. {parent.firstName} writes back that it was a welcome surprise, and that they’ve ' +
        'spent it on having some boots sent to you. They don’t arrive.',
    },
  ],
};

/** The sibling, a year behind, has got as far as the last page of the handbook. */
const lastPage: EventDef = {
  ...card,
  id: 'h2.home.last_page',
  unique: true,
  weight: OWN_WEIGHT * 2,
  cast: { sibling: YOUNGER },
  conditions: [AT_INSTITUTE],
  title: 'Introduced to one other',
  text:
    'At home, {sibling.firstName} is top in fencing, and has got to the last page of the handbook. "It says that on the first night ' +
    'one is *introduced to one other*," they write. "It doesn’t say what for. When I ask people they go pink. Do I need to ' +
    'bring something?" They’ve drawn the black car in the margin, with themselves in it, waving. All letters are read before ' +
    'they go out. The reader is a Copper with a very fine brush and a pot of ink.',
  variants: [
    {
      when: [{ k: 'flag', flag: 'h1.sibling_doubt', op: '>=', v: 2 }],
      text:
        'At home, {sibling.firstName} has got to the last page of the handbook. "It says that on the first night one is *introduced to ' +
        'one other*," they write. "I’ve counted. There are always twice as many cars going up as there are names on the list at ' +
        'the end. I’ve checked back forty years, and it is always twice. I expect there’s a reason." There’s a hole in the ' +
        'paper where the full stop went through. The letters are all read before they go out, by a Copper with a brush and a ' +
        'pot of ink.',
    },
  ],
  choices: [
    {
      label: 'Tell them, and let the Copper black it out',
      effects: [
        doubt(1),
        opinion('sibling', -3),
        rep('fac_augustus', -4),
        morale(4),
        remember('sibling', 'witnessed', 'you wrote them a page that came out black from top to bottom'),
      ],
      resultText:
        'It goes out as one black page with your love at the bottom. {sibling.firstName} is quick. They send back a page of ' +
        'their own, quite empty, with a blot in the middle, where a pen had been held for a long time.',
    },
    {
      label: 'Tell them not to go to any more birthday parties',
      effects: [doubt(1), opinion('sibling', -8), morale(-3)],
      resultText:
        'The Copper reads that twice, and lets it by. "I’ve been to four this month," writes {sibling.firstName}. "They’ve been ' +
        'lovely. Are you jealous?"',
    },
    {
      label: 'Tell them to keep up the fencing',
      effects: [opinion('sibling', 6), doubt(-1), stat('might', 1), exposure(-8), morale(-8)],
      resultText:
        'They’re so pleased that they write you six sides. There’s one friend in particular whom they practise with. You learn ' +
        'the friend’s name, and what the friend likes to eat, and that the friend is left-handed.',
    },
  ],
};

const nurseWrites: EventDef = {
  ...card,
  id: 'h2.home.capitals',
  unique: true,
  cast: { nurse: NURSE },
  conditions: [AT_INSTITUTE, nurseAtHome],
  title: 'By the word',
  text:
    '{nurse.firstName} can’t hold a pen any longer, so this is written by the fruit seller, in capitals, who charges by the ' +
    'word. COATS IN CAMPHOR. MOUSE IN PIANO. PIANO SOLD. Then there’s something that has been paid for, and crossed out ' +
    'again, and you can still read it if you hold it up. DID THEY MAKE YOU DO IT. And at the bottom, where there was a bit of ' +
    'room left over: FEEDING YOU?',
  choices: [
    {
      label: 'Answer all of it',
      effects: [
        opinion('nurse', 8),
        morale(-7),
        remember('nurse', 'witnessed', 'you wrote back that they had made you do it'),
      ],
      resultText:
        'It takes you three words, and one of them is yes. It’s some time before there’s another letter. NEW HEM IN BLUE COAT, ' +
        'it says. NOTHING IN IT. JUST THE HEM.',
    },
    {
      label: 'Answer the last part',
      effects: [morale(3), opinion('nurse', -2)],
      resultText:
        'You say there’s a good deal of soup. You can hear them listening to it being read, with the iron in one hand, and not ' +
        'saying anything, and turning the iron over.',
    },
    {
      label: 'Send back the money for the words',
      effects: [
        debt(1),
        opinion('nurse', 12),
        morale(4),
        remember('nurse', 'owed', 'you sent the money for a longer letter'),
      ],
      resultText:
        'The next one is nine pages, all about the mouse. You borrowed to do it. It is easily the best thing that your house has ' +
        'gone into debt for.',
    },
  ],
};

/** The nurse is gone, by your doing or the world's. */
const collars: EventDef = {
  ...card,
  id: 'h2.home.collars',
  unique: true,
  cast: { nurse: optional(NURSE) },
  conditions: [AT_INSTITUTE, any(flag(NURSE_GONE), gone('nurse'))],
  title: 'Shirts',
  text:
    'Your shirts have come from home. Somebody has turned the collars, and it’s somebody who hasn’t done it before. The ' +
    'stitches are the size of teeth. There isn’t a note, but then there never was one. You had only to look at the sewing, and ' +
    'you’d know if it had been a good week, and whether you were forgiven. You go over all six of them by the window, inside ' +
    'and out.',
  choices: [
    {
      label: 'Unpick them, and do them again yourself',
      effects: [morale(4), stat('lore', 1), health(-3)],
      resultText:
        'You were taught it once, on a wet day, to keep you quiet. It comes back into your fingers and not your head. The first ' +
        'one is bad. The sixth could be anybody’s.',
    },
    {
      label: 'Wear them as they are',
      effects: [exposure(-6), morale(-4), stat('bearing', 1)],
      resultText:
        'They rub. After a week there’s a line round your neck, which people take for a fashion, and two of them come down with ' +
        'the same one.',
    },
    {
      label: 'Write to the Board, and ask after a number',
      effects: [rep('fac_augustus', -4), morale(-3), debt(1)],
      resultText:
        'You get a printed card. *Your enquiry has been received.* There is a charge for it. You keep the card. It’s got a thumb ' +
        'mark on it, in soap.',
    },
  ],
};

/** The people whose child you met in the white room. */
const blackEdge: EventDef = {
  ...card,
  id: 'h2.class.black_edge',
  unique: true,
  weight: OWN_WEIGHT * 2,
  conditions: [AT_INSTITUTE],
  title: 'A line by hand',
  text:
    'There’s a card for you with a black edge. Everybody gets one, about now. It’s from the people whose child you met in the ' +
    'white room, and it says in silver print that they bear you no ill will, and wish you every success in the year. Beneath ' +
    'is a space, where it’s usual to put a line by hand. Mostly it’s only the initials. This one says, *Was it quick?*',
  variants: [
    {
      when: [flag('h2.friend')],
      text:
        'There’s a card for you with a black edge. Everybody gets one. The silver print says that they bear you no ill will. You ' +
        'know the writing on the envelope: it used to do the party invitations, and always put a small horse after your name. ' +
        'There’s a space at the bottom, where it’s usual to add a line by hand. There’s no horse. It says, *Was it quick?*',
    },
    {
      when: [flagIs('h2.passage', 'refused')],
      text:
        'There’s a card for you with a black edge. Everybody gets one, about now. It says in silver print that they bear you no ' +
        'ill will. Beneath that is a space, where it’s usual to put a line by hand. Most people only put their initials. *We ' +
        'heard that it was two days*, this one says. *We’d like to know what you talked about.* The pen has gone over the ' +
        'question mark twice.',
    },
  ],
  choices: [
    {
      label: 'Write what they would like to hear',
      effects: [exposure(-8), morale(-4), stat('bearing', 1)],
      resultText:
        'It goes very easily on to the page. They write again, at once, to thank you. They’ve enclosed a photograph, with a pony ' +
        'in it, as they thought that you might not have one.',
    },
    {
      label: 'Write what happened',
      effects: [morale(5), rep('fac_augustus', -5)],
      resultText:
        'It’s a page and a half. You read it over, and send it before you can improve it. Nothing comes back. In the summer a ' +
        'lord whom you’ve never met cuts you dead on the stairs, and somebody in black, behind, puts out a hand, and touches ' +
        'your sleeve.',
    },
    {
      label: 'Send the printed answer',
      effects: [exposure(-10), morale(-6), rep('fac_augustus', 3)],
      resultText:
        'There’s a stack of them in the hall, with an envelope to match. It says that the regret is mutual and the honour yours. ' +
        'You put your initials. You notice that you have put the line under them, with the curl.',
    },
  ],
};

// ---- The class, and the money ----

const tureen: EventDef = {
  ...card,
  id: 'h2.class.tureen',
  unique: true,
  cast: { host: CLASSMATE },
  conditions: [AT_INSTITUTE],
  title: 'The lid',
  text:
    'The people of {host.name} have sent them some things for the table, and a few of you are asked to eat off it. The soup ' +
    'comes in a silver tureen, with a pear tree on the lid. It is your lid. You know the dent. "Isn’t it nice?" says ' +
    '{host.firstName}, seeing you look. "We got it in a sale. Some little house. I never can remember whose crest that is." ' +
    'Everyone else at the table can.',
  choices: [
    {
      label: 'Say that it’s very nice',
      effects: [exposure(-5), morale(-5), opinion('host', 6)],
      resultText: 'You have some soup out of it. It tastes just the same. You’d somehow thought that it would not.',
    },
    {
      label: 'Tell them how it got the dent',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 11,
          pass: [morale(8), opinion('host', 12)],
          fail: [morale(-6), opinion('host', -8)],
          passText:
            'It was your great-uncle’s head. You do both the voices. By the end people are crying, and {host.firstName} has gone ' +
            'scarlet, and is trying to make you take it home. You say that you couldn’t. You say that you’ve nowhere to put the ' +
            'soup.',
          failText:
            'You get as far as your great-uncle, and it stops being funny. {host.firstName} says how awful, and has it taken away, ' +
            'and you eat the rest of the dinner off the plain china, with everyone being careful.',
        },
      ],
    },
    {
      label: 'Put your crest pin on the table, and ask for the lid',
      requires: [flagIs('h2.kept', 'crest')],
      effects: [morale(4), opinion('host', 3)],
      resultText:
        'It’s a fair swap, by weight. {host.firstName} is charmed. You carry the lid up to bed, and it’s no use whatever without ' +
        'the other half, and you sleep with it under your arm.',
    },
  ],
};

const pudding: EventDef = {
  ...card,
  id: 'h2.class.pudding',
  unique: true,
  cast: { lender: { ...CLASSMATE, notTags: ['a2-friend', 'h1-friend'] } },
  conditions: [SORTED, owesAtLeast(1)],
  title: 'With the cream',
  text:
    '{lender.name} waits for the pudding. Then a folded paper is passed up the table towards you, from hand to hand, with the ' +
    'cream. Everybody who passes it has a look first. It’s a note of your parent’s, and it’s due today. "I hate to bring it ' +
    'up," says {lender.firstName}, from the far end. "Only my people say that one ought to get into the habit."',
  choices: [
    {
      label: 'Offer to fight for it',
      effects: [
        {
          k: 'roll',
          stat: 'might',
          dc: 11,
          pass: [debt(-1), morale(7), opinion('lender', -8)],
          fail: [health(-18), debt(1), opinion('lender', 4)],
          passText:
            'In the yard, by torches, with your napkin still tucked in. {lender.firstName} tears the note in half very ' +
            'handsomely, and you are back in time for the cheese.',
          failText:
            'In the yard, by torches. You’re helped in again, and somebody has kept your pudding warm. {lender.firstName} adds the ' +
            'doctor to the note, and initials it.',
        },
      ],
    },
    {
      label: 'Cross out your parent’s name, and sign it yourself',
      effects: [exposure(-5), morale(-2), stat('bearing', 1), rep('fac_augustus', 2)],
      resultText:
        'There’s just room. It looks quite well. {lender.firstName} blows on the ink, and it goes back down the table with the ' +
        'cream, and everybody has another look. That’s one that they won’t have to pay at home. You don’t tell them that. You ' +
        'say it must have been lost in the post.',
    },
    {
      label: 'Read it aloud, and ask who else has had one',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 12,
          pass: [morale(8), opinion('lender', -12)],
          fail: [morale(-7), debt(1)],
          passText:
            'You read it slowly, down to the printer’s name. There’s a cough. Then a hand goes up, and there’s another. It comes to ' +
            'seven. {lender.firstName} says that it was only meant for a joke, and nobody will pass them the cream.',
          failText:
            'You read it aloud, and ask, and nobody says anything. They all have. You can see it. They look into their plates like ' +
            'people in a lift.',
        },
      ],
    },
  ],
};

const herons: EventDef = {
  ...card,
  id: 'h2.class.herons',
  unique: true,
  conditions: [AT_INSTITUTE],
  title: 'The old one’s ears',
  text:
    'The Brown who does the lamps here has been looking at your ears. "You’ll excuse me," says the Brown. "It’s only that those ' +
    'are the old one’s." They were nineteen years at your house, before you were born, when it took four people just to do the ' +
    'lamps. There was a fountain, they say. It had carp in it. "We ate them, the last winter. There wasn’t anything else, below ' +
    'stairs. The family thought it was herons."',
  choices: [
    {
      label: 'Laugh',
      effects: [morale(7)],
      resultText:
        'You both do, until you have to hold on to the ladder. There’s a stuffed heron in your hall at home. It was put there as a ' +
        'warning to the others.',
    },
    {
      label: 'Ask why they left',
      effects: [morale(-6), stat('lore', 1)],
      resultText:
        '"I was in with the fountain," says the Brown. "It was all the one lot." They trim the wick, and look at the flame, and ' +
        'trim it a little more. "It was a very good fountain."',
    },
    {
      label: 'Work out what they were owed, and pay it',
      effects: [debt(1), morale(5), rep('fac_augustus', -2)],
      resultText:
        'Nineteen years, less board, less the carp. It isn’t much. That’s what you find hard to look at. The Brown counts it, and ' +
        'gives you back a small coin, for the herons.',
    },
  ],
};

/** The song, or a song: you had it from the nurse, and perhaps you have seen what it costs. */
const hammers: EventDef = {
  ...card,
  id: 'h2.valley.hammers',
  unique: true,
  conditions: [AT_INSTITUTE],
  title: 'To keep the hammers together',
  text:
    'There’s a gang of Reds mending the lower wall, and one of them is singing, not loudly, to keep the hammers together. You ' +
    'know it. You had it when you had measles. One of the Proctors has reined in beside you, and has a good ear. "Pretty," says ' +
    'the Proctor. "What is that? Does anybody know?" There are eleven of you standing about in the snow. The hammers haven’t ' +
    'stopped. They’ve only got a little out of time.',
  variants: [
    {
      when: [flagIs('h1.hanged', 'eo')],
      text:
        'There’s a gang of Reds mending the lower wall, and one of them is singing, not loudly, to keep the hammers together. You ' +
        'know what it is, though nobody’s ever told you the tune. It was on a sheet of paper once, at breakfast. *Offence, a ' +
        'song.* "Pretty," says a Proctor, reining in. "What is that? Does anybody know?" There are eleven of you standing about in ' +
        'the snow. The hammers go on, a little out of time.',
    },
  ],
  choices: [
    {
      label: 'Say that it’s a hymn about helium',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 11,
          pass: [...treason(6), morale(6)],
          fail: [...treason(15), morale(-6)],
          passText:
            '"Is it?" says the Proctor. "How very suitable." They ride on, humming it. They hum it all winter, about the halls, ' +
            'and every time a tray stops in the passage.',
          failText:
            '"Is it?" says the Proctor. "Sing us the next verse, then." You don’t know the next verse of a hymn about helium. The ' +
            'Proctor waits for some time, and looks down at the wall, and then again at you.',
        },
      ],
    },
    {
      label: 'Say what it is',
      effects: [rep('fac_augustus', 7), exposure(-12), morale(-12)],
      resultText:
        'It’s a rope, for that one, and it’s done from the wall they were mending, so as not to waste the scaffold. The wall is ' +
        'finished without any singing. It isn’t quite straight.',
    },
    {
      label: 'Say nothing, like everybody else',
      effects: [exposure(-5), morale(-6)],
      resultText:
        'The Proctor sighs. They have the whole gang stand in the snow with their mouths open, and walk along listening, as if one ' +
        'could hear it left inside. Eleven people know nothing about it. You go in to lunch.',
    },
  ],
};

// ---- The Sons ----

const FARTHER = notFlag('h2.sons_quit');

const slops: EventDef = {
  ...card,
  id: 'h2.sons.order',
  cooldown: 4,
  weight: OWN_WEIGHT * 1.5,
  conditions: [AT_INSTITUTE, GUILTY, withSons],
  title: 'The slop pail',
  text:
    'There’s a chalk mark on the slop pail, which means tonight. The Brown who carries it doesn’t look at you. You’ve begun to ' +
    'be able to tell that from the ordinary kind of not looking. What’s wanted is the Proctors’ list of keys, the one that ' +
    'hangs in the buttery, copied out by the morning. *And leave out the remarks*, it says. Last time you had put in some ' +
    'remarks.',
  variants: [
    {
      text:
        'Chalk on the pail again. This time what the Sons want is a list of who in your class will come into a mine one day, and ' +
        'which. It isn’t hard. It’s practically all that you’ve talked about since you were four. There are nineteen of them. At ' +
        'the bottom there’s a bit in another hand, that presses harder. *Put which ones are any good*, it says, *if there’s any ' +
        'good*.',
    },
  ],
  choices: [
    {
      label: 'Do it, and leave it under the pail',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 10,
          pass: [rep('fac_sons', 8), exposure(6), morale(6)],
          fail: [rep('fac_sons', 4), exposure(16), morale(-3)],
          passText:
            'It’s gone by breakfast. There’s a tick on the pail, in chalk. It is quite a small tick. You find that you’re as pleased ' +
            'with it as you ever were with a silver star, and wonder if they know that.',
          failText:
            'It’s gone by breakfast, and so is the Brown. There is a new one, who carries the pail in the other hand, and looks at ' +
            'you all the time.',
        },
      ],
    },
    {
      label: 'Send half of it, and say what you left out',
      effects: [rep('fac_sons', -4), exposure(3), morale(-3)],
      resultText:
        'The answer’s on the pail next day. *We know what you left out*, it says. *We had it off somebody else.* Then, under that: ' +
        '*We wanted to see if you’d say.*',
    },
    {
      label: 'Wipe off the chalk, and write that it’s the last time',
      effects: [set(SONS_FLAG, 'apart'), set('h2.sons_quit'), rep('fac_sons', -12), exposure(-6), morale(-9)],
      resultText:
        'Nobody argues with you. Nobody’s surprised, either, and that’s what you lie awake over. In the morning the Brown puts down ' +
        'the pail, and picks it up, and says "sir" or "madam", whichever it is, for the first time in months.',
    },
  ],
};

/** The Sons ask once more, of an heir who gave them one page, or went home, or gave them up. */
const butter: EventDef = {
  ...card,
  id: 'h2.sons.again',
  unique: true,
  weight: OWN_WEIGHT * 1.5,
  conditions: [flag('a2.beat2'), apartFromSons, FARTHER],
  title: 'Last time of asking',
  text:
    'There’s a strip of cloth baked in your bread. *Last time of asking*, it says, very small. The Sons want to know one thing, ' +
    'which is whether the north gate’s chained at night. You needn’t sign it. You walk past the north gate every evening with ' +
    'your hands in your pockets. The one who brought the bread is still standing there, with the butter, giving the wall their ' +
    'whole attention.',
  variants: [
    {
      when: [flag('h1.cellar_told')],
      text:
        'There’s a strip of cloth baked in your bread. *You wrote four lines to the Board about a cellar*, it says, very small. ' +
        '*They trust you. We could use somebody they trust.* It wants to know if the north gate is chained at night. There’s ' +
        'something else on the back. *It isn’t forgiven*, it says. *It’s only useful.* The one who brought the bread is still ' +
        'standing there, with the butter, looking at the wall.',
    },
  ],
  choices: [
    {
      label: 'Say aloud that you could do with a walk',
      effects: [set(SONS_FLAG, 'with'), ...treason(14), rep('fac_sons', 12), morale(5)],
      resultText:
        'It isn’t chained. It has only been wound round, to look as if it were. You tell the butter that. A week later there’s a mule ' +
        'missing, and eleven rifles, and a chalk mark on your slop pail, like a visiting card.',
    },
    {
      label: 'Eat the bread',
      effects: [exposure(-8), morale(-5), rep('fac_sons', -4)],
      resultText:
        'It takes a good deal of chewing. You get it all down. "Will there be anything else?" says the one with the butter. You say no ' +
        'thank you, and they wait a moment longer, in case that was the answer, and then see that it was.',
    },
    {
      label: 'Hand it to a Proctor',
      effects: [rep('fac_augustus', 10), rep('fac_sons', -18), exposure(-14), morale(-10)],
      resultText:
        'You are thanked before the whole class. They try the kitchens first, and then the bakery, and it’s nearly a month before ' +
        'the bread is any good again. There isn’t any butter at all.',
    },
  ],
};

export const heirAct2Ambient: readonly EventDef[] = [
  parentWrites,
  lastPage,
  nurseWrites,
  collars,
  blackEdge,
  tureen,
  pudding,
  herons,
  hammers,
  slops,
  butter,
];
