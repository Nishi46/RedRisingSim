import { ENDING_FLAG, FAMILY_PAID_TAG, TRUST_FLAG } from '../../../sim/constants';
import type { ChoiceDef, Condition, Effect, EventDef, TextVariant } from '../../../sim/events/dsl';
import { flag, morale, notFlag, optional, set } from '../act1/spine';
import {
  CRUSHED,
  KNIFE_FLAG,
  RIPE,
  ROSE,
  STRIKE,
  TO_WAR,
  command,
  commandIn,
  force,
  knifeDc,
  sonsStand,
  strikeDc,
  type CommandBand,
  type Ending,
  type TrustBand,
} from '../act3/spine';
import {
  BOOKS_LOST,
  DOUBT,
  LET_DOWN,
  MISGIVINGS,
  MOTHER_OR_FATHER,
  SIB,
  UNSAID,
  kin,
  nobodyLeft,
  notYetStruck,
  patronIsSons,
  story,
} from './act3Spine';
import {
  GUILTY,
  MATCH_FLAG,
  MATCH_TAG,
  PRICE_FLAG,
  SONS_FLAG,
  any,
  apartFromSons,
  flagIs,
  not,
  opinion,
  remember,
  withSons,
} from './shared';

// Beat 7 of the heir's Act 3: the Strike (docs/GOLD_STORY.md). The odds, the ways and what they do to the world are the
// Red's (act3/spine.ts: STRIKE, strikeDc, ROSE, TO_WAR). What is different is who pays: the family rule answers for every
// Strike, one that worked by TO_WAR's 'unmask' and one that failed by its own, and the card says so before you choose.
//
// One card per command band × standing × world, plus the loyal night. The standings:
// - sworn, trusted: with the Sons, at trust 2 or more, and at 1. Keeping your place costs what it costs a Red: nothing yet.
// - broke: you swore to them and it's over (trust 0, or h3.broke, or sworn in Act 1 and apart since). Keep your place, and
//   the knife comes.
// - unasked: never theirs, or there are no Sons left, but you have something on your conscience (treason, or h3.doubt).
// - loyal: apart, with nothing to hide and no doubts. You aren't asked: the mines rise without you.

const struck = set('a3.beat7');
const ending = (v: Ending): Effect => set(ENDING_FLAG, v);
const STRIKE_BASE = { act: 3, kind: 'spine', unique: true } as const;

const rung = (op: '==' | '>=', v: number): Condition => ({ k: 'flag', flag: TRUST_FLAG, op, v });
const all = (...of: Condition[]): Condition => ({ k: 'all', of });
const TRUSTED = all(withSons, rung('>=', 1));
/** You swore to the Sons once, and are not theirs now. Never true of an heir who never swore. */
export const BROKE_FAITH: Condition = any(
  all(withSons, not(rung('>=', 1))),
  all(apartFromSons, any(flag(LET_DOWN), flagIs('h1.sons', 'sworn'))),
);
/** Something in you isn't the house's: a secret, or kindnesses that a loyal heir would not have done. */
const DOUBTS = any(GUILTY, { k: 'flag', flag: DOUBT, op: '>=', v: MISGIVINGS });

export type Standing = 'sworn' | 'trusted' | 'broke' | 'unasked';
const STANDINGS: Record<Standing, Condition> = {
  sworn: all(withSons, rung('>=', 2), sonsStand),
  trusted: all(withSons, rung('==', 1), sonsStand),
  broke: all(BROKE_FAITH, sonsStand),
  unasked: any(all(not(sonsStand), any(TRUSTED, BROKE_FAITH)), all(apartFromSons, not(BROKE_FAITH), DOUBTS)),
};
const LOYAL: Condition = all(apartFromSons, not(BROKE_FAITH), not(DOUBTS));
/** The Red's band whose odds this standing has. */
const BAND: Record<Standing, TrustBand> = { sworn: 'sworn', trusted: 'trusted', broke: 'alone', unasked: 'alone' };

/** Whoever married you answers for you too, by the fourth clause. They aren't of your blood, so the family rule passes them by. */
const spousePays: Effect[] = [
  opinion('spouse', -40),
  { k: 'npcTag', role: 'spouse', tag: FAMILY_PAID_TAG },
  remember('spouse', 'betrayed', 'you gave the Society their name along with your own'),
];

interface Way {
  label: string;
  stat: 'might' | 'cunning' | 'bearing';
  extra: Effect[];
  line: string;
  passText: string;
  failLine: string;
  failEnd: string;
}

const SOLDIERS: Way = {
  label: 'Wake your soldiers, and tell them what you mean to do',
  stat: 'might',
  extra: [opinion('lieutenant', 20), { k: 'garrison', loc: 'here', d: -10 }],
  line: '{player.name}, a Gold of the blood, turned their soldiers on their own masters at {here.name}.',
  passText:
    'You had written something. It’s no good, so you put it away, and tell them. There’s a long silence. "Is that all?" says ' +
    'somebody at the back. "We thought it was the pay." They don’t all come. The ones who come have brought their own ladders.',
  failLine:
    '{player.name}, a Gold of the blood, tried to turn their soldiers on their masters at {here.name}, and was cut down.',
  failEnd:
    'About half of them come out with you, and the other half have been told to expect it. It’s over in the time it takes to ' +
    'cross a yard. Somebody goes through your coat for papers, and finds a list with the names of your family on it, that you ' +
    'had been meaning to hide, and thanks you.',
};
const GATES: Way = {
  label: 'Go down and open the gates to the Sons',
  stat: 'cunning',
  extra: [{ k: 'garrison', loc: 'here', d: -15 }, opinion('ares', 15)],
  line: '{player.name}, a Gold of the blood, opened the gates of {here.name} to the Sons of Ares.',
  passText:
    'You sign the watch out, and sign the gates open, in the book, with the time. It’s habit. They come in past you in the dark ' +
    'for a quarter of an hour. Nobody says anything to you, except that one of them, going by, tells you to mind out.',
  failLine: '{player.name}, a Gold of the blood, tried to open {here.name} to the Sons of Ares, and the gates held.',
  failEnd:
    'The sergeant at the gate has a list of the hands that may sign for it, and yours has been taken off, since supper. You can ' +
    'hear them outside, waiting. You begin to shout to them to go back. You’ve got as far as the second word.',
};
const READING: Way = {
  label: 'Read the book aloud, to every mine there is',
  stat: 'bearing',
  extra: [
    { k: 'loc', loc: 'loc_lykos', field: 'resentment', d: -10 },
    { k: 'loc', loc: 'loc_yorkton', field: 'unrest', d: 15 },
  ],
  line: '{player.name}, a Gold of the blood, read the losses of Lykos to every mine on Mars, by name.',
  passText:
    'You begin at the beginning. It’s names, and what each of them weighed. It takes the Society eleven minutes to find the right ' +
    'door. At Lykos they had been ready for a year, and were only waiting for the shift bell. They tell you afterwards that it ' +
    'was good of you to read. You had got two of the names wrong.',
  failLine: '{player.name}, a Gold of the blood, tried to read the losses of Lykos to the mines, and was cut off.',
  failEnd:
    'You read for a whole minute before you see that the lamp isn’t lit. You’ve been reading to a cupboard. They’ve been standing ' +
    'behind you, very politely, until you came to the end of the column. In the morning the book is sent home to be continued, ' +
    'with a new pencil.',
};

const wayChoice = (w: Way, dc: number): ChoiceDef => ({
  label: w.label,
  tags: ['treason'],
  effects: [
    struck,
    {
      k: 'roll',
      stat: w.stat,
      dc,
      pass: [
        ending('rising'),
        set(SONS_FLAG, 'with'),
        ...ROSE,
        ...w.extra,
        ...spousePays,
        story(w.line),
        ...TO_WAR.rising,
      ],
      fail: [
        ending('fallen'),
        ...CRUSHED,
        story(w.failLine),
        // It is known whose child it was, whether it worked or not.
        { k: 'unmask' },
        { k: 'end', status: 'dead', text: w.failEnd },
      ],
      passText:
        `${w.passText} By the end of the week Lykos has thrown its masters out. In Agea somebody has sent for a list of ` +
        'everyone with your name.',
    },
  ],
});

const keep = (standing: Exclude<Standing, 'broke'>): ChoiceDef => ({
  label: 'Shut the book, and go to bed',
  effects: [
    struck,
    ending('gold'),
    set(SONS_FLAG, 'apart'),
    force('patron', 'power', 5),
    ...(standing === 'unasked' ? [] : [opinion('ares', -40)]),
    story('{player.name} was asleep on the night the mines rose.'),
    ...TO_WAR.gold,
  ],
  resultText:
    standing === 'unasked'
      ? 'You sleep quite well. It makes no difference to anybody. By the end of the week the mines have risen without you, Lykos ' +
        'first, and at breakfast somebody asks you for the marmalade.'
      : 'Nobody comes for you. They had other things to do that night, and did them. By the end of the week the mines have risen ' +
        'without you, Lykos first. There’s a strip of cloth in your glove, the same as ever. You turn it over. There’s nothing on ' +
        'either side.',
});

const waitForKnife = (cmd: CommandBand): ChoiceDef => ({
  label: 'Shut the book, and wait for the Sons’ knife',
  effects: [
    struck,
    set(SONS_FLAG, 'apart'),
    {
      k: 'roll',
      stat: 'might',
      dc: knifeDc(cmd),
      pass: [
        ending('gold'),
        set(KNIFE_FLAG),
        force('fac_sons', 'reserve', -5),
        story('Sons of Ares came for {player.name} in the night, and did not leave.'),
        ...TO_WAR.gold,
      ],
      fail: [
        ending('knifed'),
        story('{player.name} was killed in the night by the Sons of Ares.'),
        {
          k: 'end',
          status: 'dead',
          text:
            'There’s a stair in your house that creaks. Everyone who lives there knows to miss it. You’re lying awake, listening ' +
            'for it, and it doesn’t creak, and it doesn’t creak, and then the door opens. You must have told somebody about ' +
            'the stair, once, when you still told them things.',
        },
      ],
      passText:
        'You’ve been sitting behind the door since midnight with your boots on. There are three of them. Afterwards you light the ' +
        'lamp, and one of them has blue hands, up to the elbow. By the end of the week the mines have risen without you, Lykos ' +
        'first. They have to take up the carpet.',
    },
  ],
});

const MUSTER: Record<CommandBand, string> = {
  low: 'You’ve a few dozen soldiers who might come with you, if you asked, and you’ve never asked.',
  mid: 'You’ve a company of soldiers who’d follow you, and have.',
  high: 'There are ships that would move on a word from you, and garrisons that wouldn’t ask why.',
};
const CALL: Record<Standing, string> = {
  sworn: 'The strip of cloth in your glove says that all of the Sons will come, tonight, if you move first.',
  trusted: 'The strip of cloth in your glove says that some of the Sons will come, if you move first.',
  broke: 'The Sons have stopped writing. You swore to them, and they know where you sleep.',
  unasked: 'Nobody has asked you to do anything. If you did, you’d do it alone.',
};
const NOW = {
  ripe: 'The mines are half up already.',
  quiet: 'The mines are quiet, as a room is when you come in.',
};
/** Said on every wording, before anything is chosen. */
const COST = 'If you strike, everyone who shares your name will pay for it, whether it works or not.';

const MARRIED = flagIs(MATCH_FLAG, 'married');
const AND_THE_MATCH =
  'If you strike, everyone who shares your name will pay for it, whether it works or not. Under the fourth clause, so will the ' +
  'one you married.';
const NOBODY_LEFT =
  'If you strike, and it fails, you’ll die of it. There’s nobody left with your name to pay for it but you. You had thought ' +
  'that would make it easier.';
const strikeText = (rest: string): { text: string; variants: TextVariant[] } => {
  const say = (open: string, cost = COST): string => `${open} ${rest} ${cost}`;
  /** Your parent may have been relieved of the books by now (h3.books_lost), and then this one is what's left. */
  const withBook = (when: Condition[], open: string, cost?: string): TextVariant[] => [
    { when: [notFlag(BOOKS_LOST), ...when], text: say(open, cost) },
    {
      when: [flag(BOOKS_LOST), ...when],
      text: say('It’s late. They left you one of the Lykos books, an old one.', cost),
    },
  ];
  const late = 'It’s late, and you have the Lykos book open.';
  return {
    text: say('It’s late. You have the Lykos book open in front of you, and you aren’t adding anything up.'),
    variants: [
      {
        text: say(
          'You’ve let the lamp go down, and you’re sitting with the Lykos book on your knees, as they used to.',
        ),
      },
      ...withBook([...nobodyLeft, not(MARRIED)], late, NOBODY_LEFT),
      ...withBook([MARRIED], late, AND_THE_MATCH),
      ...withBook(
        [flag(UNSAID)],
        late,
        `${COST} You left two words out of an oath once. Nobody is going to go by that.`,
      ),
      {
        when: [flagIs(PRICE_FLAG, 'signed'), notFlag(BOOKS_LOST), not(MARRIED)],
        text: say('It’s late. You have the Lykos book open at the last page, and the name at the bottom is yours.'),
      },
      {
        when: [flag(BOOKS_LOST), not(MARRIED)],
        text: say('It’s late. They left you one of the Lykos books, an old one, and you have it open on your knees.'),
      },
    ],
  };
};

const cards: EventDef[] = STRIKE.command.flatMap(({ key: cmd }) =>
  (Object.keys(STANDINGS) as Standing[]).flatMap((standing) =>
    [true, false].map((ripe): EventDef => {
      const dc = strikeDc(cmd, BAND[standing], ripe);
      const ways = standing === 'sworn' || standing === 'trusted' ? [SOLDIERS, GATES, READING] : [SOLDIERS, READING];
      return {
        ...STRIKE_BASE,
        id: `h3.spine.07_strike_${cmd}_${standing}_${ripe ? 'ripe' : 'quiet'}`,
        cast: {
          ...kin,
          lieutenant: optional({ tags: ['a3-lieutenant'] }),
          ares: optional({ tags: ['ares'] }),
          spouse: optional({ tags: [MATCH_TAG, 'a3-friend'] }),
        },
        conditions: [...notYetStruck, commandIn(cmd), STANDINGS[standing], ripe ? RIPE : not(RIPE)],
        title: 'The Strike',
        ...strikeText(`${MUSTER[cmd]} ${CALL[standing]} ${ripe ? NOW.ripe : NOW.quiet}`),
        choices: [...ways.map((w) => wayChoice(w, dc)), standing === 'broke' ? waitForKnife(cmd) : keep(standing)],
      };
    }),
  ),
);

// ---------------------------------------------------------------------------------------------------------------
// The loyal night: the mines rise without you, and nobody asked.

const servedOn = (...extra: Effect[]): Effect[] => [
  struck,
  ending('gold'),
  force('patron', 'power', 5),
  ...extra,
  ...TO_WAR.gold,
];

const toCommand: ChoiceDef = {
  label: 'Dress, and go down to your soldiers',
  effects: servedOn(
    command(6),
    opinion('lieutenant', 8),
    story('{player.name} was at their post before it was light, on the morning the mines rose.'),
  ),
  resultText:
    'They’re drawn up in the yard already, in the wrong coats. They look at you as you come down the steps, all of them together, ' +
    'to see if you know what’s going to happen. You do up your top button. It seems to help them.',
};
const lookThemUp: ChoiceDef = {
  label: 'Get out the Lykos book, and look up who they are',
  effects: servedOn(
    morale(-8),
    { k: 'stat', stat: 'lore', d: 1 },
    story('{player.name} gave the garrisons the name of everyone at Lykos who could carry a rifle.'),
  ),
  resultText:
    'You know how many there are, and what they eat, and which of them can climb. You know who has a bad chest. By six you’ve a ' +
    'list, and the officers are very struck by it. "One would think that you’d met them," somebody says.',
};

const loyal: EventDef[] = [
  {
    ...STRIKE_BASE,
    id: 'h3.spine.07_x_loyal_home',
    cast: { parent: MOTHER_OR_FATHER, sibling: SIB, lieutenant: optional({ tags: ['a3-lieutenant'] }) },
    conditions: [...notYetStruck, LOYAL, not(patronIsSons)],
    title: 'Every lamp in the street',
    text:
      'At four in the morning somebody goes down the street, lighting the lamps. The mines have risen. It’s all of them, or it’s ' +
      'going to be, and Lykos was first. {parent.firstName} rings to tell you. "They’ve burned the tally office," says ' +
      '{parent.firstName}. "I expect they’ll want us." Behind them you can hear {sibling.firstName} looking for their boots. ' +
      'Nobody has asked you which side you’re on. It hasn’t crossed anybody’s mind.',
    choices: [
      toCommand,
      {
        label: 'Go home first',
        effects: servedOn(
          opinion('parent', 12),
          opinion('sibling', 6),
          command(-5),
          morale(4),
          story('{player.name} went home to their family, on the night the mines rose.'),
        ),
        resultText:
          'You’re all in the kitchen, in your coats, and there isn’t any bread, as the baker’s boy is a Red. {parent.firstName} has ' +
          'brought the ledger down, and is keeping a hand on it. {sibling.firstName} has buckled a razor on over their nightshirt. ' +
          '"Well," says {parent.firstName}. "We’re all here."',
      },
      lookThemUp,
    ],
  },
  {
    ...STRIKE_BASE,
    id: 'h3.spine.07_y_loyal',
    cast: { lieutenant: optional({ tags: ['a3-lieutenant'] }) },
    conditions: [...notYetStruck, LOYAL],
    title: 'Every lamp in the street',
    text:
      'At four in the morning somebody goes down the street, lighting the lamps. The mines have risen. It’s all of them, or it’s ' +
      'going to be, and Lykos was first. They’ve burned the tally office. An officer has come to your door, with no hat, to ask ' +
      'if you’ve heard, and to say that you’ll be wanted. Nobody has asked you which side you’re on. It hasn’t crossed ' +
      'anybody’s mind.',
    choices: [
      toCommand,
      {
        label: 'Ask the officer in, and find them a hat',
        effects: servedOn(
          command(-2),
          morale(5),
          story('{player.name} was at home, with the lamps lit, on the night the mines rose.'),
        ),
        resultText:
          'It’s one of your own, and too big. The officer sits on the edge of a chair in it, and drinks something, and tells you ' +
          'that they’d a Red to do their boots, a very decent one, for years. "I never thought to ask," says the officer. You ' +
          'wait, but that seems to be all of it.',
      },
      lookThemUp,
    ],
  },
];

export const heirAct3Strike: readonly EventDef[] = [...cards, ...loyal];
