import { HELD_TAG, SIDE_FLAG } from '../../../sim/constants';
import type { CastRole, ChoiceDef, Condition, Effect, EventDef, TextVariant } from '../../../sim/events/dsl';
import type { FacId } from '../../../sim/types';
import { barricadeChoices, known, knownGate, offered, offerGate, TURNED_REP } from '../act4/finale';
import {
  command,
  exposure,
  flag,
  force,
  health,
  morale,
  notFlag,
  opinion,
  set,
  story,
  tag,
  trust,
  TURNED_FLAG,
} from '../act4/shared';
import {
  CONSCIENCE,
  CROSSED_TAG,
  HEIR_SIBLING_FLAG,
  SIBLING_FREE,
  SIBLING_PAID,
  SIBLING_RENOUNCED,
  SIGNED,
  SPINE4,
  TREASON,
  heirOf,
  roll,
  type HeirVersion,
} from './act4Shared';
import {
  FOUND_DID_FLAG,
  MATCH_FLAG,
  MATCH_TAG,
  NURSE,
  PRICE_FLAG,
  SONS_FLAG,
  any,
  doubt,
  flagIs,
  nurseAtHome,
  remember,
  siblingDoubts,
} from './shared';

// The heir's Act 4, beats 5 to 7 (ticket G.6, docs/GOLD_STORY.md); the reading of the map is in act4Endings.ts.
//
// - beat 5, the offer. Rising: the Red's bidders in words for a Gold (House Augustus has your family on its schedule).
//   Gold: the last time anybody asks, the loyal heir too: the nurse, the Red of the dyer's cellar, Dancer, else a note
//   in a hem. As for the Red, this is the only change of sides, to the rising, with your soldiers or alone.
// - beat 6, the one you knew. Rising: your sibling commands across the field, punished for you, sworn to be no kin of
//   yours, or neither; else your match, else the friend of the birthday party, else somebody from the Institute, else a
//   stranger. Gold: your nurse behind the barricade, else somebody whose name you had taken off a list, else the miner
//   you told about the rain, else forty strangers and your family's handwriting.
// - beat 7, the last field: the Red's orders, in other words where a Red's past showed.

// ---------------------------------------------------------------------------------------------------------------
// Beat 5, rising

const oldQuota = heirOf('a4.spine.05_offer_a_nothing_left', {
  text:
    'There is no town left on Mars that the rising can call its own. What you command now sleeps in dead shafts and moves ' +
    'at night. The Copper who finds you there is alone, and badly frightened, and sent by a house he is not allowed to name. ' +
    'It has rifles to spare, and would like its neighbours kept busy. In return, when this is over, Lykos goes back to ' +
    'digging, at the old quota. He has brought the figure with him. It’s in your parent’s writing.',
});

const bidder = (key: 'bellona' | 'augustus' | 'julii', v: HeirVersion): EventDef[] => {
  const [first, second] = { bellona: ['b', 'i'], augustus: ['c', 'h'], julii: ['e', 'g'] }[key];
  return [
    heirOf(`a4.spine.05_offer_${first ?? ''}_${key}_at_war`, { ...v, keep: [2] }),
    heirOf(`a4.spine.05_offer_${second ?? ''}_${key}`, { ...v, keep: [2] }),
  ];
};
const HALF = 'Half the house will bring its lancers over to the rising, whatever the other half says. In return,';

const offers: EventDef[] = [
  oldQuota,
  ...bidder('bellona', {
    text:
      'House Bellona has sent you a cousin, who has the family nose, and can’t think what to call you. "One doesn’t like to ' +
      `say traitor," the cousin explains. ${HALF} when this is finished, the mine at Cydonia is to be Bellona’s, with its ` +
      'Reds in it, still digging. "They would be properly looked after. You, of all people, will see that somebody has to ' +
      'keep the books."',
    choices: {
      1: {
        result:
          'The cousin’s grip is dry and quick. That night the lancers ride in, beautifully, two by two. Nobody has told ' +
          'Cydonia yet. You decide that it ought to be you, and then that it can wait.',
      },
    },
  }),
  ...bidder('augustus', {
    text:
      'House Augustus sends a lawyer. She has crossed two lines of rifles in good shoes, and would like the lamp nearer. ' +
      `${HALF} nobody who ever signed a hanging list at Lykos is to answer for it. There is a schedule of names attached, ` +
      'so that there can be no mistake. It runs to four pages, and it’s alphabetical. She has put a ribbon in at your ' +
      'family’s.',
    choices: {
      1: {
        result:
          'You sign under the fourth page. You had meant not to look for your family, and they are on the second. The ' +
          'lancers ride in that night, and one of their officers is on it too, and salutes you as one would a cousin.',
      },
    },
  }),
  ...bidder('julii', {
    text:
      'House Julii would like to be early. Its envoy says so at once, before the white cloth is off the pole, and sits down ' +
      `on a folding chair of her own. ${HALF} every debt the mines ever ran up at the company store stays owed, and from ` +
      'now on it is owed to House Julii. "Yours we could forget," says the envoy. She has brought it with her. It takes two ' +
      'clerks to lift.',
    choices: {
      1: {
        result:
          'A clerk blots your name. The lancers ride in that night, new boots and all. They have left you your own family’s ' +
          'ledger, as a courtesy, marked paid. You look up the horse. It is in there.',
      },
    },
  }),
  heirOf('a4.spine.05_offer_d_telemanus_at_war'),
  heirOf('a4.spine.05_offer_f_telemanus'),
  heirOf('a4.spine.05_offer_z_legion'),
];

// ---------------------------------------------------------------------------------------------------------------
// Beat 5, gold: the last time anybody asks

const GOLDS: readonly FacId[] = ['fac_augustus', 'fac_bellona', 'fac_julii', 'fac_telemanus', 'fac_sovereign'];
const COMPANY = 15;

/** The Red's change of sides (act4/finale.ts, turnEffects), told as a Gold's. The unmasking is what your family pays for. */
const over: Effect[] = [
  offered,
  set(SIDE_FLAG, 'rising'),
  set(TURNED_FLAG),
  set(SONS_FLAG, 'with'),
  story(
    '{player.name}, a Peerless Scarred, went over to the rising, and left the Society a letter to say why.',
    'world',
  ),
  { k: 'unmask' },
  trust(1),
  ...GOLDS.map((fac): Effect => ({ k: 'rep', fac, d: TURNED_REP })),
  { k: 'rep', fac: 'fac_sons', d: 20 },
  force('patron', 'power', -5),
  { k: 'move', to: 'loc_yorkton' },
];

const goOver = (extra: Effect[]): ChoiceDef[] => [
  {
    label: 'Go over tonight, with whoever will follow you',
    tags: TREASON,
    effects: [
      ...over,
      ...extra,
      morale(10),
      roll(
        'bearing',
        11,
        [
          [force('patron', 'reserve', -COMPANY), force('fac_sons', 'reserve', COMPANY), command(-5)],
          'You wake the company, and tell them what you are going to do, and that they needn’t. Some of them spit. Most of ' +
            'them pick up their packs. Three nights later you are in a cellar under Yorkton, counting heads, and you have ' +
            'to go back and count again. It has come out at more than you had.',
        ],
        [
          [force('fac_sons', 'reserve', 4), command(-22), health(-18)],
          'You are three sentences in when somebody shoots. After that it is a matter of who is standing near you. You reach ' +
            'a cellar under Yorkton with a hole in your side and eleven people.',
        ],
      ),
    ],
  },
  {
    label: 'Go over alone, and leave your soldiers out of it',
    tags: TREASON,
    effects: [...over, ...extra, morale(14), command(-30)],
    resultText:
      'You leave a letter in the pocket of the good coat. It says that nobody else knew, and that nobody at home can so much ' +
      'as add. It won’t make any difference, and you spend a long time on the wording. Three nights later you are in a ' +
      'cellar under Yorkton. "Just the one of you, then," somebody says, and moves up on the bench.',
  },
];

interface Asker {
  key: string;
  role: string;
  cast: CastRole;
  conditions?: Condition[];
  text: string;
  variants?: TextVariant[];
  /** What it is to say no and see them out, or say no and call the guard. */
  safe: string;
  guard: string;
  cause: string;
}
const NOTE_SPARED = 'you would not come over, and walked them out alive';

const asked = (a: Asker): EventDef => ({
  ...SPINE4,
  id: `h4.spine.05_offer_${a.key}`,
  cast: { [a.role]: a.cast },
  conditions: [...offerGate('gold'), ...(a.conditions ?? [])],
  title: 'The last time of asking',
  text: a.text,
  ...(a.variants ? { variants: a.variants } : {}),
  choices: [
    {
      label: `Say no, and see {${a.role}.firstName} safe past the sentries`,
      effects: [
        offered,
        trust(-1),
        morale(-14),
        exposure(6),
        opinion(a.role, -15),
        remember(a.role, 'spared', NOTE_SPARED),
      ],
      resultText: a.safe,
    },
    ...goOver([opinion(a.role, 30)]),
    {
      label: 'Say no, and call the guard',
      effects: [
        offered,
        { k: 'kill', role: a.role, cause: a.cause },
        trust(-1),
        { k: 'rep', fac: 'fac_sons', d: -40 },
        force('fac_sons', 'power', -8),
        command(8),
        exposure(-20),
        morale(-25),
      ],
      resultText: a.guard,
    },
  ],
});

const freedNow: Condition = { k: 'outcome', is: 'freed' };
const crushedNow: Condition = { k: 'outcome', is: 'crushed' };

const lastAsking: EventDef[] = [
  asked({
    key: 'g0_nurse',
    role: 'nurse',
    cast: { ...NURSE, notTags: [HELD_TAG, 'family-paid', 'family-renounced'] },
    conditions: [nurseAtHome],
    text:
      '{nurse.firstName} has come up to the lines with your winter coat. It has taken two passes and a bottle. ' +
      '"I’ve let the hem down," says {nurse.firstName}. "There’s somebody at the ford till it’s light. They won’t be sent ' +
      'again. You could come, and bring who you like." You say that if you did, they’d go to the house first. "They would," ' +
      'says {nurse.firstName}. "I’ll be in. I’ve put on my good apron."',
    variants: [
      {
        when: [flagIs(SONS_FLAG, 'apart'), notFlag('treason')],
        text:
          '{nurse.firstName} has come up to the lines with your winter coat. "I know what you’ll say," says ' +
          '{nurse.firstName}. "You’ve never said anything else. There’s somebody at the ford till it’s light, and they won’t ' +
          'be sent again. So I thought I’d bring the coat." You could have a Brown shot for that. You say that they’d go to ' +
          'the house first. "They would," says {nurse.firstName}. "I’ll be in. I’ve put on my good apron."',
      },
      {
        when: [crushedNow],
        text:
          '{nurse.firstName} has come up to the lines with your winter coat. "They’ve lost the lot," says ' +
          '{nurse.firstName}. "Every town. It’d be tunnels. I’ve put two pairs of socks in." There’s somebody at the ford ' +
          'till it’s light, who won’t be sent again. You say that if you went, they’d go to the house first. "They would," ' +
          'says {nurse.firstName}. "I’ll be in. I’ve put on my good apron."',
      },
      {
        when: [flagIs(FOUND_DID_FLAG, 'kept')],
        text:
          '{nurse.firstName} has come up to the lines with your winter coat. "You found somebody out, at that school," says ' +
          '{nurse.firstName}, "and you never said. They’ve not forgotten it. So there’s somebody at the ford till it’s light, ' +
          'and they won’t be sent again." You say that if you went, they’d go to the house first. "They would," says ' +
          '{nurse.firstName}. "I’ll be in. I’ve put on my good apron."',
      },
    ],
    safe:
      'You walk {nurse.firstName} to the last picket yourself, talking loudly about starch. At the wire {nurse.firstName} ' +
      'stops, and does up your collar. "Well," says {nurse.firstName}. "It’s a good coat." A sentry looks at the two of you a ' +
      'moment too long.',
    guard:
      '{nurse.firstName} doesn’t run. "Mind the left sleeve," says {nurse.firstName}, going out between two Grays. "I’ve only ' +
      'tacked it." It will be a while before anybody wonders about you again. You are given a better tent.',
    cause: 'was taken in an officer’s tent, with a coat over one arm, and shot before it was light',
  }),
  asked({
    key: 'g1_cellar',
    role: 'contact',
    cast: { color: ['red'], tags: ['h1-cellar'] },
    text:
      'The Red who comes in at midnight to trim your lamp has arms blue to the elbow, and doesn’t trim it. You last saw ' +
      '{contact.firstName} behind a dyer’s vat. "They said not to bother with you," says {contact.firstName}. "I said I’d ' +
      'ask. So. Come over, and bring who you can. They’ll go to your people for it, and I won’t tell you they won’t." ' +
      '{contact.firstName} feels the blanket on your bed. "Nobody’s going to ask you again."',
    variants: [
      {
        when: [crushedNow],
        text:
          'The Red who comes in at midnight to trim your lamp has arms blue to the elbow. You last saw {contact.firstName} ' +
          'behind a dyer’s vat. "We’ve lost the lot," says {contact.firstName}. "There’s nothing to come over to but some ' +
          'tunnels, and they’ll go to your people if you do. I’m to ask you anyway. I drew the short one." ' +
          '{contact.firstName} feels the blanket on your bed. "Nobody’s going to ask you again."',
      },
      {
        when: [flagIs('h1.sons', 'refused')],
        text:
          'The Red who comes in at midnight to trim your lamp has arms blue to the elbow. "You went home," says ' +
          '{contact.firstName}. "That’s all you did. I shut up the shop and waited nine days for the Grays, and they never ' +
          'came. So I’m asking once more. Come over. They’ll go to your people for it, and I won’t tell you they won’t." ' +
          '{contact.firstName} feels the blanket on your bed. "Nobody’s going to ask you again."',
      },
    ],
    safe:
      'You walk {contact.firstName} to the last picket yourself, talking loudly about lamp oil. "You nearly had to think ' +
      'about it," says {contact.firstName}, at the wire. "I’ll tell them that." A sentry is looking at a Gold carrying a ' +
      'can.',
    guard:
      '{contact.firstName} hears the boots, and nods, as if at a price. "I had a bet on you," says {contact.firstName}. It ' +
      'will be a while before anybody wonders about you again. You are given a better tent. There is blue on the blanket.',
    cause: 'was taken in an officer’s tent, and shot before it was light',
  }),
  asked({
    key: 'g2_dancer',
    role: 'dancer',
    cast: { tags: ['sons-leader'] },
    text:
      'The Red who comes in at midnight to trim your lamp is {dancer.name}, and he does not trim it. There is a price on him ' +
      'in every Gold town on Mars. He sits down in your chair. "I’ll ask the once," says {dancer.firstName}. "Come over. ' +
      'Bring who you can. You’ll have your reasons for being where you are, and I expect they’ve got names. After tonight ' +
      'I’ve no way to tell the lads that you’re any different."',
    variants: [
      {
        when: [crushedNow],
        text:
          '{dancer.name} is waiting in your tent in the dark, and he looks like a man who has slept in a pipe. "We’ve lost the ' +
          'lot," says {dancer.firstName}. "Every town. There’s nothing to come over to but tunnels, and some people in ' +
          'them." He turns his cap round in his hands. "I know what they’d do to your house. I’m asking all the same. It’s ' +
          'the last time I’ll be able to."',
      },
      {
        when: [freedNow],
        text:
          '{dancer.name} walks into your tent at midnight in a servant’s apron, and he is nearly smiling. "We’ve got Agea," ' +
          'says {dancer.firstName}. "We’ve got the docks. You’ll have noticed." He takes the apron off and folds it. "It’d be ' +
          'easy, coming over now, and there’s some will say so. I’m asking anyway. I’ll not be let ask twice."',
      },
    ],
    safe:
      'You walk him to the last picket yourself, talking loudly about firewood. He does not say goodbye. A sentry looks at ' +
      'the two of you a moment too long: a Gold, carrying a servant’s basket.',
    guard:
      'He does not run. He looks at you the whole time, more tired than angry, like someone who has added up a column twice ' +
      'and got the same answer. It will be a while before anybody wonders about you again. You are given a better tent.',
    cause: 'was taken in an officer’s tent, and shot before it was light',
  }),
  {
    ...SPINE4,
    id: 'h4.spine.05_offer_gz_hem',
    conditions: offerGate('gold'),
    title: 'The last time of asking',
    text:
      'There is something in the hem of your winter coat. The stitches are very small, and nobody’s that you know. A street, a ' +
      'wall, an hour. Come over, it says, and bring who you can. A lamp in the north window tonight means yes, and there ' +
      'will be a guide. If there is no lamp they won’t write again. You hadn’t known that you still felt along the hem.',
    variants: [
      {
        when: [crushedNow],
        text:
          'The rising has lost every town it ever had, and it has written to you. It’s in the hem of your winter coat, in very ' +
          'small stitches. There is nothing to come over to, it says. Come anyway. A lamp in the north window tonight, and a ' +
          'guide at the wall. They won’t be able to write again. You hadn’t known that you still felt along the hem.',
      },
      {
        when: [any(flagIs('h1.nurse', 'reported'), flag('h1.cellar_told'))],
        text:
          'There is something in the hem of your winter coat. It has been addressed to you in full, as one would a warrant. We ' +
          'know what you told the Board, it says. We know what you were told to think. Come over, and bring who you can. A ' +
          'lamp in the north window tonight, and there will be a guide at the wall. We will not write again. It isn’t ' +
          'signed. Somebody has pricked a finger on it.',
      },
    ],
    choices: [
      {
        label: 'Burn it, and leave the window dark',
        effects: [offered, trust(-1), morale(-14), exposure(3)],
        resultText:
          'It burns with a smell of hair. You sit by the window all the same, until it is light. Once you think you see ' +
          'somebody at the wall, and then it is only the wall.',
      },
      ...goOver([]),
      {
        label: 'Light the lamp, and put the guard at the wall',
        effects: [
          offered,
          trust(-1),
          { k: 'rep', fac: 'fac_sons', d: -40 },
          force('fac_sons', 'power', -5),
          command(8),
          exposure(-20),
          morale(-25),
          story('A guide of the Sons of Ares was taken at the wall of a Gold camp, by a lamp in a window.', 'world'),
        ],
        resultText:
          'The guide is about twelve. She had brought a coat for you, in case you came without one. Your officers drink your ' +
          'health.',
      },
    ],
  },
];

// ---------------------------------------------------------------------------------------------------------------
// Beat 6, rising: your sibling, across the field

const siblingIs = (v: string): Effect => set(HEIR_SIBLING_FLAG, v);
/** They will only think of coming over if they already doubt, or once let you take the pen from them. */
const MIGHT_CROSS: Condition = any(siblingDoubts, flagIs(PRICE_FLAG, 'stopped'));

const acrossTheField: ChoiceDef[] = [
  {
    label: 'Ride out between the lines, and ask {sibling.firstName} to come across',
    requires: [MIGHT_CROSS],
    effects: [
      known,
      roll(
        'bearing',
        12,
        [
          [
            siblingIs('crossed'),
            tag('sibling', CROSSED_TAG),
            doubt(1),
            opinion('sibling', 20),
            force('fac_sons', 'reserve', 8),
            command(4),
            morale(12),
            remember('sibling', 'witnessed', 'you asked them to come across, between two armies'),
          ],
          '"That’s the house gone, then," says {sibling.firstName}. You say that it is. {sibling.firstName} thinks about it ' +
            'as they do about a sum, with their lips moving. Then they get down, and lead the horse over, as if the ground ' +
            'might be hot. Behind them about half an army is wondering what to do with its hands.',
        ],
        [
          [siblingIs('stayed'), opinion('sibling', -10), health(-15), command(-6), morale(-6)],
          '"No," says {sibling.firstName}. "I thought that I would. I came out here to." They turn the horse. Somebody behind ' +
            'takes that for a signal. You ride back a good deal faster than you came, and bleeding.',
        ],
      ),
    ],
  },
  {
    label: 'Ride out, and talk about something else',
    effects: [
      known,
      roll(
        'bearing',
        12,
        [
          [siblingIs('talked'), force('fac_sons', 'reserve', 8), command(4), morale(8), opinion('sibling', 10)],
          'You talk about the roof at home, and the year of the measles. It lasts an hour, and neither of you mentions an army. ' +
            'The guns on that side are quiet for nine days. Then there is a note. "That was nine," it says. "I can’t do ' +
            'more without its showing."',
        ],
        [
          [siblingIs('stayed'), opinion('sibling', -10), health(-15), command(-6)],
          'It goes well for ten minutes. Then {sibling.firstName} says a name, one off a list, and wants to know if you ' +
            'remember it. You don’t. {sibling.firstName} does. You have reached your own wire when they open fire, and you ' +
            'think that they waited for it.',
        ],
      ),
    ],
  },
  {
    label: 'Attack before dawn, while {sibling.firstName} waits for your answer',
    effects: [
      known,
      roll(
        'might',
        12,
        [
          [
            siblingIs('killed'),
            { k: 'kill', role: 'sibling', cause: 'was killed before dawn, in front of the tents, with one boot on' },
            command(12),
            force('fac_sons', 'reserve', 6),
            morale(-26),
          ],
          'The sentries had been told to let a messenger through. That is how you get in. {sibling.firstName} comes out of the ' +
            'tent with one boot on, and sees that it’s you, and stands up straight, to be told off.',
        ],
        [
          [
            siblingIs('stayed'),
            opinion('sibling', -40),
            command(-14),
            force('fac_sons', 'reserve', -8),
            health(-15),
            morale(-8),
          ],
          'The tents are empty, and the ground behind them is not. You leave a third of your people in the wire. On the camp ' +
            'bed there is a card, in a very clear hand. "You always did come in early," it says.',
        ],
      ),
    ],
  },
  {
    label: 'Write back, and let that army march away whole',
    effects: [
      known,
      siblingIs('spared'),
      opinion('sibling', 20),
      morale(6),
      command(-4),
      trust(-1),
      remember('sibling', 'spared', 'you let their whole army march off the field'),
    ],
    resultText:
      'They go by in the rain for most of a day. {sibling.firstName} rides at the back, where one ought to be, and has clearly ' +
      'read that somewhere. You both look straight ahead. Several of your people take the trouble not to say anything to you ' +
      'about it.',
  },
];

const siblingCard = (key: string, role: CastRole, text: string, variants: TextVariant[] = []): EventDef => ({
  ...SPINE4,
  id: `h4.spine.06_known_a_sibling_${key}`,
  cast: { sibling: role },
  conditions: knownGate('rising'),
  title: 'The one you knew',
  text,
  ...(variants.length > 0 ? { variants } : {}),
  choices: acrossTheField,
});

const NEW_COMMANDER =
  'The army across from yours has a new commander, and you know who it is before the scouts are done. It fights quickly, and ' +
  'all in one breath, and doesn’t stop when the point is made. {sibling.name} has it. There is a letter, under a white ' +
  'cloth, in a hand that you taught them.';

const siblings: EventDef[] = [
  siblingCard(
    '1_paid',
    SIBLING_PAID,
    'They have given the army across from yours to {sibling.name}. It isn’t an honour. {sibling.firstName} has been answering ' +
      'for you ever since you went over, and has been told that there is one way to stop. There’s no crest on the coat. Two ' +
      'people sit behind on camp chairs, with a notebook, to see that it goes well. There is a letter for you, under a white ' +
      'cloth. "They say that I can have my name back for yours," it says.',
  ),
  siblingCard(
    '2_renounced',
    SIBLING_RENOUNCED,
    'The army across from yours belongs to an officer who swore, in front of everybody, to be no kin of yours, and was given ' +
      'it the same week. There is a letter under a white cloth. "To whom it may concern," it says. "I should be obliged to ' +
      'know your intentions." It’s signed {sibling.name}, very clearly. They have made the capital the way you showed them, ' +
      'with the loop, and then somebody has tried to scratch out the loop.',
  ),
  siblingCard(
    '3',
    SIBLING_FREE,
    `${NEW_COMMANDER} "I should like you to come and tell me yourself," it says. "I’ve had it from everybody else."`,
    [
      {
        when: [flag('h1.sibling_told')],
        text:
          `${NEW_COMMANDER} "I never told anyone," it says. "You ought to know that. They asked me under oath, every year, and I ` +
          'never told anyone. I should like to hear if that was right."',
      },
      {
        when: [flagIs('h1.sibling', 'doubt'), notFlag('h1.sibling_told')],
        text:
          `${NEW_COMMANDER} "You said to read the names every time," it says. "So I did. I read them and then I signed them. You ` +
          'never told me what it was for. I should like to know."',
      },
      {
        when: [flagIs('h1.sibling', 'duty')],
        text:
          `${NEW_COMMANDER} "You told me to write clearly, and think of something else," it says. "I have done it for years. It ` +
          'works very well. I thought that you would like to know what I think of."',
      },
      {
        when: [flagIs(PRICE_FLAG, 'signed')],
        text:
          `${NEW_COMMANDER} "You took my place once, so that I shouldn’t have to sign," it says. "I did the next one myself. I ` +
          'don’t think you ever noticed. I should like to hear what it is that you’re so sorry about."',
      },
      {
        when: [flag(TURNED_FLAG)],
        text:
          'Until you went over, you and {sibling.name} had breakfast at the same table. {sibling.firstName} used to save you ' +
          'the crust. Now the army across from yours has {sibling.firstName} at the head of it. There is a letter, under a ' +
          'white cloth. "You might have woken me," it says. That is all it says, but it has been folded and unfolded a good ' +
          'many times.',
      },
    ],
  ),
];

// ---------------------------------------------------------------------------------------------------------------
// Beat 6, rising: somebody else

const friendWords: HeirVersion['choices'] = {
  1: {
    pass:
      'You tell it in order, from the Laurel on. {friend.firstName} listens to the end, and asks only one question: how many ' +
      'names. The guns on that side stay quiet for nine days. Your people sleep, and eat, and more of them come in.',
    fail:
      '{friend.firstName} hears you as far as the word "Reds", and turns the horse. Somebody behind takes that for a signal. ' +
      'You ride back a good deal faster than you came, and bleeding.',
  },
};
const friendSwap = [
  ['you told them where you came from, between two armies', 'you told them why you had gone over, between two armies'],
] as const;
const friendOf = (letter: string, v: HeirVersion): EventDef =>
  heirOf(`a4.spine.06_known_${letter}`, { choices: friendWords, swap: friendSwap, ...v });
/** Nobody who is secretly somebody else commands a Gold army, nor whoever marched with you. */
const NOT_THEM = ['carved', 'half-red', 'secret-member', 'a4-second', 'heir-house'];

const others: EventDef[] = [
  friendOf('a_court_friend', {
    id: 'h4.spine.06_known_b_match',
    cast: { friend: { color: ['gold'], tags: [MATCH_TAG], notTags: NOT_THEM } },
    text:
      'It was arranged that you and {friend.name} should share a house. It has turned out to be a valley, with an army at each ' +
      'end. {friend.firstName} has sent over a letter under a white cloth, and with it, in tissue paper, everything that you ' +
      'ever gave them. It is a small box. "I should like to hear it from you," says the letter. "I have had to hear it from ' +
      'everybody else."',
    variants: [
      {
        when: [flagIs(MATCH_FLAG, 'married')],
        text:
          'You are married to the commander of the army across from yours. "It makes the seating difficult," {friend.name} writes, ' +
          'under a white cloth. You had got used to the handwriting. It used to say when dinner was. {friend.firstName} has ' +
          'been told that a widow’s name can be cleared, and a wife’s or a husband’s can’t. "I should like to hear it from ' +
          'you first," says the letter. "I think that’s fair."',
      },
      {
        when: [flagIs(MATCH_FLAG, 'refused')],
        text:
          'You once told {friend.name} no. It was done very politely, over tea, and there was a cake. Now {friend.firstName} has ' +
          'the army across from yours. "I have been thinking that I had a lucky escape," says the letter under the white ' +
          'cloth. "And then I think that you must have known, even then, and might have said why. I should like to hear it ' +
          'from you."',
      },
    ],
  }),
  friendOf('d_classmate', {
    id: 'h4.spine.06_known_c_birthday',
    cast: { friend: { color: ['gold'], tags: ['h1-friend'], notTags: NOT_THEM } },
    text:
      'When you were sixteen there was a game at {friend.name}’s birthday party. You had to say who in the room you would least ' +
      'like to meet at the Institute, and {friend.firstName} said you. Everybody laughed. Now {friend.firstName} has the army ' +
      'across from yours, and has written you a letter, under a white cloth. "I was right," it says. "Come and talk to me. ' +
      'You never came to the last three."',
  }),
  friendOf('a_court_friend', { id: 'h4.spine.06_known_d_court_friend' }),
  friendOf('b_friend', { id: 'h4.spine.06_known_e_friend' }),
  friendOf('c_mustang', { id: 'h4.spine.06_known_f_mustang' }),
  friendOf('d_classmate', { id: 'h4.spine.06_known_g_classmate' }),
  heirOf('a4.spine.06_known_y_stranger'),
];

// ---------------------------------------------------------------------------------------------------------------
// Beat 6, gold: somebody behind the barricade

const BARRICADE =
  'The scouts bring you a drawing of the barricade: ore carts, a winch, the door off somebody’s kitchen. Reds out of Lykos ' +
  'have held it for two days. You take the glasses up the hill.';
const BY_DARK = 'You have orders to have it down by dark.';

/** The Red's three ways out, as a Gold would find them; `kin` is whoever is behind it, or nobody. */
const heirBarricade = (kin: string | null): ChoiceDef[] =>
  barricadeChoices(kin).map((c, i): ChoiceDef => {
    const words = [
      {},
      {
        tags: CONSCIENCE,
        pass:
          'At ten paces you stop, because you can’t think of anything to say that isn’t an order. You take off your gloves, and ' +
          'stand there. Nobody on the carts moves for a long time. In the morning the barricade is still there, and there is ' +
          'no one behind it.',
        fail:
          'You get to twenty paces. They see a Gold in a good coat, and somebody does what you would have done. Your people ' +
          'carry you back up the hill, and all the way up you are explaining that you weren’t going to do anything.',
      },
      { tags: TREASON, ...(kin === null ? { fail: SEEN_TO } : {}) },
    ][i];
    if (!words) return c;
    return {
      ...c,
      ...(words.tags ? { tags: words.tags } : {}),
      effects: c.effects.map((e) =>
        e.k === 'roll'
          ? { ...e, ...(words.pass ? { passText: words.pass } : {}), ...(words.fail ? { failText: words.fail } : {}) }
          : e,
      ),
    };
  });
const SEEN_TO =
  'A captain finds the order under your cup, and sees to it himself, to spare you the trouble. You go down afterwards, and ' +
  'take off your hat, and then see that there is a captain watching you do it.';

const nurseBehindIt: EventDef = {
  ...SPINE4,
  id: 'h4.spine.06_known_g1_nurse',
  cast: { nurse: { ...NURSE, notTags: [HELD_TAG, 'family-paid', 'family-renounced'] } },
  conditions: [...knownGate('gold'), nurseAtHome],
  title: 'The barricade',
  text:
    `${BARRICADE} There’s a Brown among them, going along behind the carts with a needle, mending whoever ` +
    'needs it. It is {nurse.firstName}, who let your coats down every year since you could ' +
    `stand. You hadn’t known that {nurse.firstName} was gone from the house. ${BY_DARK}`,
  variants: [
    {
      when: [{ k: 'remembers', role: 'nurse', kinds: ['spared'] }, flag('a4.beat5')],
      text:
        `${BARRICADE} There’s a Brown among them, in a good apron, going along behind the carts with a needle, mending whoever ` +
        'needs it. You walked {nurse.firstName} past your own sentries, and had supposed that it was ' +
        `to go home. {nurse.firstName} looks up at the hill, and shades their eyes, and goes on sewing. ${BY_DARK}`,
    },
  ],
  choices: [
    ...heirBarricade('nurse'),
    {
      label: 'Send down your coat, by a water carrier, with the hem unpicked',
      tags: TREASON,
      effects: [
        known,
        exposure(10),
        morale(10),
        command(-5),
        remember('nurse', 'spared', 'you sent your coat down the hill, and they got away by night'),
      ],
      resultText:
        'There was no time to put anything in it. An hour after dark the carts are empty. The water carrier brings the coat back. ' +
        'The hem has been sewn up again, in very small stitches, in the dark, on a barricade, because it was undone.',
    },
  ],
};

const listedBehindIt = (key: string, role: CastRole, text: string): EventDef => ({
  ...SPINE4,
  id: `h4.spine.06_known_${key}`,
  cast: { kin: role },
  conditions: knownGate('gold'),
  title: 'The barricade',
  text,
  choices: heirBarricade('kin'),
});

const papered = (whose: string): string =>
  `${BARRICADE} They have papered the front of it, to keep out the wind. They ` +
  `are hanging orders, forty years of them, pasted edge to edge. ${whose} ${BY_DARK}`;

const barricades: EventDef[] = [
  nurseBehindIt,
  listedBehindIt(
    'g2_listed',
    { color: ['red'], tags: ['h1-listed'], notTags: ['family'] },
    `${BARRICADE} They have got hold of a few names, too. The one on top, calling for more sandbags, is {kin.name}. You never ` +
      'met. You had that name taken off a hanging list once, when you were sixteen, and have sometimes wondered what came of ' +
      `it. This is what came of it. ${BY_DARK}`,
  ),
  listedBehindIt(
    'g3_told',
    { color: ['red'], tags: ['h1-told'], notTags: ['family'] },
    `${BARRICADE} Somebody has painted along the carts in white, in letters a yard high: IT RAINS. The one still holding the ` +
      'brush is {kin.name}, who worked the lift at Lykos, and once brought you a cup of water, and asked you, very politely, ' +
      `if you would stop. ${BY_DARK}`,
  ),
  {
    ...SPINE4,
    id: 'h4.spine.06_known_gz_orders',
    conditions: knownGate('gold'),
    title: 'The barricade',
    text: papered('You can make out your parent’s hand, and then your grandparent’s, further down, and fading.'),
    variants: [
      {
        when: [SIGNED],
        text: papered('You can make out your parent’s hand, and your grandparent’s. Low down on the left is yours.'),
      },
      {
        when: [flag('h1.sibling_signed'), { k: 'not', c: SIGNED }],
        text: papered(
          'You can make out your parent’s hand, and next to it your sibling’s, rather large, from when they were just learning.',
        ),
      },
    ],
    choices: heirBarricade(null),
  },
];

// ---------------------------------------------------------------------------------------------------------------
// Beat 7: the last field

const fields: EventDef[] = [
  heirOf('a4.spine.07_field_a_march', {
    text:
      'You have done the sum for it on the back of a door. So many rifles, so many loaves, one more battle. At the bottom, from ' +
      'habit, you have put in ordinary losses, and a figure. Nobody says anything. Then somebody takes the chalk out of your ' +
      'hand, and rubs out the figure, and gives you the chalk back. The place within reach is {place}. Whatever is decided ' +
      'there, nobody will have the strength to decide it again.',
    keep: [2, 3],
  }),
  heirOf('a4.spine.07_field_b_hold'),
  heirOf('a4.spine.07_field_hold'),
  heirOf('a4.spine.07_field_z_nothing_held'),
  heirOf('a4.spine.07_field_g1_defend', {
    choices: {
      1: {
        result:
          'You do it well. The ledger says which way people run, and at what hour they queue for bread, and you put the guns ' +
          'where the ledger says. It has never been out by more than three.',
      },
      4: { treason: true },
    },
  }),
  heirOf('a4.spine.07_field_g2_retake'),
  heirOf('a4.spine.07_field_strike'),
  heirOf('a4.spine.07_field_gz_tunnels', {
    text:
      'There is not a town on Mars with the rising’s colours on it. There are only the tunnels, and whoever is in them. You are ' +
      'given gas, dogs, a list of shafts, and a season to make sure. It is the last work of the war, says the order, and an ' +
      'honour. "You will know your way about." You do, on paper. You know what each of them was good for, and in what year ' +
      'it stopped paying.',
    choices: {
      2: { treason: true },
      3: {
        label: 'Go in late, and with as much noise as you can',
        result:
          'You have the dogs fed at the top of every shaft, so that they bark. You lose a ring of keys, twice, and have it ' +
          'shouted for. A Gray who grew up near a mine stops whistling, and after a bit starts to sing.',
      },
    },
  }),
];

export const heirAct4Finale: readonly EventDef[] = [
  ...offers,
  ...lastAsking,
  ...siblings,
  ...others,
  ...barricades,
  ...fields,
];
