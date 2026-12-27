import type { CastRole, ChoiceDef, Condition, Effect, EventDef, TextVariant } from '../../../sim/events/dsl';
import {
  BEAT_FROM,
  BELOVED,
  CLAN_FRIEND,
  DANCER,
  MOTHER,
  NAROL,
  SIBLING,
  carvingLessons,
  flag,
  fromTurn,
  gone,
  health,
  morale,
  notFlag,
  optional,
  quietLife,
  set,
  withCellFallback,
} from '../act1/spine';

// Darrow's Act 1 spine (docs/DARROW_STORY.md, "Darrow's Act 1"): The Laurel → Eo's garden → Whispers → Eo's song →
// Recruitment → Carving, at the same seasons as the original Red's (BEAT_FROM).
//
// Eo's fate is the act's branch, and the choices of beat 4 decide it:
// - she sings and is hanged:                       d1.eo_dead
// - Darrow stops her first:                        d1.eo_lives, d1.eo_silenced
// - Darrow takes the garden on himself (d1.garden): d1.eo_lives, and he hangs in her place
// - the world killed her before beat 4:            d1.eo_dead, d1.eo_lost (so no card says she sang)
// The world can still kill a living Eo later, so a card about her after beat 4 casts her and has a version without her.
//
// Other flags: d1.beat1..d1.beat4, d1.knows_laurel, d1.garden, d1.seen (the Grays saw them there), d1.refused_eo,
// d1.knows_dance, d1.whispers_ignored, d1.informed, d1.condemned (why he hangs: 'burial', 'garden' or 'kin'),
// d1.hanged (the Sons faked it), d1.knows_child, d1.sons_refused, d1.joined, d1.carving.
// Shared cards read a1.beat2, a1.knows_song and a1.sons_contact, so his beats set those too.
//
// The engine draws the first eligible spine card in id order, so the conditions of one beat's cards exclude each other.

const DC = {
  drill: 11,
  askNarol: 8,
  slipPastGrays: 9,
  answerCode: 8,
  /** Bearing, against Eo's defiance: he starts at 2, so half the time she sings anyway. */
  stopEo: 8,
  cutDown: 12,
  digOut: 10,
  regainTrust: 10,
  /** With Eo to speak for him. */
  eoVouches: 7,
} as const;

/**
 * How far Eo's opinion falls when he takes her song from her. Not so far that the wife who carries his secret into
 * Act 2 becomes a loose keeper (KEEPER_SAFE_OPINION) unless he had failed her before too.
 */
export const SILENCED_OPINION = -20;
const SONG_UNREST = 8;
const SONG_RESENTMENT = 6;

const opinion = (role: string, d: number): Effect => ({ k: 'opinion', role, d });
const rep = (fac: 'fac_sons' | 'fac_augustus', d: number): Effect => ({ k: 'rep', fac, d });
const chain = (event: string): Effect => ({ k: 'chain', event });
const world = (text: string): Effect => ({ k: 'chronicle', scope: 'world', text });
const personal = (text: string): Effect => ({ k: 'chronicle', text });
const witnessed = (role: string, note: string): Effect => ({ k: 'remember', role, kind: 'witnessed', note });

/**
 * withCellFallback, but the stranger's copy drops the variants: they are written for the canon contact (and his "he").
 */
const withStranger = (def: EventDef, role: string, strangerText: string): EventDef[] =>
  withCellFallback(def, role, strangerText).map((d) => (d.id === def.id ? d : { ...d, variants: [] }));

const UNCLE: CastRole = { color: ['red'], tags: ['uncle', 'player-family'] };
const DIO: CastRole = { color: ['red'], tags: ['eo-family'] };

const SPINE = { act: 1, kind: 'spine', unique: true } as const;

// ---------------------------------------------------------------------------------------------------------------
// Beat 1: The Laurel

const LAUREL_TEXT =
  'There is a seam below the ninth gallery that no other Helldiver will touch. You touched it. Ten hours in the ' +
  'frysuit with the clipDrill screaming under you, and the haul you sent up should win the Laurel for Lambda. In the ' +
  'common hall the magistrate reads the tally, and gives the prize to Gamma. ';

const laurelGate: Condition[] = [notFlag('d1.beat1'), fromTurn(BEAT_FROM.quotaDay)];

const pushTheDrill: ChoiceDef = {
  label: 'Go back down and push the drill into the gas',
  effects: [
    set('d1.beat1'),
    {
      k: 'roll',
      stat: 'might',
      dc: DC.drill,
      pass: [morale(10), personal('{player.name} brought up the best haul Lambda had seen in years, and won nothing.')],
      fail: [health(-15)],
      passText:
        'You take the pocket at a run and come out the far side with your eyebrows gone. It is Lambda’s best tally ' +
        'in years. It wins nothing. Your clan carries you home on its shoulders all the same.',
      failText:
        'The pocket lights. The suit takes most of it and your left side takes the rest. The seam is still down there, ' +
        'as rich as ever.',
    },
  ],
};

const laurel: EventDef[] = [
  {
    ...SPINE,
    id: 'd1.spine.01_laurel',
    cast: { uncle: UNCLE },
    conditions: laurelGate,
    title: 'The Laurel',
    text:
      LAUREL_TEXT +
      'Gamma does not even look surprised. {uncle.firstName}, your father’s brother, laughs into his cup until he coughs.',
    variants: [
      {
        text:
          'There is still grit in your teeth when the magistrate climbs up with the tally. You spent ten hours in ' +
          'the gas seam under the ninth gallery, where no other Helldiver will take a clipDrill, and by your count ' +
          'it is enough to win. The Laurel goes to Gamma. The prize boxes are already stacked on their side of the ' +
          'common hall. {uncle.firstName}, your father’s brother, raises his cup to the boxes and drinks it dry.',
      },
      {
        text:
          'Nobody else in Lykos will drill the seam below the ninth gallery. There is good ore in it, and gas ' +
          'behind the ore. You gave it ten hours, and all that time you were spending the prize in your head: ' +
          'sugar, a second blanket, a lamp that works. Now the magistrate reads the tally in the common hall, and ' +
          'the Laurel is Gamma’s. {uncle.firstName}, your father’s brother, has been watching your face. "Everyone ' +
          'does it once, boy," he says into his cup.',
      },
      {
        text:
          'The magistrate reads the tally from the bottom up, and he likes to take his time. When he gets to ' +
          'second place he says Lambda, and your whole clan goes quiet around you. You dug that haul out of the ' +
          'gas below the ninth gallery, ten hours on the clipDrill in a seam no other Helldiver will touch. First ' +
          'is Gamma. "Well," says {uncle.firstName}, your father’s brother, reaching for the bottle, "you made him ' +
          'say our name."',
      },
    ],
    choices: [
      pushTheDrill,
      {
        label: 'Stop at the safe line from now on',
        effects: [set('d1.beat1'), opinion('uncle', -10), health(3)],
        resultText:
          '"Your father never stopped," says {uncle.firstName}. You could say where that got him. You both know, so ' +
          'neither of you does.',
      },
      {
        label: 'Ask {uncle.firstName} how Gamma always wins',
        effects: [
          set('d1.beat1'),
          {
            k: 'roll',
            stat: 'lore',
            dc: DC.askNarol,
            pass: [set('d1.knows_laurel'), opinion('uncle', 10)],
            fail: [opinion('uncle', -5)],
            passText:
              '"Because it’s cheaper to feed one clan than five," he says, quite sober. "And four hungry clans will ' +
              'hate the fifth before they look up." He holds your eye until he is sure you have it.',
            failText: '"By digging more, boy," he says, and turns his cup over. You have asked the wrong way.',
          },
        ],
      },
    ],
  },
  {
    ...SPINE,
    id: 'd1.spine.01_laurel_no_uncle',
    cast: { uncle: optional(UNCLE) },
    conditions: [...laurelGate, gone('uncle')],
    title: 'The Laurel',
    text: LAUREL_TEXT + 'Gamma does not even look surprised. Nobody in Lambda says a word.',
    choices: [
      pushTheDrill,
      {
        label: 'Stop at the safe line from now on',
        effects: [set('d1.beat1'), morale(-5), health(3)],
        resultText: 'You dig what you are told to dig. You are very good at it, and it has never felt so small.',
      },
    ],
  },
];

// ---------------------------------------------------------------------------------------------------------------
// Beat 2: Eo's garden

const gardenGate: Condition[] = [flag('d1.beat1'), notFlag('d1.beat2'), fromTurn(BEAT_FROM.family)];
const gardenDone: Effect[] = [set('d1.beat2'), set('a1.beat2')];
const learnDance: Effect[] = [set('d1.knows_dance')];

/** By beat 2 only a bad injury brings him this low: the gas pocket costs 15 of his 85. */
const HURT_BY_THE_DRILL = 70;

const GARDEN_TEXT =
  'Eo wakes you after the last bell with a finger on your lips. She has found a loose grate, and behind it a vent ' +
  'shaft that goes up past every level you know. "There’s soil at the top," she whispers. "Things grow in it that ' +
  'nobody eats. They keep it for themselves, Darrow. I want you to see what else they keep." You have been married ' +
  'half a year, and she has never looked at you quite like this.';

const goWithHer: ChoiceDef = {
  label: 'Go with her',
  effects: [
    ...gardenDone,
    set('d1.garden'),
    set('a1.knows_song'),
    morale(8),
    opinion('eo', 10),
    {
      k: 'roll',
      stat: 'cunning',
      dc: DC.slipPastGrays,
      pass: [],
      fail: [set('d1.seen')],
      passText: 'You are back in your bunk before the bell, with earth under your nails. Nobody saw you.',
      failText:
        'On the way down a lamp swings across the mouth of the shaft and stops. You lie on top of each other and do not ' +
        'breathe. It moves on. You tell each other it saw nothing.',
    },
  ],
  resultText:
    'Grass. You have no word for it until she gives you one. Red flowers stand in rows under black glass, and past the ' +
    'glass there are lights you take for lamps. Eo lies down in the green and sings you all of a song you have only ever ' +
    'heard hummed. Then she asks you what it would take for you to want more than the mine. You have no answer. She waits ' +
    'for one anyway.',
};
const refuseGarden: ChoiceDef = {
  label: 'Tell her no garden is worth her life',
  effects: [...gardenDone, set('d1.refused_eo'), opinion('eo', -15)],
  resultText:
    '"Then what is?" she asks. She doesn’t say it to win. She truly wants to know. After a while she puts the grate back ' +
    'and lies down facing the wall.',
};

const garden: EventDef[] = [
  {
    ...SPINE,
    id: 'd1.spine.02_garden',
    cast: { eo: BELOVED, uncle: UNCLE },
    conditions: gardenGate,
    title: 'The loose grate',
    text: GARDEN_TEXT,
    variants: [
      {
        text:
          '"Carry your boots," Eo whispers. The last bell went an hour ago, and she is kneeling by an open grate ' +
          'with her lamp turned low. The shaft behind it climbs past every level you have ever worked. She has ' +
          'been to the top of it alone, and come back for you. "It’s a garden," she says. "Nobody eats any of it. ' +
          'They keep it just to have it." In half a year of marriage she has never asked you for anything with ' +
          'that look on her face.',
      },
      {
        text:
          'You wake because Eo’s side of the bed is cold. She is sitting by the wall with a floor grate in her ' +
          'lap, and there is a hole where the grate should be. It is a vent shaft, she says. It goes up and up, ' +
          'and at the end of it things are growing that the Golds keep for themselves. She holds out her palm to ' +
          'the lamp. There is dark earth in the lines of it. "Half a year you’ve been my husband," she says, "and ' +
          'I’ve never had anything to show you. Come and see."',
      },
      {
        when: [flag('d1.knows_laurel')],
        text:
          'You have not slept well since {uncle.firstName} told you how the Laurel works. Tonight Eo is awake too. ' +
          'She has found a loose grate, and behind it a vent shaft that climbs past every level you know. "There’s ' +
          'a garden up there," she whispers. "Nobody eats what’s in it. They keep it from us, the same as they ' +
          'keep everything." You have been married half a year, and you have not told her what you know about the ' +
          'prize. She looks at you as if you had.',
      },
      {
        when: [{ k: 'player', field: 'health', op: '<=', v: HURT_BY_THE_DRILL }],
        text:
          'You sleep on your good side now, so Eo has to climb over you to put a finger on your lips. She has ' +
          'found a loose grate, she says, and a shaft behind it that goes up past every level you know. There is ' +
          'soil at the top, with things growing in it that nobody eats. She looks to see whether your dressing has ' +
          'held, and her hand stays there. "This is what you give them," she whispers. "Come and see what they ' +
          'keep." You have been married half a year.',
      },
    ],
    choices: [
      goWithHer,
      refuseGarden,
      {
        label: 'Say you will go, once {uncle.firstName} has taught you your father’s dance',
        effects: [...gardenDone, ...learnDance, morale(4), opinion('uncle', 10), opinion('eo', -3)],
        resultText:
          'It takes {uncle.firstName} three nights, in a dead gallery, with rags round your boots. The Reaping Dance is ' +
          'all heel and blade. "He was better," your uncle says at the end, and has to look away. When you go to Eo at last, ' +
          'the Grays have welded the grate shut.',
      },
    ],
  },
  {
    ...SPINE,
    id: 'd1.spine.02_garden_no_uncle',
    cast: { eo: BELOVED, uncle: optional(UNCLE) },
    conditions: [...gardenGate, gone('uncle')],
    title: 'The loose grate',
    text: GARDEN_TEXT,
    choices: [goWithHer, refuseGarden],
  },
  {
    // Eo is already dead: he finds the way up alone. Not d1.garden, which means they went there together.
    ...SPINE,
    id: 'd1.spine.02_garden_alone',
    cast: { eo: optional(BELOVED) },
    conditions: [...gardenGate, gone('eo')],
    title: 'The loose grate',
    text:
      'You are sorting Eo’s things because someone has to. Under her side of the bed the floor grate is loose, and on ' +
      'the back of it she has scratched a flower, an arrow and your name. She was going to show you something.',
    choices: [
      {
        label: 'Follow the arrow',
        effects: [...gardenDone, set('a1.knows_song'), morale(6)],
        resultText:
          'The shaft climbs for an hour and ends in grass. There are flowers, red ones, behind black glass. She has ' +
          'scratched the words of a song into the frame, all the verses, where only someone lying down would see. You lie down.',
      },
      {
        label: 'Put the grate back and tell nobody',
        effects: [...gardenDone, morale(-6)],
        resultText: 'You move the bed over it. For weeks you sleep above whatever it was she wanted you to see.',
      },
    ],
  },
];

// ---------------------------------------------------------------------------------------------------------------
// Beat 3: Whispers (his own uncle, or a stranger of the Sons)

const contactMade: Effect[] = [set('a1.sons_contact'), rep('fac_sons', 10), opinion('contact', 10)];

const answerCode: Effect = {
  k: 'roll',
  stat: 'cunning',
  dc: DC.answerCode,
  pass: contactMade,
  fail: [morale(-5)],
  passText: '{contact.firstName} doesn’t smile. The cup goes round once more, and this time it comes to you first.',
  failText:
    'You are too quick, too loud, sixteen years old. {contact.firstName} talks about drill bits for the rest of the night.',
};

const report: ChoiceDef = {
  label: 'Report {contact.firstName} to the Grays',
  effects: [
    set('d1.beat3'),
    set('d1.informed'),
    rep('fac_augustus', 10),
    rep('fac_sons', -20),
    opinion('contact', -40),
    morale(-15),
    { k: 'remember', role: 'contact', kind: 'betrayed', note: 'you gave their name to the Grays over a cup of swill' },
  ],
  resultText:
    'You tell yourself it is for Eo, for your mother, for the whole clan. The Gray spells the name wrong and you ' +
    'correct him. They beat {contact.firstName} for two days and learn nothing, and all of Lambda learns who talked.',
};

const shareWhatHeKnows = (what: string, needs: string, resultText: string): ChoiceDef => ({
  label: what,
  requires: [flag(needs)],
  effects: [set('d1.beat3'), set('a1.sons_contact'), rep('fac_sons', 15), opinion('contact', 15)],
  resultText,
});

const whispers: EventDef[] = [
  ...withStranger(
    {
      ...SPINE,
      id: 'd1.spine.03_whispers',
      cast: { contact: NAROL },
      conditions: [flag('d1.beat2'), notFlag('d1.beat3'), notFlag('d1.whispers_ignored'), fromTurn(BEAT_FROM.whispers)],
      title: 'Over the cup',
      text:
        '{contact.firstName} is drinking alone, or pretending to. He pushes the bench out with his foot. "Your father used ' +
        'to ask me what a chain is afraid of," he says. He is watching your hands and not your face. "I never had the ' +
        'answer for him. Do you?"',
      variants: [
        {
          text:
            'The still is nearly empty, and {contact.firstName} has not gone home, so neither have you. He turns his ' +
            'cup a quarter round on the table, and then another quarter. "Riddle for you," he says. "It’s one of ' +
            'your father’s. What is a chain afraid of?" He asks it lightly enough. He has stopped blinking.',
        },
        {
          text:
            '{contact.firstName} sits down across from you, fills one cup to the brim and doesn’t drink from it. ' +
            'That is how you know to pay attention. "Your father had a question he used to try on people," he says. ' +
            '"What is a chain afraid of? You could tell a lot about a man from what he said." He slides the cup to ' +
            'the middle of the table and waits.',
        },
        {
          when: [flag('d1.knows_dance')],
          text:
            '{contact.firstName} has looked at you differently since he taught you the dance. Tonight he pushes out ' +
            'the bench with his foot and fills a cup for you. "You’ve got Dale’s heels," he says. "I’ve been ' +
            'wondering what else you’ve got. He used to ask me what a chain is afraid of. I never could tell him. ' +
            'Could you?" He leaves his hand on the cup.',
        },
        {
          when: [flag('d1.knows_laurel')],
          text:
            '{contact.firstName} waits until the men at the next table are singing. "You’ve kept quiet about what I ' +
            'told you," he says. "The Laurel. I listened for it, and I never heard it come back." He tops up a cup ' +
            'that is already full. "So here’s another. Your father used to ask what a chain is afraid of. What would ' +
            'you have told him?"',
        },
        {
          when: [{ k: 'remembers', role: 'contact', kinds: ['saved'] }],
          text:
            '{contact.firstName} pours for you and then for himself, and puts the bottle away under the bench. "I ' +
            'owe you," he says, "and I’ve nothing in the house worth giving." He looks at the door, and then at your ' +
            'hands. "I’ve a question of your father’s, though. What is a chain afraid of? Take your time. It’s worth ' +
            'more than it sounds."',
        },
      ],
      choices: [
        { label: 'Give him the answer Ares would', effects: [set('d1.beat3'), answerCode] },
        shareWhatHeKnows(
          'Say what you know about the Laurel',
          'd1.knows_laurel',
          '"A clan that can count," you say, and tell it back: who is fed, and why, and who is meant to hate them. ' +
            '{contact.firstName} puts the cup down. He tells you where to leave word if you ever need more than talk.',
        ),
        report,
        {
          label: 'Say you don’t know any riddles',
          effects: [set('d1.whispers_ignored')],
          resultText: '"No," says {contact.firstName}. "Nor did I, the first time he asked me."',
        },
      ],
    },
    'contact',
    '{contact.name} is no one you drink with, but there is suddenly a full cup in front of you and nobody else on the ' +
      'bench. "Dale’s boy," comes the voice, low. "Your father used to ask what a chain is afraid of. Did he ever tell ' +
      'you the answer?"',
  ),
  ...withStranger(
    {
      ...SPINE,
      id: 'd1.spine.03_whispers_again',
      cast: { contact: NAROL },
      conditions: [flag('d1.whispers_ignored'), notFlag('d1.beat3'), fromTurn(BEAT_FROM.whispersAgain)],
      title: 'No more riddles',
      text:
        '{contact.firstName} sits down across from you at the still, stone sober. "I’ll say it plain, ' +
        'once. There are people who mean to end this. I’m one. I buried my brother and I’d rather not bury his son, so ' +
        'tell me no if it’s no."',
      variants: [
        {
          text:
            '{contact.firstName} finds you at the still and puts his palm flat over his own cup. He hasn’t touched ' +
            'it. "No riddle this time," he says. "There are people who mean to finish all this, and I’m with them. ' +
            'I’ve already put your father in the ground. I’d as soon stop there. So if it’s no, say no."',
        },
        {
          when: [{ k: 'happened', type: 'crackdown', at: 'here' }],
          text:
            '{contact.firstName} lets the patrol go past the still before he sits down with you. There are more ' +
            'patrols since the crackdown. "That’s them frightened," he says, "and I know people who mean to give ' +
            'them cause. I’m one of them. I buried my brother, and I don’t want to bury you. Tell me no if it’s no, ' +
            'and I’ll finish my drink and go home."',
        },
      ],
      choices: [
        { label: 'Tell him it isn’t no', effects: [set('d1.beat3'), answerCode] },
        report,
        {
          label: 'Tell him no',
          effects: [set('d1.beat3'), morale(-5)],
          resultText: '"Good lad," he says, and sounds as if he means it, and as if it hurts. He does not ask again.',
        },
      ],
    },
    'contact',
    '{contact.name} sits down across from you at the still. "I’ll say it plain, once. There are people ' +
      'who mean to end this. Your father should have lived to meet them. Tell me no if it’s no."',
  ),
];
// The stranger's copies speak of "him" in their labels only as Narol: give those two their own.
const CELL_LABELS: Readonly<Record<string, string>> = {
  'Give him the answer Ares would': 'Give the answer Ares would',
  'Tell him it isn’t no': 'Say it isn’t no',
  'Tell him no': 'Say no',
};
const CELL_RESULTS: Readonly<Record<string, string>> = {
  'Say what you know about the Laurel':
    '"A clan that can count," you say, and tell it back: who is fed, and why, and who is meant to hate them. ' +
    '{contact.firstName} puts the cup down, and tells you where to leave word if you ever need more than talk.',
  'Say you don’t know any riddles': '"No," says {contact.firstName}. "Think about it, though."',
  'Tell him no': '{contact.firstName} nods and leaves you the table. Nobody asks again.',
};
const forStranger = (c: ChoiceDef): ChoiceDef => {
  const resultText = CELL_RESULTS[c.label] ?? c.resultText;
  return { ...c, label: CELL_LABELS[c.label] ?? c.label, ...(resultText === undefined ? {} : { resultText }) };
};
const whispersCards = whispers.map((d) => (d.id.endsWith('_cell') ? { ...d, choices: d.choices.map(forStranger) } : d));

// ---------------------------------------------------------------------------------------------------------------
// Beat 4: Eo's song

const songGate: Condition[] = [flag('d1.beat3'), notFlag('d1.beat4'), fromTurn(BEAT_FROM.tragedy)];
const songDone = set('d1.beat4');

/** Lykos in the last two seasons gave the Grays a reason for a public hanging. */
const LYKOS_KILLINGS_WITHIN = 2;
const lykosPunished: Condition = {
  k: 'any',
  of: (['revolt', 'riot', 'crackdown', 'quota_shortfall'] as const).map((type) => ({
    k: 'happened',
    type,
    at: 'here',
    within: LYKOS_KILLINGS_WITHIN,
  })),
};
const not = (c: Condition): Condition => ({ k: 'not', c });

/** She sings, and hangs for it. Whoever of the family is left will remember he was there. */
const eoHangs: Effect[] = [
  set('d1.eo_dead'),
  set('a1.knows_song'),
  { k: 'kill', role: 'eo', cause: 'was hanged by the Grays for singing the forbidden song' },
  { k: 'loc', loc: 'here', field: 'unrest', d: SONG_UNREST },
  { k: 'loc', loc: 'here', field: 'resentment', d: SONG_RESENTMENT },
  morale(-20),
  world(
    '{eo.name} sang the forbidden song in the common hall of {here.name} and was hanged for it. A holo of her voice ' +
      'is going from mine to mine.',
  ),
  witnessed('brother', 'you stood at the front, where Eo could see you, until the end of the song'),
  chain('d1.spine.04_song_burial'),
];

interface SongSetting {
  key: string;
  title: string;
  text: string;
  variants: TextVariant[];
  conditions: Condition[];
  sings: string;
  stopped: string;
  notStopped: string;
}

const SONG_END =
  ' The hall has stopped breathing. When they put the rope on her she looks for you, finds you, and says three words ' +
  'with no sound in them: break the chains.';

const SONG_SETTINGS: readonly SongSetting[] = [
  {
    key: 'seen',
    title: 'They come for Eo',
    conditions: [flag('d1.seen')],
    text:
      'The lamp in the shaft saw enough. The Grays take Eo at shift change with grass seed still in the hem of her dress. ' +
      'For walking where Reds may not walk, the magistrate gives her the lash, in the common hall, with every clan called ' +
      'to watch. She stands at the post very straight. You know that look. She isn’t bracing for the whip. She is ' +
      'getting her breath, and what she means to do with it is a hanging crime.',
    variants: [
      {
        text:
          'It turns out that the lamp saw one of you. The Grays come to your door at shift change and ask for Eo ' +
          'by name, and there is grass seed in the hem of her dress when they turn it up to look. She walked where ' +
          'Reds may not walk. That is the lash, and the clans are called to the common hall to hear it counted. At ' +
          'the post she rolls her shoulders and fills her lungs, slowly, all the way down. You have heard what she ' +
          'does with a breath like that. They hang people for it.',
      },
    ],
    sings:
      'You hold her eye and nod. It is the hardest thing you have ever done. Eo sings. The whip falls twice and then the ' +
      'man holding it forgets to.' +
      SONG_END,
    stopped:
      '"Eo," you say, across the whole hall. "Please." Nothing else. She looks at you for as long as it takes a heart to ' +
      'break, and closes her mouth. She takes the lash without a sound. That night, when you wash her back, she still ' +
      'hasn’t made one.',
    notStopped:
      '"Eo," you say. "Please." She smiles at you as if you were the one at the post. Then she sings.' + SONG_END,
  },
  {
    key: 'hanging',
    title: 'The gallows in the common',
    conditions: [notFlag('d1.seen'), lykosPunished],
    text:
      'It has been a bad season in Lykos, and the magistrate wants it to end with a rope. The clans are called to the ' +
      'common to watch an old driller hang for it. Beside you Eo is humming under her breath, and it takes you a ' +
      'moment to know the tune. "Somebody should sing him out," she says. "Somebody should have sung for your father." ' +
      'She has already let go of your hand.',
    variants: [
      {
        text:
          'It has been a bad season in Lykos, so somebody has to hang, and the magistrate has picked a driller too ' +
          'old to be missed at the face. The man looks more puzzled than afraid. "He has nobody," Eo says beside ' +
          'you. "Listen. Nobody is even crying for him." She used to hold your hand at these. Now she is folding ' +
          'up her headscarf, very small, the way she does before she starts on something hard, and under her ' +
          'breath she is trying a note.',
      },
      {
        when: [flag('d1.refused_eo'), notFlag('d1.garden')],
        text:
          'Eo has not said a word about the grate since the night you told her no. Now the clans stand in the ' +
          'common to watch an old driller hang, because it has been a bad season and the magistrate wants it to ' +
          'end with a rope. "You said a garden wasn’t worth my life," she says, with her eyes on the old man. "I ' +
          'asked you what was." She has begun to hum. It takes you a moment to know the tune, and by then she has ' +
          'let go of your hand.',
      },
      {
        when: [flag('d1.garden')],
        text:
          'Since the garden you have caught Eo humming over the washing, and each time she has smiled and stopped. ' +
          'She doesn’t stop now. The clans have been called to the common to see an old driller hanged for Lykos’s ' +
          'bad season, and she is humming it just loudly enough for you. "I gave you all the verses," she says. ' +
          '"It’s a waste, keeping them for the two of us." She has already let go of your hand.',
      },
    ],
    sings:
      'You let her go. She walks out to the foot of the gallows, small and straight, and sings the old man out of the ' +
      'world. They hang him in the second verse. They have the rope on her before the last.' +
      SONG_END,
    stopped:
      'You catch her wrist and say the one thing you have: "They will make me watch." It stops her. The old man hangs in ' +
      'silence. All the way home she walks a step ahead of you, and she never hums again where you can hear.',
    notStopped:
      'You catch her wrist. She lifts your hand, kisses the knuckles, and puts it back at your side like something she ' +
      'has borrowed. Then she walks out and sings.' +
      SONG_END,
  },
  {
    key: 'petty',
    title: 'A small hanging',
    conditions: [notFlag('d1.seen'), not(lykosPunished)],
    text:
      'They are hanging a boy of Gamma for a stolen tin of burn cream. It is such a small thing that half the hall came ' +
      'expecting a flogging. Eo has come with her hair combed and her good dress on. You understand slowly, and then all ' +
      'at once. She has been waiting for a hanging small enough to make everyone ashamed.',
    variants: [
      {
        text:
          'It is one tin of burn cream. The magistrate holds it up, so that the back of the hall can see what a ' +
          'boy of Gamma is going to hang for. Somebody laughs, and then nobody does. Eo put on her good dress this ' +
          'morning and combed out her hair, and you had meant to ask her why. You look round at all those people ' +
          'studying their boots, and you don’t need to ask. She has been waiting for a hanging as small as this.',
      },
      {
        when: [flag('d1.knows_dance')],
        text:
          '"You have your father’s dance now," Eo said this morning, doing up her good dress. "All I’ve got is a ' +
          'song." You thought she was teasing. Now you are in the common hall with her, and they have brought out ' +
          'a boy of Gamma to hang him for a stolen tin of burn cream. It is such a small thing that people can’t ' +
          'look at each other. Eo has combed her hair. She is looking at every one of them in turn, and she has ' +
          'gone very calm.',
      },
    ],
    sings:
      'She asks you with her eyes, and you let her ask, and you do not say no. Eo sings for a thief she never met. The ' +
      'Grays are so surprised that she gets nearly to the end.' +
      SONG_END,
    stopped:
      'You step in front of her and stand there, with your back to the gallows, until it is over. "He was twelve," she ' +
      'says. She puts the good dress away and does not take it out again.',
    notStopped:
      'You step in front of her. She is so much smaller than you, and she walks round you like water.' + SONG_END,
  },
];

const eosSong: EventDef[] = SONG_SETTINGS.map((s) => ({
  ...SPINE,
  id: `d1.spine.04_song_${s.key}`,
  cast: { eo: BELOVED, brother: optional(SIBLING) },
  conditions: [...songGate, ...s.conditions],
  title: s.title,
  text: s.text,
  variants: s.variants,
  choices: [
    { label: 'Let her sing', effects: [songDone, ...eoHangs], resultText: s.sings },
    {
      label: 'Stop her before she sings',
      effects: [
        songDone,
        {
          k: 'roll',
          stat: 'bearing',
          dc: DC.stopEo,
          pass: [
            set('d1.eo_lives'),
            set('d1.eo_silenced'),
            opinion('eo', SILENCED_OPINION),
            morale(-5),
            personal('{player.name} kept Eo from singing, and kept her alive.'),
          ],
          fail: eoHangs,
          passText: s.stopped,
          failText: s.notStopped,
        },
      ],
    },
    {
      label: 'Take the garden on yourself',
      requires: [flag('d1.garden')],
      effects: [
        songDone,
        set('d1.eo_lives'),
        set('d1.condemned', 'garden'),
        opinion('eo', 10),
        { k: 'loc', loc: 'here', field: 'resentment', d: 4 },
        world(
          '{player.name} confessed before all of {here.name} to walking in the Golds’ garden, and was condemned to hang.',
        ),
        witnessed('eo', 'you gave yourself up to the rope in their place'),
        chain('d1.spine.05_rope_garden'),
      ],
      resultText:
        'You are shouting before you have decided to. That you found the shaft. That you stole the flowers, that you spat on the ' +
        'glass, that no one was with you. You make it as ugly as you can, so that they will have to hang you for it. Eo is ' +
        'screaming that it isn’t true. For once in her life nobody listens to her.',
    },
  ],
}));

const burial: EventDef = {
  ...SPINE,
  id: 'd1.spine.04_song_burial',
  cast: { mother: optional(MOTHER), brother: optional(SIBLING) },
  conditions: [flag('d1.eo_dead'), notFlag('d1.eo_lost'), notFlag('d1.condemned')],
  title: 'What they leave hanging',
  text:
    'The law says she stays up until she falls. The hall empties. The Grays leave two men and a lamp, because two has ' +
    'always been enough. She weighs nothing. She is turning a little in the draught from the vents, and there is still ' +
    'earth to be had, if a man knew where to dig.',
  variants: [
    {
      text:
        'People go past with their eyes down, and some of them touch your sleeve. Then there is only a lamp, and ' +
        'two Grays, and Eo. The law leaves her where she is until she falls, so that everyone who goes on shift ' +
        'must walk by her. One of her shoes has come off. Somewhere in all this rock there must be earth enough ' +
        'to cover one small person.',
    },
    {
      when: [flag('d1.garden')],
      text:
        'The magistrate says that she stays up until she falls, and then he goes to his supper. Two Grays stay ' +
        'behind with a lamp. You look at the hem of her dress, because that is a part of her you can look at. ' +
        'There is a shaft that goes up to a garden, where she sang to you once in the grass. There is earth at ' +
        'the top of it. She weighs so little, and you know the way.',
    },
    {
      when: [flag('d1.refused_eo'), notFlag('d1.garden')],
      text:
        'By law she hangs there until she falls. The clans go home without talking. Two Grays settle down on a ' +
        'crate with a lamp between them. She asked you once to come and see a place with soil in it, and you ' +
        'told her that no garden was worth her life. You know where the grate is. You could carry her that far. ' +
        'She has never weighed anything.',
    },
  ],
  choices: [
    {
      label: 'Cut her down and bury her',
      effects: [
        set('d1.condemned', 'burial'),
        {
          k: 'roll',
          stat: 'might',
          dc: DC.cutDown,
          pass: [morale(5)],
          fail: [health(-20)],
          passText:
            'You go through the two Grays as if they were smoke. You carry her up into the dark and put her in the ground ' +
            'with your hands, and only then do you sit down and wait for them. To bury the hanged is to hang.',
          failText:
            'You get the knife through the rope, and get her into your arms, and that is as far as you get. Your clan ' +
            'takes her while the Grays are busy with you. Somebody buries her. It should have been you. You will hang for ' +
            'it as if it was.',
        },
        world('{player.name} cut his wife down from the gallows of {here.name}, and was condemned to hang for it.'),
        witnessed('brother', 'you cut Eo down from the gallows with the Grays looking on'),
        witnessed('mother', 'you went up the gallows for Eo as Dale would have'),
        chain('d1.spine.05_rope_burial'),
      ],
    },
    {
      label: 'Leave her for the Grays',
      effects: [morale(-20), personal('{player.name} left Eo hanging, and lived.')],
      resultText:
        'You go home. You walk past her on the way to every shift for nine days. On the tenth she is gone, and nobody ' +
        'will say who did what you did not.',
    },
  ],
};

/** Dio's secret: told at Lykos, or sent to Yorkton if he was hanged (beat 5's waiting cards). */
const child = (
  id: string,
  dio: CastRole,
  conditions: Condition[],
  text: string,
  choices: ChoiceDef[],
  variants: TextVariant[] = [],
): EventDef => ({
  ...SPINE,
  id,
  cast: { dio },
  conditions: [flag('d1.eo_dead'), notFlag('d1.knows_child'), ...conditions],
  title: 'What Dio knew',
  text,
  variants,
  choices,
});
const knowsChild: Effect[] = [
  set('d1.knows_child'),
  morale(-8),
  personal('Dio told {player.name} that Eo had been carrying a child.'),
];

const dioAtLykos = child(
  'd1.spine.04_song_dio',
  { ...DIO, sameLocationAsPlayer: true },
  [flag('d1.beat4')],
  '{dio.firstName} is fourteen and has Eo’s way of standing in a doorway. She stands in yours a long time. "She made me ' +
    'promise," she says. "She wanted to tell you herself, when it was a better day." And then she tells you that Eo was ' +
    'carrying a child.',
  [
    {
      label: 'Hold on to her while she cries',
      effects: [...knowsChild, opinion('dio', 10), witnessed('dio', 'you wept with them for Eo and for the child')],
      resultText: 'You hold on to each other. It has to be done by someone, and there is nobody else who can.',
    },
    {
      label: 'Say nothing at all',
      effects: [...knowsChild, witnessed('dio', 'you had no words when they told you about the child')],
      resultText: 'She waits a while, then goes. You sit and count the months. You can’t stop counting them.',
    },
  ],
  [
    {
      text:
        '{dio.firstName} has brought you a loaf, and she won’t put it down. She is fourteen, and she has her ' +
        'sister’s chin. "There’s a thing I’m not supposed to say," she tells the loaf. "She was saving it for a ' +
        'good day. She wanted to be the one." Then she looks up and says it fast, to have it over. Eo was going ' +
        'to have a child.',
    },
    {
      when: [flag('d1.hanged')],
      text:
        'Out in the tunnels {dio.firstName} calls you by the dead man’s name you came home under. In here, with ' +
        'the door shut, she uses your own. She is fourteen, and she has carried this since before the gallows. ' +
        '"Eo made me promise," she says. "She was going to tell you on a better day. I don’t think there’s going ' +
        'to be one." Eo was carrying a child.',
    },
  ],
);

// Eo was already dead before her song: the world takes someone else, and the rest of the act runs as if she had hanged.

const songForEo: ChoiceDef = {
  label: 'Sing Eo’s song at the gallows',
  requires: [flag('a1.knows_song')],
  effects: [
    { k: 'kill', role: 'victim', cause: 'was hanged by the Grays in the common hall' },
    { k: 'loc', loc: 'here', field: 'unrest', d: SONG_UNREST },
    { k: 'loc', loc: 'here', field: 'resentment', d: SONG_RESENTMENT },
    morale(-5),
    world(
      '{victim.name} was hanged at {here.name}, and {player.name} sang the forbidden song until the hall sang with him.',
    ),
    witnessed('mother', 'you sang the forbidden song under the gallows'),
  ],
  resultText:
    'You were never the singer. You give it to them flat and cracked, the way she would have laughed at. By the second ' +
    'verse you can’t hear yourself for the others, and the Grays do not have that much rope.',
};

const lossChoices: Readonly<Record<'hanging' | 'cave_in', ChoiceDef[]>> = {
  hanging: [
    songForEo,
    {
      label: 'Cut the body down',
      effects: [
        { k: 'kill', role: 'victim', cause: 'was hanged by the Grays in the common hall' },
        set('d1.condemned', 'kin'),
        {
          k: 'roll',
          stat: 'might',
          dc: DC.cutDown,
          pass: [morale(5)],
          fail: [health(-20)],
          passText:
            'You have {victim.firstName} down and laid out decently before they drag you off. Now there are two ropes.',
          failText:
            'They break two of your ribs on the ladder. {victim.firstName} falls, at least, and is carried home.',
        },
        world('{victim.name} was hanged at {here.name}. {player.name} cut the body down, and was condemned to hang.'),
        witnessed('mother', 'you cut the body down with the Grays looking on'),
        chain('d1.spine.05_rope_kin'),
      ],
    },
    {
      label: 'Stand still and watch',
      effects: [
        { k: 'kill', role: 'victim', cause: 'was hanged by the Grays in the common hall' },
        morale(-20),
        world('{victim.name} was hanged at {here.name}, and Lambda watched in silence.'),
      ],
      resultText: 'First Eo, and now this. You stand so still that a Gray looks twice to see if you are breathing.',
    },
  ],
  cave_in: [
    {
      label: 'Dig until your hands give out',
      effects: [
        {
          k: 'roll',
          stat: 'might',
          dc: DC.digOut,
          pass: [morale(-8)],
          fail: [health(-20), morale(-12)],
          passText: 'You reach {victim.firstName} in time to say one thing. You say it. Then it is only rock.',
          failText:
            'The roof comes down a second time, on you. They dig you out by the boots. {victim.firstName} stays.',
        },
        { k: 'kill', role: 'victim', cause: 'was crushed in a cave-in in the deep seam' },
        personal('{player.name} dug for {victim.name} in the deep seam at {here.name}.'),
        witnessed('mother', 'you dug into the fallen seam until your hands gave out'),
      ],
    },
    {
      label: 'Walk home with the news',
      effects: [
        { k: 'kill', role: 'victim', cause: 'was crushed in a cave-in in the deep seam' },
        morale(-15),
        personal('{player.name} carried home the news that {victim.name} was dead.'),
      ],
      resultText: 'They can read it from how you walk. The doors open all down the tunnel, one after another.',
    },
  ],
};

const LOSS_SETTINGS = [
  {
    key: 'hanging',
    title: 'The second rope of the year',
    when: lykosPunished,
    text: 'It has been a bad season in Lykos, and the magistrate wants it to end with a rope. The Grays pick a name from the Lambda roll.',
  },
  {
    key: 'cave_in',
    title: 'The ninth gallery',
    when: not(lykosPunished),
    text: 'The siren goes for the ninth gallery, your gallery, on the one shift you did not work. The roof is down and there was a crew under it.',
  },
] as const;

const LOSS_VICTIMS: readonly { key: string; cast: Record<string, CastRole>; when: Condition[]; who: string }[] = [
  {
    key: 'brother',
    cast: { victim: SIBLING },
    when: [],
    who: 'It is {victim.firstName}, your brother, who has children and has never broken a rule in his life.',
  },
  {
    key: 'clan',
    cast: { victim: CLAN_FRIEND, brother: optional(SIBLING) },
    when: [gone('brother')],
    who: 'It is {victim.firstName}, who sat up with you the night after Eo, and never mentioned it since.',
  },
];

const loss: EventDef[] = LOSS_SETTINGS.flatMap((s) =>
  LOSS_VICTIMS.map((v): EventDef => ({
    ...SPINE,
    id: `d1.spine.04_loss_${s.key}_${v.key}`,
    cast: { ...v.cast, eo: optional(BELOVED), mother: optional(MOTHER) },
    conditions: [...songGate, gone('eo'), s.when, ...v.when],
    title: s.title,
    text: `${s.text} ${v.who}`,
    choices: lossChoices[s.key].map((c) => ({
      ...c,
      effects: [songDone, set('d1.eo_dead'), set('d1.eo_lost'), ...c.effects],
    })),
  })),
);

// ---------------------------------------------------------------------------------------------------------------
// Beat 5: Recruitment. If he was condemned: his own gallows, then the safe house in Yorkton. If not: Eo or Narol
// shows him the surface, and a second refusal is a quiet life.

const hanged: Effect[] = [
  set('d1.hanged'),
  health(-5),
  rep('fac_sons', 5),
  { k: 'move', to: 'loc_yorkton' },
  world('{player.name} was hanged at Lykos, and the Sons of Ares took him down alive.'),
];
const WAKE =
  ' Then nothing. Then, absurdly, a ceiling: pipes, a yellow lamp, the smell of oil. Your throat is a hot wire. Someone says, ' +
  '"He’s back," and someone else says, "Tell Ares."';

const ROPES: readonly { key: string; text: string; variants?: TextVariant[]; name: string; named: string }[] = [
  {
    key: 'burial',
    text:
      'They hang you where they hanged her. It seems almost kind. The magistrate reads your name, and your father’s, for ' +
      'the lesson in it.',
    variants: [
      {
        text:
          'They have not even changed the rope. There is one long red hair caught in it. The magistrate reads your ' +
          'name, and your father’s in front of it, so that everyone can see how it runs in a family.',
      },
      {
        when: [flag('d1.knows_dance')],
        text:
          'Your father was hanged for a dance, and Eo for a song. The magistrate reads out his name with yours. ' +
          'You find that your heel is tapping at the boards, and the Gray with the rope is looking at it.',
      },
      {
        when: [{ k: 'player', field: 'health', op: '<', v: 60 }],
        text:
          'They hang you where they hanged her. You are not well enough to stand for it, so two Grays have to hold ' +
          'you upright. The magistrate reads your name, and your father’s, for the lesson in it.',
      },
    ],
    name: 'Say her name',
    named: '"Eo," you say, and the floor goes. ',
  },
  {
    key: 'garden',
    text:
      'They hang you at first bell. The magistrate reads your name, and your father’s, for the lesson in it. Eo is at the ' +
      'front. She has stopped shouting. Her lips are moving, and you realise that she is counting.',
    name: 'Look only at Eo',
    named: 'You keep your eyes on her, and the floor goes. She doesn’t look away. She is still counting. ',
  },
  {
    key: 'kin',
    text:
      'They hang you at first bell, before the hall has even been swept. The magistrate reads your name, and your ' +
      'father’s, for the lesson in it.',
    name: 'Say your father’s name',
    named: '"Dale," you say, so that somebody has said it kindly, and the floor goes. ',
  },
];

const PULL =
  'Rope is slow for people as light as Reds, so the family is allowed to pull the feet. Hands close round your ankles. You ' +
  'would know those hands anywhere.';

const rope: EventDef[] = ROPES.map((r) => ({
  ...SPINE,
  id: `d1.spine.05_rope_${r.key}`,
  conditions: [{ k: 'flag', flag: 'd1.condemned', op: '==', v: r.key }, notFlag('d1.hanged')],
  title: 'Your own rope',
  text: r.text,
  variants: r.variants ?? [],
  choices: [
    { label: r.name, effects: [...hanged, morale(3)], resultText: r.named + PULL + WAKE },
    {
      label: 'Say nothing, and look at the Grays',
      effects: [...hanged, { k: 'loc', loc: 'loc_lykos', field: 'resentment', d: 3 }],
      resultText: 'You look at each of them in turn until one looks down. The floor goes. ' + PULL + WAKE,
    },
  ],
}));

const notYet: Condition[] = [notFlag('d1.joined'), notFlag('d1.sons_refused')];
const lie = (v: boolean): Condition => ({ k: 'world', field: 'lieRevealed', v });
const joined: Effect[] = [set('d1.joined'), rep('fac_sons', 15), { k: 'move', to: 'loc_yorkton' }];

const safehouseChoices: ChoiceDef[] = [
  {
    label: 'Ask what they need a dead man for',
    effects: [...joined, opinion('leader', 10)],
    resultText: '"Something nobody living could do," says {leader.firstName}. "Rest first. You’ll want your strength."',
  },
  {
    label: 'Ask them to send you home',
    effects: [set('d1.sons_refused'), morale(-8), { k: 'move', to: 'loc_lykos' }],
    resultText:
      'They send you back down in an ore car with another man’s name on your tag. Lambda looks at you, looks again, and ' +
      'says nothing to anyone. "We’ll ask once more," {leader.firstName} told you. "We dug you up. We’re owed that."',
  },
];

const SAFEHOUSE_LIE =
  ' of the Sons of Ares lets you finish the water before opening the shutter. Outside, where there should be dust and ' +
  'poison, there is rain coming down on a city. Trees. People with their hoods up, hurrying, bored by it. "It ' +
  'was like this when your father was born," {leader.firstName} says. "And his. You were digging for a world that was already here."';
const SAFEHOUSE_HOLO =
  ' of the Sons of Ares opens the shutter on a wet green city, and doesn’t trouble to explain it. All Mars has seen the ' +
  'broadcast. "Everyone knows now," {leader.firstName} says. "And the lifts still go down in the morning. So knowing was ' +
  'never going to be enough. We need a man who can get in among them."';

/** The Lie's version only. He has been hanged, and the shutter opens on the surface for the first time. */
const SAFEHOUSE_VARIANTS: TextVariant[] = [
  {
    text:
      'You wake up angry, which they tell you is usual. The rope was drugged, and so were you. {leader.name} ' +
      'of the Sons of Ares, a man with a dragging leg, holds the cup until you can hold it for yourself. Then ' +
      'he folds back the shutter and stands aside. You were taught that there was nothing out there you could ' +
      'breathe. You see a wet street, a tree, a woman swearing at a cart. "How long has it been like this?" ' +
      'you ask him. "Longer than any of your family has been alive," says {leader.firstName}.',
  },
  {
    when: [flag('d1.garden')],
    text:
      'The rope was drugged, and so were you, and it takes a day before you can hold a cup. A man with a ' +
      'dragging leg sits it out with you: {leader.name}, of the Sons of Ares. Then he opens the shutter. It is ' +
      'night, and there is a city out there with no roof on it. Above the city there are lights. You saw them ' +
      'once before, through the glass over a garden, and took them for lamps. "Stars," says ' +
      '{leader.firstName}. "Your father was born under them. Nobody told him either."',
  },
  {
    when: [flag('d1.eo_lives')],
    text:
      'The rope was drugged, and so were you. When you can hold a cup you ask what happened to Eo. "She walked ' +
      'home," says the man beside the bed. "They had hanged somebody. They were satisfied." He is ' +
      '{leader.name}, of the Sons of Ares, and he drags one leg as he goes to the shutter. You were always ' +
      'told that there was only poison outside. There is a city, and rain coming down on it, and trees. "It ' +
      'has been like this for generations," {leader.firstName} says. "You were never told."',
  },
];

const safehouse: EventDef[] = [false, true].flatMap((revealed) => {
  const body = revealed ? SAFEHOUSE_HOLO : SAFEHOUSE_LIE;
  return withStranger(
    {
      ...SPINE,
      id: `d1.spine.05_safehouse${revealed ? '_holo' : ''}`,
      cast: { leader: DANCER },
      conditions: [flag('d1.hanged'), ...notYet, lie(revealed)],
      title: 'The dead man wakes',
      text:
        'The rope was drugged, and so were you. It takes a day before you can hold a cup. A man with a dragging leg and a ' +
        'patient face has sat by you for all of it. {leader.name}' +
        body,
      variants: revealed ? [] : SAFEHOUSE_VARIANTS,
      choices: safehouseChoices,
    },
    'leader',
    'The rope was drugged, and so were you. It takes a day before you can hold a cup. Somebody has sat by you for all of ' +
      'it. {leader.name}' +
      body,
  );
});

/**
 * How Eo stands with him when the Sons come: it opens the scene, and closes the quiet life. An Eo who kept her song is
 * alive only because he hanged for her, so the Sons first ask him in the safe house, and that state has no opening.
 */
interface EoState {
  key: string;
  cast: Record<string, CastRole>;
  conditions: Condition[];
  /** The recruitment scene's first lines: with Narol, and with a stranger of the Sons. */
  opening?: { narol: string; stranger: string };
  /** Whole other wordings of the recruitment scene with Narol, before the broadcast. */
  variants?: TextVariant[];
  again: string;
  againVariants?: TextVariant[];
  quiet: Effect;
}

const quiet = (text: string): Effect => ({ k: 'end', status: 'quiet', text });
const eoLiving: Record<string, CastRole> = { eo: BELOVED };

/** It was Narol he reported to the Grays, at beat 3. */
const betrayed: Condition = { k: 'remembers', role: 'sons', kinds: ['betrayed'] };

const EO_STATES: readonly EoState[] = [
  {
    key: '_eo',
    cast: eoLiving,
    conditions: [flag('d1.eo_lives'), notFlag('d1.eo_silenced')],
    again: 'Eo stands a little apart. She has promised not to say a word, and it is costing her.',
    quiet: quiet(
      'You take Eo’s hand and go back down. You and Eo grow old in the dark, and she never stops singing. Not loudly: over ' +
        'the washing, over the children, over the graves. They never do hang her for it. You never learn what you might have ' +
        'been, and most nights, listening, you do not mind.',
    ),
  },
  {
    key: '_eo_silent',
    cast: eoLiving,
    conditions: [flag('d1.eo_lives'), flag('d1.eo_silenced')],
    opening: {
      narol:
        'Eo has hardly spoken to you since the gallows. Tonight she says, "Get up," and walks ahead of you into a tunnel ' +
        'that is on no map. {sons.firstName} is at the end of it, and he nods to her before he nods to you. She was one of them ' +
        'before she was your wife. "You took my way," she tells you. "So find another."',
      stranger:
        'Eo has hardly spoken to you since the gallows. Tonight she says, "Get up," and walks ahead of you into a tunnel ' +
        'that is on no map. {sons.name} is at the end of it, and greets her first. She was one of them before she was your ' +
        'wife. "You took my way," she tells you. "So find another."',
    },
    variants: [
      {
        text:
          '"Get up," Eo says. Since the gallows you could count the words she has given you on your fingers. She ' +
          'goes ahead with the lamp, down a tunnel that is on no map, to where {sons.firstName} is waiting for ' +
          'her, and you understand that she was one of them long before she was your wife. "You took my way," she ' +
          'says. "Find another." There is a slot cut in the rock, with light in it. You put your eye to it and see ' +
          'a river, and a road, and washing on a line. "They told us it was dust," says {sons.firstName}. "Come ' +
          'and help us tell the rest."',
      },
      {
        when: [betrayed],
        text:
          'Eo has hardly spoken to you since the gallows, so when she says, "Come on, then," you come. She takes ' +
          'you by a tunnel that is on no map. {sons.firstName} is at the end of it. He has not looked at you since ' +
          'you gave the Grays his name, and he doesn’t now. He greets Eo like one of his own, which she is, and ' +
          'has been since before you married her. "You took my way," she tells you. "So find another." There is a ' +
          'slot cut in the rock. Through it you see a river and a wood, and a child dragging a kite. "The air was ' +
          'never poison," {sons.firstName} says, to the wall. "They only said so."',
      },
    ],
    again: 'Eo is there too. She looks at the wall, as if she knows already what you will say.',
    quiet: quiet(
      'You go back down, and so does she. You and Eo grow old in the dark. She keeps your house and raises your children ' +
        'and is not unkind. You kept her alive, and nobody can take that from you. But she never sings again, and some ' +
        'nights you lie awake and listen for it.',
    ),
  },
  {
    key: '',
    cast: { eo: optional(BELOVED) },
    conditions: [gone('eo')],
    opening: {
      narol:
        '{sons.firstName} is sitting on Eo’s side of the table when you come home. "Up," he says. "There’s something she ' +
        'would have wanted you to see." He takes you into a tunnel that is on no map. He is as sober as stone.',
      stranger:
        '{sons.name} is sitting on Eo’s side of the table when you come home. "Up," comes the word. "There’s something she ' +
        'would have wanted you to see." You are led into a tunnel that is on no map.',
    },
    variants: [
      {
        text:
          '{sons.firstName} is in your doorway with your boots in his hand. He has not had a drop, and that ' +
          'frightens you more than the hour does. He walks you down a dead gallery and through a gap you would ' +
          'have sworn was solid rock, and then up, for a long time. At the top somebody has cut a slot. You look ' +
          'through it at a hillside, and wind going over the grass. "They tell us every morning that it’s dust," ' +
          'he says. "Eo would have stood here all night. Come and help us tell the others."',
      },
      {
        when: [betrayed],
        text:
          '{sons.firstName} has not spoken to you since you gave the Grays his name. Tonight he is sitting on Eo’s ' +
          'side of the table. "This isn’t for you," he says. "It’s for her. Get up." He takes you by a tunnel that ' +
          'is on no map, and at the top there is a slot cut in the rock, with light in it. You see a river through ' +
          'it, and a wood, and a child dragging a kite. "They never needed our helium to breathe up there," he ' +
          'says. "She’d have wanted you to see it."',
      },
    ],
    again: 'There is an empty place beside you, and both of you look at it.',
    againVariants: [
      {
        when: [flag('d1.hanged')],
        text:
          '{sons.firstName} has never slipped in front of the others and used your own name. Tonight, outside your ' +
          'door, he does. "Darrow. You were told they’d ask once more. I’m the one they sent." It has been another ' +
          'bad week. He looks at Eo’s side of the table, and then at the floor.',
      },
      {
        when: [{ k: 'happened', type: 'riot', at: 'here' }],
        text:
          'There has been a riot, and {sons.firstName} still has some of the smoke on his face. "You were told ' +
          'there’d be one more asking," he says at your door. "I’d have waited for a quiet night, if I thought ' +
          'we’d get one." He won’t take Eo’s place at the table, and you don’t offer it.',
      },
    ],
    quiet: quietLife,
  },
];

const RECRUIT_LIE =
  ' At the top there is a slot cut in the rock, and light in it. You put your eye there and see a river. You see a wood, ' +
  'and a road, and a child dragging a kite. "Nobody up there is waiting on our helium to breathe," {sons.firstName} says. ' +
  '"They never were. Come and help us tell them what it cost."';
const RECRUIT_HOLO =
  ' There is no window at the end of it, and no need for one. Every holo in Lykos has shown the green fields by now. "They ' +
  'showed us the truth, and the shift bell still rang," {sons.firstName} says. "We don’t need any more people who know. ' +
  'We need one who can go up there and be believed."';

const joinSons: ChoiceDef = {
  label: 'Go with the Sons',
  requires: [notFlag('d1.informed')],
  effects: joined,
  resultText:
    'You leave Lykos under a load of slag with a tube in your mouth to breathe through. When they dig you out you are in ' +
    'Yorkton, and it is raining, and you stand in it with your mouth open like a child.',
};
const askTrust = (label: string, dc: number, fail: Effect[]): ChoiceDef => ({
  label,
  requires: [flag('d1.informed')],
  effects: [
    {
      k: 'roll',
      stat: 'cunning',
      dc,
      pass: joined,
      fail,
      passText:
        '{sons.firstName} looks at you for a long time. "I’ve been wrong about people before," comes the answer at last. ' +
        '"Both ways." You leave Lykos that night under a load of slag, and see your first sky over Yorkton.',
      failText: '"You gave them a name once," says {sons.firstName}. "I can’t bring them a man who gives names."',
    },
  ],
});
const trustChoice = (s: EoState, fail: Effect[]): ChoiceDef =>
  s.key === ''
    ? askTrust('Swear you will never give another name', DC.regainTrust, fail)
    : askTrust('Let Eo speak for you', DC.eoVouches, fail);

const recruitment: EventDef[] = EO_STATES.flatMap((s) => {
  const { opening } = s;
  if (opening === undefined) return [];
  return [false, true].flatMap((revealed) => {
    const body = revealed ? RECRUIT_HOLO : RECRUIT_LIE;
    return withStranger(
      {
        ...SPINE,
        id: `d1.spine.05_recruitment${s.key}${revealed ? '_holo' : ''}`,
        cast: { sons: NAROL, ...s.cast },
        conditions: [
          flag('d1.beat4'),
          notFlag('d1.condemned'),
          ...notYet,
          fromTurn(BEAT_FROM.recruitment),
          lie(revealed),
          ...s.conditions,
        ],
        title: revealed ? 'After the broadcast' : 'The slot in the rock',
        text: opening.narol + body,
        variants: revealed ? [] : (s.variants ?? []),
        choices: [
          joinSons,
          trustChoice(s, [set('d1.sons_refused')]),
          {
            label: 'Say you have a clan to feed',
            effects: [set('d1.sons_refused'), morale(-5), opinion('eo', -5)],
            resultText:
              '"So had your father," says {sons.firstName}. "We’ll ask once more. After that we’ll leave you be."',
          },
        ],
      },
      'sons',
      opening.stranger + body,
    );
  });
});

const recruitmentAgain: EventDef[] = EO_STATES.flatMap((s) =>
  withStranger(
    {
      ...SPINE,
      id: `d1.spine.05_recruitment_again${s.key}`,
      cast: { sons: NAROL, ...s.cast },
      conditions: [
        flag('d1.sons_refused'),
        notFlag('d1.joined'),
        {
          // As in the original's beat 5: more of the world's cruelty in the tick that just ran.
          k: 'any',
          of: [
            { k: 'happened', type: 'riot', at: 'here' },
            { k: 'happened', type: 'revolt', at: 'here' },
            { k: 'happened', type: 'quota_raised' },
            { k: 'happened', type: 'npc_death', at: 'here' },
          ],
        },
        ...s.conditions,
      ],
      title: 'The last time of asking',
      text: `Lykos has had another bad week, and {sons.firstName} is outside your door at the end of it. "You were told once more. This is once more." ${s.again}`,
      variants: s.againVariants ?? [],
      choices: [joinSons, trustChoice(s, [s.quiet]), { label: 'Go back to the drill', effects: [s.quiet] }],
    },
    'sons',
    `Lykos has had another bad week, and {sons.name} of the Sons is outside your door at the end of it. "We said once more. This is once more." ${s.again}`,
  ),
);

// Waiting in Yorkton: spine cards for the seasons between joining and the Carving, so no card of the mines comes there.

const waiting: Condition[] = [flag('d1.joined'), { k: 'turn', op: '<', v: BEAT_FROM.carving }];

const sky: EventDef = {
  ...SPINE,
  id: 'd1.spine.05_wait_1_sky',
  conditions: waiting,
  title: 'No roof',
  text:
    'The Sons let you out at night with a hood up and a minder behind you. There is no roof. You keep one hand on the wall ' +
    'and look at your boots, because when you look up your stomach drops as if the lift cable had gone.',
  variants: [
    {
      text:
        'Your minder opens the back door on a street at night and tells you to keep your hood up. You get four ' +
        'steps. Over the roofs there is nothing, and over that there is more of it, and your body has spent ' +
        'sixteen years learning what a drop that size means. You find that you have both hands on the wall.',
    },
    {
      when: [flag('d1.hanged')],
      text:
        'A hanged man can’t be seen out walking, so the Sons wait until dark, and give you a hood, a minder, and ' +
        'a scarf for the mark on your neck. All your life there has been rock just above your head, and now ' +
        'there isn’t. You go along with one hand on the wall, like somebody’s grandfather, and look at your ' +
        'boots.',
    },
  ],
  choices: [
    {
      label: 'Let go of the wall',
      effects: [morale(6)],
      resultText:
        'You stand in the middle of the street with nothing over you at all. Nothing falls. After a while you laugh.',
    },
    {
      label: 'Watch how the highColors walk',
      effects: [morale(2), rep('fac_sons', 3)],
      resultText:
        'They never look where they are going. Everyone else does that for them. You tell your minder so, and he writes it down.',
    },
  ],
};

const dioSendsWord = child(
  'd1.spine.05_wait_2_dio',
  DIO,
  [...waiting, flag('d1.hanged')],
  'The Sons’ runner from Lykos has a message by heart and doesn’t like the taste of it. "It’s from {dio.firstName}. She was ' +
    'told you were dead, and then she was told you weren’t. She says you should know, either way." Eo was carrying a child. ' +
    'Eo had meant to tell you herself, on a better day.',
  [
    {
      label: 'Send back that you are grateful she told you',
      effects: [
        ...knowsChild,
        opinion('dio', 10),
        witnessed('dio', 'you thanked them for telling you about the child'),
      ],
      resultText:
        'The runner says it over twice to be sure of it. You go up on the roof and stay there until it is light.',
    },
    {
      label: 'Send nothing back',
      effects: [...knowsChild, rep('fac_sons', 3)],
      resultText:
        'The runner looks at your face and does not ask. In the morning you tell the Sons you are ready for whatever it is.',
    },
  ],
);

const eoSendsWord: EventDef = {
  ...SPINE,
  id: 'd1.spine.05_wait_2_eo',
  cast: { eo: BELOVED },
  conditions: [...waiting, flag('d1.hanged')],
  title: 'Word from Eo',
  text:
    'The Sons’ runner from Lykos has a message by heart. "She counted to ninety. The drug gives you a hundred. She says ' +
    'if you ever do that to her again she’ll pull your feet off." Eo wears a widow’s band now, and carries messages for ' +
    'the Sons under it. Nobody searches a widow.',
  choices: [
    {
      label: 'Send her a joke',
      effects: [morale(8), opinion('eo', 5)],
      resultText:
        'It is not a good joke. The runner promises to tell it badly, so that she will know it came from you.',
    },
    {
      label: 'Send word that she must be careful',
      effects: [morale(3), opinion('eo', -3)],
      resultText: '"She said you’d say that," says the runner. "She said to tell you no."',
    },
  ],
};

const training: EventDef = {
  ...SPINE,
  id: 'd1.spine.05_wait_3_waiting',
  conditions: waiting,
  title: 'The cellar',
  text:
    'They keep you in a cellar and feed you as you have never been fed. Someone measures your arms. Someone looks at your ' +
    'teeth. They ask how quickly you can learn a thing, and will not say what the thing is.',
  choices: [
    {
      label: 'Lift, eat, sleep, and ask no questions',
      effects: [health(8)],
      resultText:
        'You put on weight in the shoulders. The one with the measuring string looks pleased, and then sorry.',
    },
    {
      label: 'Listen at the door',
      effects: [morale(2), rep('fac_sons', -2)],
      resultText: 'You hear one word you don’t know, and it is said with a shudder: carver.',
    },
  ],
};

// ---------------------------------------------------------------------------------------------------------------
// Beat 6: The Carving (the table → the mirror → the lessons; ends Act 1 exactly as the original's does)

const underTheKnife: Effect[] = [
  set('d1.carving'),
  health(-10),
  personal('{player.name} went under the Carver’s knives in Yorkton.'),
  chain('d1.spine.06_carving_mirror'),
];
const CARVING_PLAN =
  ' puts it in one breath, to have it over. The Golds have a school for the best of their children. The Sons mean to send ' +
  'one of their own. He will have to be made: bone, skin, eyes, all of it. The Carver, a Violet with beautiful hands, walks ' +
  'round you as if you were a stone he had been overcharged for.';

interface CarvingState {
  key: string;
  cast: Record<string, CastRole>;
  conditions: Condition[];
  text: string;
  /** Whole other wordings of the card with Dancer. */
  variants: TextVariant[];
  choice: ChoiceDef;
}

const CARVING_STATES: readonly CarvingState[] = [
  {
    key: '_song',
    cast: { eo: optional(BELOVED) },
    conditions: [flag('d1.eo_dead'), notFlag('d1.eo_lost')],
    text:
      ' On the wall somebody has pinned a still from a holo: a girl with her mouth open, singing, and a crowd behind her. ' +
      'They all know her face here. None of them ever heard her snore.',
    variants: [
      {
        text:
          '"We want to put you in their school," says {leader.firstName}, "with their own children, as one of ' +
          'them." It sounds simple until the Carver comes in, a Violet with beautiful hands, and starts to list ' +
          'what will have to be changed. He begins at the feet. It is a long time before he gets to the eyes. You ' +
          'listen to the water running under the steel floor. On the wall there is a still from a holo: a girl, ' +
          'singing. You would like to tell somebody that she burned every pot she ever cooked in.',
      },
      {
        when: [notFlag('d1.condemned')],
        text:
          'There is a still from a holo pinned up in the Carver’s workshop, a girl with her mouth ' +
          'open, singing. They all want to tell you how brave she was. You walked past her for nine days, and you ' +
          'don’t tell them. {leader.firstName} gives you the plan in a few words. The Golds have a school for the ' +
          'best of their children, and the Sons will send one of their own. Bone, skin and eyes will have to be ' +
          'made new. The Carver, a Violet with beautiful hands, has already begun to measure you.',
      },
    ],
    choice: {
      label: 'Say her last words, and lie down',
      effects: [morale(8), rep('fac_sons', 5), ...underTheKnife],
      resultText:
        '"Break the chains," you say. It is the first time you have said it out loud. Then they break your legs, both of them, to ' +
        'set them longer, and after that you do not say anything for some weeks.',
    },
  },
  {
    key: '_eo',
    cast: { eo: BELOVED },
    conditions: [flag('d1.eo_lives')],
    text:
      ' They have done one thing for you that they swear they never do. Eo is here, smuggled up from Lykos in an ore car, ' +
      'black to the elbows. You have an hour. She already knows what they will make of you.',
    variants: [
      {
        text:
          'They have brought Eo up from Lykos in an ore car, black to the elbows, and the Sons swear that they ' +
          'never do this for anyone. You have an hour. She has had it all from {leader.firstName} already: the ' +
          'Golds’ school, and the Red they mean to send there, and how much of him will have to be made again ' +
          'first. The Carver is a Violet with beautiful hands. He walks round you, looking for where to start. Eo ' +
          'walks round you the other way.',
      },
      {
        when: [flag('d1.eo_silenced')],
        text:
          'You stopped Eo’s song, and she has never said that she forgives you for it. She has come anyway, up ' +
          'from Lykos in an ore car, black to the elbows, and you have an hour. {leader.firstName} explains it to ' +
          'you both. The Golds have a school for the best of their children, and the Sons will send a Red there, ' +
          'made over in bone and skin and eyes. The Carver, a Violet with beautiful hands, is waiting by the steel ' +
          'table. "So that’s the other way you found," says Eo.',
      },
    ],
    choice: {
      label: 'Ask Eo to look at you, so that somebody remembers',
      effects: [
        morale(8),
        opinion('eo', 15),
        personal('{player.name} said goodbye to Eo in the Carver’s workshop.'),
        ...underTheKnife,
      ],
      resultText:
        'She goes over your face with her thumbs like someone learning a tunnel in the dark. "There," she says. "I have it. ' +
        'Whoever comes back, I’ll know if you’re in there." Then her hour is up, and it is the knives.',
    },
  },
  {
    key: '',
    cast: { eo: optional(BELOVED) },
    conditions: [{ k: 'any', of: [flag('d1.eo_lost'), { k: 'all', of: [notFlag('d1.eo_dead'), gone('eo')] }] }],
    text:
      ' You think of Eo, who would have asked better questions than you. The mine had her in the end, as it has everyone. ' +
      'You would like it not to have the next one.',
    variants: [],
    choice: {
      label: 'Lie down for Eo’s sake',
      effects: [morale(5), ...underTheKnife],
      resultText: 'You think her name at the ceiling until the drugs take it away from you. The knives work for weeks.',
    },
  },
];

const carving: EventDef[] = CARVING_STATES.flatMap((s) =>
  withStranger(
    {
      ...SPINE,
      id: `d1.spine.06_carving${s.key}`,
      cast: { leader: DANCER, carver: optional({ tags: ['carver'] }), ...s.cast },
      conditions: [flag('d1.joined'), notFlag('d1.carving'), fromTurn(BEAT_FROM.carving), ...s.conditions],
      title: 'The Carver’s table',
      text: `The workshop is under Yorkton, all steel and running water. {leader.firstName}${CARVING_PLAN}${s.text}`,
      variants: s.variants,
      choices: [
        s.choice,
        {
          label: 'Ask {leader.firstName} how many died on this table before you',
          effects: [opinion('leader', 5), opinion('carver', 5), ...underTheKnife],
          resultText:
            '{leader.firstName} tells you the number. It is not a small one. You find that you like {leader.firstName} better ' +
            'for it. Then you lie down, and the knives go to work for weeks.',
        },
      ],
    },
    'leader',
    `The workshop is under Yorkton, all steel and running water. {leader.name} of the Sons${CARVING_PLAN}${s.text}`,
  ),
);

/** A living Eo knows what he has become from here on. */
const eoKnows: Effect = { k: 'reveal', role: 'eo' };

const mirror: EventDef = {
  ...SPINE,
  id: 'd1.spine.06_carving_mirror',
  cast: { eo: optional(BELOVED) },
  conditions: [flag('d1.carving')],
  title: 'The Gold in the glass',
  text:
    'They take the mirrors out of the room before they take off the bandages, and then you make them bring one back. He is ' +
    'very tall. He is the most beautiful thing you have ever seen, and you have hated that face since you were four years old.',
  variants: [
    {
      text:
        'Nobody will say what you look like, so you ask for a mirror, and go on asking until they are tired of ' +
        'you. The boy in it could buy Lykos. He is very tall, and very beautiful, and he has a mouth made for ' +
        'giving orders. You have wanted to hit that face all your life. You see him flinch.',
    },
    {
      when: [flag('d1.hanged')],
      text:
        'When the bandages come off you ask for the mirror they have hidden, and look for the mark of the rope. ' +
        'The Carver has taken that too. There is a smooth throat, and above it the most beautiful face you have ' +
        'ever seen. You have hated it since you were four years old. Nobody would dare to hang this one.',
    },
    {
      when: [{ k: 'cast', role: 'eo', field: 'alive', op: '==', v: true }],
      text:
        'You make them bring back the mirror. The Gold in it is very tall, and so beautiful that you want to ' +
        'step out of his way. You go over him slowly for one thing that Eo would know if she met it on a stair. ' +
        'Even the frown is wrong. You have hated that face since you were four years old, and she has hated it ' +
        'as long.',
    },
  ],
  choices: [
    {
      label: 'Hold up your hands',
      effects: [eoKnows, { k: 'carve', presentAs: 'gold' }, morale(-5), chain('d1.spine.06_carving_lessons')],
      resultText:
        'A Helldiver’s hands are his whole life: every burn, every bite, every scar has a day it belongs to. These have ' +
        'never had a day. You close them. They close fast, at least.',
    },
    {
      label: 'Look at him until he looks away',
      effects: [eoKnows, { k: 'carve', presentAs: 'gold' }, morale(5), chain('d1.spine.06_carving_lessons')],
      resultText:
        'It takes most of an hour. He learns to lower his eyes at last. You make a note to train that out of him.',
    },
  ],
};

const lessons: EventDef = {
  ...carvingLessons,
  id: 'd1.spine.06_carving_lessons',
  conditions: [flag('d1.carving')],
  text:
    'You ate with your fingers until you were sixteen. Now a patient Pink tutor lays out eleven pieces of silver and waits. ' +
    'You must learn to walk as if doors were a courtesy, to be bored by fruit, to say a servant’s name as if you had just ' +
    'made it up. You must never, ever say thank you.',
  variants: [
    {
      text:
        '"Again," says the Pink tutor, and you come through the door again. You came in as if somebody might ' +
        'stop you. A Gold has never been stopped. There are eleven pieces of silver to learn after that, and how ' +
        'to leave good food on a plate, and how to look at a servant and see a table. The worst is the smallest. ' +
        'Someone fills your glass, and you must not say thank you.',
    },
    {
      when: [flag('d1.knows_dance')],
      text:
        'It is your feet that give you away. The Pink tutor hears it before he sees it, and makes you cross the ' +
        'room again. "You land on your heel. Where did you learn that?" You say you don’t know. It is your ' +
        'father’s, and it has to go, with the bowing and the eating with your fingers. By evening you can walk ' +
        'as if doors were a courtesy. You still thank the servants.',
    },
  ],
};

export const darrowAct1Spine: readonly EventDef[] = [
  ...laurel,
  ...garden,
  ...whispersCards,
  ...eosSong,
  burial,
  dioAtLykos,
  ...loss,
  ...rope,
  ...safehouse,
  ...recruitment,
  ...recruitmentAgain,
  sky,
  dioSendsWord,
  eoSendsWord,
  training,
  ...carving,
  mirror,
  lessons,
];
