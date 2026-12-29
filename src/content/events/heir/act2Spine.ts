import { CONFRONT_EXPOSURE, CONFRONT_RESET, FAMILY_ANSWERED_FLAG, FAMILY_SPARED_FLAG } from '../../../sim/constants';
import type { CastRole, ChoiceDef, Condition, Effect, EventDef, TextVariant } from '../../../sim/events/dsl';
import type { FacId } from '../../../sim/types';
import { flag, health, morale, notFlag, optional, set } from '../act1/spine';
import { BEAT_FROM, PLACEMENT_REP } from '../act2/spine';
import { HEIR_CONFRONT_RESET } from './act1Spine';
import {
  FOUND_DID_FLAG,
  FOUND_FLAG,
  GUILTY,
  PARENT,
  alive,
  chain,
  debt,
  exposure,
  flagIs,
  not,
  opinion,
  owesAtLeast,
  personal,
  remember,
  rep,
  reveal,
  treason,
  withSons,
} from './shared';

// The heir's Act 2, the Institute (docs/GOLD_STORY.md, ticket G.4): Arrival and the Passage → the first trial → two
// fires → betrayal → the siege → finding out → Placement, in the same seasons as the Red's act (BEAT_FROM), so the
// shared pool runs beside it as it does for them. As in Act 1, the letters within a beat are the order of preference,
// and the last one needs nobody.
//
// Flags, for Acts 3 and 4 to read:
// - a2.arrived, a2.beat1..a2.beat6, a2.leader, a2.ares_saved, a2.offers, a2.placed: as the Red's act sets them
//   (a2.placed is a house's id, 'fleet', or 'sons' for an heir who is with them)
// - h2.found: 'titus' | 'none' here ('darrow' is darrow.ts's); h2.found_did: 'kept' | 'used' | 'given'
// - h2.passage: 'quick' | 'waited' | 'refused' (how you came out of the white room); h2.friend: it was the friend from
//   the birthday party
// - h2.kept: 'crest' | 'strip' | 'pencil' | 'nothing' (the one thing you took in from home)
// - h2.accused: the confrontation has come once; h1.parent_took: and your parent answered for it
// Tags: a2-rival, a2-friend.
//
// Nobody here casts Julian, whose Passage may be with Darrow. Titus is cast by name, never by the tag 'carved', which
// Darrow has too, and nothing says what either of them is before beat 6.

const SPINE = { act: 2, kind: 'spine', unique: true } as const;

const DC = {
  passage: 9,
  mars: 10,
  minerva: 10,
  ownBand: 12,
  fight: 11,
  bargain: 12,
  count: 12,
  begFriend: 12,
  shiftBlame: 11,
  claimBody: 12,
  storm: 11,
  drain: 11,
  writeOwn: 12,
  lie: 12,
} as const;

/**
 * The gate shuts behind you: the Board's letters go in the Proctors' stove, and home is a long way off. The car
 * takes some of it off as well, so that nobody is accused before they have arrived (LEAVING_AGEA in act1Spine.ts). Act 1
 * leaves an heir with far more exposure and a third of the morale the Carver sends a Red in with.
 */
export const ARRIVAL_FRESH_START = { exposure: -40, morale: 45 } as const;

const fromSeason = (v: number): Condition => ({ k: 'actTurn', op: '>=', v });
const gate = (prev: string, done: string, from: number): Condition[] => [flag(prev), notFlag(done), fromSeason(from)];
const standing = (fac: FacId, d: number): Effect => ({ k: 'rep', fac, d });
const world = (text: string): Effect => ({ k: 'chronicle', text, scope: 'world' });
const tag = (role: string, t: string): Effect => ({ k: 'npcTag', role, tag: t });
const HURT: Condition = { k: 'player', field: 'health', op: '<', v: 45 };

// ---------------------------------------------------------------------------------------------------------------
// Beat 1: the gate, and the Passage behind it. Who is in the white room decides the version, so there is a gate card
// for each, chained to its own Passage.

/** A generated classmate, whom you have known all your life. Never one the books have plans for. */
const KNOWN: CastRole = { color: ['gold'], tags: ['542nd-class', 'filler'] };
const PARTY_FRIEND: CastRole = { ...KNOWN, tags: ['542nd-class', 'filler', 'h1-friend'] };
/** Whoever you cut across the hand at the fencing hall. */
const CUT_HAND: CastRole = { ...KNOWN, remembers: ['wronged'] };

type Partner = 'a_friend' | 'b_hand' | 'c_known' | 'z_stranger';
const passageId = (p: Partner): string => `h2.spine.01_passage_${p}`;

const gateChoices = (p: Partner): ChoiceDef[] => {
  const enter = (kept: string, ...extra: Effect[]): Effect[] => [
    set('h2.kept', kept),
    exposure(ARRIVAL_FRESH_START.exposure),
    morale(ARRIVAL_FRESH_START.morale),
    ...extra,
    { k: 'enrol' },
    set('a2.arrived'),
    chain(passageId(p)),
  ];
  return [
    {
      label: 'Keep the pin with your crest on it',
      effects: enter('crest', rep('fac_augustus', 3)),
      resultText:
        'It is a pear tree, about the size of a thumbnail. "What house is that?" says the Copper, and you say, and the ' +
        'Copper has heard of it, and is sorry.',
    },
    {
      label: 'Keep the pencil you do the sums with',
      effects: enter('pencil', { k: 'stat', stat: 'lore', d: 1 }),
      resultText:
        'It has been sharpened at both ends, to save buying two. The Copper gives you a look, one clerk to another.',
    },
    {
      label: 'Unpick the hem, and keep what was in it',
      requires: [flag('h1.hem'), GUILTY],
      effects: enter('strip', exposure(8), rep('fac_sons', 6)),
      resultText:
        'You do it with your teeth, in the queue, with your collar turned up as if you were cold. The coat goes into the ' +
        'sack a good deal lighter. You have a strip of cloth rolled round one finger, like a bandage.',
    },
    {
      label: 'Keep nothing',
      effects: enter('nothing', { k: 'stat', stat: 'cunning', d: 1 }),
      resultText: '"That’s the way," says the Copper. "It only gets wet." You go in with your hands in empty pockets.',
    },
  ];
};

const arrivalGate: Condition[] = [notFlag('a2.arrived'), notFlag('a2.beat1'), fromSeason(BEAT_FROM.arrival)];
const SACKS =
  'At the gate everything from home goes into a gray sack with a number on it: the trunk, the coat, the rug. You may keep ' +
  'one thing, if it fits in a pocket. ';
const arrivalCard = (p: Partner, partner: CastRole | null, rest: Pick<EventDef, 'text' | 'variants'>): EventDef => ({
  ...SPINE,
  id: `h2.spine.01_arrival_${p}`,
  ...(partner ? { cast: { partner } } : {}),
  conditions: arrivalGate,
  title: 'The gate',
  ...rest,
  choices: gateChoices(p),
});

const arrivals: EventDef[] = [
  arrivalCard('a_friend', PARTY_FRIEND, {
    text:
      SACKS +
      '{partner.name} is two ahead of you, and turns round, and waves. You haven’t been allowed to sit together for a ' +
      'year. The Copper says that the Board’s letters go straight in the stove here, since the Proctors don’t care to be ' +
      'written to. Somebody else is going down the queue with another list, putting people in twos.',
  }),
  arrivalCard('b_hand', CUT_HAND, {
    text:
      SACKS +
      '{partner.name} is behind you in the queue, with one hand kept in a sleeve. You both look at the view. The Copper ' +
      'says that the Board’s letters go straight in the stove here, since the Proctors don’t care to be written to. ' +
      'Somebody else is going down the line with another list, putting people in twos.',
  }),
  ...(['c_known', 'z_stranger'] as const).map((p) =>
    arrivalCard(p, p === 'c_known' ? KNOWN : null, {
      text:
        SACKS +
        'The Copper with the list is friendly about it. Nobody’s bills come past here, they say, and the Board’s letters go in ' +
        'the stove. The Proctors don’t care to be written to. You had not known how tight your collar was. ' +
        'The queue is very well dressed. Nobody in it has asked what the white building is for.',
      variants: [
        {
          text:
            'You are asked to put everything from home into a gray sack with a number on it. One thing may be kept, if it ' +
            'will go in a pocket. "They’re not sentimental here," says the Copper, holding the sack open. "The Board wrote ' +
            'about somebody last year. It went in the stove." You find you have stood up straighter. Behind you is ' +
            'everybody you have ever danced with, being asked for their hats. There’s a white building past the gate, with ' +
            'two doors.',
        },
        {
          when: [flag('h1.parent_took')],
          text:
            SACKS +
            'The Copper reads your name, and reads it again, and has seen the newspaper. "We don’t go by ' +
            'that here," says the Copper. "The Board’s letters go in the stove." It’s the kindest thing anyone has said to ' +
            'you since the funeral. The queue has left a small space round you. Past the gate is a white building.',
        },
      ],
    }),
  ),
];

const passed = (how: string, ...extra: Effect[]): Effect[] => [
  set('a2.beat1'),
  set('h2.passage', how),
  ...extra,
  personal('{player.name} came out of the Passage.'),
];
const passageGate: Condition[] = [flag('a2.arrived'), notFlag('a2.beat1')];

interface PassageScene {
  p: Partner;
  partner: CastRole | null;
  text: string;
  variants?: TextVariant[];
  /** The three ways, each with what is written under it: label and result; the first is a roll. */
  quick: { label: string; pass: string; fail: string };
  waited: { label: string; result: string };
  refused: { label: string; result: string };
  /** What it takes out of you, on top of the act itself. */
  grief: number;
  extra?: Effect[];
}

const passageCard = (s: PassageScene): EventDef => {
  const dies: Effect[] = s.partner
    ? [{ k: 'kill', role: 'partner', cause: 'died in the Passage, on the first night at the Institute' }]
    : [];
  const done = (how: string, ...e: Effect[]): Effect[] => passed(how, ...(s.extra ?? []), ...dies, ...e);
  return {
    ...SPINE,
    id: passageId(s.p),
    ...(s.partner ? { cast: { partner: s.partner } } : {}),
    conditions: passageGate,
    title: 'The Passage',
    text: s.text,
    ...(s.variants ? { variants: s.variants } : {}),
    choices: [
      {
        label: s.quick.label,
        effects: done('quick', morale(-8 - s.grief), {
          k: 'roll',
          stat: 'might',
          dc: DC.passage,
          pass: [standing('fac_bellona', 10), exposure(-5)],
          fail: [health(-20)],
          passText: s.quick.pass,
          failText: s.quick.fail,
        }),
      },
      {
        label: s.waited.label,
        effects: done('waited', morale(-10 - s.grief), health(-4)),
        resultText: s.waited.result,
      },
      {
        label: s.refused.label,
        effects: done('refused', morale(-4 - s.grief), health(-16), rep('fac_augustus', -5)),
        resultText: s.refused.result,
      },
    ],
  };
};

const passages: EventDef[] = [
  passageCard({
    p: 'a_friend',
    partner: PARTY_FRIEND,
    grief: 6,
    extra: [set('h2.friend')],
    text:
      'The room is white, and has a drain in the floor. You come in by one door and {partner.name} comes in by the other, ' +
      'and then there aren’t any doors, only two places where the wall is a little smoother. In the gallery the Proctors ' +
      'are being handed glasses. "Oh," says {partner.firstName}, after a while. "They wrote it down." You had each given ' +
      'the same answer, over a cake, when somebody asked who you would least like to meet.',
    variants: [
      {
        when: [{ k: 'remembers', role: 'partner', kinds: ['owed'] }],
        text:
          'The room is white, and has a drain in the floor. {partner.name} has come in by the other door. Then there aren’t ' +
          'any doors. Up in the gallery the Proctors are being handed glasses. You shook hands once, on the kitchen stairs, ' +
          'sticky with sugar: if it was ever the two of you, they would shout first. {partner.firstName} has remembered it ' +
          'too. You see their mouth open. Nothing comes out, and they shut it, and wipe their hands down their shirt.',
      },
    ],
    quick: {
      label: 'Do it before either of you can think',
      pass:
        'It takes less time than a dance. You say {partner.firstName}’s name afterwards, to see if it still does anything. ' +
        'In the gallery somebody has put down a glass so as to write.',
      fail:
        'You do it badly, because you are looking at their face. It goes on, and they get hold of the knife, and cut you, ' +
        'and say sorry. They say it twice.',
    },
    waited: {
      label: 'Put your hands down, and leave it to them',
      result:
        '{partner.firstName} gets as far as lifting the knife. Then they say that they can’t, and would you mind, and turn ' +
        'round to make it easier for you. You had forgotten what good manners they had.',
    },
    refused: {
      label: 'Sit down on the floor with them, and stay there',
      result:
        'You play at naming all the ponies. It’s a day and a night, and the Proctors go in to dinner and come back. On the ' +
        'second morning a cup of water is let down on a string. One cup. You will think for a long time about which of you ' +
        'reached first.',
    },
  }),
  passageCard({
    p: 'b_hand',
    partner: CUT_HAND,
    grief: 2,
    text:
      'The room is white, and has a drain in the floor. {partner.name} is let in by the other door, and then there aren’t ' +
      'any doors. You both look at the gallery, where the Proctors are being handed glasses, and at the two knives on the ' +
      'floor. {partner.firstName} picks one up in the wrong hand. The right one has never closed properly, since the ' +
      'fencing hall. You did that. It was over a remark about butter.',
    quick: {
      label: 'Go for the bad hand',
      pass:
        'It is really hardly fair. It takes about as long as it did the first time. Somebody in the gallery claps, and is ' +
        'hushed.',
      fail:
        '{partner.firstName} has been practising with the left for a year, with you in mind. You get there in the end. ' +
        'You’re a good deal cut about, and they had been doing so well.',
    },
    waited: {
      label: 'Say that you are sorry about the hand',
      result:
        '"Oh, that," says {partner.firstName}. "I was going to be a musician. So that’s all right." They laugh, and look down ' +
        'at it, and that’s when you do it, since there was not going to be a better time.',
    },
    refused: {
      label: 'Kick your knife down the drain',
      result:
        '{partner.firstName} thinks, and kicks theirs after it. It’s a day and a night. You find that you rather like each ' +
        'other. On the second morning one knife is let down on a string, and it stops exactly halfway between you, ' +
        'turning.',
    },
  }),
  passageCard({
    p: 'c_known',
    partner: KNOWN,
    grief: 0,
    text:
      'The room is white, and has a drain in the floor. {partner.name} comes in by the other door, and says, "Oh, thank ' +
      'goodness, it’s you." You did dancing together. You’ve been sick at their house. Then you both see that there is ' +
      'nothing in the room but two knives, and that the doors have gone, and that up in the gallery the Proctors are being ' +
      'handed glasses. {partner.firstName} is still smiling. It takes a moment to put a smile away.',
    variants: [
      {
        text:
          'It is a white room with a drain in the middle of it, and {partner.name}, whom you’ve known since you were both in ' +
          'pinafores. You still have a book of theirs. "Do you think it’s a talk?" says {partner.firstName}. There are two ' +
          'knives on the floor. There were two doors. In the gallery the Proctors have found their seats, and one of them is ' +
          'eating a pear. "It isn’t a talk," says {partner.firstName}, in quite a different voice.',
      },
      {
        text:
          '{partner.name} is in the white room already, reading the back of the card they gave out at the gate. There is a ' +
          'drain in the floor and there are two knives. You were in a play together, when you were seven. You were trees. ' +
          '"Everyone’s people have done this," says {partner.firstName} slowly. "Everyone’s. Mine have. They said I’d enjoy ' +
          'it." The wall has closed up where the doors were. A gallery full of Proctors leans forward.',
      },
    ],
    quick: {
      label: 'Pick up the knife first',
      pass:
        'You had not known that you’d be good at it. {partner.firstName} looks surprised, and then only looks. In the gallery ' +
        'somebody asks somebody else how to spell your name.',
      fail:
        'So does {partner.firstName}. You’ve had the same fencing master, and you know each other’s every trick, and it takes ' +
        'a dreadfully long time.',
    },
    waited: {
      label: 'Wait for them to begin',
      result:
        'They cry a bit, and apologise for it, and then they come at you with their eyes shut. You only have to stand still ' +
        'and hold your arm out. It’s what you will tell people: that you only held your arm out.',
    },
    refused: {
      label: 'Say that you won’t, and sit down',
      result:
        'They sit down as well. It’s a day and a night. You talk, and then you don’t. On the second morning a cup of water is ' +
        'let down on a string, one cup, and somebody’s hand goes out for it. You are nearly sure that it wasn’t yours.',
    },
  }),
  passageCard({
    p: 'z_stranger',
    partner: null,
    grief: -2,
    text:
      'The room is white, and has a drain in the floor. The one who comes in by the other door is a cousin of somebody’s, ' +
      'from the far side of Mars, with a cold. You’ve met once, at a wedding. Then there aren’t any doors, and there are ' +
      'two knives. In the gallery the Proctors are being handed glasses. "I don’t suppose," says the cousin, thickly, and ' +
      'looks for a handkerchief, and doesn’t go on.',
    quick: {
      label: 'Pick up the knife first',
      pass: 'It is done before they’ve found the handkerchief. In the gallery somebody asks how you spell your name.',
      fail: 'You are nearly too slow. You come out with a towel held to your side, and they’ve kept your place in the queue.',
    },
    waited: {
      label: 'Wait for them to begin',
      result: 'They sneeze. You will always have that. It was during the sneeze.',
    },
    refused: {
      label: 'Say that you won’t, and sit down',
      result:
        'It’s a day and a night. On the second morning a cup of water is let down on a string, one cup. You never did hear ' +
        'the cousin’s first name, and by then it seemed late to ask.',
    },
  }),
];

// ---------------------------------------------------------------------------------------------------------------
// Beat 2: the first trial, and the sorting

const sorted = (house: 'mars' | 'minerva' | 'drawn'): Effect => ({ k: 'sort', house });

const trial: EventDef = {
  ...SPINE,
  id: 'h2.spine.02_trial',
  conditions: gate('a2.beat1', 'a2.beat2', BEAT_FROM.sorting),
  title: 'Twelve flags',
  text:
    'Everyone has come down to breakfast without somebody. It isn’t mentioned. One passes the salt, and asks how people ' +
    'slept, and people slept very well. Then you’re all walked up on to the ice with a day’s bread. There are twelve ' +
    'standards on the ridge, one for each god, and the one you come away with is the house you’ll live in for the year, ' +
    'and be asked about at dinners until you die. The Proctors have brought folding chairs.',
  variants: [
    {
      text:
        'Half the places at breakfast are laid and empty, and nobody has told the Browns to clear them. "Pass the jam," ' +
        'somebody says, to nobody, and then has to get up for it. By nine you are out on the ice. The Proctors want the ' +
        'standards fetched down off the ridge, and will be watching who brings which, and how, and whom they stand on. ' +
        'There are twelve, for twelve houses. The big ones are already running.',
    },
    {
      when: [HURT],
      text:
        'You’ve been sewn up, by somebody who didn’t ask. At breakfast one passes the salt, and says that one slept very ' +
        'well, and doesn’t look at the empty places. Then you are all walked up on to the ice. There are twelve standards on ' +
        'the ridge, one for each god, and the one you come back with is the house you will live in. The Proctors have ' +
        'brought folding chairs. One of them looks at how you’re walking, and makes a small bet.',
    },
  ],
  choices: [
    {
      label: 'Go straight up the middle, for the wolf of Mars',
      effects: [
        set('a2.beat2'),
        {
          k: 'roll',
          stat: 'might',
          dc: DC.mars,
          pass: [sorted('mars'), standing('fac_bellona', 5), morale(3)],
          fail: [sorted('drawn'), health(-10)],
          passText:
            'You come down again with the pole in both hands and somebody’s tooth in your sleeve. It isn’t until the evening ' +
            'that you think to look whose.',
          failText:
            'You are thrown off the ridge by somebody who used to carry your books. A flag nobody wanted is lying in the snow ' +
            'beside you. You pick it up. It turns out that counts.',
        },
      ],
    },
    {
      label: 'Work out where they’ll all be tired, and walk there',
      effects: [
        set('a2.beat2'),
        {
          k: 'roll',
          stat: 'cunning',
          dc: DC.minerva,
          pass: [sorted('minerva'), rep('fac_augustus', 5), morale(5)],
          fail: [sorted('drawn'), morale(-3)],
          passText:
            'It is only carts and distances. You get there at half past two with your bread uneaten, and lift the owl of ' +
            'Minerva out of its hole. A Proctor laughs, and collects from another.',
          failText:
            'It would have worked with carts. By the time you arrive there is one flag left, and it’s been trodden on. Its ' +
            'house looks you over, and says that it supposes so.',
        },
      ],
    },
    {
      label: 'Go back for one who has fallen, and carry them up',
      effects: [set('a2.beat2'), sorted('drawn'), morale(8), health(-8), rep('fac_augustus', -3)],
      resultText:
        'They weigh a great deal, and are embarrassed, and ask you to put them down before the top so that it won’t be seen. ' +
        'You are the last two there. A house takes you both, as a job lot.',
    },
  ],
};

// ---------------------------------------------------------------------------------------------------------------
// Beat 3: two fires, and the paper. The rival and the friend are cast once, and tagged for the rest of the act.

const MATE: CastRole = { tags: ['housemate'] };
const TITUS: CastRole = { npc: 'npc_titus' };
const RIVAL: CastRole = { tags: ['a2-rival'] };
const FRIEND: CastRole = { tags: ['a2-friend'] };

const marked: Effect[] = [set('a2.beat3'), tag('rival', 'a2-rival'), tag('friend', 'a2-friend')];

const fires: ChoiceDef[] = [
  {
    label: 'Put your blanket down by {friend.firstName}',
    effects: [
      ...marked,
      opinion('friend', 15),
      opinion('rival', -22),
      debt(1),
      morale(4),
      remember('friend', 'owed', 'you put your blanket down at their fire when the house split'),
    ],
    resultText:
      '{friend.firstName} moves over. The soup is mostly hot water, and is divided with a ruler. By morning your parent’s ' +
      'note has been sold on, to somebody less patient, and there’s a new sum written on the wall by the door.',
  },
  {
    label: 'Tell {friend.firstName} what you have done, and then sit down',
    requires: [GUILTY],
    effects: [
      ...marked,
      reveal('friend'),
      opinion('friend', 25),
      opinion('rival', -22),
      exposure(5),
      morale(10),
      remember('friend', 'witnessed', 'you told them what you had done, over a bowl of soup'),
    ],
    resultText:
      'You had thought it would take all night. {friend.firstName} stirs the pot, and goes on stirring it when it’s empty. ' +
      '"I wish you hadn’t," says {friend.firstName}. "I talk in my sleep." It is a joke, very nearly.',
  },
  {
    label: 'Put it down by {rival.firstName}',
    effects: [...marked, opinion('rival', 18), opinion('friend', -12), debt(-1), exposure(-8), morale(-9)],
    resultText:
      '{rival.firstName} takes out the note, tears off one page, and puts it in the fire for you. It burns green. "There," ' +
      'says {rival.firstName}. There are, you can’t help seeing, eleven more pages.',
  },
  {
    label: 'Light a third fire',
    effects: [
      ...marked,
      {
        k: 'roll',
        stat: 'bearing',
        dc: DC.ownBand,
        pass: [
          set('a2.leader'),
          opinion('rival', -25),
          rep('fac_augustus', 10),
          morale(6),
          personal('{player.name} lit a third fire in the house, and people came to it.'),
        ],
        fail: [opinion('rival', -10), morale(-9)],
        passText:
          'You say aloud what your family owes, to the penny, and ask who else would like to go first. There’s a silence. ' +
          'Then somebody names a figure. By midnight you’ve nine people at a very small fire, and it is a relief to all of ' +
          'them.',
        failText:
          'It smokes. For an hour you sit beside it, looking as though you prefer it, and then somebody comes over from ' +
          '{rival.firstName}’s to ask if they can have the wood.',
      },
    ],
  },
];

const factionGate = gate('a2.beat2', 'a2.beat3', BEAT_FROM.factions);
const factionCard = (id: string, rival: CastRole, rest: Pick<EventDef, 'text' | 'variants'>): EventDef => ({
  ...SPINE,
  id: `h2.spine.03_${id}`,
  cast: { rival, friend: { tags: ['housemate'], notTags: ['house-leader'] } },
  conditions: factionGate,
  title: 'Two fires',
  ...rest,
  choices: fires,
});

const PAPER: Pick<EventDef, 'text' | 'variants'> = {
  text:
    'There are two fires in your house by now. {rival.name} has the big one, and has been buying paper. Some of it is your ' +
    'parent’s. {rival.firstName} read the whole note out after supper: the sum, the rate, and what it was for, which was ' +
    'your school fees. Then it was folded up again. "It’s perfectly safe with me," says {rival.firstName}. {friend.name} ' +
    'has the other fire, and has kept you a bowl, and hasn’t said a word. Both of them are waiting to see where you’ll ' +
    'sleep.',
  variants: [
    {
      text:
        '{rival.name} has a tin box, and in the box is what everybody’s people owe. It’s surprising what one can pick up, ' +
        '{rival.firstName} says, if one writes round. The ones in the box sit at the big fire and laugh a beat early. ' +
        '{friend.name} has a smaller fire, for whoever is tired of laughing. Tonight {rival.firstName} has found your family ' +
        'under the letter it comes under. "There’s such a lot of it," says {rival.firstName}, quite kindly, and pats the ' +
        'place alongside.',
    },
    {
      when: [owesAtLeast(3)],
      text:
        'You had hoped that nobody knew the figure. {rival.name} has it chalked up over the big fire, with the interest, for ' +
        'a joke, and has added a drawing of a pear tree with a bailiff in it. It’s a good drawing. "We’re only teasing," says ' +
        '{rival.firstName}, who has the note itself in a tin box. {friend.name} got up from the other fire and rubbed out the ' +
        'bailiff, and has gone back to stirring the soup. There’s a space at each of them.',
    },
  ],
};

const factions: EventDef[] = [
  factionCard(
    'a_titus',
    { npc: 'npc_titus', tags: ['housemate'] },
    {
      text:
        'There are two fires in your house by now. Titus has the big one, and feeds the strong ones first. When it came out ' +
        'whose child you were he was the only one who didn’t laugh. "You keep the books," he said. "For a mine." He has ' +
        'your parent’s note. He won it at dice, and he doesn’t want money for it. He wants to know what the sums are like. ' +
        '{friend.name} has the other fire, and has kept you a bowl. They’re both waiting to see where you’ll sleep.',
      variants: [
        {
          text:
            'Nobody has seen Titus sit down with his back to a door. He has the big fire and the strongest of the house round ' +
            'it, and no family that anyone has heard of, and he hits people as if there were a number he had to reach. ' +
            '{friend.name} has the small fire and everyone he has reached already. Tonight Titus holds up a paper as you come ' +
            'in: your parent’s note, won at dice. "Come and tell me how it works," he says. "How you write us all down."',
        },
      ],
    },
  ),
  // Whoever buys the paper comes back with a knife (beat 4), so it's nobody the canon knows to be better than that.
  factionCard('b_leader', { tags: ['housemate', 'house-leader', 'filler'] }, PAPER),
  factionCard('b_leader_adrius', { npc: 'npc_adrius', tags: ['housemate', 'house-leader'] }, PAPER),
  factionCard('b_leader_antonia', { npc: 'npc_antonia', tags: ['housemate', 'house-leader'] }, PAPER),
  factionCard('c_mate', { tags: ['housemate', 'filler'] }, PAPER),
  factionCard('d_any', MATE, PAPER),
  {
    ...SPINE,
    id: 'h2.spine.03_z_alone',
    conditions: factionGate,
    title: 'The long table',
    text:
      'There’s a table for sixty in the hall of your house, and hardly anybody to sit at it. The rest are dead, or have been ' +
      'taken by people with better kitchens. Every evening a Brown lays all sixty places, since those are the orders. A ' +
      'letter comes round from another house, who would like to buy the plates.',
    choices: [
      {
        label: 'Move everyone down to one end',
        effects: [set('a2.beat3'), set('a2.leader'), morale(6)],
        resultText:
          'It’s warmer, and you can hear each other. Someone begins calling you the head of the table. It sticks.',
      },
      {
        label: 'Sell the plates',
        effects: [set('a2.beat3'), debt(-1), morale(-4)],
        resultText: 'They fetch more than you had thought. You send it home. After that you all eat out of the pan.',
      },
    ],
  },
];

// ---------------------------------------------------------------------------------------------------------------
// Beat 4: betrayal. The rival's knife, if they hate you; the friend you told, if you told one; else a dead student, and
// a price for not having done it.

const betrayalGate = gate('a2.beat3', 'a2.beat4', BEAT_FROM.betrayal);
const betrayed = set('a2.beat4');
const HATES: Condition = { k: 'cast', role: 'rival', field: 'opinion', op: '<=', v: -20 };

const fightBack = (passText: string, failText: string): ChoiceDef => ({
  label: 'Fight',
  effects: [
    betrayed,
    {
      k: 'roll',
      stat: 'might',
      dc: DC.fight,
      pass: [morale(8), opinion('rival', -10), standing('fac_bellona', 5)],
      fail: [health(-30)],
      passText,
      failText,
    },
  ],
});
const callFriend: ChoiceDef = {
  label: 'Shout for {friend.firstName}',
  effects: [
    betrayed,
    health(-10),
    opinion('friend', 15),
    opinion('rival', -15),
    morale(3),
    remember('friend', 'owed', 'you shouted for them, and nobody else, in the dark'),
  ],
  resultText:
    '{friend.firstName} arrives with a frying pan. It is not at all like fencing. Afterwards you both have to sit on the ' +
    'stairs, and you see that the pan has your soup in it still, or did.',
};
const killRival = (passText: string): ChoiceDef => ({
  label: 'Get hold of the knife, and use it',
  effects: [
    betrayed,
    {
      k: 'roll',
      stat: 'might',
      dc: DC.fight + 1,
      pass: [
        { k: 'kill', role: 'rival', cause: 'was found dead in a dormitory at the Institute' },
        standing('fac_bellona', 10),
        morale(-9),
      ],
      fail: [health(-32)],
      passText,
      failText:
        'You get hold of it by the wrong end. {rival.firstName} seems quite shocked, and leaves. You keep pressure on it ' +
        'until it’s light, as the tables recommend.',
    },
  ],
});

const SMALL_PRINT =
  'You wake because somebody is kneeling on your blanket. It’s {rival.name}, with a knife, and a candle to see by. "It isn’t ' +
  'personal," {rival.firstName} whispers. "It’s the small print. If the heir dies, the whole note falls due the same day. My ' +
  'people have had their eye on your house. It’s a good street."';

const knives: EventDef[] = [
  {
    ...SPINE,
    id: 'h2.spine.04_a_titus',
    cast: { rival: { ...TITUS, tags: ['a2-rival'] } },
    conditions: [...betrayalGate, HATES],
    title: 'Twenty-two',
    text:
      'You wake with a hand over your face. It’s a big one, and it covers most of it. "Twenty-two," says Titus, close to your ' +
      'ear. You think that he means your age, and has got it wrong. "That was last winter’s. Just the one winter. You had a ' +
      'pencil behind your ear when you told them about it. You looked nice." There’s a knife as well. He seems in no hurry ' +
      'with it. He is breathing slowly, like somebody who has been told how much air there is.',
    choices: [
      fightBack(
        'You bite him. You had never bitten anyone. He looks at his hand, and then at you, with the first sign of respect ' +
          'you’ve had from him, and goes away to wash it.',
        'He puts it in under the ribs, and takes it out, and wipes it on your own sheet. "That’s one," says Titus. He leaves ' +
          'you twenty-one to think about. The Proctors sew it up.',
      ),
      {
        label: 'Tell him that it should have been twenty-three',
        effects: [
          betrayed,
          {
            k: 'roll',
            stat: 'lore',
            dc: DC.count,
            pass: [opinion('rival', 20), morale(-6)],
            fail: [health(-26), morale(-4)],
            passText:
              'You tell him about the page, and where the mistake was. There was one written down as equipment. He asks what ' +
              'sort of equipment. You tell him. After a time the hand is taken away. In the morning there is a chair pushed ' +
              'against your door, from the outside.',
            failText:
              '"Should it," says Titus. He takes you through it, slowly, one after another, and marks the place with the knife ' +
              'so that you won’t lose count. He stops at four. You never learn why four.',
          },
        ],
      },
      killRival(
        'It’s his weight that does it, not you. You have to push him off. In the morning people keep bringing you things, an ' +
          'egg, a cushion, and nobody sits in his place by the fire.',
      ),
    ],
  },
  {
    ...SPINE,
    id: 'h2.spine.04_b_knife_friend',
    cast: { rival: RIVAL, friend: FRIEND },
    conditions: [...betrayalGate, HATES],
    title: 'The small print',
    text: `${SMALL_PRINT} Across the room, {friend.name}’s bed creaks.`,
    choices: [
      fightBack(
        'The candle goes over. In the dark you turn out to know the room better than {rival.firstName} does, having lain ' +
          'awake in it. By morning the note has gone back into its tin box, and the tin box has a dent in it.',
        '{rival.firstName} is very sorry, and does it twice. You are found on the stairs by a Brown with a bucket. The ' +
          'Proctors sew you up, and mention that the heir didn’t die, so the terms are as they were.',
      ),
      callFriend,
      {
        label: 'Say what you’d fetch if you lived',
        effects: [
          betrayed,
          {
            k: 'roll',
            stat: 'bearing',
            dc: DC.bargain,
            pass: [debt(1), opinion('rival', 12), morale(-4)],
            fail: [health(-28), debt(1)],
            passText:
              'You go through it lying down: the placement, the fees one can charge, thirty years at five in the hundred. ' +
              '{rival.firstName} holds the candle nearer to check a figure. Then you are both sitting up. You shake hands on ' +
              'it. You’ve sold thirty years, and you got quite a good price.',
            failText:
              '"I make it less than that," says {rival.firstName}, and does it, and is interrupted. You’ve a hole in your side. ' +
              'What you offered is written down all the same, with a witness.',
          },
        ],
      },
    ],
  },
  {
    ...SPINE,
    id: 'h2.spine.04_c_knife',
    cast: { rival: RIVAL },
    conditions: [...betrayalGate, HATES],
    title: 'The small print',
    text: `${SMALL_PRINT} All down the room people are asleep, with their eyes tight shut.`,
    choices: [
      fightBack(
        'The candle goes over. In the dark you turn out to know the room better than {rival.firstName} does, having lain ' +
          'awake in it. Nobody at breakfast has heard a thing. Somebody has mopped.',
        '{rival.firstName} is very sorry, and does it twice. You are found on the stairs by a Brown with a bucket.',
      ),
      killRival(
        'It is quite a different thing from the white room. Nobody made you. You blow out the candle, for the look of it, ' +
          'and all down the row you hear them stop pretending to breathe.',
      ),
    ],
  },
  {
    ...SPINE,
    id: 'h2.spine.04_d_friend',
    cast: { friend: FRIEND, parent: optional(PARENT) },
    conditions: [...betrayalGate, GUILTY, { k: 'cast', role: 'friend', field: 'knowsSecret', op: '==', v: true }],
    title: 'What it would fetch',
    text:
      '{friend.name} asks you to come for a walk by the river, and then doesn’t say anything for a mile. "My people have had ' +
      'a letter," says {friend.firstName}. "From the Board. They ask if I’ve heard anything. We owe a good deal too, you ' +
      'know. They say it needn’t be proof." The river is up, and full of ice. "I thought I should ask you first. I thought ' +
      'that was only polite."',
    choices: [
      {
        label: 'Ask them not to',
        effects: [
          betrayed,
          {
            k: 'roll',
            stat: 'bearing',
            dc: DC.begFriend,
            pass: [opinion('friend', 40), exposure(-6), morale(8)],
            fail: [opinion('friend', -35), exposure(14), morale(-8)],
            passText:
              '"All right," says {friend.firstName}. It’s all they say. A month later you hear that their people have let the ' +
              'horses go, and then the house, and {friend.firstName} still passes you the bread first.',
            failText:
              '{friend.firstName} nods, and keeps on nodding. "Only it’s the little one," they say. "They’ve got a cough." The letter ' +
              'goes on the Thursday. They tell you what they put, so that you’ll be ready.',
          },
        ],
      },
      {
        label: 'Give them something of your parent’s to sell instead',
        requires: [alive('parent')],
        effects: [
          betrayed,
          exposure(-20),
          opinion('friend', 25),
          opinion('parent', -30),
          rep('fac_augustus', -8),
          debt(1),
          morale(-14),
          remember('parent', 'betrayed', 'you let a friend sell the Board how the Laurel is counted'),
        ],
        resultText:
          'You tell them how the Laurel is counted, and whose hand is on the card. It’s worth a great deal. Your parent is ' +
          'fined, and has to stand up in the citadel while it’s read out. They write that somebody has been indiscreet, and ' +
          'that you’re not to worry about it.',
      },
      {
        label: 'Look at the ice, and then at them',
        effects: [
          betrayed,
          { k: 'kill', role: 'friend', cause: 'went through the ice on the river at the Institute' },
          exposure(-12),
          morale(-25),
        ],
        resultText:
          'They had their back to you. They were trying to find a way of putting it. You carry their gloves home, and answer ' +
          'the letter from their people yourself, two pages, and it’s much admired.',
      },
    ],
  },
];

const VICTIM: CastRole = { color: ['gold'], tags: ['542nd-class', 'filler'], notTags: ['housemate', 'house-leader'] };

const bodyCard = (id: string, victim: CastRole | null, found: string): EventDef => {
  const dead: Effect[] = victim
    ? [{ k: 'kill', role: 'victim', cause: 'was found at the bottom of a gorge at the Institute, with a broken neck' }]
    : [];
  return {
    ...SPINE,
    id: `h2.spine.04_${id}`,
    ...(victim ? { cast: { victim, scapegoat: optional(RIVAL) } } : { cast: { scapegoat: optional(RIVAL) } }),
    conditions: betrayalGate,
    title: 'Somebody has to have done it',
    text:
      `${found} is at the bottom of the gorge below your wall, with a broken neck. The Proctors aren’t angry. There’s a form, ` +
      'that’s all, and a line on it for who. The other houses have each sent up a little money, to be left out of ' +
      'it. Yours hasn’t, because you had to be the one to ask, and you know what there is at home. "It can stay open until ' +
      'Friday," says the Proctor with the form, and offers you a chair.',
    variants: [
      {
        when: [owesAtLeast(2)],
        text:
          `${found} is at the bottom of the gorge below your wall, with a broken neck. By noon it is known to have been you. ` +
          'Nobody thinks you did it. It’s that all the other houses have paid something to be left out, and somebody looked up ' +
          'what your family owes, and it stands to reason. "It can stay open until Friday," says the Proctor, who has the form ' +
          'on a board, with a pencil on a string. "I should write home."',
      },
    ],
    choices: [
      {
        label: 'Write home for the money',
        effects: [...dead, betrayed, debt(2), exposure(-5), morale(-4)],
        resultText:
          'It comes on the Thursday, in small notes, in three envelopes, each from a different pawnbroker. There’s nothing with ' +
          'it but a line to say that they never thought it for a moment. The form is filed under weather.',
      },
      {
        label: 'Find somebody who can pay even less',
        effects: [
          ...dead,
          betrayed,
          {
            k: 'roll',
            stat: 'cunning',
            dc: DC.shiftBlame,
            pass: [exposure(-10), morale(-10), rep('fac_augustus', 4)],
            fail: [health(-16), morale(-8), opinion('scapegoat', -10)],
            passText:
              'There was a Brown who carried water along that path. You mention it. You only mention it. It’s all over by ' +
              'Thursday, and the Proctor lets you keep the pencil.',
            failText:
              'You name the Brown who carries the water. The Brown was seen by eleven people, carrying water. It is thought a ' +
              'poor sort of lie, for a Gold, and you’re tied up in the yard for a night to improve it.',
          },
        ],
      },
      {
        label: 'Say that it was you',
        effects: [
          ...dead,
          betrayed,
          {
            k: 'roll',
            stat: 'bearing',
            dc: DC.claimBody,
            pass: [standing('fac_bellona', 14), exposure(-8), morale(4)],
            fail: [health(-20), standing('fac_bellona', 4), morale(-4)],
            passText:
              'There’s a pause. Then the Proctor stands up to shake your hand. One’s expected to, it seems, about once a year. ' +
              'You’re asked to three dinners on the strength of it. At the third you find that you’ve begun to remember how you ' +
              'did it.',
            failText:
              '"How?" says the Proctor, with the pencil ready. You haven’t thought about how. The dead one’s friends have, though, ' +
              'and they wait for you on the back stairs.',
          },
        ],
      },
    ],
  };
};

const bodies: EventDef[] = [
  bodyCard('e_body', VICTIM, '{victim.name}'),
  bodyCard('z_body', null, 'Somebody out of another house'),
];

// ---------------------------------------------------------------------------------------------------------------
// Beat 5: the siege, which is a sum

const SIEGE_REP = 15;
const besieged = set('a2.beat5');
const FALLEN: CastRole = optional(VICTIM);
const fallen: Effect = { k: 'kill', role: 'fallen', cause: 'died in the siege of a castle at the Institute' };

const siegeChoices = (enemy: boolean): ChoiceDef[] => {
  const feel = (d: number): Effect[] => (enemy ? [opinion('enemy', d)] : []);
  return [
    {
      label: 'Starve them, by the table',
      effects: [besieged, standing('fac_julii', SIEGE_REP), fallen, ...feel(-12), exposure(-8), morale(-9)],
      resultText:
        'You have it right to the day. They open the gate with four loaves left, and you’re told that it’s the neatest siege in ' +
        'thirty years. The Proctors send for your working, to frame it. The first out are the little ones, being carried. You ' +
        'had them down as halves.',
    },
    {
      label: 'Put the pencil down, and go at the gate',
      effects: [
        besieged,
        {
          k: 'roll',
          stat: 'might',
          dc: DC.storm,
          pass: [standing('fac_bellona', SIEGE_REP), standing('fac_sovereign', 5), fallen, ...feel(-15), morale(4)],
          fail: [health(-25), standing('fac_bellona', 5)],
          passText:
            'You are through it before you’ve finished shouting. It’s all quite easy to do, if you never once think of a ' +
            'number. Afterwards somebody has to go round with a list and you say that you would rather not.',
          failText:
            'A stone takes you off the ladder. You lie and look up at the snow, and think how it’s forty feet, and what forty ' +
            'feet generally comes to, and are surprised to be asked how you feel.',
        },
      ],
    },
    {
      label: 'Go up the drain at night, with six people and a rope',
      effects: [
        besieged,
        {
          k: 'roll',
          stat: 'cunning',
          dc: DC.drain,
          pass: [
            rep('fac_augustus', SIEGE_REP),
            standing('fac_telemanus', SIEGE_REP),
            morale(8),
            ...feel(15),
            ...(enemy ? [remember('enemy', 'spared', 'you came up their drain, and nobody was hurt')] : []),
          ],
          fail: [health(-15), morale(-5), standing('fac_telemanus', 5)],
          passText:
            'You come out in the pantry. Nobody’s hurt, except a cook, who laughs so much that it brings on a stitch. The whole ' +
            'castle is asleep in its boots. You’re almost sorry to wake them.',
          failText:
            'There’s a grating. It isn’t on the plan. You go down again a good deal faster, and by then it has frozen.',
        },
      ],
    },
    {
      label: 'Ask the kitchen Browns which door they use',
      requires: [flag('a2.leader')],
      effects: [besieged, ...treason(9), rep('fac_sons', 6), standing('fac_telemanus', 8), morale(9)],
      resultText:
        'They have already decided. They were leaving that night, by the postern, all fourteen, with a ham, and hadn’t meant to ' +
        'shut it. You only have to walk in after them. In your report you put that the door was left open by an oversight.',
    },
  ];
};

const siege: EventDef[] = [
  {
    ...SPINE,
    id: 'h2.spine.05_a_siege',
    cast: { enemy: { tags: ['house-leader'], notTags: ['housemate'] }, fallen: FALLEN },
    conditions: gate('a2.beat4', 'a2.beat5', BEAT_FROM.siege),
    title: 'So many mouths',
    text:
      'Olympus has sent the snow. {enemy.name} is up on the high ridge, in a castle, with a full granary and a house that ' +
      'sings. You’re to have it by the thaw. Somebody remembers what your family does for a living, and gives you a pencil. ' +
      'So you work it out: so many mouths, so much bread, so many days. You needn’t look it up. It’s the Lykos table, and you ' +
      'had it by heart when you were nine. The last column says ordinary losses.',
    variants: [
      {
        text:
          'The order from Olympus is to take {enemy.name}’s castle before the thaw. It has walls, and a granary, and you have ' +
          'snow. Your house sits round a map weighted down with boots. Everyone has an idea, and all of the ideas are ladders. ' +
          '"Don’t you people do rations?" somebody says to you. You do. You’ve only to put in the number of them, and see what ' +
          'comes out at the bottom, and how long it takes to.',
      },
      {
        when: [flag('a2.leader')],
        text:
          'They look at you when the bread runs out. That’s what it is, to have a fire of your own. {enemy.name} has the castle ' +
          'on the high ridge, and a full granary, and Olympus wants it taken by the thaw. "You’d know how long they can last," ' +
          'somebody says, and they give you the pencil. You do know. You’ve the whole table in your head, down to the last ' +
          'column. By the door the Browns who carry the wood have stopped, to hear the answer.',
      },
    ],
    choices: siegeChoices(true),
  },
  {
    ...SPINE,
    id: 'h2.spine.05_z_siege',
    cast: { fallen: FALLEN },
    conditions: gate('a2.beat4', 'a2.beat5', BEAT_FROM.siege),
    title: 'So many mouths',
    text:
      'Olympus has sent the snow. There’s a house on the high ridge that has lost its leader and still has its granary, and ' +
      'you’re to take it by the thaw. Somebody remembers what your family does for a living, and gives you a pencil. So many ' +
      'mouths, so much bread, so many days. It’s the Lykos table. You had it by heart when you were nine. The last column ' +
      'says ordinary losses.',
    choices: siegeChoices(false),
  },
];

// ---------------------------------------------------------------------------------------------------------------
// Beat 6: finding out. 'h2.spine.06_a_darrow' is darrow.ts's, and comes before all of these.

const foundGate = gate('a2.beat5', 'a2.beat6', BEAT_FROM.unmasking);
const found = (did: 'kept' | 'used' | 'given'): Effect[] => [
  set('a2.beat6'),
  set(FOUND_FLAG, 'titus'),
  set(FOUND_DID_FLAG, did),
];

const inTheDark: ChoiceDef[] = [
  {
    label: 'Say nothing, now or afterwards',
    effects: [...found('kept'), ...treason(9), opinion('titus', 20), rep('fac_sons', 5), morale(-6)],
    resultText:
      'They dig you out at noon. He comes up blinking, with the other voice on again, like a hat. That night somebody reaches ' +
      'across him for the bread, somebody small, and he breaks two of their fingers. He looks at you down the length of the ' +
      'table while he does it. You pass the salt.',
  },
  {
    label: 'Tell him what it’s going to cost him',
    effects: [
      ...found('used'),
      ...treason(7),
      opinion('titus', -35),
      standing('fac_bellona', 10),
      rep('fac_augustus', 8),
      debt(-1),
      morale(-10),
      remember('titus', 'wronged', 'you worked out what they were worth to you, in the dark'),
    ],
    resultText:
      'He does your fighting for you until the spring. People say that you have tamed him, and your note gets paid out of what ' +
      'he brings back. "You’ve a gift for it," says Titus. "Putting a man in a column." He says it in the voice he keeps for ' +
      'you.',
  },
  {
    label: 'Tell the Proctors',
    effects: [
      ...found('given'),
      exposure(-15),
      rep('fac_augustus', 15),
      rep('fac_sons', -20),
      morale(-13),
      { k: 'kill', role: 'titus', cause: 'was found to be a Red in a Gold’s body, and put to death at the Institute' },
    ],
    resultText:
      'It’s before breakfast, behind the stables, and he doesn’t say anything in either voice. Then there’s the paperwork. A Red ' +
      'has to be entered against a mine, and yours is the only house here that keeps the books of one. So it’s brought up to ' +
      'you with your egg. Ordinary losses, one.',
  },
];

const KNOCK =
  'the snow comes down off the wall, and the light goes. You hear him put a palm flat to the roof. He knocks, twice, and ' +
  'listens. "Forty minutes of air," says Titus. "More if you shut up." It isn’t the voice he uses upstairs. You’ve heard it at ' +
  'Lykos, coming up a shaft. ';
const BREATH = 'He breathes in for four, and out for six. He can tell that you’ve heard. He has stopped knocking.';

const finding: EventDef[] = [
  {
    ...SPINE,
    id: 'h2.spine.06_b_titus',
    cast: { titus: { ...TITUS, tags: ['housemate'] } },
    conditions: foundGate,
    title: 'Forty minutes',
    text: `The drain under your wall has choked, and you and Titus are sent to dig it. You are well in when ${KNOCK}${BREATH}`,
    variants: [
      {
        when: [flag('h1.lift_stuck')],
        text:
          `You and Titus have been sent to dig out the drain. You are well in when ${KNOCK}` +
          'You sit down with your knees up, and breathe through your nose, before you’ve thought. There’s a silence. "Who taught ' +
          'you that?" says Titus.',
      },
    ],
    choices: inTheDark,
  },
  {
    ...SPINE,
    id: 'h2.spine.06_c_titus_other',
    cast: { titus: TITUS },
    conditions: foundGate,
    title: 'Forty minutes',
    text:
      'Two houses share a culvert, and a truce to clear it. Theirs sent Titus. Yours sent you. You are ' +
      `well in when ${KNOCK}${BREATH}`,
    choices: inTheDark,
  },
  {
    ...SPINE,
    id: 'h2.spine.06_d_titus_dead',
    cast: { mate: optional({ color: ['gold'], tags: ['housemate', 'filler'] }) },
    conditions: [
      ...foundGate,
      { k: 'happened', type: 'npc_death', who: 'npc_titus', at: 'loc_institute', within: BEAT_FROM.placement + 5 },
    ],
    title: 'Before the thaw',
    text:
      'Titus has been in the ice house since he died, and has to be buried before the thaw. Nobody will do it, so there’s a ' +
      'rota, and it’s you. You wash him, as it seems wrong not to. There’s a line under his hair, as fine as a thread, that ' +
      'goes the whole way round. In the creases of his hands there’s something gray, under the gold, that soap won’t shift. ' +
      'You know what it is. You’ve seen it on the people who work the lift.',
    choices: [
      {
        label: 'Comb the hair down over it, and bury him',
        effects: [...found('kept'), ...treason(8), rep('fac_sons', 5), morale(2)],
        resultText:
          'The ground is like iron. You do it properly, six feet, and by the end you’ve got it in the creases of your own hands ' +
          'as well. You would have liked to put something on the board. You put Titus. It’s what he answered to.',
      },
      {
        label: 'Have a word with the people who ate at his fire',
        effects: [...found('used'), ...treason(7), debt(-2), morale(-10)],
        resultText:
          'There were eleven of them, and they’d all shared his cup. You only ask how they think it would sound. By the evening ' +
          'your family’s note is on your pillow, with two others that you hadn’t asked for.',
      },
      {
        label: 'Call the Proctors',
        effects: [
          ...found('given'),
          exposure(-15),
          rep('fac_augustus', 12),
          rep('fac_sons', -12),
          morale(-14),
          {
            k: 'kill',
            role: 'mate',
            cause: 'was taken away to be looked at by the Proctors, and was not sent back',
          },
        ],
        resultText:
          'They thank you, and take him away in a crate. Then they take the four who slept nearest to him, to be looked at. Three ' +
          'come back. You’re sent a card, with a line for you to sign, to say that you had noticed nothing at the time.',
      },
    ],
  },
  {
    ...SPINE,
    id: 'h2.spine.06_z_nobody',
    cast: { mate: optional({ color: ['gold'], tags: ['housemate', 'filler'] }) },
    conditions: foundGate,
    title: 'One name each',
    text:
      'There is a Red in the class. The Proctors had it from somebody, who had it from a kitchen, and they’ve looked, and they ' +
      'can’t find one. So you’ve all been given a card and a pencil. You’re to write down one name each, and put it in a hat. ' +
      '"It needn’t be a good reason," says the Proctor. "Go by feel." It’s very quiet. All round you people have put an arm ' +
      'round their card, as if it were an examination.',
    choices: [
      {
        label: 'Leave it blank',
        effects: [
          set('a2.beat6'),
          set(FOUND_FLAG, 'none'),
          rep('fac_augustus', -6),
          standing('fac_telemanus', 6),
          health(-6),
          morale(3),
        ],
        resultText:
          'The cards are numbered. You’re asked to stand in the yard until you have thought of someone. It snows, and then it ' +
          'stops, and you’re told that you may come in, as they’ve had enough of the others.',
      },
      {
        label: 'Write down somebody who won’t be missed',
        effects: [
          set('a2.beat6'),
          set(FOUND_FLAG, 'none'),
          rep('fac_augustus', 8),
          morale(-14),
          {
            k: 'kill',
            role: 'mate',
            cause: 'was named by nine classmates in a hat, and died while the Proctors were making sure',
          },
        ],
        resultText:
          'Nine other people have thought of the same one. It’s taken as proof. They were Gold all the way through, it turns out ' +
          'afterwards. There’s a notice about it, regretting the inconvenience.',
      },
      {
        label: 'Write down your own',
        effects: [
          set('a2.beat6'),
          set(FOUND_FLAG, 'none'),
          {
            k: 'roll',
            stat: 'bearing',
            dc: DC.writeOwn,
            pass: [morale(9), standing('fac_telemanus', 10)],
            fail: [health(-14), morale(-5)],
            passText:
              'The Proctor reads it out before seeing what it is. There’s a snort from the back, and then the whole hall goes. It ' +
              'can’t be done again after that. The hat goes back to being a hat.',
            failText:
              'They take it seriously. You’re two days in a room with a Yellow and a lamp. At the end of it you’re given a ' +
              'certificate, saying what you are.',
          },
        ],
      },
    ],
  },
];

// ---------------------------------------------------------------------------------------------------------------
// The confrontation: exposure at the top. The file has come after you, and so, if you let them, has your parent.

const ACCUSED = 'h2.accused';
const letOff = (to: number): Effect[] => [exposure(to - CONFRONT_EXPOSURE), set(ACCUSED)];
const exposedEnd = (text: string): Effect => ({ k: 'end', status: 'exposed', text });

const accusation = (c: Pick<EventDef, 'id' | 'conditions' | 'text' | 'variants'>): EventDef => ({
  ...SPINE,
  trigger: 'confrontation',
  cast: { parent: optional(PARENT), ares: optional({ tags: ['ares'] }) },
  title: 'What it adds up to',
  ...c,
  choices: [
    {
      label: 'Find the mistake in it',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: DC.lie,
          pass: [
            ...letOff(CONFRONT_RESET),
            personal('{player.name} was accused before the class on Olympus, and corrected the file.'),
          ],
          fail: [
            exposedEnd(
              'You find one, on the second page, and point it out. The Proctor thanks you, and alters the date. That is all ' +
                'that was wrong with it. Nobody in the hall will look at you, and it’s so exactly like the way that nobody ' +
                'looked at the empty places at breakfast that you nearly laugh. A car has already been sent to Agea. It ' +
                'isn’t for you.',
            ),
          ],
          passText:
            'There is one, on the second page. It’s only a date. You’re so civil about it, and so bored, that they go back to ' +
            'check the first page, and then they’ve lost their place. You ask if you may go up. You hold on to the banister ' +
            'the whole way.',
        },
      ],
    },
    {
      label: 'Let your parent answer it',
      requires: [alive('parent')],
      effects: [
        ...letOff(HEIR_CONFRONT_RESET),
        set('h1.parent_took'),
        {
          k: 'kill',
          role: 'parent',
          cause:
            'stood up in the dining hall of the Institute, said that it was all their doing, and was hanged at Agea',
        },
        debt(2),
        morale(-20),
      ],
      resultText:
        'They have been sent for, it seems. They’re standing at the back, in the good coat. "I keep those books," they say, before ' +
        'you’ve opened your mouth. "Nobody else touches them." They come down between the tables, and stop, and do up your top ' +
        'button. Then they ask which door.',
    },
    {
      label: 'Look at the Proctor in the wolf pelt',
      // Ares spends his one joke on somebody who has never sold a cellar.
      requires: [alive('ares'), notFlag('a2.ares_saved'), notFlag('h1.cellar_told')],
      effects: [...letOff(CONFRONT_RESET), set('a2.ares_saved'), opinion('ares', -10), morale(-6)],
      resultText:
        'He starts to laugh. He laughs until he has to put his feet down off the table. "It’s an exercise," he says. "I wrote it ' +
        'myself. I wanted to see which of you would sit there and believe it." There’s a roar. When he goes by you he isn’t ' +
        'smiling. "I’d only the one of those," he says.',
    },
    {
      label: 'Say that it’s all correct',
      effects: [
        // Owning up buys the others off, as it does in Act 1.
        set(FAMILY_ANSWERED_FLAG),
        set(FAMILY_SPARED_FLAG),
        exposedEnd(
          'You ask for the pencil, and initial each page, as one does with an account. The Proctor watches you do it. "And your ' +
            'people?" says the Proctor. You say that they can’t add. Nobody has ever said such a thing about your house. It’s so ' +
            'clearly meant to be on record that they put it on record, and nobody goes to Agea after all. You give back the ' +
            'pencil.',
        ),
      ],
    },
  ],
});

const confrontation: EventDef[] = [
  accusation({
    id: 'h2.spine.x_confrontation',
    conditions: [notFlag(ACCUSED)],
    text:
      'They do it in the dining hall, after the plates have gone, so as not to keep people from their work. The whole class is ' +
      'asked to stay. One of the Proctors, it seems, does read the Board’s letters. There’s a file. They read out what you’ve ' +
      'done, with the dates, in the voice for notices, and it’s all quite accurate. "Your house is so good at figures," says ' +
      'the Proctor at the end. "We wondered what you’d say it adds up to."',
  }),
  accusation({
    id: 'h2.spine.x_confrontation_again',
    conditions: [flag(ACCUSED)],
    text:
      'The plates have gone, and the whole class has been asked to stay again. This time nobody pretends to be surprised, and ' +
      'they have left you a chair in the middle by itself. The file has been retyped. It’s got a cover. "We had some trouble ' +
      'with the arithmetic, last time," says the Proctor, "so we’ve had it checked by somebody outside." They pass you a copy ' +
      'so that you can follow.',
  }),
];

// ---------------------------------------------------------------------------------------------------------------
// Beat 7: Placement. A house bids by paying what your family owes, so refusing one is refusing it for them. The parent
// is at the rail if they are alive ('_a_'); '_b_' is the same day without them.

interface Patron {
  fac: FacId;
  name: string;
  label: string;
  /** Loans they take off your family, and what your family's own lord makes of it. */
  pays: number;
  slights: number;
  result: string;
}

const AUGUSTUS: Patron = {
  fac: 'fac_augustus',
  name: 'House Augustus',
  label: 'House Augustus, who will let the debt sleep',
  pays: 2,
  slights: 0,
  result:
    'They won’t pay it. They will only stop asking, which costs them nothing, and can be taken up again at any time. That’s how ' +
    'one keeps a small house. You are given a pin with a lion on it. It goes on over the pear tree, and covers it.',
};
const BELLONA: Patron = {
  fac: 'fac_bellona',
  name: 'House Bellona',
  label: 'House Bellona, who will pay half of it now',
  pays: 3,
  slights: -8,
  result:
    'Half today, says the eagle’s man, and the other half when you’ve killed somebody. It’s said as a pleasantry. The Silver ' +
    'writes it down as said. Along the row the envoy of Augustus, whose house yours has been sworn to for a hundred years, ' +
    'closes a notebook.',
};
const TELEMANUS: Patron = {
  fac: 'fac_telemanus',
  name: 'House Telemanus',
  label: 'House Telemanus, who will pay it in coin',
  pays: 4,
  slights: -5,
  result:
    'They pay the whole of it out of a bag, in coin, on the edge of the platform, and are so embarrassed that they give you too ' +
    'much. Nobody asks what you’re good for. They ask if you have had anything to eat. You could bear it better if they were ' +
    'less kind, having been counting what you’ll have to hide from them.',
};
const JULII: Patron = {
  fac: 'fac_julii',
  name: 'House Julii',
  label: 'House Julii, who will buy the debt',
  pays: 6,
  slights: -6,
  result:
    'They don’t pay the debt. They buy it. It’s the same sum, and your family will be asked for it from now on by somebody much ' +
    'nicer. The Julii own the shop, and the spoons, and now the people who hire the spoons. You’re told that you have gone for ' +
    'rather more than was expected.',
};

const bidding = (p: Patron): Condition[] => [
  { k: 'rep', fac: p.fac, op: '>=', v: PLACEMENT_REP },
  { k: 'faction', fac: p.fac, field: 'alive', op: '==', v: true },
];
const placedWith = (fac: FacId, name: string): Effect[] => [
  set('a2.placed', fac),
  world(`{player.name} left the Institute a Peerless Scarred, placed with ${name}.`),
  { k: 'setAct', act: 3 },
];
const accept = (p: Patron): ChoiceDef => ({
  label: p.label,
  requires: bidding(p),
  effects: [
    standing(p.fac, 10),
    debt(-p.pays),
    opinion('parent', p.slights === 0 ? 10 : -4),
    ...(p.slights === 0 ? [] : [rep('fac_augustus', p.slights)]),
    morale(4),
    ...placedWith(p.fac, p.name),
  ],
  resultText: p.result,
});

const FLEET: Effect[] = [
  set('a2.placed', 'fleet'),
  standing('fac_sovereign', 10),
  world('{player.name} left the Institute a Peerless Scarred, placed in the Sovereign’s fleet.'),
  { k: 'setAct', act: 3 },
];
const toTheSons = (label: string): ChoiceDef => ({
  label,
  requires: [withSons],
  effects: [
    set('a2.placed', 'sons'),
    rep('fac_sons', 10),
    rep('fac_augustus', -15),
    opinion('parent', -25),
    debt(3),
    morale(-6),
    world('{player.name} left the Institute unplaced, and was not seen again in any house that keeps a register.'),
    { k: 'setAct', act: 3 },
  ],
  resultText:
    'The Browns are washing up. One of them moves a crate, without looking round, and there’s a stair behind it. By the time the ' +
    'wine is warm, everybody has understood that you aren’t coming back, and the Silver has gone over to the rail. You can’t ' +
    'hear what’s said. You hear the notebook shut.',
});

type Rail = 'a' | 'b';
const offersId = (r: Rail): string => `h2.spine.07_${r}_offers`;
const moreId = (r: Rail): string => `h2.spine.07_${r}_more`;
const refuseId = (r: Rail): string => `h2.spine.07_${r}_refuse`;
const atRail = (r: Rail): Pick<EventDef, 'cast'> => ({ cast: { parent: r === 'a' ? PARENT : optional(PARENT) } });

const placementGate = gate('a2.beat6', 'a2.placed', BEAT_FROM.placement);
const anyBid: Condition = {
  k: 'any',
  of: [AUGUSTUS, BELLONA, TELEMANUS, JULII].map((p): Condition => ({ k: 'all', of: bidding(p) })),
};
const placementCard = { ...SPINE, title: 'Placement' } as const;
const refuse = (r: Rail): ChoiceDef => ({ label: 'Refuse them all', effects: [chain(refuseId(r))] });

const RAIL: Record<Rail, Pick<EventDef, 'text' | 'variants'>> = {
  a: {
    text:
      'The year is over. What’s left of the 542nd stands in a row on Olympus, washed, each with a card pinned on, while the great ' +
      'houses walk up and down. {parent.firstName} has come up for it in the good coat, and stands at the rail next to a Silver ' +
      'with a notebook. They aren’t together. They’re only waiting for the same thing. A lord stops, and reads your card, and ' +
      'looks across at {parent.firstName}, and asks what’s owing.',
    variants: [
      {
        when: [flag('a2.offers')],
        text:
          'You come back along the row to where you started. The lords have gone on a little way. They’ll come back if you catch ' +
          'an eye. At the rail {parent.firstName} is explaining something about you to the Silver, with both hands, about the ' +
          'height that you were when you learned long division.',
      },
      {
        when: [flagIs(FOUND_DID_FLAG, 'given'), notFlag('a2.offers')],
        text:
          'The year is over, and the 542nd stands in a row on Olympus with cards pinned on, being looked at. Yours has an extra ' +
          'line. *Found the Red*, it says. The lords stop at it, and shake your hand, and wipe theirs. {parent.firstName} is at ' +
          'the rail in the good coat, next to a Silver with a notebook, and has been told about it, and is standing very ' +
          'straight. The first lord turns, and asks across the grass what’s owing.',
      },
    ],
  },
  b: {
    text:
      'The year is over. What’s left of the 542nd stands in a row on Olympus, washed, each with a card pinned on, while the great ' +
      'houses walk up and down. The families are along the rail. There’s nobody at it for you but a Silver with a notebook, who ' +
      'nods. A lord stops, and reads your card, and turns it over to see if there’s more. Then they go across to the Silver, ' +
      'and ask what’s owing.',
    variants: [
      {
        when: [flag('a2.offers')],
        text:
          'You come back along the row to where you started. The lords have gone on a little way. They will come back if you catch ' +
          'an eye. The Silver at the rail turns over to a clean page, and waits, and gives you an encouraging sort of look.',
      },
    ],
  },
};

const placement: EventDef[] = [
  ...(['a', 'b'] as const).flatMap((r): EventDef[] => [
    {
      ...placementCard,
      ...atRail(r),
      id: offersId(r),
      conditions: [...placementGate, anyBid],
      ...RAIL[r],
      choices: [
        accept(AUGUSTUS),
        accept(BELLONA),
        // Once only, or a player could walk up and down the row for ever.
        {
          label: 'See who else is bidding',
          requires: [notFlag('a2.offers')],
          effects: [set('a2.offers'), chain(moreId(r))],
        },
        refuse(r),
      ],
    },
    {
      ...placementCard,
      ...atRail(r),
      id: moreId(r),
      trigger: 'chain',
      conditions: [flag('a2.offers'), notFlag('a2.placed')],
      text:
        'Further along are the ones who don’t push. A Telemanus, sweating in a collar, is trying to read your card without seeming ' +
        'to. Next to them stands somebody from the Julii, who has no need to read it, and has already been over to the Silver ' +
        'and had a look at the total.',
      choices: [
        accept(TELEMANUS),
        accept(JULII),
        { label: 'Go back to where you were', effects: [chain(offersId(r))] },
        refuse(r),
      ],
    },
    {
      ...placementCard,
      ...atRail(r),
      id: refuseId(r),
      trigger: 'chain',
      conditions: [notFlag('a2.placed')],
      title: 'No, thank you',
      text:
        r === 'a'
          ? 'It goes quiet along the row. One doesn’t, you see. At the rail the Silver has turned to {parent.firstName}, with every ' +
            'sign of sympathy, and has begun to go down the page. {parent.firstName} is looking at you over the top of the ' +
            'notebook. They aren’t angry. They’ve put up a hand to their collar, as they do, to see if it’s straight. There ' +
            'are still the fleet’s tables, by the gate, and they will take anybody.'
          : 'It goes quiet along the row. One doesn’t, you see. The Silver at the rail puts down the date, and rules a line, and ' +
            'you know the house in Agea it is being ruled under. There are still the fleet’s tables, by the gate. They take ' +
            'anybody.',
      choices: [
        {
          label: 'Sign on with the Sovereign’s fleet',
          effects: [debt(1), opinion('parent', -12), rep('fac_augustus', -8), morale(-3), ...FLEET],
          resultText:
            'It’s a folding table and a queue. They ask if you have all your teeth. The pay is sent home on the first of the month, ' +
            'and will cover the interest, very nearly. You are a lieutenant. Nobody has bought you, and it’s your family who’ll be ' +
            'told what that costs.',
        },
        toTheSons('Go out through the kitchens, to the Sons'),
        {
          label: 'Say that you spoke too soon',
          requires: [notFlag('h2.spoke')],
          effects: [set('h2.spoke'), morale(-4), chain(offersId(r))],
        },
      ],
    },
    {
      ...placementCard,
      ...atRail(r),
      id: `h2.spine.07_${r}_z_unsought`,
      conditions: [...placementGate, not(anyBid)],
      text:
        r === 'a'
          ? 'The year is over, and the great houses walk up and down the row. They read your card. They look over at the rail, where ' +
            '{parent.firstName} is standing in the good coat next to a Silver with a notebook, and they do the sum, and smile, and ' +
            'go on. By four the row is nearly empty. {parent.firstName} has started to clap for the others, so as to have ' +
            'something to do. An old clerk of Augustus’s is folding up the chairs.'
          : 'The year is over, and the great houses walk up and down the row. They read your card. They go across to a Silver at the ' +
            'rail, who has a notebook, and shows them the total, and they smile at you, and go on. By four the row is nearly ' +
            'empty, and there’s nobody left along the rail but the Silver. An old clerk of Augustus’s is folding up the chairs.',
      choices: [
        {
          label: 'Help the clerk with the chairs, and ask if there’s a place',
          requires: [{ k: 'faction', fac: 'fac_augustus', field: 'alive', op: '==', v: true }],
          effects: [
            rep('fac_augustus', 8),
            debt(-1),
            opinion('parent', 6),
            morale(-4),
            ...placedWith('fac_augustus', 'House Augustus'),
          ],
          resultText:
            '"There’s always the one," says the clerk. "It was your parent, in my day. They did it with the hats." You’re taken on by ' +
            'the quarter, against what’s owed. It isn’t glory. It’s a desk outside a door, and sooner or later somebody comes out ' +
            'of the door in a temper, and needs a person who can count.',
        },
        {
          label: 'Sign on with the Sovereign’s fleet, which takes anybody',
          effects: [opinion('parent', -4), ...FLEET],
          resultText:
            'It’s a folding table by the gate. They ask if you have all your teeth. You’re given a lieutenant’s badge and a tin cup. ' +
            'The pay will go home on the first of each month, and it’ll cover the interest, very nearly.',
        },
        toTheSons('Go out through the kitchens, to the Sons'),
      ],
    },
  ]),
];

export const heirAct2Spine: readonly EventDef[] = [
  ...arrivals,
  ...passages,
  trial,
  ...factions,
  ...knives,
  ...bodies,
  ...siege,
  ...finding,
  ...confrontation,
  ...placement,
];
