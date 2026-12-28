import { CONFRONT_EXPOSURE, CONFRONT_RESET, SUSPICION_EXPOSURE } from '../../../sim/constants';
import type { CastRole, ChoiceDef, Condition, Effect, EventDef, TextVariant } from '../../../sim/events/dsl';
import type { FacId, FlagValue } from '../../../sim/types';

// The Act 2 spine (docs/ACT2_STORY.md, "Spine (7 beats)"): Arrival → First trial and sorting → Faction forming →
// Betrayal → Siege → Unmasking threat → Placement, plus the confrontation card exposure 100 brings. Each beat sets the
// next one's flag and waits for a minimum number of seasons since Act 2 began (`actTurn`; the Carving's setAct starts
// the count), because the act starts at a different season in every run.
//
// Variants. The spine draws the first eligible card in id order, so a beat's variants are lettered in the order they
// are tried, and the last letter of a beat needs no one at all: whoever the world has killed, the act goes on.
// - beat 1: Matteo's farewell, or the shuttle alone if he is dead; then the Passage (no named NPC: the partner is a
//   stranger, the Proctor who covers for you is Ares if alive).
// - beat 3 picks the house rival and friend once and tags them 'a2-rival' / 'a2-friend'; later beats cast those tags.
//   The rival is Titus if he is your housemate, else your house's leader, else any housemate; the friend is any
//   other housemate. A last variant has no housemates at all.
// - beat 4: the rival's knife (rival opinion ≤ −20; the friend saves you if alive), then the friend who knows your
//   secret, then a murder in another house, then the same murder with no one named.
// - beat 5: the siege of the leader of another house; with no leader left, a leaderless house.
// - beat 6: the watcher is Titus as rival (a Carved Red himself), the rival, your house's Proctor (never Ares), a
//   housemate, or else only rumour.
// - beat 7: every great house at reputation ≥ PLACEMENT_REP offers (two cards, chained); with none, a lesser offer.
//   Each way out (a house, the fleet, the Sons) sets a2.placed and begins Act 3 (src/content/events/act3/).
// Flags: a2.beat1..a2.beat6, a2.placed (the act's end, read by Act 3's oath), a2.arrived, a2.leader, a2.offers, a2.ares_saved (Ares's one rescue at the confrontation). 'sort' sets a2.house.
// NPC tags added: 'a2-rival', 'a2-friend'.

// ---------------------------------------------------------------------------------------------------------------
/**
 * The first season since Act 2 began that each beat can fire (actTurn: 0 is the Carving's own season). Act 2 should
 * last 8–12 seasons (docs/ACT2_STORY.md); ambient cards fill the seasons between beats.
 */
export const BEAT_FROM = {
  arrival: 1,
  sorting: 2,
  factions: 5,
  betrayal: 8,
  siege: 10,
  unmasking: 13,
  placement: 15,
} as const;

/** The reputation with a great house at which it offers the player patronage. */
export const PLACEMENT_REP = 15;

// Small builders

const flag = (f: string): Condition => ({ k: 'flag', flag: f });
const notFlag = (f: string): Condition => ({ k: 'not', c: flag(f) });
const set = (f: string, v: FlagValue = true): Effect => ({ k: 'flag', flag: f, v });
const fromSeason = (v: number): Condition => ({ k: 'actTurn', op: '>=', v });
const morale = (d: number): Effect => ({ k: 'player', field: 'morale', d });
const health = (d: number): Effect => ({ k: 'player', field: 'health', d });
const exposure = (d: number): Effect => ({ k: 'player', field: 'exposure', d });
const rep = (fac: FacId, d: number): Effect => ({ k: 'rep', fac, d });
const opinion = (role: string, d: number): Effect => ({ k: 'opinion', role, d });
const story = (text: string, scope: 'world' | 'player' = 'player'): Effect => ({ k: 'chronicle', text, scope });
const gate = (prev: string, done: string, from: number): Condition[] => [flag(prev), notFlag(done), fromSeason(from)];

// What the text variants read about the run so far.
const HURT: Condition = { k: 'player', field: 'health', op: '<', v: 45 };
const DOWNCAST: Condition = { k: 'player', field: 'morale', op: '<', v: 35 };
const SUSPECTED: Condition = { k: 'player', field: 'exposure', op: '>=', v: SUSPICION_EXPOSURE };
/** Hanged at Lykos and cut down by the Sons: the original Red's second rope, or Darrow's own gallows. */
const HANGED: Condition = { k: 'any', of: [flag('a1.cut_down'), flag('d1.hanged')] };
const SANG = flag('a2.amb_sang');
const IN_MARS: Condition = { k: 'flag', flag: 'a2.house', op: '==', v: 'mars' };
const feels = (role: string, op: '<=' | '>=', v: number): Condition => ({ k: 'cast', role, field: 'opinion', op, v });

// Who the act casts (tags from src/content/npcs.ts and the Institute's 'enrol' / 'sort').
const ARES: CastRole = { tags: ['ares'] };
const HANDLER: CastRole = { tags: ['etiquette-tutor'] };
const TITUS_MATE: CastRole = { tags: ['housemate', 'carved'] };
const LEADER_MATE: CastRole = { tags: ['housemate', 'house-leader'] };
const ANY_MATE: CastRole = { tags: ['housemate'] };
const FRIEND_MATE: CastRole = { tags: ['housemate'], notTags: ['carved', 'house-leader'] };
const RIVAL: CastRole = { tags: ['a2-rival'] };
const FRIEND: CastRole = { tags: ['a2-friend'] };
const OTHER_LEADER: CastRole = { tags: ['house-leader'], notTags: ['housemate'] };
const OUTSIDER: CastRole = { tags: ['542nd-class'], notTags: ['housemate', 'house-leader'] };
const PROCTOR: CastRole = { tags: ['house-proctor'], notTags: ['ares'] };
const optional = (r: CastRole): CastRole => ({ ...r, optional: true });

// ---------------------------------------------------------------------------------------------------------------
// Beat 1: Arrival (the farewell, chained to the Passage)

const toPassage: Effect[] = [{ k: 'enrol' }, set('a2.arrived'), { k: 'chain', event: 'a2.spine.01_passage' }];
const ARRIVAL_BASE = { act: 2, kind: 'spine', unique: true, title: 'Olympus' } as const;
const arrivalGate: Condition[] = [notFlag('a2.arrived'), notFlag('a2.beat1'), fromSeason(BEAT_FROM.arrival)];

export const arrival: readonly EventDef[] = [
  {
    ...ARRIVAL_BASE,
    id: 'a2.spine.01_arrival_a_handler',
    cast: { handler: HANDLER },
    conditions: arrivalGate,
    text:
      '{handler.name} rides with you as far as the landing field, fussing at your collar as if it mattered. Below ' +
      'the shuttle the Institute spreads over its valley, all forests and old stone, and on the mountain above it ' +
      'the Proctors’ halls float like something from a story. "The Golds will test you every hour," says ' +
      '{handler.firstName}. "Never hurry. Never thank a servant. And never, ever look at your hands."',
    variants: [
      {
        text:
          'The shuttle comes in low over the valley, and {handler.name} makes you recite it all again: the name, ' +
          'the estate, the horse you learned to ride on. Under the glass the castles of the Institute stand ' +
          'about in the forest, and the Proctors’ mountain hangs over them on nothing at all. He straightens ' +
          'your collar, which was straight. "Slower," he says. "And do not thank me for any of this. A Gold ' +
          'never thanks a servant."',
      },
      {
        text:
          'There is a bowl of fruit on the shuttle, and {handler.name} watches you not touch it. "Take one. Bite ' +
          'it, and leave the rest. You have always had fruit," he says, and picks a thread off your collar. ' +
          'Below, the Institute fills its valley from wall to wall, forest and river and old stone, and the ' +
          'Proctors’ mountain floats above it with the lamps lit. The landing field is already full of Golds ' +
          'your age. Not one of them looks nervous.',
      },
      {
        when: [HANGED],
        text:
          'On paper you have been dead since the morning they hanged you at Lykos. {handler.name} turns your ' +
          'collar up anyway, over a neck where the Carver left nothing to see, and you feel the rope there all ' +
          'the same. Below the shuttle the Institute spreads out in its valley, with the Proctors’ mountain ' +
          'afloat above it. "Nobody goes looking for the dead," he says. "Do not give anyone a reason to start."',
      },
      {
        when: [HANGED],
        text:
          'Your hand goes to your throat as the shuttle drops, and {handler.name} moves it gently away. "That ' +
          'never happened to you," he says. "It happened to a Red." He smooths the collar where your fingers ' +
          'were. The valley comes up under the glass, forest and old stone, and over it, on a mountain that ' +
          'touches nothing, the lamps of the Proctors are lit.',
      },
      {
        when: [HURT],
        text:
          'You are not mended yet. The Carver’s work pulls when you sit and burns when you stand, and ' +
          '{handler.name} sees you find that out all the way down to the landing field. "Golds do not limp," he ' +
          'says, busy with your collar. "If something hurts, be bored by it." Outside is the Institute, a whole ' +
          'valley of forest and old stone, and above it a mountain that floats, where the Proctors will be ' +
          'watching how you walk.',
      },
      {
        when: [DOWNCAST],
        text:
          'You have not said a word since the shuttle left the ground. {handler.name} lets the quiet run until ' +
          'the landing field is in sight, then does up your collar himself, as if you were a child. Forest, old ' +
          'stone, a mountain floating over the valley with the Proctors’ halls on it: you look at it all and ' +
          'feel very little. "Be as wretched as you like," he says. "But do it the way they do. Look as if the ' +
          'view has let you down."',
      },
    ],
    choices: [
      {
        label: 'Ask {handler.firstName} how to hide what you were',
        effects: [{ k: 'stat', stat: 'bearing', d: 1 }, opinion('handler', 5), ...toPassage],
        resultText:
          '"You don’t hide it," says {handler.firstName}. "You bury it so deep you forget where. Then you stand on ' +
          'the grave." You practise his walk all the way down the ramp.',
      },
      {
        label: 'Ask {handler.firstName} what happens if they find out',
        effects: [morale(-5), opinion('handler', 10), ...toPassage],
        resultText:
          '{handler.firstName} straightens your collar one last time and does not answer, which is an answer. ' +
          '"Then you were never one of ours," he says at last. "That is how we keep the others safe."',
      },
      {
        label: 'Tell {handler.firstName} you are ready',
        effects: [morale(5), ...toPassage],
        resultText: 'He smiles as if he does not believe you, and bows to you like a servant. It is the last time.',
      },
    ],
  },
  {
    ...ARRIVAL_BASE,
    id: 'a2.spine.01_arrival_b_alone',
    conditions: arrivalGate,
    text:
      'Nobody rides with you to the landing field. The man who taught you to hold a fork is dead, and his lessons ' +
      'are all you have left of him. Below the shuttle the Institute spreads over its valley, all forests and old ' +
      'stone, and on the mountain above it the Proctors’ halls float like something from a story.',
    choices: [
      {
        label: 'Run through his lessons one last time',
        effects: [{ k: 'stat', stat: 'bearing', d: 1 }, ...toPassage],
        resultText: 'Never hurry. Never thank a servant. Never look at your hands. You walk down the ramp like a Gold.',
      },
      {
        label: 'Look out at the valley and say nothing',
        effects: [morale(5), ...toPassage],
        resultText: 'A whole valley of green under an open sky. The people at home would not believe it.',
      },
    ],
  },
];

export const passageDone = (extra: Effect[]): Effect[] => [
  set('a2.beat1'),
  ...extra,
  story('{player.name} passed the Passage, the Institute’s first culling.'),
];

const passage: EventDef = {
  id: 'a2.spine.01_passage',
  act: 2,
  kind: 'spine',
  unique: true,
  cast: { ares: optional(ARES) },
  conditions: [flag('a2.arrived'), notFlag('a2.beat1')],
  title: 'The Passage',
  text:
    'The applicants are led into a hall of white stone, two by two, and the doors are barred behind each pair. The ' +
    'Proctors watch from a gallery. The rule is simple and nobody says it aloud: one of each pair walks out. Your ' +
    'partner is a lanky boy from a minor house with a nervous laugh. He has worked it out too.',
  variants: [
    {
      text:
        'They count you off in twos at the door of a white stone hall and bar it behind each pair. In the ' +
        'gallery the Proctors have brought wine. The boy across from you is all elbows, from a house so small he ' +
        'has to explain where it is, and he laughs after everything he says. Then he looks from the barred door ' +
        'to the gallery to you, and stops laughing. Two came in. One is going out.',
    },
    {
      text:
        '"I suppose we are partners," says the boy, and laughs, because he laughs when he is frightened. He is ' +
        'tall and thin, and nobody up in the gallery has asked the name of his house twice. The hall is white ' +
        'stone, scrubbed very clean. The door has been barred, the Proctors have taken their seats, and no one ' +
        'has given you any instructions. He looks at the clean floor for a long time. He knows how many of you ' +
        'will walk out.',
    },
    {
      when: [HANGED],
      text:
        'The last time anyone stood and watched you die, it was Grays, and there was a rope. Today it is ' +
        'Proctors. They lean on the rail of a gallery in a hall of white stone, and they have barred the door on ' +
        'you and a lanky boy from a minor house, who laughs at nothing and keeps wiping his palms. One of each ' +
        'pair walks out. Nobody has said so. The boy looks at the bar on the door, and then at you, and he has ' +
        'understood it too.',
    },
    {
      when: [HURT],
      text:
        'The door is barred, the Proctors lean on the gallery rail, and the rule needs no saying: one of each ' +
        'pair walks out of this white hall. Your partner is a lanky boy from a minor house, laughing at nothing. ' +
        'You are still sore from the Carver’s table, and you are standing with your weight on one leg. He ' +
        'notices. You watch him stop laughing and begin to hope.',
    },
    {
      when: [flag('a1.married')],
      text:
        'They pair you with a lanky boy from a minor house, who talks all the way down the white stone hall and ' +
        'laughs at the end of every sentence. There is a girl, he says. They are promised. You danced at your ' +
        'own wedding in a low tunnel, and you cannot tell him so. Then the door is barred behind you both, and ' +
        'the Proctors come to the gallery rail, and he works out what it means that they only ever count the ' +
        'students in twos. One walks out.',
    },
  ],
  choices: [
    {
      label: 'Kill him cleanly, the way a Gold would',
      effects: passageDone([
        morale(-10),
        {
          k: 'roll',
          stat: 'might',
          dc: 9,
          pass: [rep('fac_bellona', 10)],
          fail: [health(-20)],
          passText:
            'It is over fast. In the gallery a scarred woman of House Bellona writes something down. You do not ' +
            'let yourself look at his face.',
          failText:
            'He is stronger than he looks and fights like a cornered thing. You walk out bleeding, and he does not ' +
            'walk out at all.',
        },
      ]),
    },
    {
      label: 'Make it quick and merciful',
      tags: ['redInstinct'],
      effects: passageDone([
        morale(-5),
        {
          k: 'roll',
          stat: 'bearing',
          dc: 10,
          pass: [],
          fail: [exposure(10)],
          passText: 'You give him a quick end and a cold face. Nobody in the gallery sees the hand that shook.',
          failText:
            'You close his eyes afterwards and murmur the words they say over the dead in the mines. A Proctor in ' +
            'the gallery leans forward to hear.',
        },
        exposure(5),
      ]),
    },
    {
      label: 'Refuse until they force it',
      effects: passageDone([
        morale(-10),
        {
          k: 'roll',
          stat: 'cunning',
          dc: 11,
          pass: [opinion('ares', 10)],
          fail: [exposure(10)],
          passText:
            'You stall until he loses his nerve and comes at you. In the gallery a lean Proctor in a wolf pelt ' +
            'laughs out loud and tells the others you were baiting him. They believe him.',
          failText:
            'You stand there too long. When it is over, the Proctors are still looking at you, not at him. ' +
            'Golds do not hesitate.',
        },
      ]),
    },
  ],
};

// ---------------------------------------------------------------------------------------------------------------
// Beat 2: First trial and sorting (the roll decides the house: Mars, Minerva, or the seed's third)

const sorted = (house: 'mars' | 'minerva' | 'drawn'): Effect => ({ k: 'sort', house });
const sortingDone = set('a2.beat2');

const SORTING_VARIANTS: TextVariant[] = [
  {
    text:
      'They wake you in the dark and leave you on a plateau of blue ice with a day’s bread and no gloves. A ' +
      'boy near you has eaten his already. On the ridge above, a dozen standards crack in the wind, a god on ' +
      'each. The student on your other side has brothers who went through this. The Proctors do not care who ' +
      'gets there first, he says. They are watching how. By tonight every one of you will belong to a house.',
  },
  {
    text:
      'Half the class is gone, and the half that is left stands on a frozen plateau not looking at each other. ' +
      'You have a day’s food each and nothing to fight with but your hands. On the ridge the standards of a ' +
      'dozen gods pull at their poles. The Proctors have come out to see who takes which, and how. They call ' +
      'it a test. It stays a test until somebody says under his breath that this is where the houses choose.',
  },
  {
    when: [{ k: 'rep', fac: 'fac_bellona', op: '>=', v: 10 }],
    text:
      'The scarred Bellona woman who watched you in the Passage has come out to watch again. She stands with ' +
      'the Proctors at the edge of a frozen plateau, wrapped in furs, while the survivors stamp their feet and ' +
      'count out a day’s food. A dozen standards flap on the ridge above, one for each god of the Institute. ' +
      'How you take one, or don’t, decides which house will have you. She has her pen ready.',
  },
  {
    when: [{ k: 'player', field: 'exposure', op: '>=', v: 15 }],
    text:
      'A Proctor walks along the line of survivors and stops in front of you a moment longer than the rest. It ' +
      'is the first thing you have been afraid of all morning, and you are standing on a frozen plateau with ' +
      'no gloves and a day’s food. Then he walks on. Above you a dozen standards flap on a ridge, one for each ' +
      'god, and how you go about taking one will decide your house. You will be watched. You are already.',
  },
];

const sorting: EventDef = {
  id: 'a2.spine.02_sorting',
  act: 2,
  kind: 'spine',
  unique: true,
  cast: { ares: optional(ARES) },
  conditions: gate('a2.beat1', 'a2.beat2', BEAT_FROM.sorting),
  title: 'The first trial',
  text:
    'The survivors are taken to a frozen plateau with nothing but their hands and a day’s food. A dozen standards ' +
    'flap on a ridge above them, one for each god of the Institute. The Proctors call it a test. Everyone knows it ' +
    'is a sorting: how you take a standard, or don’t, decides which house will have you.',
  variants: SORTING_VARIANTS,
  choices: [
    {
      label: 'Fight your way to the red standard of Mars',
      effects: [
        sortingDone,
        {
          k: 'roll',
          stat: 'might',
          dc: 10,
          pass: [sorted('mars'), rep('fac_bellona', 5)],
          fail: [sorted('drawn'), health(-10)],
          passText: 'You come down the ridge with a wolf banner in your fist and blood in your teeth. Mars wants you.',
          failText: 'You are knocked off the ridge before you reach it. Another house picks you up off the ice.',
        },
      ],
    },
    {
      label: 'Outthink the others and take the owl of Minerva',
      effects: [
        sortingDone,
        {
          k: 'roll',
          stat: 'cunning',
          dc: 10,
          pass: [sorted('minerva'), rep('fac_augustus', 5)],
          fail: [sorted('drawn'), morale(-5)],
          passText:
            'You let the strong ones wear each other out, then walk the owl standard off the ridge. Minerva laughs.',
          failText: 'You wait too long and the owl is gone. Another house takes what is left of you.',
        },
      ],
    },
    {
      label: 'Share your food with a starving boy and see who notices',
      tags: ['redInstinct'],
      effects: [sortingDone, sorted('drawn'), exposure(8), opinion('ares', 5), morale(10)],
      resultText:
        'A Gold of the Institute does not share. The boy stares at you as if you were mad. A house takes you anyway, ' +
        'one whose Proctor likes strange students.',
    },
  ],
};

// ---------------------------------------------------------------------------------------------------------------
// Beat 3: Faction forming (casts the house rival and friend once, by tag)

const marked: Effect[] = [
  set('a2.beat3'),
  { k: 'npcTag', role: 'rival', tag: 'a2-rival' },
  { k: 'npcTag', role: 'friend', tag: 'a2-friend' },
];

const factionChoices: ChoiceDef[] = [
  {
    label: 'Back {friend.firstName}',
    effects: [
      ...marked,
      opinion('friend', 15),
      opinion('rival', -20),
      story('{player.name} sided with {friend.name} against {rival.name} in the house.'),
      { k: 'remember', role: 'friend', kind: 'owed', note: 'you backed them when the house split' },
      {
        k: 'roll',
        stat: 'bearing',
        dc: 8,
        pass: [],
        fail: [{ k: 'reveal', role: 'friend' }, exposure(5)],
        failText:
          'Late at the fire, tired and warm, you call a broken spear a dead drill. {friend.firstName} looks at you a ' +
          'moment too long, then laughs it off. Not quite all the way.',
      },
    ],
    resultText: '{friend.firstName} grins and claps your shoulder. Across the fire, {rival.firstName} does not.',
  },
  {
    label: 'Back {rival.firstName}',
    effects: [
      ...marked,
      opinion('rival', 15),
      opinion('friend', -10),
      morale(-10),
      story('{player.name} took {rival.name}’s side in the house.'),
    ],
    resultText:
      '{rival.firstName} takes your oath like a toll at a gate. You are safe tonight. You do not like what you ' +
      'had to watch to stay that way.',
  },
  {
    label: 'Gather your own band',
    effects: [
      ...marked,
      {
        k: 'roll',
        stat: 'bearing',
        dc: 10,
        pass: [
          set('a2.leader'),
          opinion('rival', -25),
          rep('fac_augustus', 10),
          story('{player.name} raised a band of their own in the house, against {rival.name}.'),
        ],
        fail: [opinion('rival', -10), morale(-10)],
        passText:
          'You speak like a Gold who has never been told no, and to your surprise four of them follow. ' +
          '{rival.firstName} marks every one.',
        failText: 'They hear you out, then drift back to the warmer fires. {rival.firstName} smiles.',
      },
    ],
  },
];

const FACTIONS_BASE = { act: 2, kind: 'spine', unique: true, title: 'Two fires' } as const;
const factionGate = gate('a2.beat2', 'a2.beat3', BEAT_FROM.factions);
const factionText = (rival: string): string =>
  `By the second week the house has split around two fires. ${rival} gathers the strongest and promises them the ` +
  'castle, the slaves, the whole valley. {friend.name} gathers the rest and promises them they will not have to ' +
  'eat the weak. Both fires are watching to see where you sit.';

/** Turns in the run both versions with a rival and a friend can notice. */
const factionVariants: TextVariant[] = [
  {
    when: [HURT],
    text:
      'You come in to supper holding your side, and the whole house sees it. It has split around two fires by ' +
      'now. At {rival.name}’s, where the strongest have been promised the castle and the slaves and the valley, ' +
      'they see someone who will not last. At {friend.name}’s, where the promise is only that nobody will be ' +
      'left behind, they see someone to make room for. Both fires go quiet, and wait to find out which of them ' +
      'is right about you.',
  },
  {
    when: [SANG],
    text:
      'You keep waiting for somebody to say something about the song on the wall. Nobody does. The house has ' +
      'only one subject now, and it is the two fires: {rival.name}’s, where the strongest sit and talk about the ' +
      'castle, the slaves, the whole valley, and {friend.name}’s, for everyone who has worked out who the strong ' +
      'would eat first. You stand between them with your bowl. If anyone here heard you sing, they are waiting ' +
      'to see where you sit.',
  },
];

const factions: EventDef[] = [
  {
    ...FACTIONS_BASE,
    id: 'a2.spine.03_factions_a_titus',
    cast: { rival: TITUS_MATE, friend: FRIEND_MATE },
    conditions: factionGate,
    text:
      factionText('{rival.name}, broad as a door and with a laugh like a slap,') +
      ' When {rival.firstName} looks at you, it is the look of one miner sizing up another.',
    variants: [
      ...factionVariants,
      {
        text:
          'Two weeks in, nobody in your house shares a pot any more. {rival.name} has the big fire. He feeds the ' +
          'strong ones first, and tells them the castle is theirs, and the slaves, and after that the valley. ' +
          '{friend.name} has the small one, where the rest eat whatever there is and nobody is sent away. You ' +
          'come in from the cold with your bowl, and the talk stops at both. {rival.firstName} grins at you as ' +
          'if the two of you were in on something.',
      },
      {
        text:
          '{rival.name} took a loaf off a smaller boy this morning, and this evening half the house is eating at ' +
          'his fire. He promises them the castle, the slaves and the whole valley, and he looks like a man who ' +
          'would take them. {friend.name} has the other fire, and the ones who are tired of being afraid. Nobody ' +
          'asks you to choose. They have only left a space at each. {rival.firstName} drops onto his heels by ' +
          'the coals to warm his hands, and glances up to see if you noticed.',
      },
    ],
    // Titus is a Carved Red himself: whichever fire you sit at, he knows his own kind.
    choices: factionChoices.map((c) => ({ ...c, effects: [{ k: 'reveal', role: 'rival' }, ...c.effects] })),
  },
  {
    ...FACTIONS_BASE,
    id: 'a2.spine.03_factions_b_leader',
    cast: { rival: LEADER_MATE, friend: FRIEND_MATE },
    conditions: factionGate,
    text: factionText('{rival.name}, who has decided the house is theirs to lead,'),
    variants: [
      ...factionVariants,
      {
        text:
          'Nobody voted. {rival.name} simply began giving orders, and by the second week the strongest had begun ' +
          'taking them, with the castle and the slaves and the valley promised for later. {friend.name} gives no ' +
          'orders and has the rest: the small, the slow, everyone who can guess who will go hungry first. There ' +
          'are two fires tonight. The talk at both of them stops when you walk in.',
      },
      {
        text:
          'The house eats at two fires now. At the big one {rival.name} deals out tomorrow’s work and the ' +
          'plunder to come: the castle, the slaves, in the end the whole valley. At the other {friend.name} ' +
          'counts heads and makes the soup go round. For three nights you have eaten standing in the doorway, ' +
          'and people have begun to remark on it. Tonight somebody at each fire has moved over.',
      },
    ],
    choices: factionChoices,
  },
  {
    ...FACTIONS_BASE,
    id: 'a2.spine.03_factions_c_any',
    cast: { rival: ANY_MATE, friend: FRIEND_MATE },
    conditions: factionGate,
    text: factionText('{rival.name}'),
    choices: factionChoices,
  },
  {
    ...FACTIONS_BASE,
    id: 'a2.spine.03_factions_z_alone',
    conditions: factionGate,
    title: 'An empty hall',
    text:
      'The Institute has already eaten most of your house. The few left sleep in a hall built for fifty and ' +
      'listen to other houses singing on the hills. Nobody is left to split from.',
    choices: [
      {
        label: 'Hold what is left together',
        effects: [
          set('a2.beat3'),
          set('a2.leader'),
          morale(5),
          story('{player.name} held together what was left of their house.'),
        ],
        resultText: 'You set watches, ration the food and make them drill. It is not much of a house. It is yours.',
      },
      {
        label: 'Keep to yourself',
        effects: [set('a2.beat3'), morale(-5)],
        resultText: 'You sleep with your back to the wall. It is how you slept in the mines.',
      },
    ],
  },
];

// ---------------------------------------------------------------------------------------------------------------
// Beat 4: Betrayal (first eligible: the rival's knife, the friend who knows, a murder in another house)

const BETRAYAL_BASE = { act: 2, kind: 'spine', unique: true } as const;
const betrayalGate = gate('a2.beat3', 'a2.beat4', BEAT_FROM.betrayal);
const betrayed = set('a2.beat4');
const knifeHates: Condition = { k: 'cast', role: 'rival', field: 'opinion', op: '<=', v: -20 };

const fightInTheDark: ChoiceDef = {
  label: 'Fight in the dark',
  effects: [
    betrayed,
    {
      k: 'roll',
      stat: 'might',
      dc: 11,
      pass: [
        morale(10),
        opinion('rival', -10),
        story('{rival.name} came for {player.name} in the night and was beaten off.'),
      ],
      // Bleeding on the stone, you curse in the mines' words, and the rival hears every one.
      fail: [
        health(-30),
        { k: 'reveal', role: 'rival' },
        story('{rival.name} knifed {player.name} in the night and left them for dead.'),
      ],
      passText:
        'You wake with a blade already at your ribs, and the mines wake with you. You break the wrist that holds it ' +
        'on the stone floor. Nobody in the house will meet your eye at breakfast.',
      failText:
        'The knife goes in under your arm, and the words that come out of you are a Helldiver’s, not a Gold’s. ' +
        '{rival.firstName} stops, and smiles. You crawl to the Proctors’ door before dawn, and they patch you up ' +
        'with a shrug. The Institute does not punish trying.',
    },
  ],
};

const endTheRival: ChoiceDef = {
  label: 'Turn the knife on {rival.firstName}',
  effects: [
    betrayed,
    {
      k: 'roll',
      stat: 'might',
      dc: 13,
      pass: [
        { k: 'kill', role: 'rival', cause: 'was killed by a housemate in the night, at the Institute' },
        morale(-10),
        rep('fac_bellona', 10),
      ],
      fail: [health(-35)],
      passText: 'By morning there is one fewer fire in the house, and the others sit a little further from you.',
      failText: 'You come at {rival.firstName} and the knife comes back at you, twice. You live, barely.',
    },
  ],
};

const betrayal: EventDef[] = [
  {
    ...BETRAYAL_BASE,
    id: 'a2.spine.04_betrayal_a_knife_saved',
    cast: { rival: RIVAL, friend: FRIEND },
    conditions: [...betrayalGate, knifeHates],
    title: 'A knife in the night',
    text:
      '{rival.name} has not forgiven you. You wake to a hand over your mouth and a blade at your throat, and across ' +
      'the dark hall {friend.name} is already sitting up.',
    variants: [
      {
        text:
          'It is the smell that wakes you, lamp oil and wet wool, and then a palm comes down flat on your mouth. ' +
          '{rival.name} has come to settle things, with a blade laid along your throat. The fires are down to ' +
          'coals. Across the hall, very slowly, {friend.name} has sat up.',
      },
      {
        text:
          'You dream that the roof is coming down, and wake with the weight still on your chest. It is ' +
          '{rival.name}, one hand sealing your mouth, the edge of a knife under your jaw. Everyone else in the ' +
          'hall is asleep, or pretending to be. Only {friend.name} is not pretending: a shape upright in the ' +
          'dark, feeling about for a boot.',
      },
      {
        when: [flag('a2.leader')],
        text:
          'You raised a band of your own under {rival.name}’s nose, and tonight comes the answer: a hand over ' +
          'your mouth, a blade at your throat, a voice telling you softly that a house has room for one. Your ' +
          'people sleep on around you. You never set a watch inside the hall. But on the far side of it ' +
          '{friend.name} is sitting up, and is quite awake.',
      },
    ],
    choices: [
      fightInTheDark,
      {
        label: 'Shout for {friend.firstName}',
        effects: [
          betrayed,
          health(-10),
          opinion('friend', 15),
          opinion('rival', -15),
          story('{friend.name} saved {player.name} from {rival.name}’s knife in the night.'),
        ],
        resultText:
          '{friend.firstName} hits {rival.firstName} like a falling beam. You get a cut across the jaw and a friend ' +
          'for life, which in the Institute might be the same length of time.',
      },
      endTheRival,
    ],
  },
  {
    ...BETRAYAL_BASE,
    id: 'a2.spine.04_betrayal_b_knife',
    cast: { rival: RIVAL },
    conditions: [...betrayalGate, knifeHates],
    title: 'A knife in the night',
    text:
      '{rival.name} has not forgiven you. You wake to a hand over your mouth and a blade at your throat. Nobody ' +
      'in the hall stirs. Nobody is going to.',
    choices: [fightInTheDark, endTheRival],
  },
  {
    ...BETRAYAL_BASE,
    id: 'a2.spine.04_betrayal_c_friend_knows',
    cast: { friend: FRIEND },
    conditions: [...betrayalGate, { k: 'cast', role: 'friend', field: 'knowsSecret', op: '==', v: true }],
    title: 'What the friend saw',
    text:
      '{friend.name} finds you alone at the river. "I’ve been thinking about the night at the fire," comes the ' +
      'quiet voice. "The words you use. The way you look at the servants. Tell me I’m wrong about you."',
    choices: [
      {
        label: 'Tell the truth and ask for silence',
        effects: [
          betrayed,
          {
            k: 'roll',
            stat: 'bearing',
            dc: 10,
            pass: [opinion('friend', 40)],
            fail: [opinion('friend', -20), exposure(10)],
            passText:
              '{friend.firstName} listens to all of it and says nothing for a long time. Then: "I don’t care what ' +
              'you were. I know what you are." The secret is safe with them.',
            failText:
              '{friend.firstName} backs away from you as if you were a snake. They say nothing to anyone. Not yet.',
          },
        ],
      },
      {
        label: 'Protect them: take their watch, their risks, their blame',
        effects: [
          betrayed,
          opinion('friend', 25),
          health(-10),
          { k: 'remember', role: 'friend', kind: 'owed', note: 'you took their watch, their risks and their blame' },
        ],
        resultText:
          'You make yourself their shield for a month, and it costs you. {friend.firstName} never asks again.',
      },
      {
        label: 'Silence them for good',
        effects: [
          betrayed,
          { k: 'kill', role: 'friend', cause: 'drowned in the river at the Institute' },
          exposure(-10),
          morale(-25),
          story('{friend.name} drowned at the Institute. {player.name} found the body.'),
        ],
        resultText:
          'The river is cold and fast. You tell the house you found the body. You tell yourself the Golds made ' +
          'you do it. Only one of those is true.',
      },
    ],
  },
];

// The murder: another house's student is found dead, and the newcomer is the easy suspect. `lead` comes first in every
// choice (the killing, when the victim is cast); `named` is whether there is a rival to blame.
const murderChoices = (lead: Effect[], named: boolean): ChoiceDef[] => [
  {
    label: 'Turn the suspicion onto someone else',
    effects: [
      ...lead,
      betrayed,
      {
        k: 'roll',
        stat: 'cunning',
        dc: 11,
        pass: [exposure(-5), ...(named ? [opinion('rival', -15)] : [])],
        fail: [exposure(10), morale(-5)],
        passText: named
          ? 'A torn sleeve here, a whispered word there, and by the next day the other houses are looking at ' +
            '{rival.name} instead.'
          : 'A torn sleeve here, a whispered word there, and by the next day the other houses are looking elsewhere.',
        failText: 'Your story has a hole in it, and the Proctors are very good at finding holes.',
      },
    ],
  },
  {
    label: 'Stand cold and say nothing',
    effects: [
      ...lead,
      betrayed,
      {
        k: 'roll',
        stat: 'bearing',
        dc: 10,
        pass: [morale(5)],
        fail: [exposure(10)],
        passText: 'You stare through every accuser as if they were furniture. It is the most Gold thing you have done.',
        failText: 'You answer too quickly and too humbly. Golds do not explain themselves.',
      },
    ],
  },
  {
    label: 'Grieve the dead openly',
    tags: ['redInstinct'],
    effects: [...lead, betrayed, exposure(10), morale(5)],
    resultText:
      'You sit with the body until dawn because someone should. The other houses find that stranger than any knife.',
  },
];

const murderText = (victim: string): string =>
  `${victim} is found at dawn in the gorge below your camp with a broken neck. It was no fall. Every house knows ` +
  'yours is new and hungry, and the newest face in it is yours.';

const murderVariants = (victim: string): TextVariant[] => [
  {
    text:
      `The crows find the body before anyone else does, at the bottom of the gorge below your camp: ${victim}, ` +
      'with a broken neck and not another mark. Nobody falls that neatly. By noon every house has sent someone ' +
      'to look. They look at the gorge, and at your hungry camp, and then at you, whom none of them had heard of ' +
      'before this year.',
  },
  {
    text:
      `Your own sentries carry the body up out of the gorge on a cloak. It is ${victim}, neck broken, cold since ` +
      'before midnight. A fall would have broken more than that. Watchers from the other houses are already ' +
      'lined up along the far edge, and they have made up their minds about yours. It is new, it is hungry, and ' +
      'you are the one in it nobody can vouch for.',
  },
  {
    when: [SUSPECTED],
    text:
      `There was talk about you before this. Now there is a body to go with it: ${victim}, found at dawn in the ` +
      'gorge below your camp with a broken neck, and no fall did that. The other houses do not have to look far ' +
      'for a story. They have been telling one about you for weeks, the newest face in a new and hungry house, ' +
      'and all it lacked was an ending.',
  },
];

const murdered: Effect[] = [
  { k: 'kill', role: 'victim', cause: 'was found dead in a gorge at the Institute' },
  story('{victim.name} was murdered at the Institute, and {player.name} was suspected.', 'world'),
];

const murder: EventDef[] = [
  {
    ...BETRAYAL_BASE,
    id: 'a2.spine.04_betrayal_d_murder',
    cast: { victim: OUTSIDER, rival: RIVAL },
    conditions: betrayalGate,
    title: 'A body in the gorge',
    text: murderText('{victim.name} of another house'),
    variants: murderVariants('{victim.name} of another house'),
    choices: murderChoices(murdered, true),
  },
  {
    ...BETRAYAL_BASE,
    id: 'a2.spine.04_betrayal_e_murder_no_rival',
    cast: { victim: OUTSIDER },
    conditions: betrayalGate,
    title: 'A body in the gorge',
    text: murderText('{victim.name} of another house'),
    variants: murderVariants('{victim.name} of another house'),
    choices: murderChoices(murdered, false),
  },
  {
    ...BETRAYAL_BASE,
    id: 'a2.spine.04_betrayal_z_murder',
    conditions: betrayalGate,
    title: 'A body in the gorge',
    text: murderText('A student of another house'),
    variants: murderVariants('a student of another house'),
    choices: murderChoices([], false),
  },
];

// ---------------------------------------------------------------------------------------------------------------
// Beat 5: Siege (the war game turns real; who you spare or break moves the great houses)

const besieged = set('a2.beat5');
/** What the great houses watching from Olympus think of how you take the castle. */
const SIEGE_REP = 15;

const siegeChoices = (enemy: boolean): ChoiceDef[] => [
  {
    label: 'Storm the gate at the head of the house',
    effects: [
      besieged,
      {
        k: 'roll',
        stat: 'might',
        dc: 11,
        pass: [
          rep('fac_bellona', SIEGE_REP),
          rep('fac_sovereign', 5),
          { k: 'kill', role: 'fallen', cause: 'fell on the walls in a siege at the Institute' },
          ...(enemy ? [opinion('enemy', -20)] : []),
        ],
        fail: [health(-25)],
        passText:
          'The gate goes down and you go through it first. Not everyone on the walls gets up again. The great ' +
          'houses watching from Olympus will talk about this assault for years.',
        failText: 'A stone from the wall takes you off the ladder. They carry you back to camp, and the siege goes on.',
      },
    ],
  },
  {
    label: 'Break in by night and take the castle without a death',
    effects: [
      besieged,
      {
        k: 'roll',
        stat: 'cunning',
        dc: 11,
        pass: [
          rep('fac_augustus', SIEGE_REP),
          rep('fac_telemanus', SIEGE_REP),
          ...(enemy
            ? [
                opinion('enemy', 15),
                {
                  k: 'remember',
                  role: 'enemy',
                  kind: 'spared',
                  note: 'you took their castle by night without a death',
                } satisfies Effect,
              ]
            : []),
        ],
        fail: [health(-15), morale(-5)],
        passText:
          'You go up the drain while their sentries watch the gate, and the castle falls before anyone can bleed for ' +
          'it. On Olympus, somebody laughs and says it was done with style.',
        failText: 'A sentry is awake. You come back down the drain faster than you went up it.',
      },
    ],
  },
  {
    label: 'Starve them out and sell the surrender',
    effects: [besieged, rep('fac_julii', SIEGE_REP), morale(-5), ...(enemy ? [opinion('enemy', -10)] : [])],
    resultText:
      'You sit outside their walls for weeks and let hunger do the work. When they come out, you sell them back ' +
      'their own banners. Somebody on Olympus admires the bargain.',
  },
  {
    label: 'Lead the slaves you took over the walls first',
    requires: [flag('a2.leader')],
    tags: ['redInstinct'],
    effects: [besieged, exposure(8), morale(10), rep('fac_sons', 5)],
    resultText:
      'You promise the captured servants of the house their freedom if they open the postern, and you keep the ' +
      'promise. No Gold would. Several notice.',
  },
];

const siege: EventDef[] = [
  {
    id: 'a2.spine.05_siege_a_leader',
    act: 2,
    kind: 'spine',
    unique: true,
    cast: { enemy: OTHER_LEADER, fallen: optional(OUTSIDER) },
    conditions: gate('a2.beat4', 'a2.beat5', BEAT_FROM.siege),
    title: 'The siege',
    text:
      'Olympus turns the sky over the valley to snow, and the war game stops being a game. {enemy.name} holds a castle on the high ridge with ' +
      'food for a winter and a house that would die for them. Your house has nothing but the cold and the order ' +
      'to take it.',
    variants: [
      {
        text:
          'The Proctors have sent the snow, and the hunger came with it. On the high ridge {enemy.name} has a castle with ' +
          'smoke coming out of every chimney and a granary full to the beams, and when the wind is wrong you can ' +
          'smell the bread. The Proctors want it taken. Nobody up there will hand it over. They would sooner die ' +
          'on that wall than have to tell {enemy.firstName} they lost it.',
      },
      {
        text:
          'By the time the pass closes, people have stopped calling it a game. {enemy.name} got a winter’s food ' +
          'up to the castle on the high ridge before the snow came down, and has a house that sings on the walls ' +
          'at night. Yours sleeps in heaps for the warmth. This morning the order came from Olympus, and it was ' +
          'five words long: take it before the thaw.',
      },
      {
        when: [IN_MARS],
        text:
          'Somebody has tied the wolf banner of Mars to a dead pine, to give the house something to look at ' +
          'besides the ridge. Up there {enemy.name} has walls, a winter’s food, and people who would die for the ' +
          'place. Down here there are snares with nothing in them. Olympus has sent snow, the game has stopped ' +
          'being one, and the order is to take the castle.',
      },
      {
        when: [IN_MARS],
        text:
          'Nobody was going to give Mars a quiet year. Olympus sends down the snow, the deer go, and the order ' +
          'arrives from Olympus while your house is boiling its belts: {enemy.name}’s castle, the one on the ' +
          'high ridge, with the full granary and the garrison that will not run. Take it. The wolf on your ' +
          'banner has looked hungry since the first trial. Now the rest of you match.',
      },
      {
        when: [flag('a2.leader')],
        text:
          'They look at you when the bread runs out. That is what it means to have people. Olympus has sent ' +
          'the snow, {enemy.name} holds the castle on the high ridge with a winter’s food and a house that would ' +
          'die for it, and the order is to take it. Round the fire everyone has an opinion about walls. At the ' +
          'edge of the light the slaves you took are listening too. Then the talk runs out, and they all turn ' +
          'and wait for yours.',
      },
      {
        when: [HURT],
        text:
          'You are in no state for a winter. The cold has found every place you were ever hurt, and you have ' +
          'stopped sitting down where people can see you get up again. The snow is Olympus’s idea. {enemy.name} is on the ' +
          'high ridge, in a castle with food to last and a house that would die for it, and the order has come ' +
          'to take the place. Your house counts who is fit to climb. It counts you, and you let it.',
      },
    ],
    choices: [...siegeChoices(true)],
  },
  {
    id: 'a2.spine.05_siege_z_leaderless',
    act: 2,
    kind: 'spine',
    unique: true,
    cast: { fallen: optional(OUTSIDER) },
    conditions: gate('a2.beat4', 'a2.beat5', BEAT_FROM.siege),
    title: 'The siege',
    text:
      'Olympus turns the sky over the valley to snow, and the war game stops being a game. A leaderless house holds a castle on the high ridge ' +
      'with food for a winter. Your house has nothing but the cold and the order to take it.',
    choices: siegeChoices(false),
  },
];

// ---------------------------------------------------------------------------------------------------------------
// Beat 6: Unmasking threat (someone has proof), and the confrontation exposure 100 brings

const unmasked = set('a2.beat6');
const UNMASK_BASE = { act: 2, kind: 'spine', unique: true, title: 'The proof' } as const;
const unmaskGate = gate('a2.beat5', 'a2.beat6', BEAT_FROM.unmasking);

const unmaskChoices: ChoiceDef[] = [
  {
    label: 'Bluff: laugh in their face',
    effects: [
      unmasked,
      {
        k: 'roll',
        stat: 'bearing',
        dc: 11,
        pass: [exposure(-10), opinion('watcher', 5)],
        fail: [exposure(15), opinion('watcher', -10)],
        passText:
          'You laugh the way the Golds laugh at the lowColors, from very high up. {watcher.firstName} is suddenly ' +
          'unsure, and an unsure Gold says nothing.',
        failText: 'The laugh comes out wrong. {watcher.firstName} smiles, and you know the story will travel.',
      },
    ],
  },
  {
    label: 'Turn it onto someone else',
    effects: [
      unmasked,
      {
        k: 'roll',
        stat: 'cunning',
        dc: 11,
        pass: [exposure(-10)],
        fail: [exposure(10)],
        passText:
          'By supper the story is about a different student entirely, and {watcher.firstName} looks a fool for ' +
          'telling it.',
        failText: 'Nobody believes the other story. They are all still looking at you.',
      },
    ],
  },
  {
    label: 'End it, quietly and for good',
    effects: [
      unmasked,
      {
        k: 'roll',
        stat: 'might',
        dc: 13,
        pass: [
          { k: 'kill', role: 'watcher', cause: 'disappeared from the Institute and was found in the river' },
          exposure(-5),
          morale(-15),
        ],
        fail: [health(-30), exposure(20)],
        passText: 'The proof goes into the river with its owner. You wash your hands a long time afterwards.',
        failText:
          '{watcher.firstName} is ready for you. You get away with your life and a wound, and now they are certain.',
      },
    ],
  },
];

const PROOF = 'a word of mining slang you said in your sleep, and the pale line of a Carver’s scar under your hair';

const unmasking: EventDef[] = [
  {
    ...UNMASK_BASE,
    id: 'a2.spine.06_unmasking_a_titus',
    cast: { watcher: { tags: ['a2-rival', 'carved'] } },
    conditions: unmaskGate,
    text:
      `{watcher.name} corners you behind the stables. He has seen ${PROOF}. Then he pulls back his own hair and ` +
      'shows you the same pale line. "I know what you are," he says, "because I know what I am. The question is ' +
      'what you are worth to me."',
    variants: [
      {
        text:
          '{watcher.name} is leaning on the wall behind the stables when you come round it, and he does not ' +
          `move. He goes through what he has seen like a man checking a load: ${PROOF}. You are measuring the ` +
          'distance to his throat when he bends his head and parts his own hair. The same pale line. The same ' +
          'work. "So that makes two of us," he says. "What is the other one worth to me? Think before you ' +
          'answer."',
      },
      {
        when: [feels('watcher', '>=', 50)],
        text:
          '{watcher.name} has been easy with you lately, and it was a mistake to get used to it. Behind the ' +
          'stables he takes you by the back of the neck, almost kindly, and tells you what he has seen: ' +
          `${PROOF}. Then he pulls back his own hair, so that you can look at the same line. "I like you," he ` +
          'says. "I know what we are. I would still like to know what you are worth to me."',
      },
      {
        when: [feels('watcher', '<=', -25)],
        text:
          '{watcher.name} has never hidden that he hates you, so it is the smile that worries you. He has you ' +
          `between the stable wall and the midden before you hear him. He has seen ${PROOF}. He pulls back his ` +
          'own hair to show you the same mark, and he is still smiling. "One of us is going to be useful to the ' +
          'other," he says. "I know what I am worth. Tell me about you."',
      },
    ],
    choices: [
      {
        label: 'Make the sign of Ares',
        effects: [
          unmasked,
          { k: 'reveal', role: 'watcher' },
          {
            k: 'roll',
            stat: 'cunning',
            dc: 10,
            pass: [opinion('watcher', 70), exposure(-10)],
            fail: [opinion('watcher', 20), exposure(10)],
            passText:
              '{watcher.firstName} stares at your hand a long time, then laughs and makes it back. Two Reds among ' +
              'the Golds, and one of them a monster. You will have to live with that.',
            failText:
              '{watcher.firstName} knows the sign, and despises it. "The Sons made us both," he says. "They didn’t ' +
              'make us friends." He keeps your secret for now, the way a man keeps a knife.',
          },
        ],
      },
      ...unmaskChoices.slice(0, 1),
      ...unmaskChoices.slice(2),
    ],
  },
  {
    ...UNMASK_BASE,
    id: 'a2.spine.06_unmasking_b_rival',
    cast: { watcher: RIVAL },
    conditions: unmaskGate,
    text:
      `{watcher.name} has been watching you since the first fire. Now {watcher.firstName} has proof: ${PROOF}. ` +
      '"I could take this to the Proctors," comes the soft voice. "Or I could keep it. Make me an offer."',
    variants: [
      {
        text:
          '{watcher.name} waits until the others have gone up to the wall, then sits down across from you as if ' +
          `for a game of chess. Two pieces go on the board, very quietly: ${PROOF}. "You must have wondered who ` +
          'was awake," says {watcher.firstName}. "The Proctors would pay well for this. I thought I would ask ' +
          'first what you pay."',
      },
      {
        when: [feels('watcher', '>=', 15)],
        text:
          'You had begun to think of {watcher.name} as safe. "I wish I had not seen it," says ' +
          `{watcher.firstName}, and sounds as if that might be true. Then you are told what: ${PROOF}. "I ought ` +
          'to take it to the Proctors. I would rather not. So make it worth my while, and we can both go on as ' +
          'we were."',
      },
      {
        when: [feels('watcher', '<=', -25)],
        text:
          '{watcher.name} has waited all year for this and does not mean to hurry it. First the door is shut. ' +
          `Then the lamp is turned up. Then you hear what {watcher.firstName} has: ${PROOF}. "The Proctors would ` +
          'have you off the mountain by nightfall," comes the soft voice. "I would enjoy that. So you will have ' +
          'to offer me something I would enjoy more."',
      },
      {
        when: [SANG],
        text:
          'It was the song that did it, {watcher.name} tells you. There was talk of someone singing on the wall, ' +
          'an ugly little tune from nowhere, and after that {watcher.firstName} took to sleeping lightly and ' +
          `looking closely. Now there is more than a tune: ${PROOF}. "I could go to the Proctors," says ` +
          '{watcher.firstName}. "I have not made up my mind. Help me make it up."',
      },
    ],
    choices: unmaskChoices,
  },
  {
    ...UNMASK_BASE,
    id: 'a2.spine.06_unmasking_c_proctor',
    cast: { watcher: PROCTOR },
    conditions: unmaskGate,
    text:
      `{watcher.name}, Proctor of your house, calls you up to Olympus alone. The Proctor knows of ${PROOF}. "A ` +
      'curious student," says {watcher.firstName}. "Explain yourself, and make it a good story."',
    choices: unmaskChoices,
  },
  {
    ...UNMASK_BASE,
    id: 'a2.spine.06_unmasking_d_housemate',
    cast: { watcher: ANY_MATE },
    conditions: unmaskGate,
    text:
      `{watcher.name} of your own house has been watching you, and has proof: ${PROOF}. "Funny thing," says ` +
      '{watcher.firstName}. "You don’t sleep like a Gold."',
    choices: unmaskChoices,
  },
  {
    ...UNMASK_BASE,
    id: 'a2.spine.06_unmasking_z_rumour',
    conditions: unmaskGate,
    text:
      'There is a rumour in the other houses, and it has your shape: a Gold who talks in their sleep like a miner, ' +
      'with a Carver’s scar under the hair. Nobody has said your name aloud yet.',
    choices: [
      {
        label: 'Feed it a better rumour',
        effects: [
          unmasked,
          {
            k: 'roll',
            stat: 'cunning',
            dc: 10,
            pass: [exposure(-10)],
            fail: [exposure(10)],
            passText: 'By the end of the week the rumour is about a Proctor’s bastard, and nobody remembers the miner.',
            failText: 'Your rumour dies. Theirs does not.',
          },
        ],
      },
      {
        label: 'Let it burn out',
        effects: [
          unmasked,
          {
            k: 'roll',
            stat: 'bearing',
            dc: 9,
            pass: [],
            fail: [exposure(10)],
            passText: 'You give it nothing to feed on, and it starves.',
            failText: 'It does not burn out. Rumours at the Institute never do.',
          },
        ],
      },
    ],
  },
];

/** Exposure at the top, as the last chance before the end: passing leaves it at CONFRONT_RESET. */
const confrontReset = exposure(CONFRONT_RESET - CONFRONT_EXPOSURE);
const exposedEnd = (text: string): Effect => ({ k: 'end', status: 'exposed', text });

const confrontation: EventDef = {
  id: 'a2.spine.06_confrontation',
  act: 2,
  kind: 'spine',
  trigger: 'confrontation',
  cast: { ares: optional(ARES) },
  title: 'The accusation',
  text:
    'The Proctors summon you to Olympus in front of the whole class. Someone has told them everything: the slang, ' +
    'the scars, the mercy, the songs. They do not ask whether it is true. They ask you to explain why it is not.',
  variants: [
    {
      text:
        'They stand you in the middle of the floor on Olympus, with the whole class on the benches and the ' +
        'Proctors in a half ring above. A Proctor you do not know reads from a page: words you used, scars ' +
        'somebody saw, a kindness, a tune. It takes him a long time. Then he turns the page over to show that ' +
        'the other side is blank. "This side is yours," he says. "Tell us how none of it is so."',
    },
    {
      when: [flag('a2.ares_saved')],
      text:
        'Olympus again, and the whole class on the benches again. The last charge died of laughter. This one has ' +
        'been written down, the slang and the scars and the mercy and the songs, with a clerk to take your ' +
        'answer, and none of the Proctors is smiling. They do not ask whether it is true. They ask you to ' +
        'explain why it is not, and to take your time.',
    },
    {
      when: [SANG, notFlag('a2.ares_saved')],
      text:
        'They begin with the song. Somebody heard you on the wall that night and remembered enough of it to say ' +
        'the words aloud, and hearing them on Olympus, in front of the whole class, in that accent, is worse ' +
        'than you would have guessed. After that the rest comes easily: the slang, the scars, the mercy. The ' +
        'Proctors do not ask whether it is true. They ask you to explain why it is not.',
    },
    {
      when: [flag('a2.beat6'), notFlag('a2.ares_saved')],
      text:
        'You had let yourself think the worst of it was over. The summons comes at breakfast, in front of ' +
        'everyone, and everyone is told to come along. On Olympus the Proctors have the whole of it: the slang, ' +
        'the scars, the mercy, the songs. Somebody has been thorough. "We are not asking whether this is true," ' +
        'one of them says. "We are asking you why it is not."',
    },
    {
      when: [{ k: 'world', field: 'lieRevealed', v: true }, notFlag('a2.ares_saved')],
      text:
        'Since the Sons’ broadcast the Golds have been looking for Reds in every corner, and somebody has told ' +
        'the Proctors to look at you. They do it on Olympus, with the whole class watching. The slang is read ' +
        'out, and the scars, and the mercy, and the songs. A year ago they might have laughed. Now they ask you ' +
        'to explain why it is not true, and they lean forward to hear how you say it.',
    },
  ],
  choices: [
    {
      label: 'Play the offended heir',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 12,
          pass: [
            confrontReset,
            story('{player.name} was accused before the Proctors on Olympus, and shamed the accusers into silence.'),
          ],
          fail: [
            exposedEnd(
              'Your voice breaks on a mine word you have not used in a year. The Proctors look at each other. The ' +
                'Society kills you quietly, the way it kills every Red who reached too high.',
            ),
          ],
          passText:
            'You are so insulted, so coldly and completely, that by the end the Proctors are apologising. It was ' +
            'the best lie you have ever told.',
        },
      ],
    },
    {
      label: 'Turn the accusation on the accuser',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 12,
          pass: [
            confrontReset,
            story('{player.name} was accused before the Proctors on Olympus, and turned the charge on the accuser.'),
          ],
          fail: [
            exposedEnd(
              'They have more proof than you guessed. The Golds take back the face they never gave you, and nobody ' +
                'at home ever learns what happened to you.',
            ),
          ],
          passText:
            'Who stood to gain, you ask, and who had the most to hide? By nightfall the Proctors are questioning ' +
            'someone else.',
        },
      ],
    },
    {
      label: 'Look to the Proctor in the wolf pelt',
      // "Once," he says, and means it: a second accusation is the player's own to face.
      requires: [{ k: 'cast', role: 'ares', field: 'alive', op: '==', v: true }, notFlag('a2.ares_saved')],
      effects: [
        confrontReset,
        set('a2.ares_saved'),
        opinion('ares', -10),
        morale(-10),
        story('{player.name} was accused on Olympus, and a Proctor laughed the charge away.'),
      ],
      resultText:
        'He laughs until the others laugh with him, then calls the whole thing a Proctors’ joke on a gullible ' +
        'class. Afterwards he does not laugh. "Once," he tells you. "I can do that once."',
    },
  ],
};

// ---------------------------------------------------------------------------------------------------------------
// Beat 7: Placement (the great houses' offers; refusing them all, the Sons pull you out)

interface Patron {
  fac: FacId;
  name: string;
  label: string;
  /** What the player reads on accepting; Act 3 begins (docs/ACT3_STORY.md). */
  end: string;
}

const PATRONS: readonly Patron[] = [
  {
    fac: 'fac_augustus',
    name: 'House Augustus',
    label: 'Accept the ArchGovernor’s offer: House Augustus',
    end:
      'You leave the Institute a Peerless Scarred, placed with House Augustus, the lords of Mars. You will stand ' +
      'beside the ArchGovernor himself. Somewhere under the gold, a Red of Lykos is taking notes.',
  },
  {
    fac: 'fac_bellona',
    name: 'House Bellona',
    label: 'Accept the war-house: House Bellona',
    end:
      'You leave the Institute a Peerless Scarred, placed with House Bellona, the oldest war-house of Mars. They ' +
      'will teach you their wars. You will learn them for the Sons.',
  },
  {
    fac: 'fac_telemanus',
    name: 'House Telemanus',
    label: 'Accept the loyal house: House Telemanus',
    end:
      'You leave the Institute a Peerless Scarred, placed with House Telemanus, who keep faith with their own. It ' +
      'will be hard to lie to people who keep faith. You will have to.',
  },
  {
    fac: 'fac_julii',
    name: 'House Julii',
    label: 'Accept the merchant house: House Julii',
    end:
      'You leave the Institute a Peerless Scarred, placed with House Julii, whose money moves fleets. Money is a ' +
      'kind of power the mines never taught you. You mean to learn it.',
  },
];

const offers = (p: Patron): Condition[] => [
  { k: 'rep', fac: p.fac, op: '>=', v: PLACEMENT_REP },
  { k: 'faction', fac: p.fac, field: 'alive', op: '==', v: true },
];

const accept = (p: Patron): ChoiceDef => ({
  label: p.label,
  requires: offers(p),
  effects: [
    set('a2.placed', p.fac),
    rep(p.fac, 10),
    story(`{player.name} left the Institute a Peerless Scarred, placed with ${p.name}.`, 'world'),
    { k: 'setAct', act: 3 },
  ],
  resultText: p.end,
});

const refuseAll: ChoiceDef = {
  label: 'Refuse them all',
  effects: [
    set('a2.placed', 'sons'),
    rep('fac_sons', 10),
    story('{player.name} left the Institute unplaced, and vanished from the Society’s records.', 'world'),
    { k: 'setAct', act: 3 },
  ],
  resultText:
    'You will wear no house’s colours, to the Proctors’ open astonishment. That night the Sons pull you out through ' +
    'the kitchens. A Peerless Scarred with no patron is worth more to Ares than they know: a Gold nobody owns.',
};

const anyOffer: Condition = { k: 'any', of: PATRONS.map((p): Condition => ({ k: 'all', of: offers(p) })) };
const placementGate = gate('a2.beat6', 'a2.placed', BEAT_FROM.placement);
const [AUGUSTUS, BELLONA, TELEMANUS, JULII] = PATRONS as [Patron, Patron, Patron, Patron];

const placement: EventDef[] = [
  {
    id: 'a2.spine.07_placement_a_offers',
    act: 2,
    kind: 'spine',
    unique: true,
    conditions: [...placementGate, anyOffer],
    title: 'Placement',
    text:
      'The year is over. The survivors of the 542nd stand scarred and clean on Olympus while the great houses ' +
      'look them over like horses at a fair. The lords who have heard of you come forward one by one.',
    variants: [
      {
        text:
          'The year is over, and what is left of the 542nd waits in rows on Olympus, scrubbed and scarred. The ' +
          'lords of the great houses walk along the rows with their hands behind their backs. They stop where ' +
          'they know a face, to laugh and shake hands. Then, to your surprise, they stop at yours. They have ' +
          'heard of you. They have brought terms.',
      },
      {
        when: [flag('a2.offers')],
        text:
          'You walk back along the line to where you began. The great houses have seen what they came to see, ' +
          'and the lords at this end are looking at other survivors now. One of them glances round when your ' +
          'shadow falls across him. Whatever was on offer here is still on offer. It will not be for much longer.',
      },
      {
        when: [flag('a2.leader'), notFlag('a2.offers')],
        text:
          'The year is over, and the lords of the great houses go along the rows on Olympus, turning the ' +
          'survivors of the 542nd this way and that. You held people together this winter, people who had no ' +
          'reason to follow you, and it seems that is a thing lords can smell. They do not ask who your father ' +
          'is. They ask how many of yours came through alive. Then, one by one, they come forward and name what ' +
          'they would give you.',
      },
      {
        when: [DOWNCAST, notFlag('a2.offers')],
        text:
          'You count the rows on Olympus and get a smaller number than you expected, so you count again. This is ' +
          'the 542nd: scarred, washed, stood up straight. The great houses go up and down in front of you, ' +
          'looking for bargains. A lord stops and says your name, and then another does, and you have to ' +
          'remember to look pleased. The year is over. You wait to feel something about it.',
      },
    ],
    choices: [
      accept(AUGUSTUS),
      accept(BELLONA),
      {
        label: 'Hear the other houses',
        effects: [set('a2.offers'), { k: 'chain', event: 'a2.spine.07_placement_b_more' }],
      },
      refuseAll,
    ],
  },
  {
    id: 'a2.spine.07_placement_b_more',
    act: 2,
    kind: 'spine',
    unique: true,
    conditions: [flag('a2.offers'), notFlag('a2.placed')],
    title: 'Placement',
    text: 'Further along the line, other lords are waiting their turn, and they have heard of you too.',
    variants: [
      {
        text:
          'The lords who do not push to the front have been waiting further down the line. One of them says your ' +
          'name before you can give it. They have heard of you here too.',
      },
    ],
    choices: [
      accept(TELEMANUS),
      accept(JULII),
      {
        label: 'Go back to the first offers',
        effects: [{ k: 'chain', event: 'a2.spine.07_placement_a_offers' }],
      },
      refuseAll,
    ],
  },
  {
    id: 'a2.spine.07_placement_z_unsought',
    act: 2,
    kind: 'spine',
    unique: true,
    conditions: [...placementGate, { k: 'not', c: anyOffer }],
    title: 'Placement',
    text:
      'The year is over. The survivors of the 542nd stand scarred and clean on Olympus while the great houses ' +
      'look them over. None of them stops in front of you. You lived through the Institute without a name worth ' +
      'buying.',
    variants: [
      {
        text:
          'The lords of the great houses take their time. They stop for the heirs and the old names, they laugh, ' +
          'they clap shoulders, and a year’s worth of children is bought and sold before the wine is warm. None ' +
          'of them stops for you. One reads the scar on your cheek, looks for a name to go with it, and moves ' +
          'on. You survived the Institute. So did everyone else in the row.',
      },
      {
        when: [flag('a2.ares_saved')],
        text:
          'The year is over, and the great houses have come to Olympus to look over the survivors. When they ' +
          'reach you there is a pause, and someone murmurs in a lord’s ear. The charge against you was laughed ' +
          'out of this hall. It seems they remember the laugh, and also that there was a charge. The lord nods ' +
          'to you, quite politely, and walks on to the next in line. So do the rest.',
      },
    ],
    choices: [
      {
        label: 'Take the Sovereign’s fleet, which takes anyone Scarred',
        effects: [
          set('a2.placed', 'fleet'),
          rep('fac_sovereign', 10),
          story('{player.name} left the Institute a Peerless Scarred, placed in the Sovereign’s fleet.', 'world'),
          { k: 'setAct', act: 3 },
        ],
        resultText:
          'No great house wants you, so the Society’s fleet takes you, as it takes every Peerless Scarred ' +
          'nobody bought. A lieutenant’s rank, a ship, and the ear of nobody. It is a beginning, and a hidden one.',
      },
      refuseAll,
    ],
  },
];

/** Darrow's own first trial (darrow/later.ts) keeps this one's title, text and variants. */
export const SORTING_SCENE = { title: sorting.title, text: sorting.text, variants: SORTING_VARIANTS };

export const act2Spine: readonly EventDef[] = [
  ...arrival,
  passage,
  sorting,
  ...factions,
  ...betrayal,
  ...murder,
  ...siege,
  ...unmasking,
  confrontation,
  ...placement,
];
