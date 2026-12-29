import {
  CONFRONT_EXPOSURE,
  CONFRONT_RESET,
  FAMILY_ANSWERED_FLAG,
  FAMILY_SPARED_FLAG,
  FATE_FLAG,
  WAR_ENDING_FLAG,
  type Fate,
} from '../../../sim/constants';
import type {
  CastRole,
  ChoiceDef,
  Condition,
  Effect,
  EventDef,
  RisingOutcome,
  TextVariant,
} from '../../../sim/events/dsl';
import type { EndStatus } from '../../../sim/types';
import { gone, optional } from '../act1/spine';
import { CONFRONT_DC } from '../act3/spine';
import { BARGAIN_FLAG, READ_FROM } from '../act4/finale';
import { flag, fromSeason, morale, notFlag, onSide, opinion, set, story, trust, TURNED_FLAG } from '../act4/shared';
import {
  CROSSED_TAG,
  HEIR_ENDING_FLAG,
  SIBLING_FREE,
  SIGNED,
  SPINE4,
  TREASON,
  at,
  roll,
  type HeirEnding,
} from './act4Shared';
import { GUILTY, PARENT, YOUNGER, alive, exposure, flagIs, not } from './shared';

// The heir's Act 4: the reading of the map and the endings, and the laced tent (ticket G.6, docs/GOLD_STORY.md).
//
// The map is read READ_FROM seasons in, as for the Red: 'freed' and 'truce' ask it, 'crushed' comes last and asks
// nothing. What differs is who is left at home, so each reading has a card for each: your parent, else your sibling,
// else nobody ("alone"), in id order. On the rising side a relative may have sworn to be no kin of yours ("estranged").
//
// Every ending sets a4.ending and a4.fate as the Red's do, and h4.ending:
// - 'free', a Gold among the free: you give up what you were, and are nobody much, or die with them.
// - 'servant', the good servant: you go on keeping somebody's books, whoever wins.
// - 'traitor', named a traitor: you gave them something true, and there is nowhere it is forgiven.
// - 'last', the last of your name: nobody of your blood is living, and it stops with you.
// - 'house': you go home. It is the loyal heir's ending, but not only theirs.
// 'freed' promises only Agea, Phobos and two more places, and 'truce' only one place: no text here may claim more.

const readGate = (side: 'rising' | 'gold'): Condition[] => [
  flag('a4.beat7'),
  notFlag('a4.read'),
  notFlag(WAR_ENDING_FLAG),
  notFlag(FATE_FLAG),
  notFlag(HEIR_ENDING_FLAG),
  fromSeason(READ_FROM),
  onSide(side),
];
const mapIs = (o: RisingOutcome): Condition => ({ k: 'outcome', is: o });

interface HeirEnd {
  label: string;
  read: RisingOutcome;
  ending: HeirEnding;
  fate: Fate;
  status: EndStatus;
  line: string;
  text: string;
  tags?: string[];
  /** What else happens, before the end. */
  extra?: Effect[];
}
const finish = (e: HeirEnd): ChoiceDef => ({
  label: e.label,
  ...(e.tags ? { tags: e.tags } : {}),
  effects: [
    set('a4.read'),
    set(WAR_ENDING_FLAG, e.read),
    set(FATE_FLAG, e.fate),
    set(HEIR_ENDING_FLAG, e.ending),
    ...(e.extra ?? []),
    story(e.line, 'world'),
    { k: 'settle', status: e.status, text: e.text },
  ],
});

const FREED_LINE = 'The last great battle for Mars was over, and the Sons of Ares held Agea and Phobos.';
const TRUCE_LINE = 'The Society and the Sons of Ares signed a truce over Mars.';
const CRUSHED_LINE = 'The rising on Mars was over, and the Society said that it had never been much.';

/** Who is left at home. The last of them needs nobody, and is where the rest fall through to. */
const SPARED_PARENT: CastRole = { ...PARENT, notTags: ['family-renounced'] };
const SPARED_SIBLING: CastRole = { ...YOUNGER, notTags: ['family-renounced', CROSSED_TAG] };
const CROSSED: CastRole = { ...YOUNGER, tags: [...(YOUNGER.tags ?? []), CROSSED_TAG] };
const kinLeft: Record<string, CastRole> = { parentLeft: optional(PARENT), siblingLeft: optional(YOUNGER) };
const nobodyLeft: Condition[] = [gone('parentLeft'), gone('siblingLeft')];

const reading = (id: string, card: Omit<EventDef, 'id' | 'act' | 'kind' | 'unique'>): EventDef => ({
  ...SPINE4,
  id: `h4.spine.08_read_${id}`,
  ...card,
});

// ---------------------------------------------------------------------------------------------------------------
// The rising side, Mars freed

const FREED_TITLE = 'The square at Agea';
const FREED_TEXT =
  'A little after dawn the messages stop contradicting each other. The rising has Agea, and it has Phobos, and more besides. ' +
  'Whatever the houses still hold on Mars, they have lost the war for it. In the square at Agea they are deciding what to do ' +
  'next, and it is taking a long time, because everyone is allowed to speak. You are standing at the back. It is a while ' +
  'before you see that nobody is waiting for you.';
const freedVariants: TextVariant[] = [
  {
    when: [flag(TURNED_FLAG)],
    text:
      'A little after dawn the messages stop contradicting each other. The rising has Agea, and it has Phobos, and more ' +
      'besides. In the square they are deciding what to do next, and it is taking a long time, because everyone is allowed to ' +
      'speak. Somebody explains to a child who you are. "Is that one of ours?" says the child. There is a pause while they ' +
      'work it out. "Lately," they say.',
  },
  {
    when: [flagIs(BARGAIN_FLAG, 'struck')],
    text:
      'A little after dawn the messages stop contradicting each other. The rising has Agea, and it has Phobos, and more ' +
      'besides. In the square they are deciding what to do next, and everyone is allowed to speak. Somebody is reading out ' +
      'the bargain that you shook hands on, when they needed soldiers. They have got to the signature. Nine hundred people ' +
      'look round for you, not angrily. They would just like to know what you were thinking of.',
  },
];

const carry = finish({
  label: 'Ask what needs carrying',
  read: 'freed',
  ending: 'free',
  fate: 'won',
  status: 'won',
  line: `${FREED_LINE} {player.name} would take no part in ruling there.`,
  text:
    'Flour, it turns out, and then bricks. You aren’t any good at it. They put you with a Red of about sixty, who shows you ' +
    'once how to lift, and doesn’t show you again. Some people cross the road. In the second winter you are told that you ' +
    'have nearly got the hang of it. You go home to your room, and hold your hands under the lamp, and both thumbs are split ' +
    'to the quick.',
});
const keepBooks = finish({
  label: 'Offer to keep the books, as somebody has to',
  read: 'freed',
  ending: 'servant',
  fate: 'won',
  status: 'won',
  line: `${FREED_LINE} {player.name} was given the grain accounts there.`,
  text:
    'You mean it to be for a season. There is grain to count, and nobody else can do it in their head. By the second year ' +
    'some people have been at the grain, and there has to be a list. It comes up with the breakfast tray. It is one sheet. ' +
    'You read the names twice, because one should. There is a space at the bottom about as long as yours.',
});

const freed: EventDef[] = [
  reading('a_1_crossed', {
    cast: { home: CROSSED },
    conditions: [...readGate('rising'), mapIs('freed')],
    title: FREED_TITLE,
    text: FREED_TEXT,
    variants: freedVariants,
    choices: [
      finish({
        label: 'Find {home.firstName}, and go and look at the house',
        read: 'freed',
        ending: 'house',
        fate: 'won',
        status: 'won',
        line: `${FREED_LINE} {player.name} and {home.name} went home, and were let have the box room.`,
        text:
          'There are eleven families in it. They have a meeting about you both, on the stairs, and you are allowed the box room, ' +
          'where the trunks were. {home.firstName} has the bed, and you have the floor, and on Fridays you change over. ' +
          'People ask {home.firstName} what it was like to change sides, and {home.firstName} says that it was cold. In the ' +
          'night you hear them lying awake up there, saying the names.',
      }),
      carry,
      keepBooks,
    ],
  }),
  reading('a_2_parent', {
    cast: { home: PARENT },
    conditions: [...readGate('rising'), mapIs('freed')],
    title: FREED_TITLE,
    text: FREED_TEXT,
    variants: freedVariants,
    choices: [
      carry,
      keepBooks,
      finish({
        label: 'Go and find {home.firstName}',
        read: 'freed',
        ending: 'traitor',
        fate: 'won',
        status: 'won',
        line: `${FREED_LINE} {player.name} was seen going into a house where nobody of that name was known.`,
        text:
          '{home.firstName} has two rooms behind a laundry, and lets you in. There is a pear. They peel it in one long strip, ' +
          'and tell you what has become of everybody, house by house, in order. "I don’t say it to be unkind," says ' +
          '{home.firstName}. "Only somebody should tell you, and it had better be me." If the neighbours ask, you have come ' +
          'about the drains. You go every week. Every week they cut the first slice, and eat it.',
      }),
    ],
  }),
  reading('a_3_sibling', {
    cast: { home: YOUNGER },
    conditions: [...readGate('rising'), mapIs('freed')],
    title: FREED_TITLE,
    text: FREED_TEXT,
    variants: freedVariants,
    choices: [
      carry,
      keepBooks,
      finish({
        label: 'Go and find {home.firstName}',
        read: 'freed',
        ending: 'traitor',
        fate: 'won',
        status: 'won',
        line: `${FREED_LINE} {player.name} went to look for {home.name}, and was not let in.`,
        text:
          'They have {home.firstName} in the old school, with the other officers, until somebody decides. You are allowed ten ' +
          'minutes. {home.firstName} looks well. They stand up when you come in, as one does for the other side. "I was ' +
          'told that you’d want to say something," says {home.firstName}. You had it ready. {home.firstName} hears it out, ' +
          'and thanks you, and turns to the guard, and asks if there is anyone else.',
      }),
    ],
  }),
  reading('a_4_alone', {
    cast: kinLeft,
    conditions: [...readGate('rising'), mapIs('freed'), ...nobodyLeft],
    title: FREED_TITLE,
    text: FREED_TEXT,
    variants: freedVariants,
    choices: [
      carry,
      keepBooks,
      finish({
        label: 'Go and see your name taken out of the register',
        read: 'freed',
        ending: 'last',
        fate: 'won',
        status: 'won',
        line: `${FREED_LINE} The register of the great and lesser houses was burned, and {player.name} watched it.`,
        text:
          'They are going to burn it, which is fair, and they let you look yours up first. Nine generations, each in a ' +
          'different hand. You are the only one without a second date. You don’t marry, and you don’t explain. When you die, ' +
          'years later, in a street with a number, the girl from downstairs fills in the form for you. Under family she puts ' +
          'what you told her to put.',
      }),
    ],
  }),
];

// ---------------------------------------------------------------------------------------------------------------
// The rising side, a truce

const TRUCE_TITLE = 'Clause nine';
const TRUCE_TEXT =
  'The guns stop because nobody has anything left to put in them. The Sons still hold ground on Mars, and it is not enough, and ' +
  'nobody can move them off it. So there is to be a line. They have asked you to look over the paper, since you know how those ' +
  'people write. It’s a fair one, for them. Clause nine is a pardon for everybody on both sides, with one name left out of it. ' +
  'They have taken the trouble to spell it properly.';
const letItStand = finish({
  label: 'Tell them that it’s fair, and that they should sign',
  read: 'truce',
  ending: 'traitor',
  fate: 'won',
  status: 'won',
  line: `${TRUCE_LINE} It pardoned everybody but {player.name}.`,
  text:
    'A cook signs it for the rising, after making them change a comma. It is a small country, with a hut at the edge, and a pole. ' +
    'You have a room there, and the window is on the wrong side. Over the line they teach the children a rhyme about you, for ' +
    'skipping. A pedlar brings you the words. It’s quite good. They have had to leave out a syllable of your name to make it go.',
});
const grainStore = finish({
  label: 'Say nothing about it, and ask for work on this side',
  read: 'truce',
  ending: 'free',
  fate: 'won',
  status: 'won',
  line: `${TRUCE_LINE} {player.name} stayed on the Sons’ side of it.`,
  text:
    'The grain store takes you, on trial. You carry, and somebody else counts. After a year there’s a meeting about you, which ' +
    'you are not asked to. It goes on until late, and you can hear it through the floor. In the morning nobody says how it ' +
    'came out. But at dinner there is a place on the bench, and it’s in the middle, and somebody passes you the salt without ' +
    'being asked.',
});
const underGuard = finish({
  label: 'Cross the line, and go home to {home.firstName}',
  read: 'truce',
  ending: 'house',
  fate: 'won',
  status: 'quiet',
  line: `${TRUCE_LINE} {player.name} crossed it the wrong way, and was taken home under guard.`,
  text:
    'They arrest you at the hut. {home.firstName} has sold the last of everything, and it buys this: you may live at home, on ' +
    'the upper floor, for good, with a Gray on the stairs. The books are never mentioned. In the evenings you play cards, for ' +
    'matches, and {home.firstName} cheats, and you let it go. On clear nights there’s music from across the line. One of you ' +
    'gets up and shuts the window. You take it in turns.',
});

const truce: EventDef[] = [
  ...(
    [
      ['b_1_parent', SPARED_PARENT],
      ['b_2_sibling', SPARED_SIBLING],
    ] as const
  ).map(([id, home]) =>
    reading(id, {
      cast: { home },
      conditions: [...readGate('rising'), mapIs('truce')],
      title: TRUCE_TITLE,
      text: TRUCE_TEXT,
      choices: [letItStand, grainStore, underGuard],
    }),
  ),
  reading('b_3_alone', {
    cast: kinLeft,
    conditions: [...readGate('rising'), mapIs('truce'), ...nobodyLeft],
    title: TRUCE_TITLE,
    text: TRUCE_TEXT,
    choices: [
      letItStand,
      grainStore,
      finish({
        label: 'Ask to sign it for them, and leave the name there',
        read: 'truce',
        ending: 'last',
        fate: 'won',
        status: 'won',
        line: `${TRUCE_LINE} {player.name} signed for the rising, and never used the name again.`,
        text:
          'They argue about it, and then they let you. It’s the last thing that name is ever on. Somebody across the table says ' +
          'that the house always did have a good hand. The same evening you go to the hut, where they are writing people down, ' +
          'and the girl asks you what you would like to be called instead. You take so long about it that she puts a dash.',
      }),
    ],
  }),
  reading('b_4_estranged', {
    conditions: [...readGate('rising'), mapIs('truce')],
    title: TRUCE_TITLE,
    text: TRUCE_TEXT,
    choices: [letItStand, grainStore],
  }),
];

// ---------------------------------------------------------------------------------------------------------------
// The rising side, crushed

const CRUSHED_TITLE = 'What is left';
const CRUSHED_TEXT =
  'There is no map any more. Somebody used it to light the stove. The rising does not hold a street on Mars. You have the people ' +
  'in this gallery, and you can hear the drills of the ones who are coming to dig you out. There is a way out at the back for a ' +
  'few, if they go now and go quietly, and they are sorting out who. "You’d not get far with those," somebody tells you, looking ' +
  'at your hands. "But you could go, if you wanted."';
const stay = finish({
  label: 'Stay with the ones who are staying',
  read: 'crushed',
  ending: 'free',
  fate: 'died',
  status: 'dead',
  line: `${CRUSHED_LINE} {player.name} died with it.`,
  text:
    'You hold the gallery for most of a day, which is longer than anybody needed. In the pauses they teach you the song, the ' +
    'right words, and you get them wrong. Afterwards a clerk is sent down to count, before they close the shaft. Reds, puts ' +
    'the clerk, forty-one. It ought to say forty, and one other. You would have been very particular about that, once.',
});
const giveYourself = finish({
  label: 'Give yourself up, if they will let the others walk away',
  read: 'crushed',
  ending: 'traitor',
  fate: 'died',
  status: 'dead',
  line: `${CRUSHED_LINE} {player.name} was put to death for it at Agea.`,
  text:
    'They keep to it, more or less. It is a great deal of ceremony for one person. The charge is read out, with dates, and there ' +
    'is a mistake in it, and you let it go. Everybody you ever danced with has come. Then the band stops, and there is a hum, ' +
    'somewhere at the back, among the people who have brought the coats. The Grays go along the row. Every one of them has ' +
    'their mouth shut.',
});
const goUnder = (alone: boolean): ChoiceDef =>
  finish({
    label: 'Go out at the back, and keep your gloves on',
    read: 'crushed',
    ending: alone ? 'last' : 'traitor',
    fate: 'underground',
    status: 'quiet',
    line: `${CRUSHED_LINE} Nobody could say what had become of {player.name}.`,
    text: alone
      ? 'You find work in a laundry, where everybody wears gloves. They know. They give you the sheets, which is the worst of it, ' +
        'and never say why. The rest of your family is on a stone at Agea, and your own name has been put on it too, to save ' +
        'the expense later. You walk all the way there, one winter, to see. They have got the date wrong. You stand and look ' +
        'at it with your hat on, like a visitor.'
      : 'You find work in a laundry, where everybody wears gloves. They know, and never say so. Your name is a word now. It’s what ' +
        'you call somebody who leaves a gate open, or eats the last of the bread. The boys shout it at each other in the yard. ' +
        'One of them has chalked it on the wall by the coppers, and spelt it wrong, and you stand there for some time, with the ' +
        'chalk in your hand.',
  });

const crushed: EventDef[] = [
  reading('z_1_alone', {
    cast: kinLeft,
    conditions: [...readGate('rising'), ...nobodyLeft],
    title: CRUSHED_TITLE,
    text: CRUSHED_TEXT,
    choices: [stay, giveYourself, goUnder(true)],
  }),
  // It asks nothing of the map or of anybody: with no freed and no truce, this is what is left.
  reading('z_2', {
    conditions: readGate('rising'),
    title: CRUSHED_TITLE,
    text: CRUSHED_TEXT,
    choices: [stay, giveYourself, goUnder(false)],
  }),
];

// ---------------------------------------------------------------------------------------------------------------
// The Gold side: whoever is left at home sits in these cards by name, so each is written for your parent or sibling

type Home = { key: string; role: CastRole } | null;
/** Nobody has been made to answer for you on this side, so nobody has sworn you away. */
const HOMES: readonly Home[] = [{ key: '1_parent', role: PARENT }, { key: '2_sibling', role: YOUNGER }, null];

interface GoldReading {
  id: string;
  when: Condition[];
  title: string;
  text: string;
  variants?: TextVariant[];
  always: ChoiceDef[];
  home: ChoiceDef;
  alone: ChoiceDef;
}
const goldReading = (r: GoldReading): EventDef[] =>
  HOMES.map((home) =>
    reading(`${r.id}_${home ? home.key : '3_alone'}`, {
      ...(home ? { cast: { home: home.role } } : {}),
      conditions: [...readGate('gold'), ...r.when],
      title: r.title,
      text: r.text,
      ...(r.variants ? { variants: r.variants } : {}),
      choices: [...r.always, home ? r.home : r.alone],
    }),
  );

const wrongSide = goldReading({
  id: 'g1_freed',
  when: [mapIs('freed')],
  title: 'The wrong side',
  text:
    'It is over, and you are at home in Agea, on the wrong side of it. The Sons have the city, and they have Phobos, and there is singing in streets ' +
    'where it used to be a hanging matter. A few officers mean to make a stand, for the look of it. There is a ship on a private ' +
    'field. In the square there is a long table, with a girl at it writing people down. She has the quota books open beside ' +
    'her, and is asking everybody the same thing.',
  always: [
    finish({
      label: 'Make your stand on your own front steps',
      read: 'freed',
      ending: 'servant',
      fate: 'died',
      status: 'dead',
      line: `${FREED_LINE} {player.name} died on the steps of a house there, fighting them.`,
      text:
        'You hold the steps for about an hour, in a good coat, facing the right way. The Reds who come through afterwards step over ' +
        'you and go in. They find the study, and a lamp still lit, and the figures for the quarter, finished. One of them can ' +
        'read. It all adds up, she says. It’s right to the loaf. They stand round it for a while, trying to think who it was ' +
        'for.',
    }),
    finish({
      label: 'Go to the table, and give your name',
      read: 'freed',
      ending: 'free',
      fate: 'unmasked',
      status: 'quiet',
      line: `${FREED_LINE} {player.name} walked in among them, and gave the name of a house.`,
      text:
        'It is a long queue. You give your name. The girl doesn’t look up, she looks in the book, and you watch her finger go down ' +
        'the page, and stop. The trial takes eleven days, since everyone is allowed to speak. They give you nine years in the ' +
        'tally office at Lykos, reading the old books aloud to anybody who comes in and asks. People do come. They mostly sit ' +
        'down first.',
    }),
  ],
  home: finish({
    label: 'Get {home.firstName} on to the ship, and go with them',
    read: 'freed',
    ending: 'house',
    fate: 'fled',
    status: 'won',
    line: `${FREED_LINE} {player.name} and {home.name} got away to Luna.`,
    extra: [{ k: 'move', to: 'loc_luna' }],
    text:
      'They give you rooms on Luna, and a pension, and a seat at dinners, where you are asked what it was like. {home.firstName} ' +
      'keeps the household book. It is two mouths and a lamp, and it takes all morning. On clear nights Mars comes up in the ' +
      'east window, small and red, and {home.firstName} gets up, and draws the curtain very gently, as one would for somebody ' +
      'who was ill.',
  }),
  alone: finish({
    label: 'Take the place on the ship',
    read: 'freed',
    ending: 'last',
    fate: 'fled',
    status: 'won',
    line: `${FREED_LINE} {player.name} got away to Luna, the last of that house.`,
    extra: [{ k: 'move', to: 'loc_luna' }],
    text:
      'They give you rooms on Luna, and a pension, and a seat at dinners, where you are asked what it was like. You have three ' +
      'stories, and get them quite smooth. Then there are fewer dinners. When you are old somebody young is sent to write it all ' +
      'down. They are very civil. They ask you if there is anyone else that they ought to talk to, and then how the name was ' +
      'spelt.',
  }),
});

const ordersOnTheTable =
  'Neither side can finish it, so there is to be a truce, and somebody has to sign it for the Society. They choose you, for your ' +
  'handwriting. The table is a door laid over two barrels. There are four people across it, up out of the mines, and one of them ' +
  'has put a sheet of paper in front of you. It isn’t the treaty. It is an old order from Lykos, folded very small, and ';
const acrossTheTable = goldReading({
  id: 'g2_truce',
  when: [mapIs('truce')],
  title: 'Across the table',
  text: `${ordersOnTheTable}it has your family’s name at the bottom. "We thought you’d like to see it done," she says.`,
  variants: [
    {
      when: [SIGNED],
      text: `${ordersOnTheTable}it has your name at the bottom. "We thought you’d want to get your hand in," she says.`,
    },
  ],
  always: [
    finish({
      label: 'Sign where they show you',
      read: 'truce',
      ending: 'servant',
      fate: 'signed',
      status: 'won',
      line: `${TRUCE_LINE} {player.name} signed for the Society.`,
      text:
        'Your signature is much admired. The line runs where they said it would, and there are mines on the better side of it still, ' +
        'and somebody has to do their books. You have a house on a hill. On feast days, when the wind is right, there is music ' +
        'from over there. Your guests ask what on Mars that noise is. "It’s the pipes," you say, and they laugh, and you see ' +
        'that they are waiting for the rest of it.',
    }),
    finish({
      label: 'Move the line to where the book says the people are',
      tags: TREASON,
      read: 'truce',
      ending: 'traitor',
      fate: 'signed',
      status: 'won',
      line: `${TRUCE_LINE} {player.name} signed for the Society, and gave the Sons a village too many.`,
      text:
        'There is a village that the Society has left off its map. You happen to know what it eats. It takes them a year to find out. ' +
        'There isn’t a trial. Your name is taken off things, that is all: a pew, a pear tree, the door. People you have known ' +
        'since you were four look at a point beside your ear. There are nine hundred people under that bit of pencil. You go and ' +
        'look at it on the map, when it has been a bad day.',
    }),
  ],
  home: finish({
    label: 'Sign it, and ask to go home',
    read: 'truce',
    ending: 'house',
    fate: 'signed',
    status: 'won',
    line: `${TRUCE_LINE} {player.name} signed for the Society, and went home.`,
    text:
      '{home.firstName} has kept your place at table. There is a smaller book, for the mines that are left, and you do it between ' +
      'you, one adding and one checking. You never talk about any of it. Once, over the egg, you remark that the bottom line is ' +
      'out by three. "Ordinary," says {home.firstName}, and passes the marmalade. You find that you have written it down before ' +
      'you heard it.',
  }),
  alone: finish({
    label: 'Sign it, and put a line through the rest of the page',
    read: 'truce',
    ending: 'last',
    fate: 'signed',
    status: 'won',
    line: `${TRUCE_LINE} {player.name} signed for the Society, the last of that house.`,
    text:
      'Under your name there is room for a witness of your own blood, as is usual. You rule it off. You go back to the house, which ' +
      'is too big, and shut it up a room at a time, until you live in the study. They send you the books for a year or two more, ' +
      'from politeness. When you die it takes the clerks a week to find the page, and one stroke to close it. It balances.',
  }),
});

const triumph = goldReading({
  id: 'gz_crushed',
  when: [],
  title: 'Audible',
  text:
    'You have won. The rising does not hold a street on Mars, and they are giving you a triumph for it. There are flowers, and white ' +
    'horses. The route is lined with Reds, brought up for the day in clean shirts, who have been told when to cheer. There is a ' +
    'laurel for you as well. It comes in a box with a ribbon round it. At the end of the route there is a step to stand on, and ' +
    'a loudspeaker, and a card with the words.',
  always: [
    finish({
      label: 'Say the words on the card',
      read: 'crushed',
      ending: 'servant',
      fate: 'won',
      status: 'won',
      line: `${CRUSHED_LINE} {player.name} was given a triumph.`,
      text:
        'You are perfectly audible. There is a statue, afterwards, and it’s a good likeness. School parties are taken to see it, and ' +
        'told that you had a wonderful understanding of the lowColors. You live for a very long time, as Golds do. The books come ' +
        'up every quarter. You haven’t had to alter one in years. Gamma always win now without any help, and nobody can remember ' +
        'that it was ever done another way.',
    }),
    finish({
      label: 'Read them the true count instead',
      tags: TREASON,
      read: 'crushed',
      ending: 'traitor',
      fate: 'died',
      status: 'dead',
      line: `${CRUSHED_LINE} {player.name} was given a triumph, and was dead before the end of it.`,
      extra: [{ k: 'unmask' }],
      text:
        'You have had it by heart since you were sixteen. Lambda, that quarter. Lambda again. Then the names. You get through three ' +
        'years of it before anyone thinks to cut the wire, and they send for your house before you have finished the first. Nobody ' +
        'cheers. They have been told when to, and this isn’t it. A touch of the sun, says the Agea sheet. In the mines it goes ' +
        'round as a counting rhyme, for getting children off to sleep.',
    }),
  ],
  home: finish({
    label: 'Ask for nothing, and go home',
    read: 'crushed',
    ending: 'house',
    fate: 'won',
    status: 'won',
    line: `${CRUSHED_LINE} {player.name} was given a triumph, and went home after it.`,
    text:
      'There is silver on the table, and it doesn’t go back at midnight. The big picture is up again on the pale place in the hall. ' +
      '{home.firstName} has told the grocer, and the grocer’s wife. On the first of the month there is a sheet beside the toast, ' +
      'and {home.firstName} signs, and turns it round on the cloth. You look down it for somebody you know, from habit. There ' +
      'isn’t anybody left.',
  }),
  alone: finish({
    label: 'Ask for nothing, and have the house shut up',
    read: 'crushed',
    ending: 'last',
    fate: 'won',
    status: 'won',
    line: `${CRUSHED_LINE} {player.name} was given a triumph, and was the last of that house.`,
    text:
      'They had wanted to give you a mine. You ask for dust sheets. You go round with a candle and do the rooms yourself: theirs, ' +
      'and theirs, and the one with the iron in it. Everything is paid for now. The Silver comes with the soft leather case to ' +
      'say so, and is quite moved, and wants to know who it should be made out to, after you. You offer the Silver a chair. ' +
      'There’s one left.',
  }),
});

// ---------------------------------------------------------------------------------------------------------------
// The laced tent: exposure at the top, on the Gold side

const letOff: Effect = exposure(CONFRONT_RESET - CONFRONT_EXPOSURE);
const exposedEnd = (text: string): Effect => ({ k: 'end', status: 'exposed', text });
const named: Effect = set(HEIR_ENDING_FLAG, 'traitor');
const TENT = { act: 4, kind: 'spine', trigger: 'confrontation', title: 'The laced tent' } as const;

const tent: EventDef[] = [
  {
    ...TENT,
    id: 'h4.spine.confront_a_guilty',
    cast: { parent: optional(PARENT), sibling: optional(SIBLING_FREE) },
    conditions: [onSide('gold'), GUILTY],
    text:
      'You are sent for at an hour when nobody is sent for, and they lace the tent shut behind you. There is somebody from the Board ' +
      'of Quality Control at the map table, with good shoes and a file. "What’s so unusual," they say, "is that none of it is ' +
      'gossip. You really did all this." They have it laid out by date. "There is a war on, I’m afraid. So it had better be ' +
      'tonight, and it had better be somebody."',
    variants: [
      {
        when: [flag('h1.questioned')],
        text:
          'You are sent for at an hour when nobody is sent for, and they lace the tent shut behind you. "You again," says the person ' +
          'from the Board of Quality Control, really very pleased. It’s the same shoes. "I said to them, I know that house. I had ' +
          'breakfast there." The file takes up most of the map table, and is in order of date. "There is a war on, I’m afraid. So ' +
          'it had better be tonight, and it had better be somebody."',
      },
    ],
    choices: [
      {
        label: 'Ask which of them has held a line this month',
        effects: [
          roll(
            'bearing',
            CONFRONT_DC,
            [
              [letOff, story('{player.name} was accused in the command tent, and stared the accusers down.')],
              'You ask it pleasantly, and go round the tent by name. By the fourth name they are looking at the map again. The ' +
                'person from the Board squares off the file, and waits a moment, and unlaces the door for you.',
            ],
            [
              [
                named,
                exposedEnd(
                  'It is a good speech, and the person from the Board enjoys it. Then they read you one line out of the file, with ' +
                    'a street and an hour in it, and look up. They do it that night, against the wagons. A car has already gone ' +
                    'to Agea. They sent it before they sent for you, to save making two journeys.',
                ),
              ],
              '',
            ],
          ),
        ],
      },
      {
        label: 'Give them a clerk to look for',
        effects: [
          roll(
            'cunning',
            CONFRONT_DC,
            [
              [
                letOff,
                morale(-10),
                story('{player.name} was accused in the command tent, and gave the accusers another name.'),
              ],
              'There is a clerk with a cough and no family, who has been selling boots. You let them get there by themselves. By ' +
                'midnight the clerk has confessed to all of it, even the parts from when they were nine.',
            ],
            [
              [
                named,
                exposedEnd(
                  'You give them a name, and they are ahead of you: they asked that one yesterday, and what they got was yours. They ' +
                    'take back the coat first. It is a good coat, and somebody is waiting for it. "And who is there at home?" says ' +
                    'the person from the Board, turning over a fresh sheet.',
                ),
              ],
              '',
            ],
          ),
        ],
      },
      {
        label: 'Let your parent say that it was them',
        requires: [alive('parent')],
        effects: [
          letOff,
          {
            k: 'kill',
            role: 'parent',
            cause: 'confessed by letter to crimes against the Society, and did not wait for an answer',
          },
          opinion('sibling', -20),
          morale(-18),
        ],
        resultText:
          'The letter had come a week ago. It was to be opened if it was wanted. It is all in there, in order, with dates, in that ' +
          'beautiful hand, and there isn’t one thing in it that they did. "Did you know about this?" says the person from the ' +
          'Board. You say that you didn’t. It is the only true thing anybody has said.',
      },
      {
        label: 'Say that it was you, and nobody else',
        effects: [
          // Owning up is what buys the others off, as at breakfast in Act 1.
          set(FAMILY_ANSWERED_FLAG),
          set(FAMILY_SPARED_FLAG),
          named,
          exposedEnd(
            '"Thank you," says the person from the Board. "That does save such a lot of trouble." They tear up a sheet with an ' +
              'address on it. You say again that nobody else knew. You say that nobody at home can so much as add. "No," they ' +
              'say, kindly, and write it down, and turn the page round on the table for you, and hold out the pen by the wrong ' +
              'end.',
          ),
        ],
      },
    ],
  },
  {
    ...TENT,
    id: 'h4.spine.confront_b_soft',
    conditions: [onSide('gold'), not(GUILTY)],
    text:
      'You are sent for at an hour when nobody is sent for. There is somebody from the Board of Quality Control at the map table, ' +
      'with good shoes and a file. "It doesn’t come to anything," they say. "That’s what is worrying me. A porter here. Some soup. ' +
      'You haven’t broken a rule. It’s only that it all leans the same way." They turn it round, for you to see. It does, rather. ' +
      '"I wondered if there was anything that you would like to do about it."',
    choices: [
      {
        label: 'Ask what they have brought for you to sign',
        effects: [
          letOff,
          morale(-20),
          trust(-1),
          at('here', 'resentment', 8),
          story('Fourteen lowColors at {here.name} were shot as spies, on the signature of {player.name}.', 'world'),
        ],
        resultText:
          'Fourteen, as it happens. It was in the file all the time, at the back. The person from the Board blots it, and shakes your ' +
          'hand, and has brought you some decent coffee, because one can’t get it out here.',
      },
      {
        label: 'Say that you would do it all again',
        effects: [
          roll(
            'bearing',
            CONFRONT_DC,
            [
              [letOff, morale(8)],
              'They look at you for some time. "Do you know," they say, "I believe you would." They put the file away in the case, and ' +
                'do up both catches. It hasn’t been thrown away. It has just been put where it will keep.',
            ],
            [
              [
                named,
                exposedEnd(
                  '"I see," says the person from the Board, and is sorry. They had driven all night, hoping you would say something ' +
                    'else. You have done nothing, and you are shot for it on the Thursday. On the form there’s a box for the reason, ' +
                    'and they have written "manner".',
                ),
              ],
              '',
            ],
          ),
        ],
      },
    ],
  },
];

export const heirAct4Endings: readonly EventDef[] = [
  ...freed,
  ...truce,
  ...crushed,
  ...wrongSide,
  ...acrossTheTable,
  ...triumph,
  ...tent,
];
