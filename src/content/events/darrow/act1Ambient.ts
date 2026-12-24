import type { CastRole, Effect, EventDef } from '../../../sim/events/dsl';
import { BELOVED, MOTHER, NAROL, SIBLING, flag, health, morale, notFlag, set } from '../act1/spine';

// Darrow's own ambient cards for Act 1 (docs/DARROW_STORY.md, "Darrow's ambient cards"): the people of Lambda. They are
// drawn beside the shared pool (act1/ambient.ts), whose dare, red flower and loose talk are the original Red's only:
// Loran, Eo and Narol have theirs here. Each names a living person beside him, so a card just stops coming when they die;
// the shared pool always has something open.

const opinion = (role: string, d: number): Effect => ({ k: 'opinion', role, d });
const rep = (fac: 'fac_sons' | 'fac_augustus', d: number): Effect => ({ k: 'rep', fac, d });

const here = (r: CastRole): CastRole => ({ ...r, sameLocationAsPlayer: true });
const EO = here(BELOVED);
const COUSIN = here({ color: ['red'], tags: ['cousin', 'player-family'] });
/** Tadhg of Omicron, the other young Helldiver of Lykos. */
const RIVAL = here({ color: ['red'], tags: ['omicron', 'helldiver'] });

/** A little likelier than a shared card (10), so his own clan is what he mostly sees. */
const OWN_WEIGHT = 12;
const card = { act: 1, kind: 'ambient', weight: OWN_WEIGHT } as const;

const kieransChildren: EventDef = {
  ...card,
  id: 'd1.clan.kierans_children',
  cooldown: 7,
  cast: { brother: here(SIBLING) },
  title: 'Three to a bunk',
  text:
    '{brother.firstName} has a double shift and his wife is ill, so you have the children. They want the story about the ' +
    'Helldiver who dug so deep that he came out in the sky. They have found the hole in it. "What did he stand on?" asks the smallest.',
  choices: [
    {
      label: 'Give them your supper, and the story again',
      effects: [
        health(-3),
        morale(7),
        opinion('brother', 10),
        {
          k: 'remember',
          role: 'brother',
          kind: 'owed',
          note: 'you gave the children your supper when there was none in the house',
        },
      ],
      resultText:
        '"On his brother," you say. {brother.firstName}, in the doorway with his boots in his hand, pretends to have something in his eye.',
    },
    {
      label: 'Teach them to read the gas by smell',
      effects: [
        {
          k: 'roll',
          stat: 'lore',
          dc: 7,
          pass: [morale(5), opinion('brother', 5)],
          fail: [morale(-2), opinion('brother', -5)],
          passText:
            'They get it at once, all three. It is the most useful thing you own, and you wish they had no use for it.',
          failText:
            'They play at being gassed, and die all over the floor. {brother.firstName} comes home to it and doesn’t laugh.',
        },
      ],
    },
    {
      label: 'Put them to bed hungry, and sit with them',
      effects: [morale(-3)],
      resultText: 'They are used to it. It would be easier if they complained.',
    },
  ],
};

const loransJokes: EventDef = {
  ...card,
  id: 'd1.clan.loran',
  cooldown: 6,
  cast: { cousin: COUSIN },
  title: 'The one about the Copper',
  text:
    '{cousin.firstName} is doing the magistrate again, with a soup pot for a belly. The whole bench is crying with ' +
    'laughter. He has his back to the door, so he is the last one to see the Gray standing in it.',
  choices: [
    {
      label: 'Knock over the still, loudly',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 8,
          pass: [morale(6), opinion('cousin', 12)],
          fail: [health(-6), opinion('cousin', 8)],
          passText:
            'By the time everyone has finished swearing at you, the pot is only a pot. "Clumsy," says {cousin.firstName}, white as salt.',
          failText: 'The Gray is not a fool. He can’t prove what he saw, so he hits the one who tried to hide it.',
        },
        {
          k: 'remember',
          role: 'cousin',
          kind: 'saved',
          note: 'you knocked over a whole still so that a Gray would look at you instead',
        },
      ],
    },
    {
      label: 'Laugh louder than anyone',
      effects: [morale(5), rep('fac_augustus', -3), rep('fac_sons', 1), health(-3)],
      resultText:
        'If they’re all laughing it isn’t a crime, it is only a room. The Gray breaks one cup, for form, and goes.',
    },
    {
      label: 'Look at your soup',
      effects: [morale(-4), opinion('cousin', -8)],
      resultText:
        '{cousin.firstName} gets a night in the box for it. He comes out with a new joke about the box. It isn’t very good.',
    },
  ],
};

const deannasSilence: EventDef = {
  ...card,
  id: 'd1.clan.deannas_silence',
  cooldown: 8,
  cast: { mother: here(MOTHER) },
  title: 'His other shirt',
  text:
    '{mother.firstName} is cutting down an old shirt to make two small ones. You know the shirt. In all the years since they hanged your father she has not spoken his ' +
    'name, and here are his elbows, worn through, on her knee.',
  choices: [
    {
      label: 'Ask her what he was like when he danced',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 7,
          pass: [morale(8), opinion('mother', 10)],
          fail: [morale(-3), opinion('mother', -3)],
          passText:
            '"Loud," {mother.firstName} says, after so long that you had stopped waiting. "His feet were so loud." She laughs, once, at the shirt.',
          failText:
            'The needle stops. "Pass me the thread," says {mother.firstName}, and that is all the answer there is.',
        },
      ],
    },
    {
      label: 'Hold the lamp for her',
      effects: [morale(4), opinion('mother', 5)],
      resultText:
        'You hold it until your arm shakes. She sews, and neither of you says it, and it is nearly the same as saying it.',
    },
    {
      label: 'Tell her he should have thought of her before he danced',
      effects: [morale(-5), opinion('mother', -10)],
      resultText: '"He did," she says.',
    },
  ],
};

const ventShaft: EventDef = {
  ...card,
  id: 'd1.mine.vent_shaft',
  cooldown: 8,
  title: 'Cold air',
  text:
    'Off the ninth gallery there is a vent shaft too narrow for a grown man. You were never supposed to notice that you ' +
    'have got too big for it. If you put your face to the bars, the air that comes down is cold, and smells of something you can’t name.',
  choices: [
    {
      label: 'Try to climb it one last time',
      effects: [
        {
          k: 'roll',
          stat: 'might',
          dc: 10,
          pass: [morale(8)],
          fail: [health(-6), morale(2)],
          passText:
            'You get forty metres, further than you ever did as a boy. There is a fan at the top of it, turning, and behind the fan, a brightness.',
          failText:
            'You stick at the first bend, with your arms over your head, and have an hour to think about it before you work loose.',
        },
      ],
    },
    {
      label: 'Stand and breathe it until the bell',
      effects: [morale(4), health(3)],
      resultText: 'Wet leaves, though you have never smelled a leaf. You stand there missing something you never had.',
    },
    {
      label: 'Stuff it with rags: the draught feeds the fires',
      effects: [morale(-3), rep('fac_augustus', 2)],
      resultText: 'It is the sensible thing to do. The gallery is much quieter afterwards.',
    },
  ],
};

const gammaBrawl: EventDef = {
  ...card,
  id: 'd1.clan.gamma_brawl',
  cooldown: 7,
  weightMods: [{ when: { k: 'world', field: 'quotaShortfall', v: true }, mul: 2 }],
  title: 'Gamma buys a round',
  text:
    'Four Gammas have come to the Lambda still with a bottle of the real stuff, Laurel stuff, to share. Perhaps they mean ' +
    'it kindly. One of them says it’s a shame about your tally. The bench goes over backwards, and you never do find out.',
  choices: [
    {
      label: 'Get into the middle of it',
      effects: [
        {
          k: 'roll',
          stat: 'might',
          dc: 9,
          pass: [morale(8), health(-3)],
          fail: [health(-9), morale(2)],
          passText:
            'Slingblades stay in their belts, so it is only a party. You break a nose and are bought a drink by its owner.',
          failText:
            'A Helldiver has quick hands and a head like anyone else’s. You meet the bottle, though not in the way you had hoped.',
        },
      ],
    },
    {
      label: 'Say it out loud: the Golds are laughing at both of you',
      requires: [flag('d1.knows_laurel')],
      effects: [morale(5), rep('fac_sons', 4), { k: 'loc', loc: 'here', field: 'resentment', d: 2 }],
      resultText:
        'It stops them, which no fist had managed. The oldest Gamma looks into his good bottle for a while. "We know," he says. "What would you have us do, starve?"',
    },
    {
      label: 'Drag your people off and send Gamma home',
      effects: [morale(-2), rep('fac_augustus', 2), health(2)],
      resultText:
        'They call you an old man for it. You are sixteen, and by the count of the pits they are not so far wrong.',
    },
  ],
};

const eosFlower: EventDef = {
  ...card,
  id: 'd1.clan.eos_flower',
  cooldown: 8,
  cast: { eo: EO },
  // Not after she has lost her song: the quarrel is too deep for a flower.
  conditions: [notFlag('d1.eo_silenced')],
  title: 'Haemanthus',
  text:
    'There is a flower in Eo’s hair, red as a cut. It is called haemanthus, she says, and it bleeds if you break it. She ' +
    'won’t tell you where she got it. She has worn it past two Grays already, and she is far too pleased about it.',
  choices: [
    {
      label: 'Wear one yourself',
      effects: [
        opinion('eo', 12),
        {
          k: 'roll',
          stat: 'cunning',
          dc: 8,
          pass: [morale(8)],
          fail: [morale(4), health(-6)],
          passText:
            'She pins it inside your frysuit, over the heart. You dig all day with it there, and nobody knows but the two of you.',
          failText:
            'A Gray finds it at the lift and makes you eat it. It tastes terrible. You tell Eo it was delicious.',
        },
      ],
    },
    {
      label: 'Say you are sorry about the garden, and ask her to show you',
      requires: [flag('d1.refused_eo'), notFlag('d1.garden')],
      effects: [set('d1.garden'), set('a1.knows_song'), morale(8), opinion('eo', 20)],
      resultText:
        'She has you up the shaft before you have finished being sorry. There is grass, and there are red flowers under black ' +
        'glass, and she sings you the whole of a song you had only ever heard hummed.',
    },
    {
      label: 'Take it out of her hair before someone sees',
      effects: [morale(-4), opinion('eo', -8)],
      resultText:
        'You are quick, and gentle, and right. She holds out her hand for it, and puts it in her pocket, and doesn’t speak to you until morning.',
    },
  ],
};

const dalesAnniversary: EventDef = {
  ...card,
  id: 'd1.sons.dales_day',
  cooldown: 8,
  weightMods: [{ when: { k: 'rep', fac: 'fac_sons', op: '>=', v: 20 }, mul: 2 }],
  cast: { uncle: here(NAROL) },
  title: 'The day they hanged Dale',
  text:
    'It is the day they hanged your father, and {uncle.firstName} is drunk by noon, as he is every year. This time he is ' +
    'up on a bench in the common, telling anyone who will listen what his brother died for. Two Grays have begun to listen.',
  choices: [
    {
      label: 'Carry him home over your shoulder',
      effects: [
        rep('fac_sons', 3),
        opinion('uncle', 12),
        { k: 'remember', role: 'uncle', kind: 'saved', note: 'you carried them home on the day Dale was hanged' },
      ],
      resultText:
        'He is lighter than he looks. At the door he says, quite clearly, "I let him do it, you know. I stood there." Then he is only drunk again.',
    },
    {
      label: 'Get up on the bench beside him',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 9,
          pass: [morale(8), opinion('uncle', 15), rep('fac_sons', 4), { k: 'loc', loc: 'here', field: 'unrest', d: 2 }],
          fail: [health(-8), opinion('uncle', 10)],
          passText:
            'You say your father’s name and nothing else. Somebody at the back says it too. Then it goes round the hall like a cup.',
          failText: 'You get as far as his name. The Grays take the two of you down off the bench by the hair.',
        },
      ],
    },
    {
      label: 'Finish his line with the verse from the song',
      requires: [flag('a1.amb.knows_code')],
      effects: [rep('fac_sons', 6), opinion('uncle', 15)],
      resultText:
        '{uncle.firstName} stops swaying. He gets down off the bench by himself, and walks you home, and all the way there he looks at you sideways.',
    },
    {
      label: 'Walk past',
      effects: [morale(-7), opinion('uncle', -10)],
      resultText:
        'They let him finish, and then they hit him. You hear about it at supper. Everyone is careful not to ask where you were.',
    },
  ],
};

const danceInTheDark: EventDef = {
  ...card,
  id: 'd1.clan.dance_in_the_dark',
  cooldown: 8,
  title: 'Lamps out',
  text:
    'The power goes at Lambda’s end of the common, and in the dark somebody starts to clap. It is an old beat and a slow ' +
    'one. Nobody will be able to say afterwards who danced, or what.',
  choices: [
    {
      label: 'Dance your father’s dance',
      requires: [flag('d1.knows_dance')],
      effects: [morale(14), rep('fac_sons', 5), { k: 'loc', loc: 'here', field: 'resentment', d: 3 }],
      resultText:
        'Heel and blade. You hear them know it. The clapping falters, and then it comes back twice as loud, and when the lamps come up every one of you is standing perfectly still.',
    },
    {
      label: 'Find a hand in the dark, and dance',
      effects: [morale(7)],
      resultText:
        'It is a hard, small, warm hand, and you never learn whose. When the lamps come up everyone has somebody, and nobody lets go very fast.',
    },
    {
      label: 'Feel your way to the door and keep watch',
      effects: [morale(2), rep('fac_sons', 1)],
      resultText: 'There are two Grays out there with their lamps off. One of them is tapping his foot.',
    },
  ],
};

const helldivers: EventDef = {
  ...card,
  id: 'd1.mine.two_helldivers',
  cooldown: 8,
  weight: 6,
  cast: { rival: RIVAL },
  title: 'First to the bottom',
  text:
    'Omicron has a Helldiver of its own, {rival.firstName}, who is three years older than you and says he is faster. There ' +
    'is a new shaft, a dead lift, and nobody on watch. He spits on his palms.',
  choices: [
    {
      label: 'Race him to the bottom',
      effects: [
        {
          k: 'roll',
          stat: 'might',
          dc: 11,
          pass: [morale(9), opinion('rival', 10)],
          fail: [health(-7), opinion('rival', 5)],
          passText:
            'You are sitting on a rock eating his lunch when {rival.firstName} lands. He asks how. You show him your hands.',
          failText:
            'You take the last drop too fast. {rival.firstName} carries you up again, and very decently waits until you are bandaged to crow about it.',
        },
      ],
    },
    {
      label: 'Let him win',
      effects: [morale(2), opinion('rival', 12)],
      resultText: 'He knows. He is good about it. All Omicron is happy for a week, and it cost you nothing you needed.',
    },
  ],
};

export const darrowAct1Ambient: readonly EventDef[] = [
  kieransChildren,
  loransJokes,
  deannasSilence,
  ventShaft,
  gammaBrawl,
  eosFlower,
  dalesAnniversary,
  danceInTheDark,
  helldivers,
];
