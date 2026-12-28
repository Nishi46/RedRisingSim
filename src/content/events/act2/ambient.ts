import { SUSPICION_EXPOSURE } from '../../../sim/constants';
import type { CastRole, Condition, Effect, EventDef } from '../../../sim/events/dsl';

// Act 2 ambient cards (docs/ACT2_STORY.md, "Ambient pool" and "Exposure"): the year at the Institute between the spine
// beats. Four themes (training, highborn customs, rivals and friends, sponsors and the world), then the suspicion
// cards, which only come once exposure reaches SUSPICION_EXPOSURE, and one card for whoever has learned the secret
// from these cards. Every card waits for the class to reach the Institute (a2.beat1, set by the spine's Arrival);
// those that cast housemates, house leaders or the house Proctor also wait for the sorting (a2.house, set by 'sort').
//
// Choices tagged 'redInstinct' are the Red showing through (mining slang, mercy to a lowColor, flinching at Gold
// cruelty) and raise exposure by 5..15. Bearing rolls hide the Red; Cunning rolls shift suspicion onto a classmate
// (their opinion falls, the player's exposure falls). Some cards let an NPC learn the secret ('reveal'), tagging them
// 'a2-keeper', so the keeper card can find them again and the player can win them over (opinion ≥ 50 keeps them quiet).
// Nine cards cast nobody and need only a2.beat1, each with a cooldown under nine, so Act 2 never stalls.
// Own flags: a2.amb_sang (sang the mine song), a2.amb_informer (informed for a Proctor).

// ---------------------------------------------------------------------------------------------------------------
// Small builders

/** Tag on NPCs who learned the secret from an ambient card. */
export const KEEPER_TAG = 'a2-keeper';

const flag = (f: string): Condition => ({ k: 'flag', flag: f });
const set = (f: string): Effect => ({ k: 'flag', flag: f, v: true });
const health = (d: number): Effect => ({ k: 'player', field: 'health', d });
const morale = (d: number): Effect => ({ k: 'player', field: 'morale', d });
const exposure = (d: number): Effect => ({ k: 'player', field: 'exposure', d });
const opinion = (role: string, d: number): Effect => ({ k: 'opinion', role, d });
/** The NPC learns the secret, and is tagged so the keeper card can find them. */
const learns = (role: string): Effect[] => [
  { k: 'reveal', role },
  { k: 'npcTag', role, tag: KEEPER_TAG },
];

// What the text variants read about the run so far.
const HURT: Condition = { k: 'player', field: 'health', op: '<', v: 45 };
const feels = (role: string, op: '<=' | '>=', v: number): Condition => ({ k: 'cast', role, field: 'opinion', op, v });

/** The class is at the Institute: the spine's Arrival has run 'enrol'. */
const AT_INSTITUTE = flag('a2.beat1');
/** The first trial has sorted the class: housemates, house leaders and the house Proctor exist. */
const SORTED = flag('a2.house');
const SUSPECTED: Condition = { k: 'player', field: 'exposure', op: '>=', v: SUSPICION_EXPOSURE };
const HIGH_EXPOSURE = 75;
/** Suspicion cards come thick and fast just after the whispers start, and when exposure climbs further. */
const suspicionWeights = [
  { when: { k: 'happened', type: 'suspicion', within: 2 } as Condition, mul: 3 },
  { when: { k: 'player', field: 'exposure', op: '>=', v: HIGH_EXPOSURE } as Condition, mul: 2 },
];

const CLASSMATE: CastRole = { tags: ['542nd-class'], sameLocationAsPlayer: true };
const HOUSEMATE: CastRole = { tags: ['housemate'] };
const OTHER_LEADER: CastRole = { tags: ['house-leader'], notTags: ['housemate'] };

// ---------------------------------------------------------------------------------------------------------------
// Training

const duelLesson: EventDef = {
  id: 'a2.train.duel_lesson',
  act: 2,
  kind: 'ambient',
  cooldown: 6,
  weight: 10,
  cast: { opponent: CLASSMATE },
  conditions: [AT_INSTITUTE],
  title: 'Blades at dawn',
  text: 'The arms master pairs you with {opponent.name} on the frosted sand. Practice blades, real bruises. Half the class has come to watch.',
  variants: [
    {
      text:
        'There is frost on the sand and half the class along the rail with their breath smoking. The arms master ' +
        'walks down the line, points at {opponent.name}, points at you, and throws down two practice blades. ' +
        '"Bruises are allowed," he says. "So is learning something."',
    },
    {
      when: [SUSPECTED],
      text:
        'More people than usual have come down to the sand this morning, and they have not come to see ' +
        '{opponent.name}, who drew the other practice blade. They want to see how you move. The arms master ' +
        'wants to see it too. He lets the frost settle and the talk die before he gives the word.',
    },
  ],
  choices: [
    {
      label: 'Fight to win',
      effects: [
        {
          k: 'roll',
          stat: 'might',
          dc: 10,
          pass: [morale(6), opinion('opponent', -5)],
          fail: [health(-8), morale(-3)],
          passText: '{opponent.firstName} ends the bout on one knee. The watchers clap, a little.',
          failText: 'You are strong, but {opponent.firstName} was taught this from the cradle. Your ribs know it.',
        },
      ],
    },
    {
      label: 'Fight the way they fight: footwork, form, a bow at the end',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 9,
          pass: [exposure(-5), opinion('opponent', 5)],
          fail: [exposure(4), health(-4)],
          passText: 'You lose gracefully, which is what a Gold does. Nobody thinks twice about you.',
          failText: 'Your bow is a beat late and too low. Someone at the edge of the sand laughs.',
        },
      ],
    },
    {
      label: 'Fight like a tunnel brawl: knees, elbows, your forehead',
      tags: ['redInstinct'],
      effects: [exposure(8), morale(5), opinion('opponent', -15)],
      resultText:
        '{opponent.firstName} goes down with a split lip. The arms master does not praise you. He watches you a long time.',
    },
  ],
};

const starvationMarch: EventDef = {
  id: 'a2.train.starvation_march',
  act: 2,
  kind: 'ambient',
  cooldown: 7,
  weight: 9,
  conditions: [AT_INSTITUTE],
  title: 'The hungry road',
  text: 'Three days across the highlands with no rations, to teach the class what hunger is. Your classmates complain by the first noon. You have been hungrier than this most of your life.',
  variants: [
    {
      text:
        'They take the food out of your packs at the gate, and point at the hills. Three days, the Proctors say. ' +
        'By noon somebody is asking what one does about being hungry, as if there were a servant for it. You know' +
        ' this feeling. You grew up with it.',
    },
  ],
  choices: [
    {
      label: 'March on and say nothing',
      effects: [health(-8), morale(3)],
      resultText: 'You finish near the front. Hunger is an old friend, and it walks beside you without a word.',
    },
    {
      label: 'Dig roots and grubs the way you did as a child',
      tags: ['redInstinct'],
      effects: [exposure(6), health(4)],
      resultText:
        'You eat well. Two classmates watch you crack a beetle with your teeth and do not look away for a long time.',
    },
    {
      label: "Steal from another house's packs at night",
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 10,
          pass: [health(3), morale(3)],
          fail: [health(-6), morale(-4)],
          passText: 'A heel of bread and a strip of dried meat. Nobody knows who took them.',
          failText: 'A sentry catches you halfway in. They beat you, and keep the bread.',
        },
      ],
    },
  ],
};

const wildHorse: EventDef = {
  id: 'a2.train.wild_horse',
  act: 2,
  kind: 'ambient',
  unique: true,
  weight: 9,
  conditions: [AT_INSTITUTE],
  title: 'A horse that will not be broken',
  text: 'Each student is given a horse from the wild herd and a week to ride it. Yours is a scarred grey that has thrown three riders already.',
  variants: [
    {
      text:
        'The herd has been driven down off the hills, and every student draws one and has a week to ride it. You ' +
        'draw a grey with old scars across its chest. Three riders have tried it before you, and it threw them ' +
        'all. Where you come from, the only thing that size with a temper was a drill.',
    },
    {
      when: [HURT],
      text:
        'A week to ride a horse from the wild herd, the Proctors say, and yours is the scarred grey that has ' +
        'thrown three riders already. You are still nursing the last thing that went wrong. The grey looks at ' +
        'the way you are standing, and you look at the way it is standing. It has been hurt before as well.',
    },
  ],
  choices: [
    {
      label: 'Break it by strength',
      effects: [
        {
          k: 'roll',
          stat: 'might',
          dc: 11,
          pass: [morale(6), { k: 'stat', stat: 'might', d: 1 }],
          fail: [health(-10)],
          passText: 'By the fifth day the grey stops fighting. You never quite trust it, nor it you.',
          failText: 'It throws you onto the rocks. You hear something in your shoulder give.',
        },
      ],
    },
    {
      label: 'Watch how the highborn handle theirs, and copy them',
      effects: [
        {
          k: 'roll',
          stat: 'lore',
          dc: 9,
          pass: [morale(4), exposure(-3)],
          fail: [morale(-3), health(-3)],
          passText: 'The right voice, the right hand on the neck. You ride out with the others.',
          failText: 'You do everything they do, and the grey can tell you mean none of it.',
        },
      ],
    },
    {
      label: 'Hum to it, the low tune you sang to calm frightened children in the dark',
      tags: ['redInstinct'],
      effects: [exposure(5), morale(6)],
      resultText:
        'The grey settles. So do you, for the first time in weeks. A Proctor riding past slows down to listen.',
    },
  ],
};

const nightWatch: EventDef = {
  id: 'a2.train.night_watch',
  act: 2,
  kind: 'ambient',
  cooldown: 6,
  weight: 9,
  cast: { mate: HOUSEMATE },
  conditions: [AT_INSTITUTE, SORTED],
  title: 'The night watch',
  text: 'You stand the long watch on the wall with {mate.name}. Wind, stars, the fires of another house far off. {mate.firstName} wants to talk.',
  variants: [
    {
      text:
        'The long watch is two people on a wall, one brazier, and a great deal of dark. Tonight the other one is ' +
        '{mate.name}. Far off, another house’s fires are going out one by one. {mate.firstName} has been working ' +
        'up to saying something since midnight. You can hear it coming.',
    },
    {
      when: [feels('mate', '<=', -10)],
      text:
        'Whoever drew up the watch has a sense of humour. It is you and {mate.name} on the wall until dawn, with ' +
        'one brazier between you, and the two of you are not friends. An hour goes by. Another house’s fires ' +
        'burn far off under the stars. Then {mate.firstName} moves closer to the coals and, of all things, ' +
        'starts to talk.',
    },
    {
      when: [SUSPECTED],
      text:
        '{mate.name} asked to share your watch tonight, and you have been wondering why since the gate was ' +
        'barred. There is wind, there are stars, there are the fires of another house a long way off. "People ' +
        'say things about you," says {mate.firstName} at last, holding both hands to the brazier. "I would ' +
        'sooner hear it from you. Talk to me."',
    },
  ],
  choices: [
    {
      label: 'Talk, and let {mate.firstName} do most of it',
      effects: [opinion('mate', 10), health(-2)],
      resultText:
        'You learn about a sister, a hated tutor, a horse that died. You give back almost nothing. It is enough.',
    },
    {
      label: 'Keep silent and watch the dark',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 8,
          pass: [morale(4), opinion('mate', 3)],
          fail: [morale(-3), opinion('mate', -5)],
          passText: 'You spot a scout creeping along the ridge, and the house is warned in time.',
          failText: 'Nothing comes. {mate.firstName} thinks you cold.',
        },
      ],
    },
    {
      label: 'Tell {mate.firstName} a story about the dark beneath the earth',
      tags: ['redInstinct'],
      effects: [exposure(7), opinion('mate', 15), morale(4)],
      resultText:
        '{mate.firstName} hangs on every word. Afterwards: "Where did you hear that?" You say an old nurse. It almost sounds true.',
    },
  ],
};

const stolenRation: EventDef = {
  id: 'a2.train.stolen_ration',
  act: 2,
  kind: 'ambient',
  cooldown: 7,
  weight: 8,
  cast: { thief: CLASSMATE },
  conditions: [AT_INSTITUTE],
  title: 'A stolen ration',
  text: 'Your day of bread is gone from your pack. You find the crumbs on {thief.name}, who is thinner than a Gold should be and does not look away.',
  variants: [
    {
      text:
        'You put your hand in your pack for the day’s bread and find the cloth it was wrapped in. {thief.name} is' +
        ' sitting against the wall with crumbs down the front of a good shirt. Under the shirt you could count ' +
        'the ribs. {thief.firstName} looks straight back at you.',
    },
  ],
  choices: [
    {
      label: 'Beat it back out of {thief.firstName}',
      effects: [
        {
          k: 'roll',
          stat: 'might',
          dc: 9,
          pass: [morale(3), opinion('thief', -15)],
          fail: [health(-6), opinion('thief', -10)],
          passText: 'It is not a fair fight. Nobody here expects fair.',
          failText: '{thief.firstName} is hungrier than you thought, and fights like it.',
        },
      ],
    },
    {
      label: 'Report the theft to a Proctor',
      effects: [
        opinion('thief', -20),
        { k: 'rep', fac: 'fac_sovereign', d: 2 },
        morale(-2),
        { k: 'remember', role: 'thief', kind: 'betrayed', note: 'you reported their stolen ration to a Proctor' },
      ],
      resultText: '{thief.firstName} goes without for three days. The class learns you are not to be robbed.',
    },
    {
      label: 'Let it go: you have eaten worse, and less',
      tags: ['redInstinct'],
      effects: [
        exposure(5),
        health(-4),
        opinion('thief', 15),
        { k: 'remember', role: 'thief', kind: 'spared', note: 'you let them keep the ration they stole from you' },
      ],
      resultText:
        'You say it aloud before you can stop yourself: "I have eaten worse." {thief.firstName} looks at you strangely.',
    },
  ],
};

const winterCrossing: EventDef = {
  id: 'a2.train.winter_crossing',
  act: 2,
  kind: 'ambient',
  cooldown: 8,
  weight: 8,
  conditions: [AT_INSTITUTE],
  title: 'The winter crossing',
  text: 'The Proctors have sent winter down on the valley. The house must cross a frozen river before the next storm, and the ice groans under the first step.',
  variants: [
    {
      text:
        'The river was running yesterday. Then the Proctors sent the cold, and now it lies there white and quite ' +
        'silent, with another storm coming up the valley behind you. The house has to be on the far bank before ' +
        'it arrives. Someone puts a boot on the ice, and the whole river groans.',
    },
  ],
  choices: [
    {
      label: 'Cross by night, when the ice is hardest',
      effects: [
        {
          k: 'roll',
          stat: 'might',
          dc: 10,
          pass: [morale(5)],
          fail: [health(-12)],
          passText: 'You lead the way across. The ice holds.',
          failText: 'The ice breaks under you. They drag you out, blue and shaking.',
        },
      ],
    },
    {
      label: 'Make camp, build a fire and wait',
      effects: [
        {
          k: 'roll',
          stat: 'lore',
          dc: 8,
          pass: [health(3), morale(2)],
          fail: [health(-5), morale(-3)],
          passText: 'A good fire, out of the wind. The storm passes over.',
          failText: 'Wet wood and a poor shelter. Nobody sleeps.',
        },
      ],
    },
    {
      label: 'Go the long way round, by the bridge',
      effects: [health(-3), morale(-4)],
      resultText: 'Three extra days in the snow. Your feet will remember them.',
    },
  ],
};

// ---------------------------------------------------------------------------------------------------------------
// Highborn customs

const feast: EventDef = {
  id: 'a2.custom.feast',
  act: 2,
  kind: 'ambient',
  cooldown: 6,
  weight: 10,
  conditions: [AT_INSTITUTE],
  title: 'A feast on Olympus',
  text: 'The Proctors feast the class. Seven forks, a bird stuffed inside a bird, wine the colour of old blood. Your tutor never covered half of this.',
  variants: [
    {
      text:
        'Seven forks. You count them twice while a Proctor makes a speech. Then the covers come off, and there ' +
        'is a bird with another bird inside it, and wine so dark it looks black in the cup. All along the table ' +
        'the class is reaching for things without looking. Your lessons never got as far as the second bird.',
    },
    {
      when: [HURT],
      text:
        'The smell reaches you on the stair, and your knees nearly go. You have not been well, and you have not ' +
        'been fed, and here on Olympus the Proctors have laid out a bird stuffed inside a bird, seven forks to a ' +
        'place, and wine the colour of old blood. The others sit down as if it were any supper. You look at the ' +
        'forks, and try to remember which one your tutor started with.',
    },
    {
      when: [flag('a2.beat5')],
      text:
        'A few weeks ago there were people in this hall who would have fought you for a boiled root. Now the ' +
        'Proctors have them up to Olympus for a feast, seven forks each, a bird stuffed inside a bird, and the ' +
        'siege is something to tell stories about. Everyone has remembered their manners. You are still trying ' +
        'to remember a tutor’s lessons, and he never covered half of this.',
    },
  ],
  choices: [
    {
      label: 'Watch the others and do what they do, a beat behind',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 8,
          pass: [exposure(-4), morale(2)],
          fail: [exposure(6)],
          passText: 'Nobody notices you, which is the point.',
          failText: 'You use the wrong fork for the wrong course. A Proctor raises an eyebrow and makes a note.',
        },
      ],
    },
    {
      label: 'Eat like a starving miner, and slip bread into your sleeve',
      tags: ['redInstinct'],
      effects: [exposure(10), health(5)],
      resultText: 'You eat better than you have in a year. The girl across the table stops eating to watch you.',
    },
    {
      label: 'Refuse the food: say you are training to fast',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 9,
          pass: [morale(3), exposure(-3)],
          fail: [health(-3), morale(-2)],
          passText: 'They think it severe and admirable. Two others put down their forks.',
          failText: 'They think it odd. You go to bed hungry and talked about.',
        },
      ],
    },
  ],
};

const sovereignToast: EventDef = {
  id: 'a2.custom.sovereign_toast',
  act: 2,
  kind: 'ambient',
  cooldown: 8,
  weight: 8,
  conditions: [AT_INSTITUTE],
  title: 'To the Sovereign',
  text: 'A Proctor raises his cup to the Sovereign and the Society she keeps: every Color in its place, forever. The whole hall rises. So must you.',
  variants: [
    {
      text:
        'Benches scrape. A Proctor is on his feet with his cup held high, and the hall gets up with him. "The ' +
        'Sovereign," he says, "and the Society she keeps. Every Color in its place, forever." Down the long ' +
        'tables a hundred cups go up. The one in your hand has to go up too.',
    },
  ],
  choices: [
    {
      label: 'Drink deep and shout it louder than anyone',
      effects: [{ k: 'rep', fac: 'fac_sovereign', d: 3 }, morale(-4)],
      resultText: 'The words taste of ash. They hear only a loyal Gold.',
    },
    {
      label: 'Add a boast of your own, as a proud young Gold would',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 9,
          pass: [{ k: 'rep', fac: 'fac_sovereign', d: 5 }, exposure(-5)],
          fail: [exposure(4), morale(-2)],
          passText: 'Your boast gets a laugh and a cheer. Even the Proctor smiles.',
          failText: 'Your boast is clumsy and too earnest. The hall goes quiet for a breath too long.',
        },
      ],
    },
    {
      label: "Let your cup stop short: your mouth won't shape the words",
      tags: ['redInstinct'],
      effects: [exposure(8), morale(4)],
      resultText: 'A heartbeat of stillness, then you drink. Someone saw the heartbeat.',
    },
  ],
};

const goldSlang: EventDef = {
  id: 'a2.custom.gold_slang',
  act: 2,
  kind: 'ambient',
  cooldown: 6,
  weight: 9,
  conditions: [AT_INSTITUTE],
  title: 'Words you never learned',
  text: 'Around the fire the class trades jokes in a slang of its own: old schoolroom words, names for kinds of cowardice, insults shaped like compliments. They look at you, waiting for yours.',
  variants: [
    {
      text:
        'Somebody calls somebody else a thing you have never heard, and everyone round the fire falls about. They' +
        ' all had the same schoolrooms, and the same words for a coward, and they can make an insult sound like a' +
        ' birthday wish. Then it is your turn. They are waiting.',
    },
  ],
  choices: [
    {
      label: 'Laugh as if you understood every word',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 9,
          pass: [exposure(-3), morale(2)],
          fail: [exposure(6)],
          passText: 'You laugh in the right places. By the end of the night you have three new words.',
          failText: 'You laugh at the wrong one. There is a short, puzzled silence.',
        },
      ],
    },
    {
      label: 'Ask what it means',
      effects: [exposure(3), { k: 'stat', stat: 'lore', d: 1 }],
      resultText: 'They tell you, amused that you grew up so far from anywhere. You learn. They remember you asked.',
    },
    {
      label: 'Answer with a curse from the deep tunnels',
      tags: ['redInstinct'],
      effects: [exposure(10), morale(6)],
      resultText:
        'It lands, and they roar. Then one of them asks where the word comes from, and nobody has an answer but you.',
    },
  ],
};

const pinkServant: EventDef = {
  id: 'a2.custom.pink_servant',
  act: 2,
  kind: 'ambient',
  cooldown: 7,
  weight: 8,
  conditions: [AT_INSTITUTE],
  title: 'A servant who looks too long',
  text: 'The Pink pouring the wine has a bruise under her powder. When she fills your cup she looks at you a moment longer than a servant should, as if she knows something.',
  variants: [
    {
      text:
        'The Pink has poured for the whole table without once lifting her eyes. At your cup she lifts them. There' +
        ' is powder on her cheek, and a bruise beneath it. It is only a moment. It is a moment longer than any ' +
        'servant looks at a Gold.',
    },
  ],
  choices: [
    {
      label: 'Look through her, as a Gold would',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 8,
          pass: [exposure(-4), morale(-5)],
          fail: [exposure(4), morale(-3)],
          passText: 'She lowers her eyes and moves on. It costs you something to do it.',
          failText: 'You look through her, but too late. You have already looked back.',
        },
      ],
    },
    {
      label: 'Thank her quietly',
      tags: ['redInstinct'],
      effects: [exposure(7), morale(3)],
      resultText: 'Her hand shakes as she pours. Golds do not thank servants, and two of them heard you.',
    },
    {
      label: 'Complain loudly of her insolence',
      effects: [exposure(-6), morale(-10), { k: 'rep', fac: 'fac_sovereign', d: 2 }],
      resultText: 'She is taken from the hall. Nobody wonders about you now. You wonder about yourself.',
    },
  ],
};

const proctorChess: EventDef = {
  id: 'a2.custom.proctor_chess',
  act: 2,
  kind: 'ambient',
  cooldown: 8,
  weight: 7,
  cast: { proctor: { tags: ['house-proctor'] } },
  conditions: [AT_INSTITUTE, SORTED],
  title: 'A game with the Proctor',
  text: '{proctor.name} sets out a chessboard in the cold hall and waves you to the other chair. "Play. I learn more about a student from one game than from a year of trials."',
  variants: [
    {
      text:
        'There are two chairs in the cold hall, and a board between them with the pieces already set. ' +
        '{proctor.name} is in one of the chairs. "A year of trials tells me what a student can do," says ' +
        '{proctor.firstName}. "One game tells me what they are. Sit."',
    },
  ],
  choices: [
    {
      label: 'Play to win',
      effects: [
        {
          k: 'roll',
          stat: 'lore',
          dc: 10,
          pass: [opinion('proctor', 10), morale(5)],
          fail: [opinion('proctor', -5), morale(-3)],
          passText: '{proctor.firstName} tips over the king and looks at you with new interest.',
          failText: 'You lose in twelve moves. {proctor.firstName} is already bored.',
        },
      ],
    },
    {
      label: 'Lose with grace',
      effects: [opinion('proctor', 5), morale(-3)],
      resultText: '"Hm. You know when to give ground," says {proctor.firstName}. It is not quite a compliment.',
    },
    {
      label: 'Play badly on purpose and ask about the Society while you do',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 9,
          pass: [{ k: 'stat', stat: 'lore', d: 1 }, opinion('proctor', 3)],
          fail: [exposure(4), opinion('proctor', -3)],
          passText: '{proctor.firstName} talks for an hour about the houses, and you remember all of it.',
          failText: '"You ask a great many questions for a Gold," says {proctor.firstName}.',
        },
      ],
    },
  ],
};

const familyCrest: EventDef = {
  id: 'a2.custom.family_crest',
  act: 2,
  kind: 'ambient',
  cooldown: 7,
  weight: 8,
  conditions: [AT_INSTITUTE],
  title: 'Whose crest is this?',
  text: 'A classmate holds up a ring engraved with a crest and makes a game of it: name the house, its seat and its war dead. Everyone else gets theirs right. Yours is a mystery.',
  variants: [
    {
      text:
        'The ring comes round the circle from hand to hand. It has a crest cut into it, and the game is to say ' +
        'whose: the house, the seat, the ones who died in its wars. They have known these things since the ' +
        'nursery. The ring reaches you, still warm. You have never seen the crest in your life.',
    },
  ],
  choices: [
    {
      label: 'Bluff a name with confidence',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 9,
          pass: [exposure(-3), morale(3)],
          fail: [exposure(7)],
          passText: 'You are wrong, but so sure of it that they assume they misheard.',
          failText: 'You name a house that was wiped out before your grandfather was born. They stare.',
        },
      ],
    },
    {
      label: 'Turn it into a joke at the asker',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 8,
          pass: [morale(3)],
          fail: [exposure(4)],
          passText: 'The laugh turns on the asker, and the game ends.',
          failText: 'The joke falls flat, and they ask you again.',
        },
      ],
    },
    {
      label: 'Study heraldry by lamplight for a week',
      effects: [{ k: 'stat', stat: 'lore', d: 1 }, health(-4), exposure(-2)],
      resultText: 'You lose sleep and learn a hundred crests. Next time, you will know.',
    },
  ],
};

// ---------------------------------------------------------------------------------------------------------------
// Rivals and friends

const challenge: EventDef = {
  id: 'a2.rivals.challenge',
  act: 2,
  kind: 'ambient',
  cooldown: 6,
  weight: 9,
  cast: { rival: HOUSEMATE },
  conditions: [AT_INSTITUTE, SORTED],
  title: 'A challenge',
  text: '{rival.name} throws a gauntlet at your feet in front of the whole house. "You eat our food and give no orders. Prove you belong here."',
  variants: [
    {
      text:
        'Supper stops when the gauntlet lands. It has come down among the bread, in front of your place, and ' +
        '{rival.name} is standing over it with one bare hand. "I have watched you eat for weeks," ' +
        '{rival.firstName} tells the whole house. "I would like to see what we are feeding."',
    },
  ],
  choices: [
    {
      label: 'Accept, and fight it fairly',
      effects: [
        {
          k: 'roll',
          stat: 'might',
          dc: 10,
          pass: [morale(8), opinion('rival', -10)],
          fail: [health(-12), morale(-5)],
          passText: '{rival.firstName} yields. The house looks at you differently by supper.',
          failText: '{rival.firstName} puts you in the dirt, twice. The house watches you crawl.',
        },
      ],
    },
    {
      label: 'Refuse with a cutting word',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 9,
          pass: [morale(3), opinion('rival', -5)],
          fail: [morale(-6), opinion('rival', -5)],
          passText: 'Your answer gets more laughs than the challenge did. {rival.firstName} reddens.',
          failText: 'Your answer comes out wrong. They call you a coward behind your back.',
        },
      ],
    },
    {
      label: 'Fight like the mines: no rules, no mercy, no talking',
      tags: ['redInstinct'],
      effects: [exposure(8), morale(5), health(-4), opinion('rival', -20)],
      resultText:
        '{rival.firstName} is carried off the field. Nobody calls it a duel. Somebody calls it the way slaves fight.',
    },
  ],
};

const debt: EventDef = {
  id: 'a2.rivals.debt',
  act: 2,
  kind: 'ambient',
  cooldown: 7,
  weight: 8,
  cast: { creditor: HOUSEMATE },
  conditions: [AT_INSTITUTE, SORTED],
  title: 'A debt called in',
  text: '{creditor.name} pulled you from the river last month. Now {creditor.firstName} wants it paid: tell the Proctor that the two of you were together on the night a horse went missing.',
  variants: [
    {
      text:
        '"You remember the river," says {creditor.name}. You do. You remember a hand in your collar, last month, ' +
        'and the bank coming up to meet you. Now a horse has gone missing in the night, the Proctor is asking ' +
        'questions, and {creditor.firstName} would like the two of you to have been together.',
    },
  ],
  choices: [
    {
      label: 'Lie for {creditor.firstName}',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 9,
          pass: [
            opinion('creditor', 15),
            { k: 'remember', role: 'creditor', kind: 'owed', note: 'you lied to a Proctor to cover their debt' },
          ],
          fail: [opinion('creditor', 5), exposure(5)],
          passText: 'The Proctor believes you. {creditor.firstName} squeezes your arm as you leave.',
          failText: 'The Proctor does not believe you, and starts asking where you were on other nights.',
        },
      ],
    },
    {
      label: 'Refuse: the debt was not yours to owe',
      effects: [opinion('creditor', -15), morale(2)],
      resultText: '{creditor.firstName} says nothing, and remembers.',
    },
    {
      label: 'Pay it another way: your rations for a week',
      effects: [health(-6), opinion('creditor', 5)],
      resultText: '{creditor.firstName} takes the bread and calls it square, just about.',
    },
  ],
};

const firesideSecret: EventDef = {
  id: 'a2.rivals.fireside_secret',
  act: 2,
  kind: 'ambient',
  cooldown: 8,
  weight: 7,
  cast: { friend: { ...HOUSEMATE, opinion: [10, 100] } },
  conditions: [AT_INSTITUTE, SORTED],
  title: 'A secret at the fire',
  text: 'The others are asleep. {friend.name} stares into the embers and says, quietly, that their father would rather they died here than came home second. Then {friend.firstName} waits for a secret in return.',
  variants: [
    {
      text:
        'One by one they have all gone to sleep, except {friend.name}. The fire is nearly out. "My father said ' +
        'that if I came second I needn’t come home," {friend.firstName} tells the embers. "He wasn’t angry. He ' +
        'said it at breakfast." There is a silence after that, about the size of a secret, and it is yours to ' +
        'fill.',
    },
  ],
  choices: [
    {
      label: 'Give a true one: you were not born to this',
      tags: ['redInstinct'],
      effects: [exposure(5), opinion('friend', 20), morale(6), ...learns('friend')],
      resultText:
        'You never say the word Red. You say enough. {friend.firstName} is quiet a long time, then puts another log on the fire.',
    },
    {
      label: 'Invent one that sounds true',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 9,
          pass: [opinion('friend', 10)],
          fail: [opinion('friend', -5), exposure(3)],
          passText: '{friend.firstName} nods, and believes it, and trusts you for it.',
          failText: 'The story has a hole in it, and {friend.firstName} finds it.',
        },
      ],
    },
    {
      label: 'Only listen',
      effects: [opinion('friend', 5)],
      resultText: 'You give nothing back. {friend.firstName} seems glad just to have said it.',
    },
  ],
};

const giftWithStrings: EventDef = {
  id: 'a2.rivals.gift_with_strings',
  act: 2,
  kind: 'ambient',
  cooldown: 8,
  weight: 7,
  cast: { giver: OTHER_LEADER },
  conditions: [AT_INSTITUTE, SORTED],
  title: 'A gift with strings',
  text: 'A runner brings you a fine knife wrapped in silk, from {giver.name}, who leads another house. The note says only: "Friends are worth more than enemies. Tell me where your house sleeps."',
  variants: [
    {
      text:
        'The runner will not say who he is from until you have unwrapped it. It is silk, and inside the silk is a' +
        ' knife far better than yours. It comes from {giver.name}, who leads another house and has written you a ' +
        'note: "Friends are worth more than enemies. Tell me where your house sleeps."',
    },
  ],
  choices: [
    {
      label: 'Keep the knife, and send back lies',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 10,
          pass: [opinion('giver', 10), morale(4)],
          fail: [opinion('giver', -15), health(-5)],
          passText: '{giver.firstName} raids an empty valley, and never knows it was you.',
          failText: '{giver.firstName} learns the truth the hard way, and sends someone to repay you in the dark.',
        },
      ],
    },
    {
      label: 'Keep the knife, and tell the truth',
      effects: [opinion('giver', 15), morale(-8)],
      resultText: 'Your house loses a night of sleep and two horses. Nobody knows why but you.',
    },
    {
      label: 'Send the knife back',
      effects: [opinion('giver', -10), morale(3)],
      resultText: 'A clean refusal. {giver.firstName} will not offer twice.',
    },
  ],
};

const woundTended: EventDef = {
  id: 'a2.rivals.wound_tended',
  act: 2,
  kind: 'ambient',
  cooldown: 6,
  weight: 7,
  weightMods: [{ when: { k: 'player', field: 'health', op: '<', v: 50 }, mul: 2 }],
  cast: { healer: HOUSEMATE },
  conditions: [AT_INSTITUTE, SORTED],
  title: 'A wound tended',
  text: 'A cut on your back has gone bad. {healer.name} offers to clean it. Under the new skin the Carvers gave you, an old mine scar runs where no Gold would have one.',
  variants: [
    {
      text:
        'The cut on your back has begun to smell. You can’t reach it, and {healer.name} has noticed you trying. ' +
        '"Take off the shirt," says {healer.firstName}, holding a bowl of hot water. There is an old mine scar ' +
        'down there, under the skin the Carvers gave you. No Gold ever came by one like it.',
    },
  ],
  choices: [
    {
      label: 'Let {healer.firstName} tend it',
      effects: [
        health(10),
        {
          k: 'roll',
          stat: 'bearing',
          dc: 9,
          pass: [opinion('healer', 10)],
          fail: [opinion('healer', 5), ...learns('healer')],
          passText: '{healer.firstName} hums while working and never looks closer. You breathe again.',
          failText:
            '{healer.firstName} stops, a finger on the old scar. "Where did you get this?" You do not answer. You do not have to.',
        },
      ],
    },
    {
      label: 'Tend it yourself',
      effects: [
        {
          k: 'roll',
          stat: 'lore',
          dc: 8,
          pass: [health(6)],
          fail: [health(-4)],
          passText: 'Hot water, a clean blade, a bad hour. It heals.',
          failText: 'You cannot reach it properly, and it festers.',
        },
      ],
    },
    {
      label: 'Leave it and hope',
      effects: [health(-5)],
      resultText: 'It aches for weeks. Nobody sees your back.',
    },
  ],
};

const betrayalRumour: EventDef = {
  id: 'a2.rivals.betrayal_rumour',
  act: 2,
  kind: 'ambient',
  cooldown: 7,
  weight: 7,
  weightMods: [{ when: flag('a2.amb_informer'), mul: 2 }],
  cast: { suspect: HOUSEMATE },
  conditions: [AT_INSTITUTE, SORTED],
  title: 'A rumour of betrayal',
  text: 'Word goes round the house that {suspect.name} has been meeting a runner from another house at night. Some say it is you they will sell.',
  variants: [
    {
      text:
        'Three people have told you, and each of them made you swear not to say who. {suspect.name} goes out at ' +
        'night. {suspect.firstName} meets a runner from another house, by the wall, and something is being sold. ' +
        'The third one thought that it might be you.',
    },
  ],
  choices: [
    {
      label: 'Confront {suspect.firstName} openly',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 9,
          pass: [opinion('suspect', 10), morale(3)],
          fail: [opinion('suspect', -15)],
          passText:
            '{suspect.firstName} laughs, then tells you the truth: a cousin, a letter, nothing more. You believe it.',
          failText:
            'The confrontation turns ugly. Whatever {suspect.firstName} was before, you have made an enemy now.',
        },
      ],
    },
    {
      label: 'Say nothing, and sleep with a knife',
      effects: [morale(-3), health(-2)],
      resultText: 'Nothing comes in the night. You are tired all week.',
    },
    {
      label: 'Feed the rumour, so the house watches {suspect.firstName} and not you',
      effects: [opinion('suspect', -20), exposure(-6), morale(-3)],
      resultText: 'Every eye in the house turns to {suspect.firstName}. None of them turns to you.',
    },
  ],
};

const forbiddenSong: EventDef = {
  id: 'a2.rivals.forbidden_song',
  act: 2,
  kind: 'ambient',
  cooldown: 8,
  weight: 6,
  weightMods: [
    { when: { k: 'player', field: 'morale', op: '<', v: 40 }, mul: 2 },
    { when: flag('a1.knows_song'), mul: 2 },
  ],
  cast: { listener: { ...HOUSEMATE, optional: true } },
  conditions: [AT_INSTITUTE],
  title: 'A song you must not sing',
  text: 'After a bad day, alone on the wall, a song from the mines rises in your throat: the one about the valley, the one they hang Reds for.',
  variants: [
    {
      text:
        'You have the wall to yourself tonight, which after a day like this is a mercy. The wind drops. And ' +
        'there it is, under your breath before you have noticed, the old song about the valley. You stop after ' +
        'three notes and look behind you. In the mines there is a rope for anyone who sings the rest.',
    },
    {
      when: [flag('d1.eo_dead'), { k: 'not', c: flag('d1.eo_lost') }],
      text:
        'It has been a bad day, and you have come up on the wall to be alone with it. So of course she is here. ' +
        'Eo’s song is in your throat, the one about the valley, the one they hanged her for. You are wearing a ' +
        'Gold’s face on a Gold’s wall. It would be the stupidest thing you have ever done.',
    },
    {
      when: [flag('a1.knows_song'), { k: 'playing', npc: null }],
      text:
        'Your mother taught you the song about the valley with her mouth against your ear, so that nobody ' +
        'outside the door would hear. Reds hang for it. You have not thought of it in months, and tonight, after ' +
        'a bad day, alone on the wall, you find that you have every word. It is already in your throat.',
    },
  ],
  choices: [
    {
      label: 'Sing it, softly',
      tags: ['redInstinct'],
      effects: [exposure(12), morale(10), opinion('listener', 5), set('a2.amb_sang')],
      resultText: 'For a few verses you are home. When you turn, there is a shadow at the foot of the stair.',
    },
    {
      label: 'Hum a Gold hymn instead',
      effects: [morale(-5), exposure(-2)],
      resultText: 'The hymn is all trumpets and conquest. It does not help.',
    },
    {
      label: 'Bite down on it and keep silent',
      effects: [morale(-3)],
      resultText: 'The song stays in your chest, where it has always been.',
    },
  ],
};

// ---------------------------------------------------------------------------------------------------------------
// Sponsors and the world

const houseGifts: EventDef = {
  id: 'a2.world.house_gifts',
  act: 2,
  kind: 'ambient',
  cooldown: 8,
  weight: 7,
  // The Bellona heirs (Cassius, Julian); when both are dead the card simply never comes.
  cast: { heir: { tags: ['542nd-class'], faction: 'fac_bellona', sameLocationAsPlayer: true } },
  conditions: [AT_INSTITUTE, { k: 'faction', fac: 'fac_bellona', field: 'alive', op: '==', v: true }],
  title: 'Gifts from Bellona',
  text: 'A ship of House Bellona drops crates for {heir.name}: furs, wine, honeyed figs. {heir.firstName} is generous with them, and holds out a box to you.',
  variants: [
    {
      text:
        'The ship is in Bellona colours, and it does not even land. It leaves crates in the yard for ' +
        '{heir.name}, with furs in them, and wine, and figs in honey. {heir.firstName} opens everything at once ' +
        'and gives it away with both hands. One of the boxes is being held out to you.',
    },
  ],
  choices: [
    {
      label: 'Accept graciously, as one heir to another',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 8,
          pass: [{ k: 'rep', fac: 'fac_bellona', d: 5 }, opinion('heir', 10)],
          fail: [exposure(4), opinion('heir', 3)],
          passText: '{heir.firstName} writes your name in the next letter home.',
          failText: 'You thank {heir.firstName} too much. Golds do not thank so hard for figs.',
        },
      ],
    },
    {
      label: 'Decline: you need nothing from Bellona',
      effects: [opinion('heir', -5), morale(2), { k: 'rep', fac: 'fac_bellona', d: -2 }],
      resultText: 'Proud, they think. Better proud than grateful.',
    },
    {
      label: 'Take a handful and hide some for later, the way you always have',
      tags: ['redInstinct'],
      effects: [exposure(5), health(4), opinion('heir', 5)],
      resultText: 'You fold three figs into your shirt for a lean day. {heir.firstName} sees, and frowns, puzzled.',
    },
  ],
};

const warNews: EventDef = {
  id: 'a2.world.war_news',
  act: 2,
  kind: 'ambient',
  cooldown: 6,
  weight: 8,
  weightMods: [
    { when: { k: 'happened', type: 'war_declared', within: 2 }, mul: 3 },
    { when: { k: 'happened', type: 'battle', within: 2 }, mul: 2 },
  ],
  conditions: [AT_INSTITUTE, { k: 'world', field: 'atWar', v: true }],
  title: 'News of war',
  text: 'A Proctor reads the dispatches aloud: the great houses whose children sleep beside you are at war. By supper the class has split along family lines, and everyone wants to know which side you are on.',
  variants: [
    {
      text:
        'The dispatches are read out at breakfast, after the bread and before the weapons drill. They are mostly ' +
        'names: ships, towns, somebody’s cousin. The houses fighting this war have children at your table, and ' +
        'by evening those children have moved their chairs. Someone asks you which side you are on. Several ' +
        'other people stop chewing.',
    },
    {
      when: [flag('a2.beat5')],
      text:
        'After the siege, half the class thinks it knows what the word means. Then a Proctor reads out the ' +
        'dispatches, and it is the real thing: great houses at war, with fleets, and their sons and daughters ' +
        'asleep in the same halls here. Nobody shouts. By supper they have sorted themselves by family, down ' +
        'both sides of the room, and there is nobody left in the middle except you.',
    },
  ],
  choices: [
    {
      label: 'Hold forth on the strategy of it',
      effects: [
        {
          k: 'roll',
          stat: 'lore',
          dc: 9,
          pass: [{ k: 'rep', fac: 'fac_sovereign', d: 3 }, morale(3)],
          fail: [exposure(3), morale(-2)],
          passText: 'You sound like a war college. The Proctor nods along.',
          failText: 'You get a famous battle wrong, the kind a Gold child learns before letters.',
        },
      ],
    },
    {
      label: 'Take bets on the outcome',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 9,
          pass: [morale(5)],
          fail: [morale(-5)],
          passText: 'You win a good knife and two favours.',
          failText: 'You lose your second-best cloak.',
        },
      ],
    },
    {
      label: 'Ask who will feed the Reds who dig their trenches',
      tags: ['redInstinct'],
      effects: [exposure(8), morale(4)],
      resultText: 'Nobody has thought about it. Nobody wants to. One of them asks why you have.',
    },
  ],
};

const lieBroadcast: EventDef = {
  id: 'a2.world.lie_broadcast',
  act: 2,
  kind: 'ambient',
  unique: true,
  weight: 20,
  weightMods: [{ when: { k: 'happened', type: 'lie_revealed', within: 4 }, mul: 3 }],
  conditions: [AT_INSTITUTE, { k: 'world', field: 'lieRevealed', v: true }],
  title: 'The broadcast',
  text: 'The broadcast reaches even Olympus: the Sons say the Reds were lied to, that the surface has been habitable for generations. The class finds it hilarious. A whole Color, tricked for centuries.',
  choices: [
    {
      label: 'Laugh with them',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 9,
          pass: [exposure(-5), morale(-8)],
          fail: [exposure(5), morale(-8)],
          passText: 'You laugh until your face hurts. That is not why it hurts.',
          failText: 'Your laugh comes out wrong, a sound like something breaking.',
        },
      ],
    },
    {
      label: 'Leave the hall',
      effects: [morale(-3)],
      resultText: 'Outside, the stars are where they always were. Every one of them a lie you were told.',
    },
    {
      label: 'Say that it is not funny',
      tags: ['redInstinct'],
      effects: [exposure(12), morale(8), { k: 'rep', fac: 'fac_sons', d: 5 }],
      resultText: 'The laughter stops. You did not mean to say it so loud.',
    },
  ],
};

const sponsorTest: EventDef = {
  id: 'a2.world.sponsor_test',
  act: 2,
  kind: 'ambient',
  cooldown: 8,
  weight: 7,
  conditions: [AT_INSTITUTE, { k: 'faction', fac: 'fac_augustus', field: 'alive', op: '==', v: true }],
  title: 'An envoy of Augustus',
  text: "An envoy of House Augustus comes to watch the class, looking for students worth a patron's name after the year. Today she is watching you.",
  variants: [
    {
      text:
        'There is a stranger on the wall this morning, in the colours of House Augustus, with a glass of ' +
        'something hot. She has come to see who in the class might be worth a patron’s name when the year is ' +
        'done. She has looked at everyone else already. Now she has settled her elbows on the stone and is ' +
        'looking at you.',
    },
  ],
  choices: [
    {
      label: 'Show her your strength',
      effects: [
        {
          k: 'roll',
          stat: 'might',
          dc: 10,
          pass: [{ k: 'rep', fac: 'fac_augustus', d: 8 }, morale(4)],
          fail: [{ k: 'rep', fac: 'fac_augustus', d: -3 }, health(-6)],
          passText: 'She writes something down, and underlines it.',
          failText: 'You fall in front of her. She does not write anything at all.',
        },
      ],
    },
    {
      label: 'Show her your wit',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 10,
          pass: [{ k: 'rep', fac: 'fac_augustus', d: 8 }, morale(3)],
          fail: [exposure(4), { k: 'rep', fac: 'fac_augustus', d: -2 }],
          passText: 'She smiles despite herself. Augustus likes the clever ones.',
          failText: 'She asks where you were schooled. Your answer does not satisfy her.',
        },
      ],
    },
    {
      label: 'Keep your head down; sponsors notice too much',
      effects: [morale(-2), exposure(-2)],
      resultText: 'She passes over you. That is safer, and smaller.',
    },
  ],
};

const proctorBribe: EventDef = {
  id: 'a2.world.proctor_bribe',
  act: 2,
  kind: 'ambient',
  cooldown: 8,
  weight: 7,
  cast: { proctor: { tags: ['proctor'], sameLocationAsPlayer: true } },
  conditions: [AT_INSTITUTE],
  title: "A Proctor's bargain",
  text: '{proctor.name} catches you alone. A word about the next trial, where the food will be and where the traps, in return for a little information about your classmates. Who talks in their sleep, who plans what.',
  variants: [
    {
      text:
        '"Walk with me," says {proctor.name}, on a stair where nobody else is. It seems there is to be another ' +
        'trial. It seems a person might be told where the food will be, and where the traps. All it would take is' +
        ' a little talk about your classmates: what they plan, and what they say in their sleep.',
    },
  ],
  choices: [
    {
      label: 'Inform',
      effects: [opinion('proctor', 10), exposure(-5), morale(-8), set('a2.amb_informer')],
      resultText: 'You give {proctor.firstName} three names. A Proctor watching your classmates is not watching you.',
    },
    {
      label: 'Refuse',
      effects: [opinion('proctor', -10), morale(3)],
      resultText: '{proctor.firstName} shrugs. "Your loss." Maybe it is.',
    },
    {
      label: 'Take the tip and give nothing true',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 11,
          pass: [health(5), morale(5)],
          fail: [opinion('proctor', -20), exposure(4)],
          passText: 'You feed {proctor.firstName} gossip worth nothing, and eat well at the next trial.',
          failText: '{proctor.firstName} sees through it at once, and begins to wonder what else you lie about.',
        },
      ],
    },
  ],
};

const lykosLetter: EventDef = {
  id: 'a2.world.lykos_letter',
  act: 2,
  kind: 'ambient',
  cooldown: 8,
  weight: 6,
  weightMods: [{ when: { k: 'happened', type: 'npc_death', at: 'loc_lykos', within: 4 }, mul: 2 }],
  // Your mother, if she still lives: the letter is hers. Optional, so never named.
  cast: { mother: { color: ['red'], tags: ['player-family', 'parent'], optional: true } },
  conditions: [AT_INSTITUTE],
  title: 'A letter from Lykos',
  text: 'A Sons courier, dressed as a Brown porter, presses a scrap of paper into your hand and walks on. The handwriting is from home. Letters like this hang people.',
  variants: [
    {
      text:
        'The Brown porter bumps into you, begs your pardon, and is gone round the corner before you find what is ' +
        'in your hand. It is a scrap of paper, folded small. You know that writing. It comes from home, by way of' +
        ' the Sons, and it could hang you, and the porter, and whoever held the pen.',
    },
  ],
  choices: [
    {
      label: 'Burn it unread',
      effects: [morale(-8), exposure(-3)],
      resultText: 'You watch the paper curl in the brazier. You will never know what it said.',
    },
    {
      label: 'Read it once, then burn it',
      effects: [
        morale(8),
        opinion('mother', 5),
        {
          k: 'roll',
          stat: 'cunning',
          dc: 7,
          pass: [],
          fail: [exposure(6)],
          failText: 'A housemate comes in while the ash is still warm and asks what you were burning.',
        },
      ],
      resultText: 'News of the tunnels, of the living and the dead. You read it until you can say it by heart.',
    },
    {
      label: 'Keep it, folded small inside your boot',
      tags: ['redInstinct'],
      effects: [exposure(10), morale(12)],
      resultText: 'You read it every night. It is the most dangerous thing you own.',
    },
  ],
};

// ---------------------------------------------------------------------------------------------------------------
// Suspicion: once exposure reaches SUSPICION_EXPOSURE (docs/ACT2_STORY.md, "Exposure").

const proctorQuestion: EventDef = {
  id: 'a2.suspicion.proctor_question',
  act: 2,
  kind: 'ambient',
  cooldown: 5,
  weight: 10,
  weightMods: suspicionWeights,
  cast: { proctor: { tags: ['house-proctor'] }, scapegoat: HOUSEMATE },
  conditions: [AT_INSTITUTE, SORTED, SUSPECTED],
  title: 'A question from the Proctor',
  text: '{proctor.name} falls into step beside you. "Tell me about the estate you grew up on. The name of your first tutor. Your mother\'s favourite horse." The questions are friendly. The eyes are not.',
  variants: [
    {
      text:
        'You had thought you were alone on the wall. "I am trying to picture it," says {proctor.name}, leaning ' +
        'beside you. "Your family’s estate. Who taught you your letters there? What did your mother call that ' +
        'horse she was so fond of?" It is said the way one passes the time. {proctor.firstName} is watching your ' +
        'mouth.',
    },
  ],
  choices: [
    {
      label: 'Answer with the cover story, calm and bored',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 10,
          pass: [exposure(-10)],
          fail: [exposure(8), opinion('proctor', -5)],
          passText: '{proctor.firstName} loses interest halfway through the horse.',
          failText: "You get the tutor's name wrong the second time. {proctor.firstName} smiles.",
        },
      ],
    },
    {
      label: 'Steer the questions toward {scapegoat.name}',
      effects: [
        { k: 'remember', role: 'scapegoat', kind: 'wronged', note: 'you turned a Proctor’s questions onto them' },
        {
          k: 'roll',
          stat: 'cunning',
          dc: 10,
          pass: [exposure(-12), opinion('scapegoat', -15)],
          fail: [exposure(5), opinion('scapegoat', -10)],
          passText: 'By the end, {proctor.firstName} is asking about {scapegoat.firstName}, not you.',
          failText: '{proctor.firstName} sees what you are doing, and so does {scapegoat.firstName}.',
        },
      ],
    },
    {
      label: 'Say nothing at all, and walk away',
      effects: [exposure(3), opinion('proctor', -10)],
      resultText: 'Rude, but not unusual for a Gold. Not quite enough to stop the questions, either.',
    },
  ],
};

const servantsWhisper: EventDef = {
  id: 'a2.suspicion.servants_whisper',
  act: 2,
  kind: 'ambient',
  cooldown: 5,
  weight: 9,
  weightMods: [...suspicionWeights, { when: flag('a2.amb_sang'), mul: 2 }],
  conditions: [AT_INSTITUTE, SUSPECTED],
  title: 'The servants whisper',
  text: 'The lowColors who serve the castle fall silent when you pass now. A Brown cook makes a small sign against bad luck. Servants talk to servants, and servants serve the Proctors.',
  variants: [
    {
      text:
        'There was talk in the kitchen until you put your head round the door. Now there is only the pot. The ' +
        'Brown cook has two fingers crossed against bad luck, down by her apron, where she thinks you can’t see. ' +
        'The people who wash your cups also wash the Proctors’.',
    },
  ],
  choices: [
    {
      label: 'Buy their silence with your rations and your furs',
      effects: [exposure(-6), health(-4), morale(-2)],
      resultText: 'The whispers stop, for a price, for now.',
    },
    {
      label: 'Have the cook sent away',
      effects: [exposure(-10), morale(-10)],
      resultText: 'A word to a Proctor, and the cook is gone by morning. The other servants never look at you again.',
    },
    {
      label: 'Ignore it',
      effects: [exposure(3)],
      resultText: 'Whispers do not stop by themselves.',
    },
  ],
};

const otherHouseRumour: EventDef = {
  id: 'a2.suspicion.other_house_rumour',
  act: 2,
  kind: 'ambient',
  cooldown: 6,
  weight: 9,
  weightMods: suspicionWeights,
  cast: { leader: OTHER_LEADER, scapegoat: HOUSEMATE },
  conditions: [AT_INSTITUTE, SORTED, SUSPECTED],
  title: 'A rumour in another house',
  text: 'A captured scout tells you what they say in the house of {leader.name}: that there is a lowborn in your house, something mongrel under the gold. {leader.firstName} is telling it to anyone who will listen.',
  variants: [
    {
      text:
        'The scout you caught is happy to talk, and what he talks about is you. Not by name. {leader.name} has ' +
        'been telling the other house that yours has a lowborn in it, a mongrel with a coat of gold. ' +
        '{leader.firstName} tells it at supper, he says. It gets a laugh every time.',
    },
  ],
  choices: [
    {
      label: 'Challenge {leader.firstName} to answer for it',
      effects: [
        {
          k: 'roll',
          stat: 'might',
          dc: 11,
          pass: [exposure(-12), opinion('leader', -20), morale(5)],
          fail: [exposure(5), health(-10)],
          passText: 'You beat {leader.firstName} in front of both houses. Mongrels do not fight like that, they say.',
          failText: '{leader.firstName} beats you, and the story grows a new chapter.',
        },
      ],
    },
    {
      label: 'Laugh it off',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 10,
          pass: [exposure(-6)],
          fail: [exposure(4)],
          passText: 'Your scorn is perfect. It is a slander too stupid to answer.',
          failText: 'You laugh a little too quickly.',
        },
      ],
    },
    {
      label: 'Let it be known the rumour means {scapegoat.name}',
      effects: [
        { k: 'remember', role: 'scapegoat', kind: 'wronged', note: 'you let the rumour about you fall on them' },
        {
          k: 'roll',
          stat: 'cunning',
          dc: 10,
          pass: [exposure(-10), opinion('scapegoat', -20)],
          fail: [exposure(4), opinion('scapegoat', -15)],
          passText: 'In a week the whole class is sure it was {scapegoat.firstName} all along.',
          failText: '{scapegoat.firstName} hears who started it, and the class hears both of you.',
        },
      ],
    },
  ],
};

const feralGuess: EventDef = {
  id: 'a2.suspicion.feral_guess',
  act: 2,
  kind: 'ambient',
  unique: true,
  weight: 9,
  weightMods: suspicionWeights,
  // Sevro (tag 'half-red'), only if he is your housemate: the one who might guess, and keep it.
  cast: { oddity: { tags: ['half-red', 'housemate'] } },
  conditions: [AT_INSTITUTE, SORTED, SUSPECTED],
  title: 'The feral one',
  text: '{oddity.name} drops out of a tree in front of you, the way he does. "You sleep curled on your side with your arm over your face, like the diggers do when the roof might come down." He sniffs. "I know what you are."',
  choices: [
    {
      label: 'Tell him the truth',
      effects: [...learns('oddity'), opinion('oddity', 25), exposure(-5)],
      resultText:
        '{oddity.firstName} grins with all his teeth. "Thought so." From then on, oddly, the whispers have a way of dying near him.',
    },
    {
      label: 'Deny it, coldly',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 11,
          pass: [exposure(-4)],
          fail: [...learns('oddity'), opinion('oddity', -15)],
          passText: '{oddity.firstName} shrugs and wanders off. Maybe he was guessing. Maybe not.',
          failText: '{oddity.firstName} laughs at you. He knows, and now he knows you lie to him.',
        },
      ],
    },
    {
      label: 'Put a knife to his throat',
      effects: [
        {
          k: 'roll',
          stat: 'might',
          dc: 12,
          pass: [opinion('oddity', -10), exposure(-3)],
          fail: [health(-10), ...learns('oddity'), opinion('oddity', -25)],
          passText: 'He goes still, and something like respect crosses his face. He does not mention it again.',
          failText: 'He is faster than you. You wake up in the leaves with a cut ear and an enemy who knows.',
        },
      ],
    },
  ],
};

const aresWarning: EventDef = {
  id: 'a2.suspicion.ares_warning',
  act: 2,
  kind: 'ambient',
  cooldown: 6,
  weight: 8,
  weightMods: suspicionWeights,
  // Ares (Fitchner) knows the secret from the start; if he is dead, nobody warns you.
  cast: { ares: { tags: ['ares'] } },
  conditions: [AT_INSTITUTE, SUSPECTED],
  title: 'A warning',
  text: '{ares.name} finds you by the stables, chewing on a stalk of grass. "The Proctors are talking about you, and not kindly. I can only lose so many reports before someone notices me losing them."',
  variants: [
    {
      text:
        '{ares.name} is in the stable, looking a horse in the teeth. "That’s three reports on you this month," he' +
        ' says, without turning round. "I dropped one in the river. I left one in a coat. The Proctors are ' +
        'starting to think I’m careless, and after that they’ll think something else."',
    },
  ],
  choices: [
    {
      label: 'Ask him to quiet them anyway',
      effects: [exposure(-10), opinion('ares', -5)],
      resultText: 'He sighs, and does it. It costs him, and he makes sure you know.',
    },
    {
      label: 'Promise to be more careful',
      effects: [exposure(-4), morale(-3)],
      resultText: '"See that you are," he says, and wanders off as if you had talked about horses.',
    },
    {
      label: 'Tell him you never asked for his protection',
      effects: [opinion('ares', -15), morale(3)],
      resultText: 'He looks at you a long while. "No," he says. "You didn\'t." He does not come again.',
    },
  ],
};

// ---------------------------------------------------------------------------------------------------------------
// The keeper: someone who learned the secret from one of these cards (tag KEEPER_TAG) wants something for it.

const keeperPrice: EventDef = {
  id: 'a2.keeper.price',
  act: 2,
  kind: 'ambient',
  cooldown: 6,
  weight: 12,
  cast: { keeper: { tags: [KEEPER_TAG], opinion: [-100, 49] } },
  conditions: [AT_INSTITUTE, { k: 'cast', role: 'keeper', field: 'knowsSecret', op: '==', v: true }],
  title: 'The price of silence',
  text: '{keeper.name} knows what you are, and has not told anyone yet. "Yet" hangs in the air between you. {keeper.firstName} is waiting to see what you will offer.',
  variants: [
    {
      text:
        'You have begun to notice how often {keeper.name} is in the room. {keeper.firstName} knows what you are. ' +
        'Nobody else has been told, so far, and it is the "so far" that has come to stand between you. Today ' +
        '{keeper.firstName} shuts the door and waits, like somebody at a market stall.',
    },
  ],
  choices: [
    {
      label: 'Give {keeper.firstName} what is wanted: your share of everything, for a while',
      effects: [opinion('keeper', 20), health(-5), morale(-5)],
      resultText: 'Your bread, your best blanket, your place by the fire. {keeper.firstName} takes them and smiles.',
    },
    {
      label: 'Remind {keeper.firstName} that keeping your secret makes them a traitor too',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 10,
          pass: [opinion('keeper', 10)],
          fail: [opinion('keeper', -15)],
          passText: '{keeper.firstName} goes pale, then nods. You are bound together now.',
          failText: '{keeper.firstName} laughs. "Who would they believe, me or you?"',
        },
      ],
    },
    {
      label: 'Win {keeper.firstName} over honestly: tell what the mines were like',
      tags: ['redInstinct'],
      effects: [
        exposure(5),
        {
          k: 'roll',
          stat: 'bearing',
          dc: 9,
          pass: [opinion('keeper', 30), morale(5)],
          fail: [opinion('keeper', 5)],
          passText: '{keeper.firstName} listens to all of it, and at the end looks ashamed of being Gold.',
          failText: '{keeper.firstName} listens politely, and understands none of it.',
        },
      ],
    },
  ],
};

export const act2Ambient: readonly EventDef[] = [
  duelLesson,
  starvationMarch,
  wildHorse,
  nightWatch,
  stolenRation,
  winterCrossing,
  feast,
  sovereignToast,
  goldSlang,
  pinkServant,
  proctorChess,
  familyCrest,
  challenge,
  debt,
  firesideSecret,
  giftWithStrings,
  woundTended,
  betrayalRumour,
  forbiddenSong,
  houseGifts,
  warNews,
  lieBroadcast,
  sponsorTest,
  proctorBribe,
  lykosLetter,
  proctorQuestion,
  servantsWhisper,
  otherHouseRumour,
  feralGuess,
  aresWarning,
  keeperPrice,
];
