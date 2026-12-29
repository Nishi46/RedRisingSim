import {
  CONFRONT_EXPOSURE,
  FAMILY_ANSWERED_FLAG,
  FAMILY_SPARED_FLAG,
  HELD_TAG,
  TREASON_FLAG,
} from '../../../sim/constants';
import type { CastRole, ChoiceDef, Condition, Effect, EventDef, TextVariant } from '../../../sim/events/dsl';
import { flag, fromTurn, gone, morale, notFlag, optional, set } from '../act1/spine';
import {
  SONS_FLAG,
  AGEA_CLERK,
  DIGGER,
  GUILTY,
  NURSE,
  NURSE_GONE,
  PARENT,
  YOUNGER,
  alive,
  any,
  chain,
  debt,
  doubt,
  exposure,
  flagIs,
  lykos,
  lykosHeld,
  lykosUnsafe,
  not,
  nurseAtHome,
  opinion,
  owesAtLeast,
  personal,
  remember,
  rep,
  reveal,
  treason,
} from './shared';

// The heir's Act 1, "The Ledger" (docs/GOLD_STORY.md): The Laurel → The Lie → The nurse → The list → The Sons → The
// black car. The engine draws the first eligible spine card in id order, so within a beat the letters are the order of
// preference, and the last letter needs nobody and nothing: that one is always eligible.
//
// Flags, for Acts 2-4 to read:
// - h1.beat1..h1.beat6
// - h1.laurel: 'handed' | 'asked' | 'slipped' | 'caught' (slipped, but a clerk found it)
// - h1.lie: 'joke' | 'told' | 'silent' (what you did after telling a miner about the rain)
// - h1.nurse: 'burned' | 'delivered' | 'reported' (the message in the hem)
// - h1.nurse_gone: the Board has them. The nurse is still alive in the world.
// - h1.list: 'signed' | 'refused' | 'struck' | 'bought'; h1.sibling_signed: the sibling signed in your place;
//   h1.sibling_stopped: and later gave it up, because of you
// - h1.hanged: 'eo' | 'clan' | 'told' (who was on the list; whether they died is in the world)
// - h1.sons: 'sworn' | 'helped' | 'refused'; h1.cellar_told: and you gave the Board the address
// - h1.parent_took: your parent took the blame for you, and died of it
// - h1.sibling_told: the sibling knows about the treason (they also carry knowsSecret)
// - h1.sibling: 'doubt' | 'duty' | 'truth'; h1.parent: 'duty' | 'quarrel' | 'silence' (what you said at the car)
// - h1.hem: you went to the Institute with something of the Sons' sewn into your coat
// - h1.questioned: the Board of Quality Control has been to the house, and somebody paid or lied
// - h1.horse_sold; h1.silver_gone: you gave your own creditor to the Board
// - h1.debt, h1.sibling_doubt: numbers (shared.ts)
// - treason (TREASON_FLAG): there is a secret to keep
// Tags: h1-told (you told them about the surface), h1-listed (they were on your list and lived), h1-cellar (the Red in
// the cellar), h1-clerk (has your altered list), h1-friend (a classmate you have known since you were four).

/** The first season each beat can fire: the black car comes in the twelfth season. */
export const HEIR_BEAT_FROM = { laurel: 0, lie: 2, nurse: 4, list: 6, sons: 9, car: 11 } as const;

const DC = {
  askAloud: 11,
  slipCount: 9,
  deliver: 9,
  strike: 11,
  strikeAlone: 11,
  lash: 12,
  lieToBoard: 12,
} as const;

/** Exposure each deed costs. */
const COST = {
  toldRain: 17,
  burned: 12,
  delivered: 17,
  followed: 14,
  struck: 19,
  struckSeen: 34,
  sworn: 24,
  helped: 14,
  silent: 7,
  hem: 7,
  toldSibling: 10,
} as const;

/** What a hanging does to Lykos. */
const HANGING_UNREST = 5;
const HANGING_RESENTMENT = 6;
/** Eo is on the list only when Lykos is already this restless: a song needs somebody ready to hear it. */
const SONG_UNREST_FROM = 38;

const SPINE = { act: 1, kind: 'spine', unique: true } as const;

// ---------------------------------------------------------------------------------------------------------------
// Beat 1: The Laurel

const laurelGate: Condition[] = [notFlag('h1.beat1'), fromTurn(HEIR_BEAT_FROM.laurel)];
const laurelDone = (how: string): Effect[] => [set('h1.beat1'), set('h1.laurel', how)];
/** A man of Lambda who can count. */
const LAMBDA_UNCLE: CastRole = { tags: ['sons-contact'] };

const laurel: EventDef[] = [
  {
    ...SPINE,
    id: 'h1.spine.01_a_laurel',
    cast: { parent: PARENT, uncle: LAMBDA_UNCLE },
    conditions: laurelGate,
    title: 'The Laurel',
    text:
      'Your house keeps the quota books for Lykos, and this quarter {parent.firstName} let you do the sums. Now you are ' +
      'standing in the common hall of the mine, a mile down, with the Laurel in your arms. It is a box of sugar and ' +
      'smokes with a ribbon on it. By your sums the clan Lambda won it. The card says Gamma. "It always says Gamma," ' +
      'says {parent.firstName}, and straightens your collar. "Off you go."',
    variants: [
      {
        text:
          'You have been practising how to hold the box. It is the Laurel, sugar and smokes with a ribbon round it, and ' +
          'all of Lykos has come to the common hall to see you give it away. {parent.firstName} keeps the quota books ' +
          'for the mine. This quarter you added them up yourself, twice, and the answer was Lambda both times. "Gamma," ' +
          '{parent.firstName} says in your ear. "Third row. Smile, they have come a long way." It is about forty yards.',
      },
      {
        text:
          'There is a boy at the front with grease to his elbows who has already started to smile. He is Lambda, and he ' +
          'has reason. You did the quota sums for Lykos this quarter, because {parent.firstName} thinks it is time you ' +
          'learned the family trade, and Lambda won by a street. You have the prize in your arms and a card with one ' +
          'word on it. The word is Gamma. {parent.firstName} is nodding you forward.',
      },
    ],
    choices: [
      {
        label: 'Hand Gamma the box',
        effects: [...laurelDone('handed'), opinion('parent', 8), rep('fac_augustus', 3), morale(-4)],
        resultText:
          'Gamma’s headman takes it in both hands. Both thumbs are split to the quick. You say the words, which are ' +
          'printed on the back of the card in case you forget. In the lift {parent.firstName} tells you that you were ' +
          'audible, which is high praise.',
      },
      {
        label: 'Ask, aloud, why it isn’t Lambda',
        effects: [
          ...laurelDone('asked'),
          opinion('parent', -10),
          {
            k: 'roll',
            stat: 'bearing',
            dc: DC.askAloud,
            pass: [morale(3), lykos('resentment', 4), lykos('unrest', 3)],
            fail: [morale(-5)],
            passText:
              'You could hear the ribbon move. "The arithmetic is a little old for you," says {parent.firstName}, quite ' +
              'kindly, to nine hundred people. Not one of them is looking at {parent.firstName}. They are looking at ' +
              'Gamma. That night somebody breaks the headman’s hands.',
            failText:
              'Your voice goes up at the end. {parent.firstName} laughs, so the Grays laugh, so the hall does. Gamma ' +
              'gets the box. You get a new nickname from the lift crew, and nobody will tell you what it means.',
          },
        ],
      },
      {
        label: 'Slip the true count to somebody in Lambda',
        effects: [
          ...laurelDone('slipped'),
          {
            k: 'roll',
            stat: 'cunning',
            dc: DC.slipCount,
            pass: [
              opinion('uncle', 8),
              morale(-2),
              lykos('resentment', 3),
              remember(
                'uncle',
                'witnessed',
                'you slipped them the true count of the Laurel, folded into a smoke packet',
              ),
            ],
            fail: [set('h1.laurel', 'caught'), debt(1), opinion('parent', -8)],
            passText:
              'You choose a man of theirs drinking by himself at the back, and drop it as you pass. {uncle.firstName}, ' +
              'somebody calls him. He reads it, folds it small, and lights his smoke with it. "We can count," he says.',
            failText:
              'A clerk picks it up before you are out of the hall. {parent.firstName} buys it back that evening. ' +
              '"An indiscretion," says {parent.firstName}, writing the sum in the household book, where you will see it.',
          },
        ],
      },
    ],
  },
  {
    ...SPINE,
    id: 'h1.spine.01_b_clerk',
    conditions: laurelGate,
    title: 'The Laurel',
    text:
      'Your house keeps the quota books for Lykos, so somebody from your house has to give away the Laurel. This quarter ' +
      'it is you, a mile underground, with a box of sugar and smokes in your arms and a clerk to tell you where to stand. ' +
      'You did the sums yourself. Lambda won. The card in your hand says Gamma, and so does the clerk.',
    choices: [
      {
        label: 'Hand Gamma the box',
        effects: [...laurelDone('handed'), rep('fac_augustus', 3), morale(-4)],
        resultText: 'The headman takes it in both hands. "Very audible," the clerk says, in the lift.',
      },
      {
        label: 'Ask, aloud, why it isn’t Lambda',
        effects: [...laurelDone('asked'), rep('fac_augustus', -3), lykos('resentment', 4), morale(2)],
        resultText:
          'The clerk says the arithmetic is a little old for you. The hall is very quiet. All of them are looking at Gamma.',
      },
    ],
  },
];

// ---------------------------------------------------------------------------------------------------------------
// Beat 2: The Lie

const lieGate: Condition[] = [flag('h1.beat1'), notFlag('h1.beat2'), fromTurn(HEIR_BEAT_FROM.lie)];
const lieDone = (how: string): Effect[] => [set('h1.beat2'), set('h1.lie', how)];
const WHY = 'h1.spine.02_why';

/** The same three answers to a miner who has just heard about the rain; only the setting changes. */
interface LieScene {
  id: string;
  title: string;
  conditions: Condition[];
  text: string;
  variants?: TextVariant[];
  joke: string;
  jokeResult: string;
  toldResult: string;
  silentResult: string;
}

const lieCard = (s: LieScene): EventDef => ({
  ...SPINE,
  id: s.id,
  cast: { parent: PARENT, miner: DIGGER },
  conditions: [...lieGate, ...s.conditions],
  title: s.title,
  text: s.text,
  ...(s.variants ? { variants: s.variants } : {}),
  choices: [
    {
      label: s.joke,
      effects: [
        ...lieDone('joke'),
        opinion('parent', 6),
        opinion('miner', -10),
        morale(-4),
        remember('miner', 'wronged', 'you told them about the rain, and then said it was a joke'),
        chain(WHY),
      ],
      resultText: s.jokeResult,
    },
    {
      label: 'Tell {miner.firstName} it is true',
      effects: [
        ...lieDone('told'),
        ...treason(COST.toldRain),
        reveal('miner'),
        opinion('miner', 20),
        { k: 'npcTag', role: 'miner', tag: 'h1-told' },
        remember('miner', 'witnessed', 'you told them that it rains on Mars'),
        lykos('resentment', 4),
        lykos('unrest', 3),
        morale(4),
        chain(WHY),
      ],
      resultText: s.toldResult,
    },
    {
      label: 'Say nothing more, and look at your boots',
      effects: [
        ...lieDone('silent'),
        opinion('parent', 2),
        morale(-13),
        {
          k: 'kill',
          role: 'miner',
          cause: 'asked an overseer what rain was, and was moved to the deep galleries, and was lost there',
        },
        chain(WHY),
      ],
      resultText: s.silentResult,
    },
  ],
});

const lie: EventDef[] = [
  lieCard({
    id: 'h1.spine.02_a_known',
    title: 'What it’s like',
    conditions: [{ k: 'world', field: 'lieRevealed', v: true }],
    text:
      'Everyone at Lykos has seen the Sons’ broadcast: the cities, the grass, the open sky. The official word is that it ' +
      'was made on Luna, to upset people. You are waiting for the lift with {parent.firstName} when the hand who works ' +
      'it, {miner.firstName}, says to the wall, "Is it cold? The rain?" You have said "Not in summer" before you have ' +
      'thought about it. {parent.firstName} looks at you.',
    joke: 'Say you meant on Luna',
    jokeResult:
      '"On Luna," says {miner.firstName}. "Of course." The cage goes up. {miner.firstName} watches your feet, then your ' +
      'boots, then the bottom of the cage, until there is nothing left of you to watch.',
    toldResult:
      'You wait until {parent.firstName} is signing the register. "It’s true," you say. "All of it was true." ' +
      '{miner.firstName} nods for some time. "My sister said it was," says {miner.firstName}. "I hit her."',
    silentResult:
      'Nobody says anything all the way up. By supper there is a note beside {parent.firstName}’s plate. One lift hand, ' +
      'moved to the deep galleries. In the next quarter’s book you find the line, ruled off, very straight.',
  }),
  lieCard({
    id: 'h1.spine.02_b_windows',
    title: 'The noise on the roof',
    conditions: [lykosUnsafe],
    text:
      'With Lykos as it is, nobody goes down there. Instead one of its miners has been brought up to Agea to answer for ' +
      'a tally, in a closed car, to a room with boards over the windows. {miner.firstName} answers everything ' +
      '{parent.firstName} asks, and keeps looking at the ceiling. "What’s that noise?" It has been at it since morning. ' +
      '"Only the rain," you say. {miner.firstName} smiles, and waits for the rest of the joke.',
    joke: 'Let it be a joke',
    jokeResult:
      '"It’s the pipes," you say, and laugh. After a moment {miner.firstName} laughs too, harder than it deserves. The ' +
      'rain goes on. {parent.firstName} turns a page, loudly, until the interview is over.',
    toldResult:
      'You wait until {parent.firstName} goes out to find a pen. "It’s water," you say. "It falls. There are parks." ' +
      '{miner.firstName} goes on smiling for a while. Then {miner.firstName} asks, very politely, if you would stop.',
    silentResult:
      'You look at your boots, and the rain fills in the rest. The closed car goes back that night. By supper the next ' +
      'day there is a note beside {parent.firstName}’s plate: one hand, moved to the deep galleries. You find the line ' +
      'in the next quarter’s book, ruled off, very straight.',
  }),
  lieCard({
    id: 'h1.spine.02_c_parks',
    title: 'Small talk',
    conditions: [],
    text:
      'The lift at Lykos is slow, and the hand who works it, {miner.firstName}, has found you a cup of water. To be civil ' +
      'you say that the parks at Agea smell of cut grass this week, and that you wish it would rain. {miner.firstName} ' +
      'smiles, and waits, the way one waits for the end of a joke. "Rain," says {miner.firstName}. "Up there. Outside." ' +
      'You look at {parent.firstName}. It had never crossed your mind that nobody had told them.',
    variants: [
      {
        text:
          '{parent.firstName} has papers to sign at Lykos, so you wait by the lift with the hand who works it. You run out ' +
          'of things to say quite soon. "It was raining when we left," you tell {miner.firstName}. "The parks will be ' +
          'mud." {miner.firstName} looks pleased, and leans in for the rest of it. Then the smile goes a little stiff. ' +
          '"What parks?" You had thought it was only that nobody let them out. You see now that they think there is no out.',
      },
    ],
    joke: 'Say you were making fun',
    jokeResult:
      '"Outside!" you say, and laugh, and after a moment {miner.firstName} laughs too, harder than it deserves. ' +
      '{parent.firstName} squeezes your shoulder on the way up. "That was quick," says {parent.firstName}. "It would ' +
      'have been quicker not to begin."',
    toldResult:
      'You wait until {parent.firstName} is signing the register. "It’s true," you say. "There are parks. There have ' +
      'been for hundreds of years." {miner.firstName} goes on smiling for a while. Then {miner.firstName} asks, very ' +
      'politely, if you would stop.',
    silentResult:
      'Nobody says anything all the way up. By supper there is a note beside {parent.firstName}’s plate. One lift hand, ' +
      'moved to the deep galleries. In the next quarter’s book you find the line, ruled off, very straight.',
  }),
  {
    ...SPINE,
    id: 'h1.spine.02_d_alone',
    conditions: lieGate,
    title: 'Small talk',
    text:
      'You take the tally to Lykos by yourself this season. At the lift you say, to be civil, that it is raining in Agea. ' +
      'The Red who works the cage smiles and waits for the end of the joke. "Up there," says the Red. "Outside." It had ' +
      'never crossed your mind that nobody had told them.',
    choices: [
      {
        label: 'Say you were making fun',
        effects: [...lieDone('joke'), morale(-4)],
        resultText: 'You laugh. So does the Red, harder than it deserves. The clerk beside you lets out a breath.',
      },
      {
        label: 'Say that it is true',
        effects: [...lieDone('told'), ...treason(COST.toldRain), lykos('resentment', 4), morale(4)],
        resultText: 'The Red goes on smiling for a while, and then asks, very politely, if you would stop.',
      },
    ],
  },
];

const why: EventDef = {
  ...SPINE,
  id: WHY,
  trigger: 'chain',
  cast: { parent: PARENT },
  title: 'After supper',
  text:
    '{parent.firstName} explains it over a pear, peeling it in one long strip, as they used to when you were ill. "They ' +
    'think they are the first people on a dead world," says {parent.firstName}, "and that one day there will be a sky ' +
    'here because of them. They get up for that. What would you like to give them instead? A park?" The strip comes away ' +
    'whole. "I don’t say it is nice. I say you must never take it from them." You are given the first slice.',
  variants: [
    {
      when: [{ k: 'world', field: 'lieRevealed', v: true }],
      text:
        '{parent.firstName} explains it over a pear, peeling it in one long strip. "It was a kindness," says ' +
        '{parent.firstName}. "They thought they were making a world. They got up for that. Now some of them have seen a ' +
        'holo, and they get up all the same, because there is still a quota, and they haven’t even that." The strip ' +
        'comes away whole. "Those people did not set anyone free. They only told them." You are given the first slice.',
    },
    {
      text:
        'After supper {parent.firstName} moves the lamp so that you can see each other. "Your great-aunt told one," says {parent.firstName}. "An old digger. Took the digger up, and showed off the parks. And the digger asked how long they had been there, and was told, oh, always. That was somebody who had buried two children, for the sake of the parks." They cut up a pear, ' +
        'and put the first slice on your plate. "Never dug again. Just sat. Your great-aunt had expected to be thanked."',
    },
  ],
  choices: [
    {
      label: 'Say that you understand',
      effects: [opinion('parent', 8)],
      resultText:
        'You do, is the trouble. It holds together from every side. {parent.firstName} puts a hand on your head for a ' +
        'moment, the way one checks for fever.',
    },
    {
      label: 'Say that they ought to be told',
      effects: [opinion('parent', -6), morale(2)],
      resultText:
        '"Yes," says {parent.firstName}. "I wrote an essay on it, at your age. It took a prize." They eat the core, as ' +
        'they always do, and leave nothing on the plate but the stalk.',
    },
    {
      label: 'Ask what happens to people who tell them',
      effects: [{ k: 'stat', stat: 'lore', d: 1 }, opinion('parent', -2), morale(-4)],
      resultText:
        '"There is a column for it," says {parent.firstName}, and shows you where. You have added that column up. You ' +
        'thought it was tools.',
    },
  ],
};

// ---------------------------------------------------------------------------------------------------------------
// Beat 3: The nurse

const nurseGate: Condition[] = [flag('h1.beat2'), notFlag('h1.beat3'), fromTurn(HEIR_BEAT_FROM.nurse)];
const nurseDone = (how: string): Effect[] => [set('h1.beat3'), set('h1.nurse', how)];

const nurse: EventDef[] = [
  {
    ...SPINE,
    id: 'h1.spine.03_a_hem',
    cast: { nurse: NURSE, parent: optional(PARENT) },
    conditions: [...nurseGate, nurseAtHome],
    title: 'The hem',
    text:
      '{nurse.firstName} raised you, and has let your coats down every year since you could stand. This morning the hem of ' +
      'your school coat is stiff. You unpick an inch of it. There is a strip of cloth inside, with very small writing: a ' +
      'street, a bell, and a column of figures. You know the figures. They are out of the Lykos book, in the study, which ' +
      'is locked. Down the passage {nurse.firstName} is singing to the iron.',
    variants: [
      {
        text:
          'The hem of your school coat scratches. You have complained of it before, and {nurse.firstName}, who raised you, ' +
          'said it was the cheap lining. Today you take the scissors to it. Inside is a strip of cloth, written on in a ' +
          'hand you learned to read from: a street, a bell, and last quarter’s figures for Lykos. You wear that coat ' +
          'through the citadel gate six days a week. Nobody has ever searched it. {nurse.firstName} must have thought of ' +
          'that.',
      },
    ],
    choices: [
      {
        label: 'Burn it, and say nothing',
        effects: [...nurseDone('burned'), ...treason(COST.burned), reveal('nurse'), opinion('nurse', 4), morale(-9)],
        resultText:
          'It burns with a smell of hair. The coat comes back from the wash that week with the hem resewn, in smaller ' +
          'stitches. {nurse.firstName} cuts your toast into four, which nobody has done since you were six, and neither ' +
          'of you says a word about any of it.',
      },
      {
        label: 'Sew it up again, and wear the coat to that street',
        effects: [
          ...nurseDone('delivered'),
          ...treason(COST.delivered),
          reveal('nurse'),
          opinion('nurse', 10),
          rep('fac_sons', 8),
          remember('nurse', 'witnessed', 'you carried what was in the hem, and knew what it was'),
          {
            k: 'roll',
            stat: 'cunning',
            dc: DC.deliver,
            pass: [],
            fail: [exposure(COST.followed), morale(-7)],
            passText:
              'At the bell a fruit seller offers to brush your coat for you, and does. You buy a pear, so as to have been ' +
              'there for something. When you get home {nurse.firstName} looks at your stitches for a long time.',
            failText:
              'At the bell a fruit seller brushes your coat for you. It is done in a moment. Across the street a Gray is ' +
              'eating a bun and looking at the crest on your sleeve, wondering what it wants down here.',
          },
        ],
      },
      {
        label: 'Take it to the Board of Quality Control',
        effects: [
          ...nurseDone('reported'),
          set(NURSE_GONE),
          { k: 'npcTag', role: 'nurse', tag: HELD_TAG },
          opinion('nurse', -60),
          opinion('parent', 4),
          rep('fac_augustus', 10),
          remember('nurse', 'betrayed', 'you gave the strip from the hem to the Board'),
          morale(-12),
          personal('{nurse.name} was taken from the house by the Board of Quality Control, on a child’s word.'),
        ],
        resultText:
          'They come while you are at fencing. {nurse.firstName} asked whether there was time to finish the sleeve, and ' +
          'they were good enough to wait. The coat is on your bed when you get in. Both sleeves are done.',
      },
    ],
  },
  {
    ...SPINE,
    id: 'h1.spine.03_b_box',
    conditions: nurseGate,
    title: 'The hem',
    text:
      'The nurse’s room has to be cleared, and nobody else will do it. There is one box. Under the thread and the good ' +
      'scissors is the coat you wore when you were nine, with its hem still stiff. You unpick an inch. There is a strip of ' +
      'cloth inside: a street, a bell, and figures out of the Lykos book. You must have walked through the citadel gate ' +
      'with that for a year.',
    choices: [
      {
        label: 'Burn it, and say nothing',
        effects: [...nurseDone('burned'), ...treason(COST.burned), morale(-4)],
        resultText: 'It burns with a smell of hair. You keep the scissors.',
      },
      {
        label: 'Go to that street',
        effects: [...nurseDone('delivered'), ...treason(COST.delivered), rep('fac_sons', 8), morale(-2)],
        resultText:
          'There is a fruit seller at the bell, who takes the strip, and asks who sent you. You say who. The fruit seller ' +
          'gives you a pear and will not take any money for it.',
      },
      {
        label: 'Take it to the Board of Quality Control',
        effects: [...nurseDone('reported'), rep('fac_augustus', 10), morale(-12)],
        resultText:
          'They thank you. There is nobody left to arrest, so they take in the laundry, eleven Browns, to ask who the ' +
          'nurse talked to. Nine come back.',
      },
    ],
  },
];

// ---------------------------------------------------------------------------------------------------------------
// Beat 4: The list

const listGate: Condition[] = [flag('h1.beat3'), notFlag('h1.beat4'), fromTurn(HEIR_BEAT_FROM.list)];
const listDone = (how: string): Effect[] => [set('h1.beat4'), set('h1.list', how)];

type Condemned = 'told' | 'eo' | 'clan';
const HANGED_BY = 'was hanged at Lykos, by an order signed at breakfast in Agea';
const hang: Effect[] = [
  { k: 'kill', role: 'condemned', cause: HANGED_BY },
  lykos('unrest', HANGING_UNREST),
  lykos('resentment', HANGING_RESENTMENT),
];
const lives: Effect[] = [
  { k: 'npcTag', role: 'condemned', tag: 'h1-listed' },
  remember('condemned', 'spared', 'you had their name taken off the hanging list'),
  opinion('condemned', 10),
];

const listChoices = (who: Condemned): ChoiceDef[] => [
  {
    label: 'Sign under {parent.firstName}',
    effects: [
      ...listDone('signed'),
      set('h1.hanged', who),
      ...hang,
      opinion('parent', 10),
      opinion('sibling', 4),
      rep('fac_augustus', 5),
      morale(-10),
    ],
    resultText:
      'It is a very good pen. {parent.firstName} blots your name for you, and for a moment has hold of your hand, as when ' +
      'you were learning your letters. The page goes back down on the noon car. {sibling.firstName} asks for the ' +
      'marmalade.',
  },
  {
    label: 'Put the pen down',
    effects: [
      ...listDone('refused'),
      set('h1.hanged', who),
      set('h1.sibling_signed'),
      ...hang,
      opinion('parent', -12),
      opinion('sibling', -4),
      morale(-13),
    ],
    resultText:
      '"Then it can wait," says {parent.firstName}. It does not have to. {sibling.firstName} has come round the table and ' +
      'is studying the space. "Is it just my first name?" {sibling.firstName} asks. "Or the whole of it?"',
  },
  {
    label: 'Offer to carry it to the clerk, and change the name',
    effects: [
      ...listDone('struck'),
      set('h1.hanged', who),
      {
        k: 'roll',
        stat: 'cunning',
        dc: DC.strike,
        pass: [...treason(COST.struck), ...lives, morale(2)],
        fail: [
          ...treason(COST.struckSeen),
          ...hang,
          morale(-14),
          reveal('clerk'),
          { k: 'npcTag', role: 'clerk', tag: 'h1-clerk' },
          opinion('clerk', -10),
        ],
        passText:
          'You write in somebody who died in the spring. It is close work, on a stair, with your tongue between your teeth. ' +
          'The dead hang very well, on paper. {condemned.firstName} goes back on shift and will never know what to make of it.',
        failText:
          'The clerk has been nineteen years in that office, and knows who died in the spring. The clerk puts it right ' +
          'without a word, sends it down, and files your copy. {condemned.firstName} hangs on the fifth day.',
      },
    ],
  },
  {
    label: 'Ask what it would cost to make it the lash',
    effects: [
      set('h1.hanged', who),
      {
        k: 'roll',
        stat: 'bearing',
        dc: DC.lash,
        pass: [...listDone('bought'), debt(1), opinion('parent', -4), ...lives, morale(-7)],
        fail: [...listDone('refused'), ...hang, opinion('parent', -8), morale(-13)],
        passText:
          '{parent.firstName} knows to the penny. A rope is charged to the mine and a whipping to the house. They sigh, and ' +
          'write it down among the household bills. {condemned.firstName} gets forty. The surgeon’s note says there is no ' +
          'reason why one shouldn’t dig with the other arm.',
        failText:
          '"More than we have," says {parent.firstName}, and shows you, on the back of an envelope. It really is. The page ' +
          'goes down on the noon car with one signature. It turns out that one is enough.',
      },
    ],
  },
];

const listCast = (condemned: CastRole): Record<string, CastRole> => ({
  parent: PARENT,
  sibling: YOUNGER,
  condemned,
  clerk: optional(AGEA_CLERK),
});

const list: EventDef[] = [
  {
    ...SPINE,
    id: 'h1.spine.04_a_told',
    cast: listCast({ color: ['red'], tags: ['h1-told'] }),
    conditions: [...listGate, lykosHeld],
    title: 'The list',
    text:
      'The list comes up from Lykos with the breakfast tray. It is one sheet. {parent.firstName} has signed it, and turns ' +
      'it round on the cloth, and holds out the pen. "It’s time," says {parent.firstName}. "I was younger." There is one name, and you know it: {condemned.name}. The offence is written beside it. Spreading a false report, namely, that ' +
      'it rains. There is a space under {parent.firstName}’s hand about as long as your name.',
    choices: listChoices('told'),
  },
  {
    ...SPINE,
    id: 'h1.spine.04_b_song',
    cast: listCast({ npc: 'npc_eo', color: ['red'] }),
    conditions: [
      ...listGate,
      lykosHeld,
      { k: 'loc', loc: 'loc_lykos', field: 'unrest', op: '>=', v: SONG_UNREST_FROM },
    ],
    title: 'The list',
    text:
      'The list comes up from Lykos with the breakfast tray. It is one sheet. {parent.firstName} has signed it, and turns ' +
      'it round on the cloth, and holds out the pen. "It’s time," says {parent.firstName}. "I was younger." There is one ' +
      'name: {condemned.name}. Age, the same as yours. Offence, a song. It doesn’t say which, so everyone will know which. There is ' +
      'a space under {parent.firstName}’s hand about as long as your name.',
    variants: [
      {
        text:
          '"You did the sums," says {parent.firstName}. "You had better see what they are for." The sheet beside your egg is ' +
          'an order from Lykos, with {parent.firstName}’s name at the bottom and room for another. {condemned.name}, it ' +
          'says. Sang, in the common hall, after being told to stop. The date of birth is a week from yours. ' +
          '{sibling.firstName} has stopped chewing. {parent.firstName} wipes the nib, and holds the pen out to you by the ' +
          'wrong end, as one passes scissors.',
      },
    ],
    choices: listChoices('eo'),
  },
  {
    ...SPINE,
    id: 'h1.spine.04_c_clan',
    cast: listCast(DIGGER),
    conditions: [...listGate, lykosHeld],
    title: 'The list',
    text:
      'The list comes up from Lykos with the breakfast tray. It is one sheet. {parent.firstName} has signed it, and turns ' +
      'it round on the cloth, and holds out the pen. "It’s time," says {parent.firstName}. "I was younger." There is one ' +
      'name: {condemned.name}. Offence, one crate, from the ration store. There is a space under {parent.firstName}’s hand ' +
      'about as long as your name. {sibling.firstName} has stopped chewing.',
    variants: [
      {
        when: [{ k: 'happened', type: 'riot', at: 'loc_lykos', within: 3 }],
        text:
          'There has been a riot at Lykos, and somebody has to have started it. The garrison has settled on ' +
          '{condemned.name}. The order comes up with the breakfast tray, and {parent.firstName} signs it between the egg ' +
          'and the toast, and turns it round to you. "It’s time," says {parent.firstName}, holding out the pen. "I was ' +
          'younger." There is a space at the bottom about as long as your name. {sibling.firstName} has stopped chewing.',
      },
      {
        when: [{ k: 'happened', type: 'quota_shortfall', at: 'loc_lykos', within: 2 }],
        text:
          'Lykos missed its quota, and there is a form for that. It comes up with the breakfast tray. {condemned.name}, it ' +
          'says: third short tally. {parent.firstName} has signed, and turns it round on the cloth, and holds out the pen. ' +
          '"You did the sums," says {parent.firstName}, quite gently. "This is the bottom line of them." There is a space ' +
          'there about as long as your name. {sibling.firstName} has stopped chewing.',
      },
    ],
    choices: listChoices('clan'),
  },
  {
    // Lykos has changed hands: the old book still has its last page.
    ...SPINE,
    id: 'h1.spine.04_d_lost',
    cast: listCast(DIGGER),
    conditions: listGate,
    title: 'The last page',
    text:
      'Lykos belongs to somebody else now, and your house keeps the books of a mine it can’t visit. But the garrison ' +
      'brought a prisoner out with it, and the old order still wants signing. {condemned.name}, it says. ' +
      '{parent.firstName} has done their half over breakfast, and holds out the pen. "It’s time," says {parent.firstName}. ' +
      '"I was younger." {sibling.firstName} has stopped chewing.',
    choices: listChoices('clan'),
  },
  {
    // Your parent or your sibling isn't there to sit at the table.
    ...SPINE,
    id: 'h1.spine.04_e_clerk',
    cast: { condemned: DIGGER },
    conditions: listGate,
    title: 'The list',
    text:
      'A clerk brings the list to you, on a tray, because the Lykos orders are signed by your house and the clerk is not ' +
      'particular whose hand it is. There is one name on it: {condemned.name}. There is a space about as long as yours. The ' +
      'clerk has brought a pen, in case, and stands admiring the ceiling.',
    choices: [
      {
        label: 'Sign it',
        effects: [...listDone('signed'), set('h1.hanged', 'clan'), ...hang, rep('fac_augustus', 5), morale(-14)],
        resultText: 'It is very quick. The clerk blots it, and says that your parent’s hand was just the same.',
      },
      {
        label: 'Say that you won’t',
        effects: [...listDone('refused'), set('h1.hanged', 'clan'), ...hang, rep('fac_augustus', -8), morale(-9)],
        resultText:
          '"Quite so," says the clerk, and takes out a stamp. It has your family’s name on it. They have had it for years, ' +
          'for when people are away.',
      },
      {
        label: 'Change the name, and then sign it',
        effects: [
          ...listDone('struck'),
          set('h1.hanged', 'clan'),
          {
            k: 'roll',
            stat: 'cunning',
            dc: DC.strikeAlone,
            pass: [...treason(COST.struck), ...lives, morale(-3)],
            fail: [...treason(COST.struckSeen), ...hang, morale(-11)],
            passText:
              'You ask for a glass of water. By the time it comes, the order is for somebody who died in the spring. The ' +
              'clerk reads it, and reads you, and takes the tray away.',
            failText:
              'The clerk comes back with the water sooner than you thought. "I’ll put that right for you," says the clerk. ' +
              '{condemned.firstName} hangs on the fifth day.',
          },
        ],
      },
    ],
  },
  {
    ...SPINE,
    id: 'h1.spine.04_f_blank',
    conditions: listGate,
    title: 'The list',
    text:
      'A clerk brings you an order from Lykos to sign. The place for the name is empty. There is trouble with the records, ' +
      'the clerk explains, and they will write one in when they have someone. It only wants the signature.',
    choices: [
      {
        label: 'Sign it',
        effects: [...listDone('signed'), rep('fac_augustus', 5), morale(-12)],
        resultText: 'The clerk blots it. "Whoever it is," says the clerk, "will be very grateful to have it settled."',
      },
      {
        label: 'Say that you won’t',
        effects: [...listDone('refused'), rep('fac_augustus', -8), morale(-4)],
        resultText: '"Quite so," says the clerk, and takes out a stamp with your family’s name on it.',
      },
    ],
  },
];

// ---------------------------------------------------------------------------------------------------------------
// Beat 5: The Sons

const sonsGate: Condition[] = [flag('h1.beat4'), notFlag('h1.beat5'), fromTurn(HEIR_BEAT_FROM.sons)];
const sonsDone = (how: string): Effect[] => [
  set('h1.beat5'),
  set('h1.sons', how),
  set(SONS_FLAG, how === 'sworn' ? 'with' : 'apart'),
];
/** Any Red of a Sons cell, but nobody the books know: Dancer and Harmony would not sit in a cellar for this. */
const CELLAR: CastRole = { color: ['red'], tags: ['sons-cell', 'filler'] };

const metInCellar: Effect[] = [reveal('contact'), { k: 'npcTag', role: 'contact', tag: 'h1-cellar' }];

const sonsChoices = (opts: { contact: boolean; nurse: boolean }): ChoiceDef[] => [
  {
    label: 'Say you will copy the books for them, every quarter',
    effects: [
      ...sonsDone('sworn'),
      ...treason(COST.sworn),
      rep('fac_sons', 20),
      morale(2),
      ...(opts.contact ? [...metInCellar, opinion('contact', 12)] : []),
      ...(opts.nurse ? [opinion('nurse', 8)] : []),
    ],
    resultText:
      '"You’ll copy them once," says the Red, "and we’ll see if they’re right. We’ve another copy. Then we’ll see." ' +
      'Nobody shakes your hand. You are told which stair creaks, and to miss it on the way up.',
  },
  {
    label: 'Give them one page, and say it is the last',
    effects: [
      ...sonsDone('helped'),
      ...treason(COST.helped),
      rep('fac_sons', 8),
      morale(-8),
      ...(opts.contact ? [...metInCellar, opinion('contact', -5)] : []),
      ...(opts.nurse ? [opinion('nurse', -4)] : []),
    ],
    resultText:
      'It is the winter ration table. The Red reads it standing up, and then sits down. "They’ve got it worked out by ' +
      'weight," says the Red. "What we weigh." You say you are sorry. The Red says that people often are, once.',
  },
  {
    label: 'Go home, and say nothing to anyone',
    effects: [...sonsDone('refused'), ...treason(COST.silent), rep('fac_sons', -5), morale(-12)],
    resultText:
      'Nobody stops you. By the statute it is already a crime to have been down there and not said so. You read the statute ' +
      'twice that evening, and then your part of the quota tables, and get them all right.',
  },
  {
    label: 'Go home, and write to the Board',
    effects: [
      ...sonsDone('refused'),
      set('h1.cellar_told'),
      rep('fac_sons', -25),
      rep('fac_augustus', 12),
      morale(-8),
      ...(opts.contact
        ? [
            {
              k: 'kill',
              role: 'contact',
              cause: 'was taken in a dyer’s cellar in Agea, and shot in the yard',
            } as Effect,
          ]
        : []),
      ...(opts.nurse
        ? [
            set(NURSE_GONE),
            { k: 'npcTag', role: 'nurse', tag: HELD_TAG } as Effect,
            opinion('nurse', -60),
            remember('nurse', 'betrayed', 'you wrote to the Board about the cellar they took you to'),
          ]
        : []),
    ],
    resultText: opts.nurse
      ? 'The letter is four lines long. You leave out who took you there, and they ask, and you find that you have told ' +
        'them. The dyer’s is shut the next time you pass. {nurse.firstName}’s apron is still on its hook.'
      : 'The letter is four lines long. The next time you pass the dyer’s it is shut, and somebody has washed the yard. A ' +
        'card comes from the Board to thank you. It is printed, with a space for the name.',
  },
];

const sons: EventDef[] = [
  {
    ...SPINE,
    id: 'h1.spine.05_a_thread',
    cast: { nurse: NURSE, contact: CELLAR },
    conditions: [...sonsGate, nurseAtHome],
    title: 'The dyer’s cellar',
    text:
      '{nurse.firstName} takes you to the lower city to match a thread. The dyer’s shop has a cellar, and behind the ' +
      'vats a Red is sitting on a crate with arms blue to the elbow. "You can call me {contact.firstName}," says the ' +
      'Red. "Say me a name out of your book. Any one. Somebody who dug." You know exactly one. You say it. "Yes," says ' +
      '{contact.firstName}, after a time. "We heard about that one. We wondered if you had."',
    variants: [
      {
        when: [any(flagIs('h1.list', 'struck'), flagIs('h1.list', 'bought'))],
        text:
          '{nurse.firstName} takes you to the lower city to match a thread. The dyer’s shop has a cellar, and behind the ' +
          'vats a Red is sitting on a crate with arms blue to the elbow. "You can call me {contact.firstName}," says the ' +
          'Red. "I hear you fiddled with a hanging. One. There’s been eleven since the spring." The Red looks at your ' +
          'boots, which are good ones. "Tell me why I’d sit in a cellar with you."',
      },
    ],
    choices: sonsChoices({ contact: true, nurse: true }),
  },
  {
    ...SPINE,
    id: 'h1.spine.05_b_stitch',
    cast: { contact: CELLAR },
    conditions: sonsGate,
    title: 'The dyer’s cellar',
    text:
      'Your coat comes back from the dyer’s with an address stitched inside the collar, in thread the colour of the cloth. ' +
      'You should burn it. You go on your free afternoon. There is a cellar with vats, and behind the vats a Red with arms ' +
      'blue to the elbow. "Call me {contact.firstName}," says the Red. "You had a nurse once who worked with us. We’d like ' +
      'to know what sort of person got brought up by that."',
    variants: [
      {
        when: [flagIs('h1.nurse', 'reported')],
        text:
          'Your coat comes back from the dyer’s with an address stitched inside the collar, in thread the colour of the ' +
          'cloth. You go on your free afternoon, and could not say why. There is a cellar with vats, and behind the vats a ' +
          'Red with arms blue to the elbow. "Call me {contact.firstName}," says the Red. "You’re the one who gave up the ' +
          'nurse. I wanted a look at you." There is a knife on the crate. "They said you cried. Did you?"',
      },
    ],
    choices: sonsChoices({ contact: true, nurse: false }),
  },
  {
    ...SPINE,
    id: 'h1.spine.05_c_voice',
    conditions: sonsGate,
    title: 'The dyer’s cellar',
    text:
      'Your coat comes back from the dyer’s with an address stitched inside the collar. You should burn it. You go. There ' +
      'is a cellar full of vats, and a voice from behind them, low, with the mines in it. "Stay there," says the Red. ' +
      '"You’ve no need to see me. You do the sums for Lykos. Give me one reason I shouldn’t hate you, and take your time."',
    choices: sonsChoices({ contact: false, nurse: false }),
  },
];

// ---------------------------------------------------------------------------------------------------------------
// Beat 6: The black car. Whoever is left in the house says goodbye, nurse first, then sibling, then parent, and then
// the car goes. A chain's next card is fixed when it is written, so there is a copy of each scene for each set of
// people still to come after it: 06_nurse_sp is followed by the sibling and the parent, 06_nurse by nobody.

const CAR = 'h1.spine.06_z_car';
/** Set by whichever goodbye comes first, so the ones after it don't ask again who is dead. */
const LEAVING = 'h1.beat6';
const carGate: Condition[] = [
  flag('h1.beat5'),
  notFlag(LEAVING),
  fromTurn(HEIR_BEAT_FROM.car),
  // Whoever the Board is about to call on doesn't get away in a car: the season's card ends in the confrontation first.
  { k: 'player', field: 'exposure', op: '<', v: CONFRONT_EXPOSURE },
];

type Rest = '' | 'p' | 's' | 'sp';
const farewellId = (scene: 'a_nurse' | 'b_sibling' | 'c_parent', rest: Rest): string =>
  `h1.spine.06_${scene}${rest === '' ? '' : `_${rest}`}`;
const nextAfter = (rest: Rest): string => {
  if (rest === '') return CAR;
  return rest === 'p' ? farewellId('c_parent', '') : farewellId('b_sibling', rest === 'sp' ? 'p' : '');
};
const others: Record<string, CastRole> = { parentLeft: optional(PARENT), siblingLeft: optional(YOUNGER) };
/** Exactly these people are still in the house. */
const stillHere = (rest: Rest): Condition[] => [
  rest.includes('s') ? alive('siblingLeft') : gone('siblingLeft'),
  rest.includes('p') ? alive('parentLeft') : gone('parentLeft'),
];
/** The first goodbye of the scene opens it; a later one is chained to, and has been checked already. */
const opens = (...c: Condition[]): Condition => any(flag(LEAVING), { k: 'all', of: [...carGate, ...c] });

const nurseFarewell = (rest: Rest): EventDef => ({
  ...SPINE,
  id: farewellId('a_nurse', rest),
  cast: { nurse: NURSE, ...others },
  conditions: [...carGate, nurseAtHome, ...stillHere(rest)],
  title: 'The night before',
  text:
    'The Institute has sent for you, and the car comes in the morning. {nurse.firstName} has packed your trunk twice. The ' +
    'black coat is on top. "I’ve let the hem down," says {nurse.firstName}, folding a sleeve that is folded. "You’ll grow. ' +
    'There’s room in it, if you wanted room." The stitches are very small. You would never find them if you hadn’t been ' +
    'shown where to look.',
  variants: [
    {
      when: [flagIs('h1.sons', 'refused')],
      text:
        'The Institute has sent for you, and the car comes in the morning. {nurse.firstName} has packed your trunk twice, ' +
        'and has not mentioned the cellar once. The black coat is on top. "I’ve let the hem down," says {nurse.firstName}. ' +
        '"I know what you said. It’s your coat." The stitches are very small. "You could say no with that in your pocket as ' +
        'well as without. I only thought I’d put it where you’d know."',
    },
  ],
  choices: [
    {
      label: 'Leave the hem as it is',
      effects: [
        set(LEAVING),
        set('h1.hem'),
        ...treason(COST.hem),
        opinion('nurse', 8),
        rep('fac_sons', 5),
        remember('nurse', 'witnessed', 'you left the hem sewn, and took the coat'),
        chain(nextAfter(rest)),
      ],
      resultText:
        '{nurse.firstName} shuts the lid and sits down on it to get the catch across. "There," says {nurse.firstName}, and ' +
        'doesn’t get up again for a minute.',
    },
    {
      label: 'Unpick it, and give back the thread',
      effects: [set(LEAVING), exposure(-6), opinion('nurse', -8), morale(-3), chain(nextAfter(rest))],
      resultText:
        '{nurse.firstName} winds it round two fingers and puts it away in a pocket. "Waste not," says {nurse.firstName}. ' +
        'You are both very careful with the lid.',
    },
    {
      label: 'Ask which of it was for the Sons, and which was for you',
      effects: [
        set(LEAVING),
        opinion('nurse', -2),
        morale(-3),
        remember('nurse', 'wronged', 'you asked them which of it was for you and which was for the Sons'),
        chain(nextAfter(rest)),
      ],
      resultText:
        '{nurse.firstName} thinks about it honestly, which you had not bargained for. "The coats were for them," says ' +
        '{nurse.firstName}. "The toast was for you."',
    },
  ],
});

const siblingFarewell = (rest: '' | 'p'): EventDef => ({
  ...SPINE,
  id: farewellId('b_sibling', rest),
  cast: { sibling: YOUNGER, parentLeft: optional(PARENT) },
  conditions: [opens(rest === 'p' ? alive('parentLeft') : gone('parentLeft'))],
  title: 'Next year’s',
  text:
    '{sibling.firstName} is sitting on your trunk in the hall, in your old fencing jacket. The car is due. Next year it ' +
    'comes back for {sibling.firstName}, who has read the handbook so often that it falls open by itself. "Tell me one ' +
    'thing that isn’t in it," says {sibling.firstName}.',
  variants: [
    {
      when: [flag('h1.sibling_told'), notFlag('h1.parent_took'), notFlag('h1.sibling_signed')],
      text:
        '{sibling.firstName} is sitting on your trunk in the hall. The car is due. They have known about the hem for months, ' +
        'and have not said one word about it, and have got thin. "Next year it’s me," says {sibling.firstName}. "And there’s ' +
        'an examination under oath, on the first day. It’s in the handbook. They ask about your family." They pick at the ' +
        'strap. "So what do I do?"',
    },
    {
      when: [flag('h1.parent_took')],
      text:
        '{sibling.firstName} is sitting on your trunk in the hall, in black. The car is due. It comes back next year for ' +
        '{sibling.firstName}, if anybody will pay the fees for a house with that name. "They said it was a mistake in the ' +
        'books," says {sibling.firstName}. "That was all they said. You do the books." And then: "Tell me one true thing ' +
        'before you go."',
    },
    {
      when: [flag('h1.sibling_signed'), notFlag('h1.sibling_stopped'), notFlag('h1.parent_took')],
      text:
        '{sibling.firstName} is sitting on your trunk in the hall. There is ink on one finger. They do the Lykos list every ' +
        'month now, and have a special pen. The car is due. Next year it comes back for {sibling.firstName}, who has the ' +
        'handbook nearly by heart. "Tell me one thing that isn’t in it," says {sibling.firstName}.',
    },
    {
      when: [
        { k: 'flag', flag: 'h1.sibling_doubt', op: '>=', v: 2 },
        notFlag('h1.sibling_signed'),
        notFlag('h1.parent_took'),
      ],
      text:
        '{sibling.firstName} is sitting on your trunk in the hall with the handbook shut on their knee. The car is due, and ' +
        'next year it comes back. "I keep getting the wrong answers," says {sibling.firstName}. "I know what they want me to ' +
        'put. I just keep thinking of what you said." They look up at you. It is not altogether friendly. "So what do I put?"',
    },
  ],
  choices: [
    {
      label: 'Tell them to read the names, every time',
      effects: [
        set(LEAVING),
        set('h1.sibling', 'doubt'),
        doubt(1),
        opinion('sibling', -4),
        morale(3),
        remember('sibling', 'witnessed', 'you told them to read the names'),
        chain(nextAfter(rest)),
      ],
      resultText:
        '"What for?" says {sibling.firstName}. You find you have no idea. {sibling.firstName} waits, and then writes it ' +
        'inside the cover all the same, to have it, with a question mark.',
    },
    {
      label: 'Tell them to write clearly, and think of something else',
      effects: [
        set(LEAVING),
        set('h1.sibling', 'duty'),
        opinion('sibling', 8),
        morale(-5),
        remember('sibling', 'owed', 'you told them how to sign without thinking about it'),
        chain(nextAfter(rest)),
      ],
      resultText: '"Is that what you do?" says {sibling.firstName}, with such relief that you can’t take it back.',
    },
    {
      label: 'Tell them what you have done',
      requires: [GUILTY, notFlag('h1.sibling_told')],
      effects: [
        set(LEAVING),
        set('h1.sibling', 'truth'),
        set('h1.sibling_told'),
        reveal('sibling'),
        exposure(COST.toldSibling),
        doubt(1),
        opinion('sibling', -6),
        remember('sibling', 'witnessed', 'you told them what you had done, sitting on the trunk'),
        chain(nextAfter(rest)),
      ],
      resultText:
        'It takes less time than you thought it would. {sibling.firstName} has gone white round the mouth. "That’s us as ' +
        'well," says {sibling.firstName}. "You know that? If they find out. That’s all of us." You did know. You had not ' +
        'heard it aloud before.',
    },
  ],
});

const parentFarewell: EventDef = {
  ...SPINE,
  id: farewellId('c_parent', ''),
  cast: { parent: PARENT, siblingLeft: optional(YOUNGER) },
  conditions: [opens()],
  title: 'The steps',
  text:
    'The car is long and black, and has made the street go quiet. {parent.firstName} has come out on to the steps in the ' +
    'good coat to see you off. The fees have been paid in full. You know what is in the household book, so you know it ' +
    'can’t be true, and there is a pale square on the hall wall where the big picture was. "You have everything?" says ' +
    '{parent.firstName}. They have been up all night. So has the lamp in the study.',
  variants: [
    {
      when: [owesAtLeast(3)],
      text:
        'The car is long and black, and it is the only one in the street that hasn’t come to value something. ' +
        '{parent.firstName} is on the steps in the good coat. Behind them the hall is nearly empty, and echoes. The fees ' +
        'are paid. "I have told them you are the furniture," says {parent.firstName}, and it takes you a moment to see that ' +
        'it is a joke, and that {parent.firstName} is not going to be able to make another.',
    },
    {
      when: [flag('h1.sibling_signed'), notFlag('h1.sibling_stopped'), alive('siblingLeft')],
      text:
        'The car is long and black, and has made the street go quiet. {parent.firstName} has come out on to the steps in the ' +
        'good coat. There’s a sheet of paper folded in the pocket, and you both know what sort, since it’s the first of the ' +
        'month. It has one signature on it so far, and it isn’t {parent.firstName}’s. "They have taken to it," says ' +
        '{parent.firstName}, not looking at you. "I had rather thought it would be you."',
    },
    {
      text:
        'The driver has put your trunk in, and stands by the long black car looking at nothing. {parent.firstName} comes down ' +
        'the steps, and then goes up again for something, and comes down without it. "Your razor?" You have it. "And warm ' +
        'things." It’s the end of the list. You both stand there. The fees were due yesterday. This morning there was a man ' +
        'on a ladder in the dining room, taking down the lamp.',
    },
  ],
  choices: [
    {
      label: 'Say that you will do them credit',
      effects: [
        set(LEAVING),
        set('h1.parent', 'duty'),
        opinion('parent', 10),
        morale(-3),
        remember('parent', 'owed', 'you said that you would do them credit'),
        chain(CAR),
      ],
      resultText:
        '"I know," says {parent.firstName}. "That’s the worst of it." They do up your top button, which was done up, and ' +
        'undo it, and do it up.',
    },
    {
      label: 'Ask whether they ever read the names',
      effects: [
        set(LEAVING),
        set('h1.parent', 'quarrel'),
        opinion('parent', -8),
        morale(-4),
        remember('parent', 'wronged', 'you asked, on the steps, whether they ever read the names'),
        chain(CAR),
      ],
      resultText:
        '"Every one," says {parent.firstName}. "Twice. I should think very little of anyone who didn’t." They are not angry ' +
        'at all. They kiss you on the forehead, and hold the door.',
    },
    {
      label: 'Say nothing, and let them straighten your collar',
      effects: [set(LEAVING), set('h1.parent', 'silence'), opinion('parent', 3), chain(CAR)],
      resultText:
        'It takes a long time, for a collar. "They’ll put you in a house," says {parent.firstName}. "Remember that you had ' +
        'one." Then the driver coughs.',
    },
  ],
};

/** What people are saying stays behind in Agea, so nobody is confronted between the car and the gate. */
const LEAVING_AGEA = -25;
// The car goes to Act 2, whose first card is at the gate (act2Spine.ts), where the rest of the fresh start is.
const arrive: Effect[] = [
  set(LEAVING),
  personal('{player.name} went up to the Institute in the black car.'),
  exposure(LEAVING_AGEA),
  { k: 'setAct', act: 2 },
];

const car: EventDef = {
  ...SPINE,
  id: CAR,
  conditions: [opens()],
  title: 'The black car',
  text:
    'The seats are leather, and there is a rug, and a flask of something hot. The road goes out past the parks. They are ' +
    'cutting the grass. After an hour there is nothing to see but the valley, and the towers in it, small, twelve of them. ' +
    'Everybody you have ever danced with is in a car like this one this morning. You wonder which of them has read the ' +
    'handbook properly, the last page, where it doesn’t quite say.',
  variants: [
    {
      when: [flagIs('h1.sons', 'sworn')],
      text:
        'The seats are leather, and there is a rug, and a flask of something hot. The road goes out past the parks, where ' +
        'they are cutting the grass. You have the winter figures for Lykos in your head, six columns, because paper can be ' +
        'found. You say them over to the noise of the wheels. After an hour you can see the towers, and you find you have ' +
        'been saying the names as well. You hadn’t known you knew any.',
    },
    {
      when: [flag('h1.cellar_told'), notFlag(TREASON_FLAG)],
      text:
        'The seats are leather, and there is a rug, and a flask of something hot. There is an envelope too, from the Board ' +
        'of Quality Control, who like to wish their friends well. The road goes out past the dyers’ quarter and the parks. ' +
        'They are cutting the grass. After an hour you can see the towers, small, twelve of them. You have done nothing that ' +
        'anyone could ever blame you for. You check, going back over it, twice.',
    },
    {
      when: [flag('h1.cellar_told'), GUILTY],
      text:
        'The seats are leather, and there is a rug, and a flask of something hot. There is an envelope too, from the Board ' +
        'of Quality Control, who like to wish their friends well. The road goes out past the dyers’ quarter and the parks. ' +
        'They are cutting the grass. After an hour you can see the towers, small, twelve of them. You go back over what you ' +
        'wrote to the Board, line by line, in case there was anything in it about you.',
    },
    {
      when: [flag('h1.parent_took'), not(flagIs('h1.sons', 'sworn')), notFlag('h1.cellar_told')],
      text:
        'The seats are leather, and there is a rug, and a flask of something hot. Nobody has told the driver, who says your ' +
        'people must be proud. The road goes out past the parks. They are cutting the grass. After an hour you can see the ' +
        'towers, small, twelve of them. There is a form to fill in on the way, and it asks for the name of your parent, and ' +
        'gives you quite a small space.',
    },
    {
      when: [flag('h1.hem'), not(flagIs('h1.sons', 'sworn')), notFlag('h1.parent_took')],
      text:
        'The seats are leather, and there is a rug, and a flask of something hot. The road goes out past the parks, where ' +
        'they are cutting the grass. You keep your coat on, though it is warm. You have not felt along the hem. After an ' +
        'hour there is nothing to see but the valley, and the towers in it, small, twelve of them, and the driver asks if ' +
        'you wouldn’t be more comfortable with that off.',
    },
    {
      when: [
        any(flagIs('h1.parent', 'quarrel'), flagIs('h1.sibling', 'duty')),
        flagIs('h1.sons', 'refused'),
        notFlag('h1.cellar_told'),
      ],
      text:
        'The seats are leather, and there is a rug, and a flask of something hot. The road goes out past the parks. They are ' +
        'cutting the grass. You think of three better things to have said in the hall this morning, and polish them for ' +
        'some miles. When you look up there is nothing but the valley, and the towers in it, small, twelve of them. ' +
        'Everybody you have ever danced with is in a car like this one.',
    },
  ],
  choices: [
    {
      label: 'Look back',
      effects: arrive,
      resultText:
        'The road has turned, and there is only the hill. When you face front again the car has stopped at a gate. A Copper ' +
        'with a list leans in and asks for your name. You give it. The Copper runs a finger down the page and finds you, ' +
        'and makes a small neat mark, and says that you may go up.',
    },
    {
      label: 'Look at the road',
      effects: arrive,
      resultText:
        'There is another car ahead, and one behind, and by the last mile there is a line of them, very black, not hurrying. ' +
        'At the gate a Copper has a list. You see the pen go down the names, and stop, and tick, and go on. You used to do ' +
        'that. You sit up straight, and wait for it to come to you.',
    },
  ],
};

const blackCar: EventDef[] = [
  ...(['sp', 's', 'p', ''] as const).map(nurseFarewell),
  ...(['p', ''] as const).map(siblingFarewell),
  parentFarewell,
  car,
];

// ---------------------------------------------------------------------------------------------------------------
// The confrontation: exposure at the top, the Board at breakfast. Everybody but you can pay for it.

/** Exposure after somebody else has paid, or you have lied well. */
export const HEIR_CONFRONT_RESET = 55;
/** The Board has been once already. */
const QUESTIONED = 'h1.questioned';
const letOff: Effect[] = [exposure(HEIR_CONFRONT_RESET - CONFRONT_EXPOSURE), set(QUESTIONED)];
const exposedEnd = (text: string): Effect => ({ k: 'end', status: 'exposed', text });

const confrontationCard = (c: Pick<EventDef, 'id' | 'conditions' | 'text' | 'variants'>): EventDef => ({
  ...SPINE,
  trigger: 'confrontation',
  cast: { parent: optional(PARENT), nurse: optional(NURSE), sibling: optional(YOUNGER) },
  title: 'Quality Control',
  ...c,
  choices: [
    {
      label: 'Lie, the way you were brought up to',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: DC.lieToBoard,
          pass: [
            ...letOff,
            morale(-3),
            personal('{player.name} was questioned at breakfast by the Board of Quality Control, and was believed.'),
          ],
          fail: [
            exposedEnd(
              'You do it beautifully, and at the end the person from the Board reads you back your own words, with the times ' +
                'written in beside them. The house is sealed by noon. They take everyone in it. The last thing you see is ' +
                'somebody counting the spoons, and finding that they are hired.',
            ),
          ],
          passText:
            'You are puzzled, then hurt, and then a little bored. It is the best manners you have ever had. The person from ' +
            'the Board thanks you, closes the file, and leaves it on the table a moment longer than they need to.',
        },
      ],
    },
    {
      label: 'Let your parent say that it was them',
      requires: [alive('parent')],
      effects: [
        ...letOff,
        set('h1.parent_took'),
        {
          k: 'kill',
          role: 'parent',
          cause: 'confessed over breakfast to a crime against the Society, and was dead by the next one',
        },
        opinion('sibling', -20),
        debt(2),
        morale(-18),
      ],
      resultText:
        'They say it before you have opened your mouth, in the voice they use for the grocer. "It was me. The child does the ' +
        'adding, that’s all." They ask if they may finish their tea. They look at you once over the cup, and very slightly ' +
        'shake their head.',
    },
    {
      label: 'Say that it was the nurse',
      requires: [alive('nurse'), nurseAtHome],
      effects: [
        ...letOff,
        set(NURSE_GONE),
        {
          k: 'kill',
          role: 'nurse',
          cause: 'was named to the Board of Quality Control by a child of the house, and hanged',
        },
        rep('fac_sons', -10),
        morale(-15),
      ],
      resultText:
        'It is very easy, because some of it is so. Out in the passage the iron stops. The person from the Board writes it ' +
        'down, and asks you how it is spelt.',
    },
    {
      label: 'Say that it was you',
      effects: [
        // Owning up is what buys the others off: the house has answered, so the family rule (events/family.ts) lets it be.
        set(FAMILY_ANSWERED_FLAG),
        set(FAMILY_SPARED_FLAG),
        exposedEnd(
          'There is quite a long silence. "Oh dear," says the person from the Board, and means it. They had hoped it would be ' +
            'a servant. There is no form for this, so they let you fetch your coat. Nobody else in the house is touched. You ' +
            'hold on to that, on the way down the steps, and it bears most of your weight.',
        ),
      ],
    },
  ],
});

const confrontation: EventDef[] = [
  confrontationCard({
    id: 'h1.spine.x_confrontation',
    conditions: [notFlag(QUESTIONED)],
    text:
      'The Board of Quality Control sends one person, with good shoes and a thin file, at breakfast. They will not have an ' +
      'egg, thank you. They have a few small things that don’t add up, they say, and this is the house where things are ' +
      'added up. They read them out. You know every one. "It is certainly somebody at this table, or behind it," they say. ' +
      '"I wondered if you would care to tell me who." The pen is already out.',
    variants: [
      {
        when: [flagIs('h1.nurse', 'delivered')],
        text:
          'The Board of Quality Control sends one person, with good shoes and a thin file, at breakfast. They will not have ' +
          'an egg, thank you. They have a street, and a bell, and a school coat with your crest on the sleeve, and some ' +
          'figures that ought not to have left the study. "It is certainly somebody in this house," they say. "I wondered ' +
          'if you would care to tell me who." The pen is already out.',
      },
    ],
  }),
  confrontationCard({
    id: 'h1.spine.x_confrontation_again',
    conditions: [flag(QUESTIONED)],
    text:
      'Quality Control comes back. It is the same person, in the same shoes, and this time they accept a cup of tea. "It is ' +
      'the oddest thing," they say. "It hasn’t stopped." The file is thicker. They lay out what they have beside the toast ' +
      'rack, squaring the corners, and it is nearly all of it. "So I thought I would ask again who it was."',
  }),
];

export const heirAct1Spine: readonly EventDef[] = [
  ...laurel,
  ...lie,
  why,
  ...nurse,
  ...list,
  ...sons,
  ...blackCar,
  ...confrontation,
];
