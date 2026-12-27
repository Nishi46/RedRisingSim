import { KEEPER_SAFE_OPINION, TRUST_MAX, TRUST_FLAG } from '../../../sim/constants';
import type { CastRole, Condition, Effect, EventDef, TextVariant } from '../../../sim/events/dsl';
import type { FacId, FlagValue } from '../../../sim/types';
import { arrival, BEAT_FROM as ACT2_FROM, passageDone, SORTING_SCENE } from '../act2/spine';
import { KEEPER_TAG } from '../act2/ambient';
import { BEAT_FROM as ACT3_FROM, COMMAND_GAIN } from '../act3/spine';
import { BLOOD_GRUDGE_TAG } from './tags';

// Darrow's lines in Acts 2 and 3 (docs/DARROW_STORY.md, ticket D.3). The shared spines run for him too; these cards
// step in where his own story touches them. darrow/index.ts adds the `playing` gate to every card here.
//
// The spine draws the first eligible card in id order and 'a2.darrow' sorts before 'a2.spine', so a Darrow version of a
// beat comes first whenever it can, sets the same beat flag, and the shared card takes over when it can't.
// - beat 1: the shared farewells, chained to a Passage with Julian while he lives; else the shared Passage.
// - beat 2: the shared trial, but where the seed would draw a house for him, it is Mars.
// - beat 4: Cassius learns who killed his brother (flag d2.julian, set at the Passage, is the only record until then).
//   He is tagged BLOOD_GRUDGE_TAG and remembers it, unless Darrow lies well enough.
// - House Mars means Titus, who recognises him: one card to make a truce of it (titusTruce).
// - Eo alive (d1.eo_lives): a coded letter in Act 2; in Act 3 she carries for the Sons, may be seized by the Grays, and
//   on the eve of the Strike raises the Sons' trust. Asked to go home (d3.eo_home), she is safe and out of it.
// - Act 3, beat 6: the file about him reaches Cassius, who brings it himself, as an enemy (the grudge) or as a friend
//   (d2.cassius_lied: the lie at the ford held).
// - Eo hanged for her song (d1.eo_dead, not d1.eo_lost): a Gold salon plays her on a holo, and on the eve of the Strike her song comes back.
// Flags: d2.julian, d2.cassius_lied, d3.eo_home, d3.eo_seized. The d1.* flags are set by his Act 1 (act1.ts).

// ---------------------------------------------------------------------------------------------------------------
// Tunables

/** The Eo cards are few and matter most, so they outweigh the ambient pool (10) and its callbacks (15 to 24). */
export const EO_WEIGHT = 120;
/** The rolls to get Eo out of the Grays' cells, by force or by paper. Failing either kills her. */
export const RESCUE_DC = { might: 12, cunning: 12 } as const;
/** Exposure from leaving Eo in the cells: whoever took her keeps asking. */
export const ABANDON_EXPOSURE = 20;
/** What a truce is worth to Titus: enough to make him a safe keeper from most of the way down. */
export const TRUCE_OPINION = 80;
/** Every roll when Cassius brings the file. */
const FILE_DC = 12;
/** Hearing the truth out makes Cassius a safe keeper however much he hated Darrow: opinion is capped at 100. */
const CASSIUS_PEACE = 160;
/** The eve of the Strike comes a season before it, so it doesn't hold the Strike up. */
export const EVE_FROM = ACT3_FROM.strike - 1;

// ---------------------------------------------------------------------------------------------------------------
// Small builders

const flag = (f: string): Condition => ({ k: 'flag', flag: f });
const not = (c: Condition): Condition => ({ k: 'not', c });
const notFlag = (f: string): Condition => not(flag(f));
const set = (f: string, v: FlagValue = true): Effect => ({ k: 'flag', flag: f, v });
const fromSeason = (v: number): Condition => ({ k: 'actTurn', op: '>=', v });
const morale = (d: number): Effect => ({ k: 'player', field: 'morale', d });
const health = (d: number): Effect => ({ k: 'player', field: 'health', d });
const exposure = (d: number): Effect => ({ k: 'player', field: 'exposure', d });
/** Command gains are scaled as in the rest of Act 3 (ticket 6.6); losses are not. */
const command = (d: number): Effect => ({ k: 'player', field: 'command', d: d > 0 ? d * COMMAND_GAIN : d });
const rep = (fac: FacId, d: number): Effect => ({ k: 'rep', fac, d });
const opinion = (role: string, d: number): Effect => ({ k: 'opinion', role, d });
const story = (text: string): Effect => ({ k: 'chronicle', text });
const trust = (d: 1 | -1): Effect => ({ k: 'bump', flag: TRUST_FLAG, d, min: 0, max: TRUST_MAX });

const JULIAN: CastRole = { npc: 'npc_julian', tags: ['542nd-class'] };
const CASSIUS: CastRole = { npc: 'npc_cassius', sameLocationAsPlayer: true };
const ARES: CastRole = { tags: ['ares'], optional: true };
/** Eo, by the role PlayerDef.kin gives her. A cast role is always someone alive. */
const EO: CastRole = { tags: ['wife'] };

const EO_LIVES = flag('d1.eo_lives');
/** Hanged for her song. d1.eo_lost means the world killed her before she could sing it. */
const SHE_SANG: Condition[] = [flag('d1.eo_dead'), notFlag('d1.eo_lost')];

// ---------------------------------------------------------------------------------------------------------------
// Act 2, beat 1: the Passage with Julian

const PASSAGE = 'a2.darrow.01_passage';

/** For the farewell with his tutor. They come on top of whatever other wordings the shared card has. */
const FAREWELL = 'a2.spine.01_arrival_a_handler';
const FAREWELL_VARIANTS: TextVariant[] = [
  {
    when: [EO_LIVES],
    text:
      '{handler.name} rides with you as far as the landing field, and has not once mentioned Eo. You have not ' +
      'asked. He taught you that himself: the boy you are now has no wife, and has never been near a mine. ' +
      'Below the shuttle the Institute lies along its valley, forests and old stone, with the Proctors’ halls ' +
      'floating over the mountain. He does up your collar. "Never hurry," says {handler.firstName}. "Never ' +
      'thank a servant. And when you miss something, never let them see you look for it."',
  },
  {
    when: [{ k: 'flag', flag: 'd1.condemned', op: '==', v: 'burial' }],
    text:
      '"Stop touching your neck," says {handler.name}. There is no mark there any more. Your hand goes to it ' +
      'all the same, whenever you think of nothing. He rides with you as far as the landing field and does up ' +
      'your collar to the top. Below the shuttle is the Institute, a whole valley of forest and old stone, and ' +
      'the Proctors’ halls float above the mountain. "They will test you every hour," says ' +
      '{handler.firstName}. "Never hurry. Never thank a servant. Give your hands something to hold."',
  },
];

/** The shared farewells while Julian lives (enrolling brings him to the Institute), leading to his Passage. */
const arrivals: EventDef[] = arrival.map((def) => ({
  ...def,
  id: def.id.replace('a2.spine.', 'a2.darrow.'),
  cast: { ...def.cast, julian: JULIAN },
  variants: [...(def.variants ?? []), ...(def.id === FAREWELL ? FAREWELL_VARIANTS : [])],
  choices: def.choices.map((c) => ({
    ...c,
    effects: c.effects.map((e): Effect => (e.k === 'chain' ? { ...e, event: PASSAGE } : e)),
  })),
}));

const julianDies = (extra: Effect[]): Effect[] =>
  passageDone([
    { k: 'kill', role: 'julian', cause: 'died in the Passage, behind a barred door at the Institute' },
    set('d2.julian'),
    ...extra,
  ]);

const passage: EventDef = {
  id: PASSAGE,
  act: 2,
  kind: 'spine',
  unique: true,
  cast: { julian: { ...JULIAN, sameLocationAsPlayer: true }, ares: ARES },
  conditions: [flag('a2.arrived'), notFlag('a2.beat1')],
  title: 'The Passage',
  text:
    'They read the pairs from a list and then seal it: no house is ever told who drew whom. Yours is {julian.name}, ' +
    'who held a gate this morning for a Brown with a crate, and apologised to you for talking so much. The door is ' +
    'barred behind you both. One of each pair walks out. He looks at the door, then at you, and you watch him do the ' +
    'sum. "I keep getting the same answer," {julian.firstName} says. "Do you?"',
  variants: [
    {
      text:
        '{julian.name} talked all through breakfast this morning, about horses, and then went red and said he ' +
        'was sorry. Now his name is beside yours on a list, and the list has been sealed, so that no house will ' +
        'ever know who drew whom. The door is barred. There are Proctors in the gallery. One of each pair walks ' +
        'out. "There are two of us," {julian.firstName} says slowly, "and they only want…" He stops, and goes ' +
        'back to the beginning, as if he might have dropped a number somewhere.',
    },
    {
      when: [flag('d1.hanged')],
      text:
        'You have heard your name read out before a killing once already. This time they read another with it, ' +
        '{julian.name}, and then they seal the list, so that no house is ever told who drew whom. He is the one ' +
        'who held a gate this morning for a Brown with a crate. The door is barred behind you both, and one of ' +
        'each pair walks out. At Lykos you knew all the faces in the crowd. Here there is only ' +
        '{julian.firstName}, looking from the door to you, doing a sum. "It doesn’t come out," he tells you.',
    },
  ],
  choices: [
    {
      label: 'End it while he is still counting',
      effects: julianDies([
        morale(-15),
        {
          k: 'roll',
          stat: 'might',
          dc: 9,
          pass: [rep('fac_augustus', 10)],
          fail: [health(-20)],
          passText:
            'He never gets to the end of the sum. Up in the gallery someone notes how long it took, and is impressed. ' +
            'You are still standing over him when they unbar the door.',
          failText:
            'He is gentle, not weak, and he has a brother who taught him to fight. It takes far too long. You both ' +
            'say sorry. Only one of you walks out to be bandaged.',
        },
      ]),
    },
    {
      label: 'Sit with him until he is not afraid',
      tags: ['redInstinct'],
      effects: julianDies([
        morale(-8),
        exposure(5),
        {
          k: 'roll',
          stat: 'bearing',
          dc: 10,
          pass: [],
          fail: [exposure(10)],
          passText:
            'He tells you about a horse, and a lake, and his twin. You keep your own answers short. When it comes he ' +
            'is looking at the lake. From the gallery it must have looked like cruelty, and cruelty they understand.',
          failText:
            'He tells you about a horse and a lake, and you tell him about a tunnel where the lamps go blue. You do ' +
            'not notice you have said it until a Proctor in the gallery stops writing.',
        },
      ]),
    },
    {
      label: 'Refuse to be the one who starts',
      effects: julianDies([
        morale(-12),
        {
          k: 'roll',
          stat: 'cunning',
          dc: 11,
          pass: [opinion('ares', 10)],
          fail: [exposure(10)],
          passText:
            'You wait, and in the end it is the waiting he cannot bear. He comes at you with his eyes shut. In the ' +
            'gallery a Proctor in a wolf pelt yawns loudly and calls it patience, and the rest agree that it was.',
          failText:
            'You wait so long that a Proctor calls down to ask whether you need the rule explained. When it is done, ' +
            'they are talking about you, and nobody says his name.',
        },
      ]),
    },
  ],
};

// ---------------------------------------------------------------------------------------------------------------
// Act 2, beat 2: the first trial, leaning to Mars

const sorting: EventDef = {
  id: 'a2.darrow.02_sorting',
  act: 2,
  kind: 'spine',
  unique: true,
  cast: { ares: ARES },
  conditions: [flag('a2.beat1'), notFlag('a2.beat2'), fromSeason(ACT2_FROM.sorting)],
  ...SORTING_SCENE,
  variants: [
    {
      text:
        'They give each of you a day’s bread and no gloves, and leave you on a frozen plateau with the ridge ' +
        'above you. There are a dozen standards along the top of it, one for each god. A test, say the Proctors. ' +
        '"They’re choosing," says a girl who has not stopped shivering since the shuttle set down. "It isn’t ' +
        'only who gets up there. It’s how." She looks at your bread, and then, quickly, at the ridge.',
    },
    {
      when: [{ k: 'player', field: 'health', op: '<', v: 60 }],
      text:
        'You have not finished mending, and you take care not to let it show in how you stand. The plateau is ' +
        'frozen, and they have left the survivors on it with a day’s food each and nothing else. A dozen ' +
        'standards flap on the ridge, one for each god of the Institute. How you take one, or don’t, will decide ' +
        'which house has you. The others are looking one another over for the weak. You look back until they try ' +
        'somebody else.',
    },
  ],
  choices: [
    {
      label: 'Fight your way to the red standard of Mars',
      effects: [
        set('a2.beat2'),
        { k: 'sort', house: 'mars' },
        {
          k: 'roll',
          stat: 'might',
          dc: 10,
          pass: [rep('fac_bellona', 5)],
          fail: [health(-10)],
          passText: 'You climb the ridge the way you climbed out of Lykos, over anything in the way. Mars wants you.',
          failText:
            'Someone kicks you off the ridge with your fingers already on the pole. You climb back up, and are ' +
            'kicked off again. By the fourth time the wolves of Mars are laying bets on you, and they keep you.',
        },
      ],
    },
    {
      label: 'Outthink the others and take the owl of Minerva',
      effects: [
        set('a2.beat2'),
        {
          k: 'roll',
          stat: 'cunning',
          dc: 10,
          pass: [{ k: 'sort', house: 'minerva' }, rep('fac_augustus', 5)],
          fail: [{ k: 'sort', house: 'mars' }, morale(-5)],
          passText:
            'You read the ridge like a seam: where it will give, and when. The owl comes down in your hand while the ' +
            'strong ones are still fighting over the approach. Minerva makes room for you.',
          failText:
            'You wait for the right moment, and somebody takes the owl during the wrong one. Your temper does the ' +
            'rest. The fight you start on the way down is watched with interest by House Mars.',
        },
      ],
    },
    {
      label: 'Share your food with a starving boy and see who notices',
      tags: ['redInstinct'],
      effects: [set('a2.beat2'), { k: 'sort', house: 'mars' }, exposure(8), opinion('ares', 5), morale(10)],
      resultText:
        'The boy eats with his back to you, waiting for the trick. There isn’t one, and that is what they talk about ' +
        'afterwards. Mars takes you anyway. It has a use, people say, for strays.',
    },
  ],
};

// ---------------------------------------------------------------------------------------------------------------
// Act 2, beat 4: Cassius learns

const betrayed = set('a2.beat4');
/** He knows now. Until this moment only the flag d2.julian does. */
const cassiusLearns: Effect[] = [
  { k: 'npcTag', role: 'cassius', tag: BLOOD_GRUDGE_TAG },
  { k: 'remember', role: 'cassius', kind: 'wronged', note: 'you killed Julian in the Passage and never said so' },
  rep('fac_bellona', -10),
  story('{cassius.name} learned that {player.name} killed his brother in the Passage.'),
];

const twoNames: EventDef = {
  id: 'a2.darrow.04_two_names',
  act: 2,
  kind: 'spine',
  unique: true,
  cast: { cassius: CASSIUS },
  conditions: [flag('a2.beat3'), notFlag('a2.beat4'), fromSeason(ACT2_FROM.betrayal), flag('d2.julian')],
  title: 'Two names on one line',
  text:
    '{cassius.name} is waiting at the ford, alone, holding a strip of paper flat against the wind. It has been torn ' +
    'from the Proctors’ sealed list: two names on one line, his brother’s and yours. Somebody wanted him to have it. ' +
    '"I asked everyone who saw him last," says {cassius.firstName}. "I asked you. You told me you were sorry."',
  variants: [
    {
      text:
        'The Proctors sealed that list so that nobody would ever have to have this conversation. {cassius.name} ' +
        'is standing at the ford, alone, with a strip torn out of it: two names on one line, his brother’s and ' +
        'yours. Somebody sent it to him. He has folded and unfolded it until the paper has gone soft. "You told ' +
        'me you were sorry," {cassius.firstName} says. "I thanked you."',
    },
    {
      when: [{ k: 'flag', flag: 'a2.house', op: '==', v: 'minerva' }],
      text:
        '{cassius.name} has come to the ford without his house, and he is not wearing the red of Mars. He holds ' +
        'out a strip of paper to you across the water. It is torn from the Proctors’ sealed list, and somebody ' +
        'wanted him to have it: two names on one line, his brother’s and yours. "I asked my own house first," ' +
        'says {cassius.firstName}. "I nearly fought one of them over it. Then I asked you, and you told me you ' +
        'were sorry."',
    },
    {
      when: [{ k: 'player', field: 'exposure', op: '>=', v: 50 }],
      text:
        '"They say you are hiding something," says {cassius.name}. He is alone at the ford. "I told them ' +
        'everyone here is." He has a strip of paper with him, torn from the Proctors’ sealed list, that somebody ' +
        'wanted him to have. There are two names on one line of it, his brother’s and yours. "I asked you about ' +
        'him," {cassius.firstName} says. "You looked me in the face, and you told me you were sorry."',
    },
  ],
  choices: [
    {
      label: 'Tell him how it was, all of it',
      effects: [
        betrayed,
        ...cassiusLearns,
        {
          k: 'roll',
          stat: 'bearing',
          dc: 11,
          pass: [opinion('cassius', -30), exposure(-10), morale(8)],
          fail: [opinion('cassius', -60), health(-20)],
          passText:
            'You leave nothing out, least of all yourself. He listens with his hand on his blade, and at the end the ' +
            'hand comes away. "The Proctors built that room," he says. "You only live in it. Stay out of my sight."',
          failText:
            'You get as far as the barred door. Then he hits you, and goes on hitting you, and you let him for longer ' +
            'than you should.',
        },
      ],
    },
    {
      label: 'Draw, since that is what he came for',
      effects: [
        betrayed,
        ...cassiusLearns,
        {
          k: 'roll',
          stat: 'might',
          dc: 12,
          pass: [opinion('cassius', -45), morale(-5)],
          fail: [opinion('cassius', -45), health(-35)],
          passText:
            'He is the better swordsman and tonight he is no swordsman at all. You put him on his back in the ' +
            'shallows and walk away. That will be harder for him to forgive than the paper.',
          failText:
            'Grief makes some men clumsy. Not this one. You lie in the freezing ford with your blood going ' +
            'downstream, and he stands over you a long while before he decides to leave it to the cold.',
        },
      ],
    },
    {
      label: 'Swear the paper is a forgery',
      effects: [
        betrayed,
        {
          k: 'roll',
          stat: 'cunning',
          dc: 12,
          pass: [opinion('cassius', -5), exposure(-10), morale(-12), set('d2.cassius_lied')],
          fail: [...cassiusLearns, opinion('cassius', -70)],
          passText:
            'Who gains, you ask him, if the two of you kill each other tonight? He looks at the paper again, and lets ' +
            'the river have it. He even apologises. You would rather he had used the sword.',
          failText:
            'He lets you finish. Then he turns the strip over. On the back is half of the Proctors’ seal. "I hoped ' +
            'you would not lie," he says. "I truly did."',
        },
      ],
    },
  ],
};

// ---------------------------------------------------------------------------------------------------------------
// Eo alive

const LETTER_BASE = { act: 2, kind: 'ambient', unique: true, weight: EO_WEIGHT, cast: { eo: EO } } as const;
const LETTER_GATE: Condition[] = [flag('a2.beat1'), EO_LIVES];

const letters: EventDef[] = [
  {
    ...LETTER_BASE,
    id: 'a2.darrow.letter_a_silenced',
    conditions: [...LETTER_GATE, flag('d1.eo_silenced')],
    title: 'An inventory',
    text:
      'A Sons courier leaves a mine inventory in your saddlebag: drill bits, lamps, coils of rope. It is in ' +
      '{eo.firstName}’s code. Count the lamps and she is alive. Count the rope and there was another hanging in ' +
      'the common. This time, says the last line, nobody stopped the girl who sang.',
    choices: [
      {
        label: 'Answer: you were wrong to stop her',
        tags: ['redInstinct'],
        effects: [exposure(6), morale(6), opinion('eo', 20)],
        resultText:
          'It takes eleven lamps and a broken pulley to say. The reply is a month in coming, and is one lamp long. ' +
          'Lit.',
      },
      {
        label: 'Answer: you would stop her again',
        effects: [morale(4), opinion('eo', -10)],
        resultText: 'She is alive to be angry with you. You can live with that, if she can.',
      },
      {
        label: 'Burn it, and answer nothing',
        effects: [exposure(-6), morale(-6), opinion('eo', -5)],
        resultText: 'It burns like any inventory. You find you have learned it by heart.',
      },
    ],
  },
  {
    ...LETTER_BASE,
    id: 'a2.darrow.letter_b',
    conditions: [...LETTER_GATE, notFlag('d1.eo_silenced')],
    title: 'An inventory',
    text:
      'A Sons courier leaves a mine inventory in your saddlebag: drill bits, lamps, coils of rope. No clerk ever ' +
      'counted like this. {eo.firstName} does. Count the lamps and she is well. Count the bits and the Grays have ' +
      'been asking after you at {player.clan}’s doors. The last line is not in code at all: one lamp, left burning.',
    choices: [
      {
        label: 'Answer in the same code',
        tags: ['redInstinct'],
        effects: [
          morale(12),
          opinion('eo', 10),
          {
            k: 'roll',
            stat: 'cunning',
            dc: 9,
            pass: [],
            fail: [exposure(8)],
            passText: 'You order six lamps and a mile of rope from nobody. She will laugh when she has counted it.',
            failText:
              'A housemate finds the draft and wants to know why a Gold is short of drill bits. You say it is a riddle. ' +
              'He is still trying to solve it.',
          },
        ],
      },
      {
        label: 'Burn it before you count it twice',
        effects: [exposure(-6), morale(3)],
        resultText: 'Once was enough. That night, for the first time in weeks, you sleep without dreaming of the lift.',
      },
    ],
  },
];

const eoCarries: EventDef = {
  id: 'a3.darrow.eo_carries',
  act: 3,
  kind: 'ambient',
  unique: true,
  weight: EO_WEIGHT,
  cast: { eo: EO },
  conditions: [
    flag('a3.beat1'),
    EO_LIVES,
    notFlag('d3.eo_seized'),
    { k: 'faction', fac: 'fac_sons', field: 'alive', op: '==', v: true },
  ],
  title: 'The courier',
  text:
    'This season’s courier from the Sons waits until the door is shut before the hood comes down. {eo.firstName} ' +
    'walks all the way around you, looking for the join. "They send me farther now," she says. "Lykos to Yorkton, ' +
    'Yorkton to you." She did not ask you first. Then she finds the one thing the Carver left alone, the way you ' +
    'stand, and stops looking.',
  variants: [
    {
      text:
        'You have a sentence ready for the Sons’ new courier, and you forget it when the hood comes down. ' +
        '{eo.firstName} looks at your face for a while, politely, as if it belonged to somebody she had been ' +
        'told about. "Lykos to Yorkton," she says, "and Yorkton to you. They trust me with the long roads now." ' +
        'She has not asked whether you mind. She makes you walk to the window and back. Halfway there she says, ' +
        '"There you are," and shuts the door.',
    },
    {
      when: [flag('d1.eo_silenced')],
      text:
        'The Sons’ courier shuts the door before she puts back her hood, and it is {eo.firstName}. She goes all ' +
        'the way round you, looking for the join. "You stopped me doing one thing," she says, "so I found ' +
        'another. Lykos to Yorkton. Yorkton to you." She isn’t asking what you think of it. She did not ask you ' +
        'the first time either. Then you shift your feet, and she knows the way you stand, and for a moment she ' +
        'forgets to be angry.',
    },
  ],
  choices: [
    {
      label: 'Give her something worth carrying',
      tags: ['redInstinct'],
      effects: [
        exposure(6),
        morale(10),
        opinion('eo', 10),
        trust(1),
        story('{eo.name} carried word between {player.name} and the Sons.'),
      ],
      resultText:
        'Troop numbers, sewn into a hem. She is gone before the house wakes. In the cells they start to say that ' +
        'whatever Ares’s Gold has become, his wife still vouches for him.',
    },
    {
      label: 'Teach her how to go unseen in a Gold house',
      effects: [
        opinion('eo', 5),
        {
          k: 'roll',
          stat: 'cunning',
          dc: 10,
          pass: [exposure(-8), morale(8)],
          fail: [exposure(8), morale(4)],
          passText: 'Eyes down, two steps behind, always carrying something. She hates it, and is very good at it.',
          failText: 'She manages everything but the eyes. A steward asks you where you found that one.',
        },
      ],
    },
    {
      label: 'Beg her to go home and stay there',
      effects: [set('d3.eo_home'), exposure(-6), morale(-5), opinion('eo', -15)],
      resultText:
        '"You have a whole planet to be brave on," she says, "and I am to have a kitchen." But she goes. You have ' +
        'never been so glad to have hurt someone.',
    },
  ],
};

const eoSeized: EventDef = {
  id: 'a3.darrow.eo_seized',
  act: 3,
  kind: 'ambient',
  unique: true,
  weight: EO_WEIGHT,
  cast: { eo: EO },
  conditions: [flag('a3.beat3'), EO_LIVES, notFlag('d3.eo_home')],
  title: 'A girl at the lifts',
  text:
    'The Grays have taken a Red courier at the lifts. The report crosses your desk with thirty others, and the ' +
    'picture clipped to it is {eo.firstName}. She has given a false name and nothing else. Under the picture someone ' +
    'has written, for you to find: Do you know this one? They move her in the morning.',
  choices: [
    {
      label: 'Go down to the cells yourself, tonight',
      effects: [
        set('d3.eo_seized'),
        {
          k: 'roll',
          stat: 'might',
          dc: RESCUE_DC.might,
          pass: [
            exposure(6),
            morale(18),
            opinion('eo', 20),
            { k: 'remember', role: 'eo', kind: 'saved', note: 'you came down to the cells yourself' },
            story('{eo.name} was taken by the Grays, and was gone from the cells by morning.'),
          ],
          fail: [
            { k: 'kill', role: 'eo', cause: 'was shot in the Grays’ cells, with the door already open' },
            health(-25),
            exposure(12),
            morale(-25),
          ],
          passText:
            'Two guards, one door, no witnesses. "You took your time," she says, and then cannot say anything. By ' +
            'dawn she is under a load of turnips on the Yorkton road.',
          failText:
            'You get the door open. You will always have got the door open. The third guard was not on the roster, and ' +
            'she stepped in front of you as if you were the one worth saving.',
        },
      ],
    },
    {
      label: 'Sign her away to a prison that does not exist',
      effects: [
        set('d3.eo_seized'),
        {
          k: 'roll',
          stat: 'cunning',
          dc: RESCUE_DC.cunning,
          pass: [
            exposure(-4),
            morale(12),
            opinion('eo', 15),
            { k: 'remember', role: 'eo', kind: 'saved', note: 'you signed them out of the cells on a false order' },
          ],
          fail: [
            { k: 'kill', role: 'eo', cause: 'died under questioning in the Grays’ cells, and named nobody' },
            exposure(15),
            morale(-25),
          ],
          passText:
            'Transfer order, countersigned, to a facility you invented over breakfast. The escort are Sons. The Grays ' +
            'even thank you for taking her off their hands.',
          failText:
            'The clerk sends the order back: no such facility. By the time you have written a better one there is ' +
            'nobody left to transfer, and your signature is on the first.',
        },
      ],
    },
    {
      label: 'Write: No. And leave her there',
      effects: [
        set('d3.eo_seized'),
        exposure(ABANDON_EXPOSURE),
        morale(-20),
        opinion('eo', -60),
        trust(-1),
        { k: 'remember', role: 'eo', kind: 'betrayed', note: 'you wrote that you did not know them' },
      ],
      resultText:
        'She tells them nothing, and they send her back below under a number. Someone showed her your answer first. ' +
        'And whoever wrote the question has seen how long you took over one word.',
    },
  ],
};

// ---------------------------------------------------------------------------------------------------------------
// Eo dead

const salon: EventDef = {
  id: 'a3.darrow.salon',
  act: 3,
  kind: 'ambient',
  unique: true,
  weight: EO_WEIGHT,
  conditions: [flag('a3.beat1'), ...SHE_SANG],
  title: 'Persephone',
  text:
    'After supper your host dims the lamps for a novelty: a few seconds of film, bought from a guard, of a Red girl ' +
    'singing somewhere she should not be. The salon has named her Persephone. They play it twice, because the light ' +
    'on her hair is so good. It is Eo. You had begun to forget how she held her chin.',
  choices: [
    {
      label: 'Watch it through, and praise the light',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 10,
          pass: [exposure(-10), morale(-8)],
          fail: [exposure(4), morale(-8)],
          passText:
            'You say something clever about shadow. They will quote it for a month. You will hear it for longer.',
          failText: 'You are asked twice what you thought of it before you hear the question.',
        },
      ],
    },
    {
      label: 'Buy the film, whatever it costs',
      effects: [command(-6), exposure(-4), morale(8)],
      resultText:
        'Your host is flattered to be robbed at such a price. You tell yourself you will destroy it. It is in your ' +
        'coat, over the ribs, where a letter would go.',
    },
    {
      label: 'Tell them she had a name',
      tags: ['redInstinct'],
      effects: [exposure(8), morale(15), trust(1)],
      resultText:
        '"Eo," you say, into the quiet. "Her name was Eo." Someone laughs, and stops. By midnight the Pinks who poured ' +
        'the wine have carried it down every back stair in the house.',
    },
  ],
};

// ---------------------------------------------------------------------------------------------------------------
// Act 3, beat 6: Cassius brings the file

const discovered = set('a3.beat6');
const FILE_GATE: Condition[] = [
  flag('a3.beat5'),
  notFlag('a3.beat6'),
  fromSeason(ACT3_FROM.discovery),
  flag('d2.julian'),
];
/** He learns what Darrow is. */
const cassiusKnows: Effect[] = [
  { k: 'reveal', role: 'cassius' },
  { k: 'npcTag', role: 'cassius', tag: KEEPER_TAG },
];
const FILE_BASE = { act: 3, kind: 'spine', unique: true, title: 'The file' } as const;

const cassiusFiles: EventDef[] = [
  {
    ...FILE_BASE,
    id: 'a3.darrow.06_file_a_cassius',
    cast: { cassius: { npc: 'npc_cassius', tags: [BLOOD_GRUDGE_TAG] } },
    conditions: FILE_GATE,
    text:
      '{cassius.name} comes alone, in mourning grey, and lays a sealed file on your table. "Somebody thinks this will ' +
      'ruin you," says {cassius.firstName}. "They sold it to the one man who would pay the most." The seal is whole. ' +
      '"I have not read it. I did not want to win that way. You owe me a brother."',
    variants: [
      {
        text:
          '{cassius.name} will not sit down. He has come alone, in mourning grey, and he puts a sealed file on ' +
          'your table and squares it to the edge with one finger. "I paid a great deal for that," says ' +
          '{cassius.firstName}. "I am told it will finish you. I have not opened it. If I ruined you with a piece ' +
          'of paper, I would still not have done anything about Julian. You owe me a brother."',
      },
      {
        when: [{ k: 'player', field: 'exposure', op: '>=', v: 70 }],
        text:
          '"Everyone is guessing about you," says {cassius.name}, "and I am told that this is the answer." He is ' +
          'alone, and in mourning grey. The file he lays on your table is still sealed. "They brought it to the ' +
          'man who would pay most for it. They were right about that. I have not read it." {cassius.firstName} ' +
          'looks at you for the first time. "I did not want to win that way. You owe me a brother."',
      },
    ],
    choices: [
      {
        label: 'Meet him in the circle',
        effects: [
          discovered,
          {
            k: 'roll',
            stat: 'might',
            dc: FILE_DC,
            pass: [
              opinion('cassius', 30),
              exposure(-15),
              rep('fac_bellona', 5),
              { k: 'remember', role: 'cassius', kind: 'spared', note: 'you won the duel, and put up your blade' },
              story('{player.name} beat {cassius.name} in a duel over his brother, and let him live.'),
            ],
            fail: [
              opinion('cassius', 20),
              exposure(-5),
              health(-25),
              story('{cassius.name} beat {player.name} in a duel over his brother, and called the debt paid.'),
            ],
            passText:
              'You have him on his knees in the sand, and everyone waits for the rest of it. You put up your blade. "He ' +
              'told me about a lake," you say, too low for them to hear. He burns the file that night, still sealed.',
            failText:
              'He opens you from shoulder to hip, and stops there, with his whole family shouting at him not to. "That ' +
              'is for Julian," he says. He drops the file on the brazier as he goes. Others have copies, but not him.',
          },
        ],
      },
      {
        label: 'Tell him to open it',
        tags: ['redInstinct'],
        effects: [
          discovered,
          ...cassiusKnows,
          exposure(5),
          {
            k: 'roll',
            stat: 'bearing',
            dc: FILE_DC,
            pass: [opinion('cassius', CASSIUS_PEACE), morale(12)],
            fail: [opinion('cassius', -20), exposure(10)],
            passText:
              'He reads it standing. A mine, a clan, a wife. "They put a slave in a room with my brother," he says at ' +
              'last, "and told him one of you was worth more." He is a long time folding it. "Not a word. Not for you. ' +
              'For him."',
            failText:
              'He reads it standing. You watch the grief go out of his face and something colder come in. "A Red," he ' +
              'says. "He was killed by a Red." He takes the file with him.',
          },
        ],
      },
      {
        label: 'Have him followed home, and the file taken',
        effects: [
          discovered,
          {
            k: 'roll',
            stat: 'cunning',
            dc: FILE_DC,
            pass: [
              { k: 'kill', role: 'cassius', cause: 'was cut down on the road by men who wore no colours' },
              exposure(-15),
              morale(-20),
            ],
            fail: [opinion('cassius', -40), exposure(15), rep('fac_bellona', -10)],
            passText:
              'They bring you the file with the seal still whole. He had told you he would not read it, and he had not. ' +
              'That makes two brothers.',
            failText:
              'Your men come back without the file, and one of them does not come back. By morning every Bellona on ' +
              'Mars has a copy, and he has read his at last.',
          },
        ],
      },
    ],
  },
  {
    ...FILE_BASE,
    id: 'a3.darrow.06_file_b_cassius',
    cast: { cassius: { npc: 'npc_cassius', notTags: [BLOOD_GRUDGE_TAG] } },
    conditions: [...FILE_GATE, flag('d2.cassius_lied')],
    text:
      '{cassius.name} shuts the door behind him and holds up a sealed file. "Another forgery," says ' +
      '{cassius.firstName}. "I bought it before anyone else could. I believed the last one for a whole night, and I ' +
      'have been ashamed of that since." He is smiling. He has the seal under his thumb.',
    choices: [
      {
        label: 'Ask him to burn it unread',
        effects: [discovered, exposure(-20), morale(-15)],
        resultText:
          'He does it at once, to show you how little he thinks of it. Then he stays to supper, and talks about his ' +
          'brother, and you pour the wine.',
      },
      {
        label: 'Tell him the paper at the ford was real',
        effects: [
          discovered,
          ...cassiusLearns,
          {
            k: 'roll',
            stat: 'bearing',
            dc: FILE_DC,
            pass: [opinion('cassius', -30), exposure(-15), morale(15)],
            fail: [opinion('cassius', -80), exposure(10), morale(5)],
            passText:
              'He says nothing for so long that the lamp needs trimming. "You could have let me burn it," he says, and ' +
              'burns it. He does not stay to supper. You do not think he will come again.',
            failText:
              'He says nothing for so long that the lamp needs trimming. Then he breaks the seal, looking at you, and ' +
              'begins to read.',
          },
        ],
      },
    ],
  },
];

// ---------------------------------------------------------------------------------------------------------------
// Act 3, the eve of the Strike

const EVE_BASE = { act: 3, kind: 'spine', unique: true } as const;
const EVE_GATE: Condition[] = [flag('a3.beat6'), notFlag('a3.beat7'), fromSeason(EVE_FROM)];

const eves: EventDef[] = [
  {
    ...EVE_BASE,
    id: 'a3.darrow.07_eve_a_eo',
    cast: { eo: EO },
    conditions: [
      ...EVE_GATE,
      EO_LIVES,
      notFlag('d3.eo_home'),
      not({ k: 'remembers', role: 'eo', kinds: ['betrayed'] }),
      { k: 'faction', fac: 'fac_sons', field: 'alive', op: '==', v: true },
    ],
    title: 'What she told them',
    text:
      'The word from the cells is in {eo.firstName}’s hand. She has been to every safe house that would open its door, ' +
      'and to some that would not, and told them the same thing: she knows what is under that face, because she ' +
      'married it. "They were not sure of you," she writes. "They are sure of me."',
    choices: [
      {
        label: 'Ask her to stay clear when it starts',
        effects: [trust(1), morale(8), opinion('eo', -5)],
        resultText: 'Her answer is two words long, and the second one is "you".',
      },
      {
        label: 'Ask her to stand with the cells',
        effects: [trust(1), command(3), opinion('eo', 10)],
        resultText: 'She was always going to. But she likes to be asked, and the Sons like to know that you did.',
      },
    ],
  },
  {
    ...EVE_BASE,
    id: 'a3.darrow.07_eve_b_song',
    conditions: [...EVE_GATE, ...SHE_SANG],
    title: 'Eo’s song',
    text:
      'It begins in the servants’ yard, after the lamps are out: one voice, a kitchen girl’s, not a good one. Then a ' +
      'second. By the third line the whole dark yard has it. Nobody here ever met Eo of Lykos. They have her song, the ' +
      'one that is forbidden, and they have it right, down to the place where she always took a breath.',
    variants: [
      {
        text:
          'You are bent over the maps when you hear it, and for a moment you think you are only tired. The lamps ' +
          'are out in the servants’ yard. Somebody down there has started a song that people hang for, and a ' +
          'second voice has come in under the first, and then the rest of them. They have never met Eo of Lykos. ' +
          'They learned it from a few seconds of holo, and passed it on, and they have even kept the place where ' +
          'she had to stop for breath.',
      },
      {
        when: [flag('d1.garden')],
        text:
          'She sang it to you in the grass, all the verses, when there was nobody but you to ' +
          'hear it. Tonight it comes up from the servants’ yard in the dark. A kitchen girl begins, not ' +
          'very well, and by the third line the whole yard is with her. None of them ever met Eo of Lykos. They ' +
          'have her song, though, and they take a breath where she took it.',
      },
    ],
    choices: [
      {
        label: 'Send the watch to the far wall, and let them finish',
        tags: ['redInstinct'],
        effects: [exposure(3), morale(15), command(3)],
        resultText:
          'A sergeant looks at you, and at the yard, and marches his men to the far wall without a word. You had ' +
          'wondered what all of it was for. You stop wondering.',
      },
      {
        label: 'Listen from the window until it ends',
        effects: [morale(12)],
        resultText: 'You do not sing. You breathe where she breathed. Then you go in and look at the maps again.',
      },
    ],
  },
];

/**
 * House Mars puts him beside Titus, who knows a Carved Red when he sees one and hates him for it. He would be a loose
 * keeper (KEEPER_SAFE_OPINION) for the rest of the game, so this is the chance to settle it.
 */
const titusTruce: EventDef = {
  id: 'a2.darrow.titus_truce',
  act: 2,
  kind: 'ambient',
  // Not unique: a failed truce can be tried again.
  cooldown: 4,
  weight: EO_WEIGHT,
  cast: { titus: { npc: 'npc_titus', sameLocationAsPlayer: true, opinion: [-100, KEEPER_SAFE_OPINION - 1] } },
  conditions: [{ k: 'cast', role: 'titus', field: 'knowsSecret', op: '==', v: true }],
  title: 'Two of a kind',
  text:
    '{titus.firstName} is waiting where the tunnel under the keep runs low, sitting on his heels the way no Gold ever ' +
    'sits. He has a knife and he is not using it. "I could have you flayed with one word," he says. He says it in ' +
    'the accent of the mines.',
  variants: [
    {
      text:
        'You smell the torch before you see it, down in the low tunnel under the keep, and then ' +
        '{titus.firstName}, on his heels beside it, turning a knife over and over. "I’ve been working out how ' +
        'I’d tell them," he says. "It only takes the one word. They’d have the skin off you before dark." You ' +
        'have not heard that accent since the mines.',
    },
    {
      when: [{ k: 'player', field: 'exposure', op: '>=', v: 70 }],
      text:
        'They are talking about you all over the Institute now, and {titus.firstName} has been listening. He is ' +
        'waiting where the tunnel under the keep runs low, sitting on his heels, with a knife he isn’t using. ' +
        '"They have everything but the word," he says, in the accent of the mines. "I’ve got the word. They ' +
        'would flay you for it."',
    },
    {
      when: [{ k: 'cast', role: 'titus', field: 'opinion', op: '<=', v: -30 }],
      text:
        '{titus.firstName} doesn’t get up when you come into the low tunnel under the keep. He is sitting on his ' +
        'heels, as they do at the face, with a knife across his knees, and he has stopped troubling to hide how ' +
        'he hates you. "You walk about up there as if you were born to it," he says, in the accent of the mines. ' +
        '"One word from me and they’d flay you."',
    },
  ],
  choices: [
    {
      label: 'Ask what they would find if they cut him open too',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 9,
          pass: [opinion('titus', TRUCE_OPINION), exposure(-10)],
          fail: [opinion('titus', -10), exposure(5)],
          passText:
            'He had not thought it all the way down to the bottom. You watch him do it. "One rope, then," he says at ' +
            'last, "and both of us on it." From that night he has nothing to say about you to anyone.',
          failText: 'He laughs. "You think I mean to live through this?" he says, and you believe him.',
        },
      ],
    },
    {
      label: 'Sit down on your heels across from him',
      effects: [opinion('titus', TRUCE_OPINION), morale(-8)],
      resultText:
        'You talk until the torch dies, about drills and the dark and who he used to have. What he tells you, you ' +
        'would give a great deal not to know. He will not sell you now. You wish that made him a friend.',
    },
    {
      label: 'Tell him you left that voice in the ground',
      effects: [morale(4), opinion('titus', -10)],
      resultText: '"No," he says. "You only taught it to lie." He lets you pass. He lets you wonder for how long.',
    },
  ],
};

export const darrowLater: readonly EventDef[] = [
  ...arrivals,
  passage,
  sorting,
  twoNames,
  titusTruce,
  ...letters,
  eoCarries,
  eoSeized,
  salon,
  ...cassiusFiles,
  ...eves,
];
