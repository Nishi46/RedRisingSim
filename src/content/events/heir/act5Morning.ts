import type { ChoiceDef, Condition, Effect, EventDef, TextVariant } from '../../../sim/events/dsl';
import { gone, optional } from '../act1/spine';
import { onSide } from '../act4/shared';
import { DIED, gate, HOME_FLAG, STORY_ENDS } from '../act5/shared';
import { AGEA_FREE, CROSSED_TAG } from './act4Shared';
import { answer, both, endIs, ending, GOLD, GUARDED, HIDDEN, ON_LUNA, SOCIETY, SPINE5, TALLY } from './act5Where';
import { PARENT, YOUNGER } from './shared';

// The heir's years after the war, first part (ticket E.3): the page for the dead, and beat 1, the next morning. Each
// follows straight on from an ending in act4Endings.ts, so each is written for one of them, and none repeats it.

const RISING = onSide('rising');

// ---------------------------------------------------------------------------------------------------------------
// The dead: some years on

const closing = (label: string, text: string): ChoiceDef => ({ label, effects: [{ k: 'close', text }] });

const pages: EventDef[] = [
  {
    ...SPINE5,
    id: 'h5.spine.00_a_rising',
    conditions: [DIED, RISING],
    title: 'Some years on',
    // Put to death at Agea, for the others.
    text:
      'It has been some years. They don’t use that yard for it now. It’s a market, for birds. People who were there on the ' +
      'day never mention it, and can all tell you exactly where they stood. Of the ones who were let walk away, seven got ' +
      'as far as the coast. They keep a chair empty at supper. They argue about it, because none of them can remember ever ' +
      'having seen you sit down.',
    variants: [
      {
        when: [ending('free')],
        text:
          'They closed the shaft, and the clerk’s figure went up to Agea, and was filed. Forty-one Reds. It has been some ' +
          'years. There’s a new clerk now, with time to spare, who has been going through the old lists, and gets forty. The ' +
          'clerk does it again, and gets forty again. It’s a very small thing. It has kept the clerk late twice this week. ' +
          'There is a box on the form for it, and what one puts in the box is "ordinary".',
      },
    ],
    choices: [
      closing(
        'Listen to the ones who got out',
        'One of them does you for the children: how you talked, and how you held a spade, as if it might be hot. The children want it again. "Were they any use?" says one. Nobody had ever thought. "No," says somebody. "They stayed, though."',
      ),
      closing(
        'Look for your name',
        'It has been cut out of everything, by order, with a sharp knife. There’s a hole in the register, and in the school roll, and in the list of prizes for dancing. They’re all the same size. Anybody can see how long it was.',
      ),
    ],
  },
  {
    ...SPINE5,
    id: 'h5.spine.00_b_gold',
    conditions: [DIED, GOLD],
    title: 'Some years on',
    // On the front steps, facing the right way.
    text:
      'It has been some years. There are nine families in the house, and the steps have been scrubbed, and then scrubbed ' +
      'again, as it comes back in wet weather. Somebody kept the figures for that last quarter. Nobody could think of a ' +
      'reason to, or quite bring themselves not to. The one who can read has a school now, in what was the study, and she ' +
      'uses them for sums, because they always come out.',
    variants: [
      {
        when: [ending('traitor')],
        text:
          'It has been some years. The step is still there, at the end of the route, and nobody stands on it. In the mines the ' +
          'counting rhyme has got longer. It has verses now for quarters that you never got to, so somebody must have gone ' +
          'and looked them up. The Society has banned it, and so everybody above ground has heard it too. It has a tune. ' +
          'Nobody will say who put a tune to it, and a good many people have been asked.',
      },
    ],
    choices: [
      closing(
        'Ask the people you used to dine with',
        'They remember you perfectly. You were quiet, and passed things. "One never knew what that one was thinking," they ' +
          'say, and stop, and you could watch them go back through it, dinner by dinner, as far as the soup.',
      ),
      closing(
        'Ask at Lykos',
        'They aren’t sure which one you were. There was a family that did the books, and a hand they knew. An old Red does a seven in the air, with the tail. "That one," says the Red. "Dead, is it? It was easy to read."',
      ),
    ],
  },
];

// ---------------------------------------------------------------------------------------------------------------
// Beat 1: the next morning

const AGEA: Effect[] = [{ k: 'move', to: 'loc_agea' }];
const LYKOS: Effect[] = [{ k: 'move', to: 'loc_lykos' }];
const post = (label: string, text: string, more?: Effect[]): ChoiceDef =>
  answer(1, HOME_FLAG, 'post', label, text, more);
const trade = (label: string, text: string, more?: Effect[]): ChoiceDef =>
  answer(1, HOME_FLAG, 'trade', label, text, more);
const away = (label: string, text: string, more?: Effect[]): ChoiceDef =>
  answer(1, HOME_FLAG, 'away', label, text, more);

interface Morning {
  when: Condition[];
  title: string;
  text: string;
  variants?: TextVariant[];
  cast?: EventDef['cast'];
  choices: ChoiceDef[];
}
const morning = (key: string, m: Morning): EventDef => ({
  ...SPINE5,
  id: `h5.spine.01_${key}`,
  ...(m.cast ? { cast: m.cast } : {}),
  conditions: [...gate(1), ...m.when],
  title: m.title,
  text: m.text,
  ...(m.variants ? { variants: m.variants } : {}),
  // Last, always: the ending the war gave, word for word.
  choices: [...m.choices, { label: STORY_ENDS, effects: [{ k: 'close' }] }],
});

/** You carry for a living: at Agea if Mars is free, or in the grain store over the line. */
const carrier = (key: string, end: 'freed' | 'truce', text: string, stays: Effect[]): EventDef =>
  morning(key, {
    when: [RISING, endIs(end), ending('free')],
    title: 'What do you like?',
    text,
    choices: [
      post(
        'Say that you like it when things come out even',
        'There’s a queue at the town pump, and there are fights in it. You are put at the front, with a whistle. By the ' +
          'autumn it goes round two corners, and nobody has been bitten for a month.',
        stays,
      ),
      trade(
        'Say that you like bread',
        'The baker starts at two in the morning, and has never before had an apprentice who apologised to the dough. By ' +
          'spring you’re burnt to the elbow. What you make is all eaten by nine, and nobody writes it down.',
        stays,
      ),
      away(
        'Say that you’d like to be somewhere nobody has met you',
        'It’s three weeks on foot, and the last of it is along a beach. The first person whom you meet says good morning, and ' +
          'waits, and you can’t think what it is that they want. They want you to say good morning.',
      ),
    ],
  });

const mornings: EventDef[] = [
  carrier(
    'a_flour',
    'freed',
    'There’s a morning when the flour doesn’t come. The others sit down along the wall, with their faces up, and are perfectly ' +
      'happy. You sit down as well. After ten minutes the old Red who taught you to lift says, "You’re making the wall ' +
      'nervous. Go and do something." You ask what. The Red thinks about it. "What do you like?" says the Red. It’s ' +
      'extraordinary. You go all through your head for it, room by room, and you haven’t the least idea.',
    AGEA,
  ),
  carrier(
    'b_store',
    'truce',
    'There’s a morning when no carts come. The others sit down along the wall of the grain store, with their faces up, and are ' +
      'perfectly happy. You sit down as well. After ten minutes the one who passes you the salt says, "You’re making the wall ' +
      'nervous. Go and do something." You ask what. They think about it. "What do you like?" they say. It’s extraordinary. ' +
      'You go all through your head for it, room by room, and you haven’t the least idea.',
    [],
  ),
  morning('c_tally', {
    when: [TALLY],
    title: 'Reading hours',
    text:
      'Reading hours are nine until four. Most of them come about one name. You find the year, and read it out, and they nod, ' +
      'as if you had told them the price of something. Today it’s a very old Red, who can’t say what the name was. "He was my ' +
      'dad," says the Red. "We only ever called him Dad." There are four thousand and eleven names in that book. The Red has ' +
      'brought sandwiches.',
    choices: [
      post(
        'Start at the beginning',
        'It takes nine days. On the sixth you read one out, and the Red stops chewing. "Could be," says the Red. "Do that one ' +
          'again." You do it again. Then you go on to the end, in case.',
        LYKOS,
      ),
      trade(
        'Ask what he did',
        'Ropes. The Red shows you, with the string off the sandwiches. You aren’t any good at it. But there’s nobody to read to ' +
          'in the evenings, and there are nine years of evenings, and by the second winter you can splice.',
        LYKOS,
      ),
    ],
  }),
  morning('d_grain', {
    when: [RISING, endIs('freed'), ending('servant')],
    title: 'With the tray',
    text:
      'It’s the fourth list. You do them after the egg. This one has a boy on it who went back twice for the same sack, and ' +
      'somebody has put in the margin that he’s simple. It’s warm in the grain office, and people take their caps off when ' +
      'they come in. You hadn’t noticed when that began. "Shall I wait?" says the clerk, who is sixteen, and very neat, and has ' +
      'brought you the pen, and has filled it.',
    choices: [
      post(
        'Sign it',
        'You did read the names. The grain comes out right to the sack that winter, and nobody starves, and they vote you a ' +
          'better chair. The boy’s mother does the stairs. She says good morning to you. She always has.',
        AGEA,
      ),
      trade(
        'Put down the pen, and ask the miller for work',
        'You’ll be no good at it, the miller says, and that’s so until about harvest. Somebody else does the lists. You see ' +
          'them go by the mill some mornings, on the tray, with a cloth over.',
        AGEA,
      ),
      away(
        'Leave the pen, and your hat, and go',
        'You’re three weeks up the coast, and gutting fish, before you think of the clerk. You had put the pen down on the desk, ' +
          'full. It hadn’t crossed your mind to say anything about not picking it up.',
      ),
    ],
  }),
  morning('e_books', {
    when: [SOCIETY, ending('servant')],
    title: 'Until September',
    text:
      'They’ve sent up the books for the quarter, and a ham. You do them at the window. It’s quite a small account these days, ' +
      'and you are finished by eleven, and then it is eleven. You look at the ham. There’s nothing at all that anybody wants ' +
      'from you until September. You had an idea that there’d be something afterwards. You had been putting it off, you ' +
      'remember, until there was time.',
    variants: [
      {
        when: [endIs('crushed')],
        text:
          'That’s still to come. You’ve been to see the statue, early, so as to have it to yourself. There was a school party after all, and you had to ' +
          'stand behind the plinth until they’d done, and heard about yourself. You’re home by eleven. The books for the quarter ' +
          'came yesterday, with a ham, and they’re finished. There’s nothing at all that anybody wants from you until ' +
          'September. You had an idea that there’d be something afterwards. You had been putting it off, until there was time.',
      },
    ],
    choices: [
      post(
        'Ask them for some more books',
        'They’re delighted. They send four more mines, and a brass plate for the door. You do it beautifully. When people ask ' +
          'how you are, you’re able to tell them that you’re busy.',
      ),
      trade(
        'Learn to cook the ham',
        'The cook stands by with a bucket. It takes you all day, and it’s black outside and pink within. You ask if you might ' +
          'try again tomorrow, and see the cook wonder if one is allowed to say no.',
      ),
      away(
        'Have the books sent on, and take a house by the sea',
        'You can hear the water in every room. The books come by the Tuesday boat. Nobody there knows who you are, and they’ve ' +
          'decided that you must be an invalid, and are very good to you about stairs.',
      ),
    ],
  }),
  morning('f_drains', {
    when: [RISING, endIs('freed'), ending('traitor')],
    cast: { parentLeft: optional(PARENT) },
    title: 'The other six days',
    text:
      'You go about the drains on Thursdays. It leaves the other six. The people in your street know who you are, and have ' +
      'talked it over, and come down on the side of nodding. You have a room, and a hook, and a pan. You have cleaned the pan. ' +
      'It’s nine in the morning, and everybody else has gone off somewhere, quite fast, with a bag. You stand at the window, ' +
      'and wonder what they’ve all got in the bags.',
    variants: [
      {
        when: [gone('parentLeft')],
        text:
          'You had ten minutes, and you didn’t use them all. That’s some time ago. The people in your street know who you are, ' +
          'and have talked it over, and come down on the side of nodding. You have a room, and a hook, and a pan. You have ' +
          'cleaned the pan. It’s nine in the morning, and everybody else has gone off somewhere, quite fast, with a bag. You ' +
          'stand at the window, and wonder what they’ve all got in the bags.',
      },
    ],
    choices: [
      post(
        'Go down, and ask one of them',
        'It’s lunch. This one works at the ration office, where they need somebody who can add, and don’t mind who. You get a ' +
          'stool behind a door. Nobody can see you from the counter. That’s because of the draught, they say.',
        AGEA,
      ),
      trade(
        'Mend your window, since you’re at it',
        'You do it badly, and then you do next door’s. By the end of the year you have a board out. WINDOWS, it says. The one ' +
          'who painted it asked if you wanted a name on, and then said that it would cost more.',
        AGEA,
      ),
      away(
        'Pack the pan',
        'You go where the road goes, and it takes nearly a month. You told one person where you’d be. They wouldn’t write it ' +
          'down. They said it over to you, twice, to show that they had it.',
      ),
    ],
  }),
  morning('g_pole', {
    when: [RISING, endIs('truce'), ending('traitor')],
    title: 'The pole',
    text:
      'It’s a striped pole, and goes up for carts. There are about four a day. You’ve been watching how they do it. They put the ' +
      'pole up, and look under the sheet, and put the sheet back, and nobody writes anything down. It’s agony. In the end you ' +
      'go and stand there. "We know who you are," says the one with the rope. "You’re in the song." You both look at the pole ' +
      'for a while. "Can you do nights?" they say.',
    choices: [
      post(
        'Say that you can do nights',
        'Nothing crosses at night but a fox. The first time, you put the pole up for it, from nerves. After that it won’t go ' +
          'under. It sits down in the road, and waits for you to do it properly.',
      ),
      trade(
        'Say that you could see to that hinge',
        'It has squeaked ever since the truce. You do it with lard. Then there’s the door, and the stove, and a wheel. After a ' +
          'while people from both sides begin to break down at about that point in the road.',
      ),
      away(
        'Say that you were just going',
        'You go the other way, as far as the country does, which is nine days. The village at the end has a well, and the ' +
          'children there have the skipping rhyme. It has a different name in it. Somebody must have misheard.',
      ),
    ],
  }),
  morning('h_holes', {
    when: [GOLD, endIs('truce'), ending('traitor')],
    title: 'Four holes',
    text:
      'There’s a square on your door, paler than the rest, where the name was, and four holes. You’ve got used to it. This ' +
      'morning there’s a card in the box for somebody else’s garden party. It has come to you by mistake, and you have read it ' +
      'through twice. You have enough to live on. You could be dead, and nobody would have to do anything any differently. It’s ' +
      'ten o’clock, and very fine, and you’ve put your hat on, to go out and get the bread.',
    choices: [
      post(
        'Write to the village, and ask if it needs a clerk',
        'It does. It has nine hundred people, and has never once had a letter answered. You do them all by post, from your side ' +
          'of the line. They pay you in turnips, and the customs opens every one.',
      ),
      trade(
        'Buy some putty',
        'You do the holes, and then the gate, and it’s rather a nice job. Somebody whom you’ve known since you were four stops ' +
          'to watch. They remark to the air beside your ear that their own gutter has gone.',
      ),
      away(
        'Go to the party, and then go away',
        'You stay for twelve minutes. There are so many points beside you to look at that people get quite giddy. Then you take ' +
          'the evening boat, with one bag. Nobody sees you off, and they all know which boat.',
      ),
    ],
  }),
  morning('i_coppers', {
    when: [HIDDEN],
    title: 'Noon, on the steps',
    text:
      'There are six coppers, and yours is the end one. It’s gloves on, sheets in, and a stick. You’re no worse at it, they say, ' +
      'than the last one, who was twelve. At noon everybody goes out and sits down on the steps, with their eyes shut and ' +
      'their faces to the sun, and nobody talks. It’s the best thing in the day. Today somebody says, with their eyes shut, ' +
      '"You’ll not want to do this for ever." You had thought that you would.',
    choices: [
      post(
        'Ask what else there is',
        'There’s the list. Somebody ought to put down what comes in, and none of them can write. So you’ve a ' +
          'stool by the door now, and a book. You rule the first line, and have to go out and stand in the yard.',
      ),
      trade(
        'Say that you’d like to learn to iron',
        'It’s a year before they let you near a shirt. You scorch nine. There’s a way of doing a cuff in four strokes, and one ' +
          'night you do it, in gloves, in four. You look round. They’ve all gone home.',
      ),
      away(
        'Say that you’ll go, if it’s safer for them',
        'It is, they say, and they’ve put up the bread for it already. You walk at night, until there’s sea. There’s work there, ' +
          'with nets, and it’s cold, and everybody wears gloves.',
      ),
    ],
  }),
  morning('j_guard', {
    when: [GUARDED],
    title: 'As far as the chair',
    text:
      'Every eight hours there’s a different Gray on the stairs. They have a chair, from your dining room, and you aren’t to go ' +
      'past the chair. You’ve walked about the upper floor a good deal. It’s fifty-one steps, if you count the linen cupboard. ' +
      'This morning’s Gray has a letter, and is holding it rather a long way off, and then rather near. The Gray sees you ' +
      'looking. "It’s the small writing," says the Gray.',
    choices: [
      post(
        'Offer to read it out',
        'It’s about a pig. After that there are more of them, and then there are the other Grays’. You answer them as well, on ' +
          'the top step, with a board across your knees. You get to be very fond of the pig.',
      ),
      trade(
        'Say that the banisters are loose, and you could see to them',
        'You are allowed a hammer, between two and four. You do the banisters, and the sashes, and all of the doors. Then ' +
          'there’s nothing left up there that wants doing. You wait until the Gray’s asleep, and loosen one.',
      ),
    ],
  }),
  morning('k_box_room', {
    when: [RISING, endIs('freed'), ending('house')],
    cast: { sibling: { ...YOUNGER, tags: [...(YOUNGER.tags ?? []), CROSSED_TAG] } },
    title: 'Wednesdays',
    text:
      'It’s Friday, so you have the bed. {sibling.firstName} is folding up the floor blankets, in thirds, and then in thirds ' +
      'again. There has been another meeting on the stairs, about the stove. It’s to be swept every day, and all the families ' +
      'are to take it in turns, and there’s a rota. You’re both on it. It is the first thing with your names on it since the ' +
      'war. {sibling.firstName} has been down twice to look. "We’re Wednesdays," says {sibling.firstName}.',
    choices: [
      post(
        'Offer to keep the rota',
        'It hangs by the boot rack. There are eleven families, and one stove, and one copper, and in a year nobody has come to ' +
          'blows. Somebody draws a crown on your name. Later on somebody else rubs it out.',
        AGEA,
      ),
      trade(
        'Go and learn how one sweeps a stove',
        '{sibling.firstName} holds the lamp. You both come up as black as boots, and two of the families hadn’t known that you ' +
          'could laugh. After that you’re asked to do next door’s. In the end you do the street’s.',
        AGEA,
      ),
      away(
        'Ask {sibling.firstName} to come away somewhere',
        '"Where?" says {sibling.firstName}. You hadn’t got as far as where. It turns out to be two rooms by a harbour, with a bed ' +
          'in each. For the first month neither of you can sleep, and you talk through the wall.',
      ),
    ],
  }),
  morning('l_luna', {
    when: [ON_LUNA],
    title: 'What time it is there',
    text:
      'There are ninety-one families from Mars here, and they’ve all brought a clock. It’s kept to Agea. So they have dinner at ' +
      'four in the afternoon, with the curtains drawn, and ask each other what the light will be like over there. You’ve been to nine this month. Lately you have been given the chair by the door. It’s nobody’s fault. It is for whoever has told ' +
      'all their stories.',
    choices: [
      post(
        'Let them make you secretary',
        'There’s a committee for going home. It meets on Tuesdays, and you do the minutes. There are forty at the table in the ' +
          'first year, and nineteen in the second. You rule the page a little shorter, and nobody remarks on it.',
      ),
      trade(
        'Ask the clock-mender if they need a hand',
        'It’s a shop the size of a cupboard. You learn to take one to pieces, and then, which is another year, to put it back. ' +
          'People bring in their clocks from Mars. You don’t ask them which time they want.',
      ),
      away(
        'Move to the far side, where nobody is from Mars',
        'You have dinner when it’s dinner. You go into a shop with a lie all ready, about where you come from, and what they ' +
          'would like to know is if you want it sliced.',
      ),
    ],
  }),
  morning('m_last', {
    when: [ending('last')],
    title: 'Just the one',
    // On the Gold side: a shut house, with the lamp in one room of it.
    text:
      'You’ve got quite used to the noises. The house is all shut up but the one room, and there’s a blanket along the bottom of ' +
      'the door. This morning there’s a knock, and it’s only the milk. The boy is new, and has a card to fill in. "Is there just ' +
      'the one of you?" he says. He has to know, for the milk. You say that there is. He writes it down. You hadn’t thought ' +
      'how little time it would take to write.',
    variants: [
      {
        when: [endIs('freed')],
        text:
          'But that’s a long way off. This is only the next year, in a street with a number, and the girl from downstairs is six, ' +
          'and has come up to see what you are. She has a look in the cupboard. "Who lives with you?" she says. You say that ' +
          'nobody does. "Who did?" So you tell her. "That’s a lot," says the girl. She goes down, and comes up again with a ' +
          'spoon. She had noticed that you only had the one.',
      },
      {
        when: [both(GOLD, endIs('truce'))],
        text:
          'That isn’t for a long time yet. You’ve got quite used to the noises. The house is all shut up but the study, and there’s a ' +
          'blanket along the bottom of the door. This morning there’s a knock, and it’s only the milk. The boy is new, and has a ' +
          'card to fill in. "Is there just the one of you?" he says. He has to know, for the milk. You say that there is. He ' +
          'writes it down. You hadn’t thought how little time it would take to write.',
      },
      {
        when: [both(RISING, endIs('truce'))],
        text:
          'You’re called Dash, at the hut, and you answer to it. Yesterday there was a letter for the name you used to have. They ' +
          'asked all down the queue if anybody knew who that was, and you shook your head with the others, and it went back. ' +
          'You’ve been awake since. It isn’t light yet. Nobody wants you, and you aren’t anyone, and there’s nowhere that you ' +
          'ought to be. It’s a little like being ill, when you were seven, and kept in bed.',
      },
    ],
    choices: [
      post(
        'Find something that wants counting, and count it',
        'It’s milk, as it turns out. Somebody has to see that it goes round. In a week you have the street by heart: who’s ill, ' +
          'and who has got company. One morning somebody leaves you a bun.',
      ),
      trade(
        'Learn to make a chair, so as to have two',
        'The first has three legs of one length. The next is worse. The ninth stands level, and you put it by the table, across ' +
          'from your own, and sit down, and look at it.',
      ),
      away(
        'Lock the door, and see how far the road goes',
        'It goes to the sea, and there’s a street there as well, with numbers. You had put the key back through the letter box, from habit. You’re half way before you think who there is to pick it up.',
      ),
    ],
  }),
  morning('n_eggs', {
    when: [SOCIETY, ending('house')],
    title: 'After breakfast',
    text:
      'It’s the same breakfast room, and there’s the same chip in the milk jug. You’ve sat down in your own place without looking. ' +
      'The house does the first hour of the day by itself. Then it’s ten o’clock, and they’ve cleared away, and there is all of ' +
      'the rest of it. You used to have a map table, and people running. Somebody puts their head round the door. They would ' +
      'like to know if you’ll be wanting the room.',
    variants: [
      {
        when: [endIs('truce'), AGEA_FREE],
        text:
          'Agea is on the other side of the line now, and nobody has come about the house. You think that they may have forgotten. ' +
          'It’s the same breakfast room, with the same chip in the milk jug, and you’ve sat down in your own place without ' +
          'looking. Then it’s ten o’clock, and that’s cleared away, and there is all of the rest of the day. You used to have a ' +
          'map table, and people running. Somebody would like to know if you’ll be wanting the room.',
      },
    ],
    choices: [
      post(
        'Take on the accounts of a few more houses',
        'There’s a widow with a mine she has never seen, and two brothers who can’t add. You do them on Mondays. You’re very ' +
          'thorough, people say, and no trouble to anybody, and it’s quite true.',
        AGEA,
      ),
      trade(
        'Go up and see to the roof yourself',
        'It has leaked since you were nine. You go up with a bag of tiles, and people stop in the road to look. One can see a very ' +
          'long way. You find that you do about four tiles a day.',
        AGEA,
      ),
      away(
        'Go, before lunch',
        'You leave a note by the clock. It takes four drafts, and says where the key is. You send some money, when you’ve got a ' +
          'place, and get back a pair of socks. It’s the most that any of you has ever said.',
      ),
    ],
  }),
];

export const heirMornings: readonly EventDef[] = [...pages, ...mornings];
