import type { CastRole, ChoiceDef, Condition, Effect, EventDef } from '../../../sim/events/dsl';
import { barricadeChoices, known, knownGate, offered, offerGate, turnChoices } from '../act4/finale';
import {
  command,
  exposure,
  flag,
  force,
  health,
  morale,
  notFlag,
  onSide,
  opinion,
  story,
  trust,
  TURNED_FLAG,
} from '../act4/shared';
import { EO_WEIGHT } from './later';
import { BLOOD_GRUDGE_TAG } from './tags';

// Darrow's lines in Act 4 (docs/ACT4_STORY.md, ticket A4.3). As in later.ts, 'a4.darrow' sorts before 'a4.spine', so his
// version of a beat comes first whenever it can, sets the same beat flag, and the shared card takes over when it can't.
// darrow/index.ts adds the `playing` gate.
// - beat 5, gold: Eo comes to ask him herself, else Narol; else the shared Dancer, or the note. Both offer the shared
//   change of sides (turnChoices).
// - beat 6, rising: Cassius commands the other army, with the grudge, or still believing the lie at the ford
//   (d2.cassius_lied). Any other Cassius is left to the shared cards. Gold: Eo is behind the barricade.
// - between the beats: Eo beside him, or her song if she hanged for it, on either side; Narol and Dancer in the cells.
// Eo is always cast, never assumed: d1.eo_lives only says she outlived beat 4 of Act 1.

/** Every roll against Cassius, as in Act 3. */
const CASSIUS_DC = 12;

const not = (c: Condition): Condition => ({ k: 'not', c });
const EO: CastRole = { tags: ['wife'] };
const UNCLE: CastRole = { color: ['red'], tags: ['uncle', 'player-family'] };
const DANCER: CastRole = { tags: ['sons-leader'] };
/** Hanged for her song. d1.eo_lost means the world killed her before she could sing it. */
const SHE_SANG: Condition[] = [flag('d1.eo_dead'), notFlag('d1.eo_lost')];
const eoRemembersIll: Condition = { k: 'remembers', role: 'eo', kinds: ['betrayed', 'wronged'] };
const BEGUN = flag('a4.beat1');
const sons = (d: number): Effect => force('fac_sons', 'reserve', d);
const SPINE = { act: 4, kind: 'spine', unique: true } as const;
const AMBIENT = { act: 4, kind: 'ambient', unique: true, weight: EO_WEIGHT } as const;

// ---------------------------------------------------------------------------------------------------------------
// Beat 5, gold: who the Sons send to ask him

const offers: EventDef[] = [
  {
    ...SPINE,
    id: 'a4.darrow.05_offer_a_eo',
    cast: { eo: EO },
    conditions: offerGate('gold'),
    title: 'The last time of asking',
    text:
      'The last messenger the Sons send you is {eo.name}. She has come through two lines of sentries with a basket of ' +
      'washing, and she puts it down on your maps. "I told them you’d come," she says. "I’ve been telling them since ' +
      'it started. I’m tired of being the only one who says it." She looks at the good coat on its hook, and then at ' +
      'you, and she waits.',
    variants: [
      {
        text:
          'You know the step before the tent flap moves. {eo.firstName} has her hair under a servant’s cap and somebody ' +
          'else’s boots on. She does not kiss you. "They’ve sent me to ask," she says, "because they think you can’t ' +
          'say no to me. I said they’d never been married to you." Come over, then. Bring who you can. They will not ' +
          'send anyone again.',
      },
      {
        when: [eoRemembersIll],
        text:
          '{eo.name} stays by the tent flap, where she can see out. "I didn’t want to come," she says. "They said it had ' +
          'to be me, and I told them what that was worth." She tells you the rest as if reading it off a wall. Come ' +
          'over. Bring who you can. They will not ask again, and nor will she. She has not looked at your face, only ' +
          'at the coat.',
      },
    ],
    choices: [
      {
        label: 'Tell her you can do more good from where you are',
        effects: [
          offered,
          trust(-1),
          morale(-18),
          exposure(5),
          opinion('eo', -40),
          {
            k: 'remember',
            role: 'eo',
            kind: 'wronged',
            note: 'you were asked to come home, and stayed with the Golds',
          },
        ],
        resultText:
          'She thinks about it, quite seriously, looking for the good. Then she picks up the washing. "You stand ' +
          'differently now," she says at the flap. "I hadn’t noticed till tonight."',
      },
      ...turnChoices([opinion('eo', 30)]),
      {
        label: 'Tell her no, and have her kept here, where nobody can shoot at her',
        effects: [
          offered,
          trust(-1),
          morale(-10),
          exposure(10),
          command(4),
          opinion('eo', -60),
          { k: 'remember', role: 'eo', kind: 'betrayed', note: 'you had them put under guard, for their own good' },
        ],
        resultText:
          'You give her your own tent, a stove, and two Grays on the door who are told to be polite. In the morning there ' +
          'is a long cut in the back of the canvas, and the stove is out. The Grays want to know who she was.',
      },
    ],
  },
  {
    ...SPINE,
    id: 'a4.darrow.05_offer_b_narol',
    cast: { uncle: UNCLE },
    conditions: offerGate('gold'),
    title: 'The last time of asking',
    text:
      'Your pickets have found a drunk asleep across the road, and he is singing. It is {uncle.name}, your father’s ' +
      'brother. When the guard has gone he sits up, and he is not drunk at all. "Quickest way in I could think of," ' +
      'says {uncle.firstName}. "I’m to ask you the once. Come over. Bring who you can." He looks round at the rugs. ' +
      '"Your father’d have had something to say about the rugs."',
    variants: [
      {
        text:
          '"He says he knows you," says the sergeant, and laughs, and drops {uncle.name} on your floor. Your uncle waits ' +
          'for the boots to go away. Then he gets up, and takes in the lamp, the wine, the good chair, and last of all ' +
          'your face, which he has never got used to. "The Sons want you over the line," says {uncle.firstName}. "You ' +
          'and whoever’ll come. There’ll be no more asking. I drew the short straw."',
      },
    ],
    choices: [
      {
        label: 'Tell him no, and throw him out for a drunk',
        effects: [
          offered,
          trust(-1),
          morale(-14),
          opinion('uncle', -20),
          {
            k: 'remember',
            role: 'uncle',
            kind: 'spared',
            note: 'you would not come over, and had them thrown out alive',
          },
        ],
        resultText:
          'He plays it well, all the way to the gate. He falls over a guy rope. He sings. At the last picket he turns round ' +
          'and salutes you, very correctly, and you are the only one there who does not laugh.',
      },
      ...turnChoices([opinion('uncle', 30)]),
      {
        label: 'Tell him no, and let the guard have him',
        effects: [
          offered,
          { k: 'kill', role: 'uncle', cause: 'was shot as a spy at the edge of a Gold camp' },
          trust(-1),
          { k: 'rep', fac: 'fac_sons', d: -40 },
          command(8),
          exposure(-20),
          morale(-28),
        ],
        resultText:
          'He taught you to dance. He goes out between them without a word, and he gives you one look, not surprised, as ' +
          'if you had dealt him a card he was already holding. The officers send you a bottle.',
      },
    ],
  },
];

// ---------------------------------------------------------------------------------------------------------------
// Beat 6, rising: Cassius

const CASSIUS_BASE = { ...SPINE, title: 'The brother' } as const;
const shootHim: ChoiceDef = {
  label: 'Give your gunners the word while he stands there',
  effects: [
    known,
    { k: 'kill', role: 'cassius', cause: 'was shot down between two armies, waiting for an answer' },
    command(10),
    sons(6),
    morale(-24),
  ],
  resultText:
    'It is one shot, and very easy. The army behind him does not understand what it has seen, and by the time it does ' +
    'your people are among the tents. That makes two brothers. Nobody on your side mentions it, that day or later.',
};

const cassiusCards: EventDef[] = [
  {
    ...CASSIUS_BASE,
    id: 'a4.darrow.06_known_a_cassius_grudge',
    cast: { cassius: { npc: 'npc_cassius', tags: [BLOOD_GRUDGE_TAG] } },
    conditions: knownGate('rising'),
    text:
      'The army across from yours is {cassius.name}’s. He has come out in front of it on foot, alone, in mourning grey, ' +
      'to where both sides can see him. "They tell me you were born in a mine," calls {cassius.firstName}. "They seem ' +
      'to think it will make a difference to me." He draws a line in the mud with his blade, and stands behind it. "I ' +
      'had a brother."',
    variants: [
      {
        when: [{ k: 'remembers', role: 'cassius', kinds: ['spared'] }],
        text:
          'The army across from yours is {cassius.name}’s. He walks out in front of it alone, in mourning grey, and stops ' +
          'halfway. "You let me live once," calls {cassius.firstName}. "I have thought about it a good deal. I ' +
          'would rather you had not." His blade is in his hand, pointing at the ground. "I will not send four thousand ' +
          'men to settle what is between us. Come out here."',
      },
      {
        when: [
          { k: 'cast', role: 'cassius', field: 'knowsSecret', op: '==', v: true },
          { k: 'cast', role: 'cassius', field: 'opinion', op: '>=', v: 50 },
        ],
        text:
          'The army across from yours is {cassius.name}’s, and he has walked out in front of it alone. He knew what you ' +
          'were before the rest of them did, and he never sold it. "I kept my word about you," calls {cassius.firstName}. ' +
          '"Then you told everyone yourself." He is nearly smiling. He is in mourning grey all the same. "They want your ' +
          'head from me. I said I would ask you for it. There is still Julian."',
      },
    ],
    choices: [
      {
        label: 'Walk out to his line, and finish it with blades',
        effects: [
          known,
          {
            k: 'roll',
            stat: 'might',
            dc: CASSIUS_DC,
            pass: [
              opinion('cassius', 25),
              command(10),
              sons(12),
              morale(10),
              {
                k: 'remember',
                role: 'cassius',
                kind: 'spared',
                note: 'you beat them between two armies, and gave back the blade',
              },
              story('{player.name} beat {cassius.name} between two armies, and gave him back his blade.'),
            ],
            fail: [
              opinion('cassius', 15),
              health(-32),
              command(-8),
              story('{cassius.name} cut {player.name} down between two armies, and walked away.'),
            ],
            passText:
              'It lasts a long time, and nobody on either side makes a sound. When he goes down he stays down, looking at ' +
              'the sky. You hold out his blade to him, by the wrong end. By morning his army has gone from the ridge, and ' +
              'the fires are still burning.',
            failText:
              'He is better than you. He always was, when he was not angry, and today he is not. He stands over you for a ' +
              'moment. "That is all of it," he says, to you or to somebody else, and leaves you there for your people to ' +
              'fetch.',
          },
        ],
      },
      {
        label: 'Go out with no blade, and tell him about Julian',
        effects: [
          known,
          {
            k: 'roll',
            stat: 'bearing',
            dc: CASSIUS_DC,
            pass: [
              opinion('cassius', 40),
              sons(8),
              morale(16),
              { k: 'remember', role: 'cassius', kind: 'witnessed', note: 'you told them, unarmed, how Julian died' },
            ],
            fail: [opinion('cassius', -10), health(-20), command(-6)],
            passText:
              'You tell him about the door, and the sum his brother was doing. You tell him you were a boy as well. He ' +
              'rubs out the line with his boot, slowly, as you would put out a match. His guns do not fire that day, ' +
              'or the next.',
            failText:
              'You get as far as the name. "No," he says. "You do not get to have him." The flat of the blade takes you ' +
              'across the face, and he waits for you to get up, and you do.',
          },
        ],
      },
      shootHim,
    ],
  },
  {
    ...CASSIUS_BASE,
    id: 'a4.darrow.06_known_b_cassius_friend',
    cast: { cassius: { npc: 'npc_cassius', notTags: [BLOOD_GRUDGE_TAG] } },
    conditions: [...knownGate('rising'), flag('d2.cassius_lied')],
    title: 'The friend',
    text:
      'The army across from yours is {cassius.name}’s, and he has ridden out to the middle with a flask and two cups. ' +
      '"They tell me you are a Red," says {cassius.firstName}. "They have told me so many things about you. I believed ' +
      'one once, for a whole night, and I never forgave myself." He pours. He is watching your face. "So I thought I ' +
      'would come and be told that this one is a lie too."',
    choices: [
      {
        label: 'Tell him it is true, and so was the paper at the ford',
        effects: [
          known,
          { k: 'npcTag', role: 'cassius', tag: BLOOD_GRUDGE_TAG },
          { k: 'reveal', role: 'cassius' },
          {
            k: 'remember',
            role: 'cassius',
            kind: 'wronged',
            note: 'you killed Julian in the Passage, and let them defend you',
          },
          story('{cassius.name} learned that {player.name} killed his brother in the Passage.'),
          {
            k: 'roll',
            stat: 'bearing',
            dc: CASSIUS_DC,
            pass: [opinion('cassius', -40), morale(18), sons(6)],
            fail: [opinion('cassius', -90), health(-22), command(-6), morale(6)],
            passText:
              'He puts the cup down on the ground, carefully, as if somebody might want it. "I poured you wine," he says. ' +
              '"I told you about the lake." He rides back at a walk. His army goes home without him, and nobody can say ' +
              'where he went.',
            failText:
              'He puts the cup down on the ground, very carefully. Then he has you by the throat. It takes four people to ' +
              'get him off, two of yours and two of his, and he does not say anything at all.',
          },
        ],
      },
      {
        label: 'Tell him about the mine, and leave out the ford',
        effects: [
          known,
          { k: 'reveal', role: 'cassius' },
          {
            k: 'roll',
            stat: 'cunning',
            dc: CASSIUS_DC,
            pass: [opinion('cassius', -10), sons(12), command(8), morale(-14)],
            fail: [opinion('cassius', -50), command(-10), sons(-6)],
            passText:
              'He is silent, and then he laughs, and says that you ride like one. He will not fight you, he says. He will ' +
              'tell them the ground was bad. He is halfway home before you have finished your cup, and you pour it out.',
            failText:
              '"And the paper?" he says. You are a moment too long. He nods. His guns open before you are back in your own ' +
              'lines.',
          },
        ],
      },
      shootHim,
    ],
  },
];

// ---------------------------------------------------------------------------------------------------------------
// Beat 6, gold: Eo behind the barricade

const eoBarricade: EventDef = {
  ...SPINE,
  id: 'a4.darrow.06_known_g_eo',
  cast: { eo: EO },
  conditions: knownGate('gold'),
  title: 'The barricade',
  text:
    'You hear it before the scouts have the drawing unrolled. There are ore carts across the road, and forty Reds out of ' +
    'Lykos behind them, and on top, with her hair tied up in a rag, {eo.name} is singing. The others come in on the ' +
    'second line. You find that you are breathing where she does. The officers are looking at their watches. You have ' +
    'orders to have it down by dark.',
  variants: [
    {
      text:
        'It is a good barricade: ore carts, a winch, the door off a kitchen. Reds out of Lykos built it. You go along the ' +
        'top with the glasses, one face at a time, not hurrying, and there is {eo.name}, sitting on the end cart with a ' +
        'rifle over her knees, sharing out a loaf. She gives away her own piece. She always does that. You have orders to ' +
        'have it down by dark.',
    },
    {
      when: [eoRemembersIll],
      text:
        'Reds out of Lykos have put ore carts across the road, and {eo.name} is standing on top of them. She has seen the ' +
        'glasses flash. She looks straight up the hill to where you are, and she does not wave or call out. She has given ' +
        'you every chance she had. She settles the rifle on the edge of the cart. You have orders to have it down by dark.',
    },
  ],
  choices: [
    ...barricadeChoices('eo'),
    {
      label: 'Have a lamp shown on the hill, once, and left burning',
      effects: [
        known,
        exposure(12),
        command(-6),
        morale(12),
        { k: 'remember', role: 'eo', kind: 'spared', note: 'you showed a lamp on the hill, and they knew to go' },
      ],
      resultText:
        'It is what you write at the bottom of a letter. The singing stops. An hour later the scouts find ore carts, a warm ' +
        'pan, and nobody. An officer asks what the lamp was for, and writes down what you tell him.',
    },
  ],
};

// ---------------------------------------------------------------------------------------------------------------
// Between the beats

const eoBeside: EventDef = {
  ...AMBIENT,
  id: 'a4.darrow.eo_beside',
  cast: { eo: EO },
  conditions: [BEGUN, onSide('rising'), not(eoRemembersIll)],
  title: 'Somebody to argue with',
  text:
    'Everyone else has started to agree with you. {eo.firstName} comes in at midnight, takes your boots off the map, and ' +
    'reads it upside down. "You’ve got four hundred people there," she says, with her finger on them, "because it looks ' +
    'tidy." She wants them sent home for a week. There are children who have forgotten which one is their father. It ' +
    'does look tidy. You had been rather pleased with it.',
  variants: [
    {
      when: [flag(TURNED_FLAG)],
      text:
        '{eo.firstName} has not said a word about how long it took you. She comes in at midnight, takes your boots off the ' +
        'map, and reads it upside down. "That’s how they do it," she says, with her finger on four hundred people in a ' +
        'neat line. "Because it looks tidy." She wants them sent home for a week, to be reminded what it is for. You had ' +
        'been rather pleased with that line.',
    },
  ],
  choices: [
    {
      label: 'Send them home for the week',
      effects: [command(-8), trust(1), morale(12), opinion('eo', 10)],
      resultText:
        'All but nine come back. She has it from somebody that the nine are getting a harvest in. "There," she says, and ' +
        'goes to sleep in your chair.',
    },
    {
      label: 'Keep the line, and tell her why',
      effects: [command(6), morale(-5), opinion('eo', -10)],
      resultText:
        'You explain about the ridge. It is a good explanation. She listens to all of it with her head on one side. "You ' +
        'never used to explain," she says.',
    },
    {
      label: 'Ask her to go down and speak to them herself',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 10,
          pass: [command(5), morale(8), sons(4), opinion('eo', 5)],
          fail: [command(-6), morale(3)],
          passText:
            'She stands on a crate and tells them the truth, which is that you want them to stay and she thinks you are ' +
            'wrong. They stay. They like it that somebody asked.',
          failText:
            'She stands on a crate and tells them the truth, which is that you want them to stay and she thinks you are ' +
            'wrong. A good many of them think so too, and are gone by supper.',
        },
      ],
    },
  ],
};

const songRising: EventDef = {
  ...AMBIENT,
  id: 'a4.darrow.song_rising',
  conditions: [BEGUN, onSide('rising'), ...SHE_SANG],
  title: 'Eo’s song',
  text:
    'They sing it on the barricades now, with their hats off, and it has got slower. Somebody has added a verse. The ' +
    'verse is about how she wanted them to fight. A boy with a drum explains her to you: she was tall, he says, and ' +
    'never afraid, and had hair like fire. She came up to your chin. She was afraid of moths.',
  choices: [
    {
      label: 'Tell the boy about the moths',
      effects: [morale(14), trust(1), command(-3)],
      resultText:
        'He does not like it. He goes away and thinks about it, and comes back the next night with five others, and they ' +
        'want to know what else.',
    },
    {
      label: 'Let them have her as they need her',
      effects: [command(8), morale(-10)],
      resultText:
        'By the end of the month she is on a banner. It is a fine strong face. You march behind it, and from there you can ' +
        'only see the back.',
    },
    {
      label: 'Sing it for them once, at the speed she took it',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 10,
          pass: [morale(16), command(5)],
          fail: [morale(4), command(-3)],
          passText:
            'It is nearly a dance, at that speed. People look at each other. By the last line some of them are laughing, ' +
            'and one old man has had to go and stand by himself.',
          failText: 'You get as far as the place where she breathed. They are very kind about it.',
        },
      ],
    },
  ],
};

const songGold: EventDef = {
  ...AMBIENT,
  id: 'a4.darrow.song_gold',
  conditions: [BEGUN, onSide('gold'), ...SHE_SANG],
  title: 'Eo’s song',
  text:
    'The prisoners sing it at night, in the wire, and the officers cannot sleep. It is forbidden, of course, but so is ' +
    'most of what the prisoners have done already. A captain wants to know if he may turn the hoses on them. "It’s that ' +
    'one they all know," he tells you. "Some girl." He hums a little of it, to show you which, and gets it right.',
  choices: [
    {
      label: 'Let him use the hoses',
      effects: [exposure(-12), command(4), morale(-18), trust(-1)],
      resultText:
        'It is a cold night. They stop, and start again, with their teeth knocking together, and stop. You lie on your back ' +
        'and finish it in your head. You cannot help it.',
    },
    {
      label: 'Say that you find it helps you sleep',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 10,
          pass: [exposure(-4), morale(10)],
          fail: [exposure(10), morale(6)],
          passText:
            'It is so exactly the kind of thing a Gold would say that he laughs, and tells the others. They sing until two. ' +
            'You sleep.',
          failText: 'He laughs, and then he looks at your hand, which is keeping time on the table.',
        },
      ],
    },
    {
      label: 'Go down to the wire, and ask who taught it to them',
      tags: ['redInstinct'],
      effects: [exposure(9), morale(14), trust(1)],
      resultText:
        'Nobody, they say. Everybody. A woman tells you there was a husband, and that he died too, or else he is a great man ' +
        'somewhere. She looks at your coat. "I hope he died," she says.',
    },
  ],
};

const CELLS_TEXT =
  'has found out how the last town was taken: somebody promised the garrison their lives, and the garrison is in a ' +
  'ditch.';
const cellsChoices = (dancer: boolean): ChoiceDef[] => [
  {
    label: 'Find out who did it, and try them in the open',
    effects: [command(-8), morale(8), trust(1), opinion('uncle', 10), ...(dancer ? [opinion('dancer', 10)] : [])],
    resultText:
      'It is three men and a girl, and one of them had brothers at Lykos. They do not deny it. You make them say the number ' +
      'aloud. People walk out of the hall, some at the beginning, and some at the end.',
  },
  {
    label: 'Say that it is a war, and have the ditch filled in',
    effects: [command(6), morale(-12), opinion('uncle', -15), ...(dancer ? [opinion('dancer', -10)] : [])],
    resultText:
      '"Aye," says {uncle.firstName}, "that’s what they used to say to us." He takes a shovel, since somebody has to.',
  },
  {
    label: 'Go out and dig them proper graves yourself',
    effects: [health(-6), morale(6), command(-2), opinion('uncle', 15)],
    resultText:
      'It takes two nights. On the second there are eleven of you, and nobody has said a word about it. One of the eleven ' +
      'is somebody you would sooner not have seen there, and you hand him the lamp.',
  },
];

const cells: EventDef[] = [
  {
    ...AMBIENT,
    id: 'a4.darrow.cells_a',
    cast: { uncle: UNCLE, dancer: DANCER },
    conditions: [BEGUN, onSide('rising')],
    title: 'In the cells',
    text:
      `{uncle.name} and {dancer.name} are not speaking, and both have come to tell you so. {uncle.firstName} ${CELLS_TEXT} ` +
      '"Forty-one of them," he says. "Hands tied." {dancer.firstName} looks at the floor. He knew, or he half knew. The ' +
      'cells act on their own, he says, that is what cells are. Then they both look at you, your father’s brother and ' +
      'the man who had you given this face.',
    choices: cellsChoices(true),
  },
  {
    ...AMBIENT,
    id: 'a4.darrow.cells_b',
    cast: { uncle: UNCLE, dancer: { ...DANCER, optional: true } },
    conditions: [BEGUN, onSide('rising'), not({ k: 'cast', role: 'dancer', field: 'alive', op: '==', v: true })],
    title: 'In the cells',
    text:
      `{uncle.name} is sober, and wishes he were not. {uncle.firstName} ${CELLS_TEXT} "Forty-one of them," he says. "Hands ` +
      'tied." It was one of the cells, on its own account. They have started doing that. He sits down across from you and ' +
      'turns his cup over, so that nobody will fill it. "I’ll not tell you what to do," says your father’s brother, and ' +
      'stays there.',
    choices: cellsChoices(false),
  },
];

export const darrowAct4: readonly EventDef[] = [
  ...offers,
  ...cassiusCards,
  eoBarricade,
  eoBeside,
  songRising,
  songGold,
  ...cells,
];
