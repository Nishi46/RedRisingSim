import { FAMILY_PAID_TAG, FAMILY_RENOUNCED_TAG, FAMILY_TAG_PREFIX, RISING_HOME } from '../../../sim/constants';
import type { ChoiceDef, Condition, Effect, EventDef } from '../../../sim/events/dsl';
import type { NpcId } from '../../../sim/types';
import { KNIFE_FLAG } from '../act3/spine';
import { BOOKS_LOST } from './act3Spine';
import { DC, ENDS_STORY_TAG, STORY_ENDS } from '../act4/opening';
import {
  BEAT_FROM,
  command,
  exposure,
  flag,
  force,
  fromSeason,
  morale,
  notFlag,
  onSide,
  opinion,
  set,
  story,
  trust,
} from '../act4/shared';
import {
  ANSWERED,
  LYKOS_FREE,
  SIBLING_FREE,
  SIGNED,
  SPINE4,
  TREASON,
  at,
  heirOf,
  roll,
  type HeirVersion,
} from './act4Shared';
import { PARENT, any, doubt, flagIs, remember, withSons } from './shared';

// The heir's Act 4, beats 1 to 4 (ticket G.6, docs/GOLD_STORY.md), from either side: the books on the table at Lykos,
// or a pencil at breakfast; the first march, or a town to hold; whether Reds will be led by a hanging order; and what
// winning costs. After beat 1 on the rising side come the letters about what the family has paid (01_p*).
//
// Beat 1 and the letters are the heir's own. The rest are the Red's cards in other words (heirOf). Within a beat the
// first eligible card in id order is drawn, and the last letter needs nobody and nothing, as in act4/opening.ts.

// ---------------------------------------------------------------------------------------------------------------
// Beat 1: the morning after

const morningOf = (side: 'rising' | 'gold'): Condition[] => [
  onSide(side),
  notFlag('a4.beat1'),
  fromSeason(BEAT_FROM.morning),
];
const endHere = (text: string): ChoiceDef => ({
  label: STORY_ENDS,
  tags: [ENDS_STORY_TAG],
  effects: [{ k: 'end', status: 'won', text }],
});

export const HEIR_RISING_END =
  'You stay at Lykos until the winter, reading the books aloud to whoever asks. By then somebody’s daughter has learned ' +
  'the hand, and reads it better. The rising goes on to the next mine, and the one after, without you. At Agea they ' +
  'have taken your house off the rolls. You still wake at six to do the sums, and lie there, and there aren’t any.';
export const HEIR_GOLD_END =
  'You give up your command, and say that it is your health. Other people are sent to see to the mines. The books come ' +
  'up every quarter, and you do them, and they balance. You have a good chair. Some nights you think you can hear ' +
  'somebody down the passage, singing to an iron. You get up and look, and it is only the pipes.';
export const HEIR_KNIFE_END =
  'You have the carpet changed, and give up your command, and say that it is your health. Nobody ever finds out what the ' +
  'four of them were called. It ought to go in a book, so you make a page for it, and rule the lines. It stays in the ' +
  'drawer with the seals. You get it out sometimes. You have never known what to put for the reason.';

const inLykos = (extra: Effect[]): Effect[] => [set('a4.beat1'), { k: 'move', to: RISING_HOME }, ...extra];

const books: EventDef = {
  ...SPINE4,
  id: 'h4.spine.01_morning_a_books',
  title: 'The morning after',
  conditions: [...morningOf('rising'), LYKOS_FREE],
  text:
    'Lykos is theirs, and the drills are off. You came down in the lift with nobody’s leave, and nobody has hit you yet. ' +
    'In the common hall they have put out a table, and on it are the quota books, or what there is of them, brought from ' +
    'the tally office in a wheelbarrow. They have waited for you before opening them. There are people here who can read, ' +
    'it turns out. What they can’t read is your family’s handwriting.',
  variants: [
    {
      when: [SIGNED],
      text:
        'Lykos is theirs, and the drills are off. In the common hall they have put out a table, and on it are the quota ' +
        'books, brought from the tally office in a wheelbarrow. They have waited for you before going on. Some of them can ' +
        'read, it turns out, and one has found your name. She is keeping the place with her thumb. "There’s a lot we can’t ' +
        'make out," she says. "It’s your lot’s writing. So you can do it."',
    },
    {
      when: [flagIs('h1.sons', 'sworn'), withSons],
      text:
        'For years you copied these for the Sons, a page at a time, and it seems that nobody ever told Lykos. The books are ' +
        'on a table in the common hall now, all of them, brought from the tally office in a wheelbarrow. The drills are ' +
        'off. Nine hundred people are looking at you, and you can see them deciding that you are the bailiff. Nobody can ' +
        'read the hand. They would like you to.',
    },
  ],
  choices: [
    {
      label: 'Read them out, all of it, with the names',
      effects: inLykos([command(-10), morale(6), at(RISING_HOME, 'unrest', -10)]),
      resultText:
        'It takes four days. You read out a name, and somebody at the back says who that was. You have been pronouncing ' +
        'some of them wrong. On the third day a boy brings you a cup of water, and puts it down just out of your reach.',
    },
    {
      label: 'Put them in the stove, before they are used on somebody',
      effects: inLykos([command(6), morale(-10), at(RISING_HOME, 'resentment', -10), at(RISING_HOME, 'unrest', 12)]),
      resultText:
        'They burn badly, being good paper. An old woman asks you if her son was in there. You say that he will have been. ' +
        'She asks what it said, and you have to tell her that you don’t remember.',
    },
    {
      label: 'Turn to the page that says where the food is',
      effects: inLykos([force('fac_sons', 'reserve', 8), command(4), trust(-1), at(RISING_HOME, 'resentment', 10)]),
      resultText:
        'Four months of flour, entered as gravel. They have it up in the lift by supper. You are very useful. You hear ' +
        'somebody say so, in the voice one uses of a drill.',
    },
    endHere(HEIR_RISING_END),
  ],
};

const underLykos = heirOf('a4.spine.01_morning_z', {
  text:
    'It has gone wrong already. Lykos is shut again, and you spend the morning in an old gallery underneath it, with the ' +
    'people who got out. You do what you know how to do. So many rifles, so many who can use one, so much flour. It comes ' +
    'to eleven days. You go through it again, and it is still eleven. When you look up they have stopped arguing. They ' +
    'don’t like it that you are the one who knows.',
  choices: {
    1: {
      label: 'Tell them eleven days, and keep them hidden',
      result: 'They make it last nineteen. You watch how it’s done. It isn’t in any of the books.',
    },
    2: {
      label: 'Send every mine what you know: the stores, the gates, the hours',
      result:
        'The runners go out by the vents, with your figures sewn into their hems. Not all of them come back. The ones who ' +
        'do say that people had wanted to know who wrote it.',
    },
    3: { effects: [{ k: 'end', status: 'won', text: HEIR_RISING_END }] },
  },
});

const pencil = (o: { key: string; conditions: Condition[]; sibling?: true; text: string; end: string }): EventDef => ({
  ...SPINE4,
  id: `h4.spine.01_morning_${o.key}`,
  title: 'A tick will do',
  ...(o.sibling ? { cast: { sibling: SIBLING_FREE } } : {}),
  conditions: [...morningOf('gold'), ...o.conditions],
  text: o.text,
  variants: [{ when: [flag(BOOKS_LOST)], text: o.text.replace('Yours is the house', 'Yours was the house') }],
  choices: [
    {
      label: 'Tick twenty names',
      effects: [
        set('a4.beat1'),
        exposure(-12),
        command(6),
        morale(-16),
        trust(-1),
        at(RISING_HOME, 'resentment', 10),
        at('here', 'resentment', 8),
        story('Twenty bargemen of Lykos were hanged from a gate, off a list that {player.name} had ticked.', 'world'),
        ...(o.sibling ? [doubt(-1), opinion('sibling', 5)] : []),
      ],
      resultText:
        'You do it alphabetically, so that it won’t be you who chose. You get as far as D. You hear later that they ' +
        'thought this was witty.',
    },
    {
      label: 'Tick twenty who died in the spring',
      tags: TREASON,
      effects: [
        set('a4.beat1'),
        roll(
          'cunning',
          DC.porters,
          [
            [exposure(-3), trust(1), morale(4), ...(o.sibling ? [doubt(1)] : [])],
            'They stand in the yard for an hour calling out the names, and nobody steps forward. It goes into the report as ' +
              'a mass escape.',
          ],
          [
            [exposure(9), command(-6)],
            '"This one was hanged in April," says the clerk, who has an excellent memory. "By your house." They tick their ' +
              'own twenty. It isn’t hard. They only wanted you to have the pleasure.',
          ],
        ),
      ],
    },
    {
      label: 'Ask them for the command against Lykos instead',
      effects: [set('a4.beat1'), command(12), exposure(3), morale(-8), trust(-1)],
      resultText:
        'They are so pleased to give it to somebody that they forget the pencil. The two hundred are let go in the end, by ' +
        'a clerk who needs the yard. You have an army now. You know what the other one is having for dinner, to the ounce.',
    },
    endHere(o.end),
  ],
});

const TWENTY =
  '"We’ve two hundred of them up here, off the ore barges, and we thought twenty. From the gate. You’d know which of ' +
  'them would be missed." They have brought you the list, and a pencil.';
const morningGold: EventDef[] = [
  pencil({
    key: 'g1_knife',
    conditions: [flag(KNIFE_FLAG)],
    text:
      'They have changed the carpet where the Sons died. Nobody at breakfast mentions it. The mines have risen, and there ' +
      'is an army in Lykos. "Yours is the house with the books," says the general, finding you down the table. He looks ' +
      `relieved. ${TWENTY} "I should think you’d enjoy it," he adds. "After the other night."`,
    end: HEIR_KNIFE_END,
  }),
  pencil({
    key: 'g2_sibling',
    sibling: true,
    conditions: [],
    text:
      'It is on every screen at breakfast. The mines have risen, and there is an army in Lykos. "Yours is the house with the ' +
      `books," says the general, finding you down the table. He looks relieved. ${TWENTY} {sibling.firstName}, who has had ` +
      'a company of their own for nine days, leans over to see how it is done.',
    end: HEIR_GOLD_END,
  }),
  pencil({
    key: 'g3',
    conditions: [],
    text:
      'It is on every screen at breakfast. The mines have risen, and there is an army in Lykos. Nobody has touched the ' +
      'eggs. "Yours is the house with the books," says the general, finding you down the table. He looks relieved. ' +
      `${TWENTY} "Just a tick," he says. "It needn’t be neat."`,
    end: HEIR_GOLD_END,
  }),
];

// ---------------------------------------------------------------------------------------------------------------
// What the family has paid. It comes after your treason is out, at the Strike or at beat 5, and no more than twice.

const LETTERS_MAX = 2;
const LETTER_WITHIN = 4;
const told: Effect = { k: 'bump', flag: 'h4.paid', d: 1, min: 0, max: LETTERS_MAX };
const letterGate: Condition[] = [
  onSide('rising'),
  ANSWERED,
  flag('a4.beat1'),
  { k: 'not', c: { k: 'flag', flag: 'h4.paid', op: '>=', v: LETTERS_MAX } },
];
const putToDeath = (who: NpcId): Condition => ({
  k: 'happened',
  type: 'npc_death',
  who,
  tag: `${FAMILY_TAG_PREFIX}killed`,
  within: LETTER_WITHIN,
});
const punished = (fate: 'stripped' | 'renounced', who: NpcId): Condition => ({
  k: 'happened',
  type: 'story',
  who,
  tag: `${FAMILY_TAG_PREFIX}${fate}`,
  within: LETTER_WITHIN,
});

const letters: EventDef[] = [
  {
    ...SPINE4,
    id: 'h4.spine.01_p1_parent_killed',
    title: 'The page with the weather',
    conditions: [...letterGate, putToDeath('npc_heir_parent')],
    text:
      'It is in the Agea sheet, on the page with the weather. Your parent has been put to death for what you did. They were ' +
      'asked if they had anything to say, it says, and they asked what time it was. They never could bear to be kept ' +
      'waiting. Somebody has left the sheet on your bunk, folded, so that you would see the other side of it first.',
    choices: [
      {
        label: 'Go and count the boots, since it is your morning for the boots',
        effects: [told, command(4), morale(-5)],
        resultText:
          'There ought to be four hundred. You make it three hundred and ninety-nine. You go on looking for the other one ' +
          'until somebody takes you by the arm.',
      },
      {
        label: 'Tell the people you eat with',
        effects: [told, trust(1), morale(-3)],
        resultText:
          '"What did they do?" says somebody. You say that they kept the books. Nobody speaks for a bit. Then the one with ' +
          'the teapot fills your cup. Not quite to the top.',
      },
    ],
  },
  {
    ...SPINE4,
    id: 'h4.spine.01_p2_sibling_killed',
    title: 'A parcel',
    conditions: [...letterGate, putToDeath('npc_heir_sibling')],
    text:
      'There is a parcel for you, sent through the lines, very correctly, with a customs form. Your sibling was put to ' +
      'death for being your sibling. These are the effects. There is a razor, and a pair of gloves, and the Institute ' +
      'handbook, which falls open by itself. On the form, where it says value, somebody has put: nil.',
    choices: [
      {
        label: 'Read what they wrote inside the cover',
        effects: [told, morale(-6), command(2)],
        resultText: 'It’s only their name. They have done it four times, to get it right.',
      },
      {
        label: 'Sign for the parcel, and send back the form',
        effects: [told, morale(-4), command(-2)],
        resultText: 'The messenger is waiting. You put a line through nil. You can’t think what to write instead.',
      },
    ],
  },
  {
    ...SPINE4,
    id: 'h4.spine.01_p3_nurse_killed',
    title: 'For having served',
    conditions: [...letterGate, putToDeath('npc_heir_nurse')],
    text:
      'They have hanged your nurse. It was for having served a traitor’s house. A Brown from the same street has walked nine ' +
      'days to tell you, and won’t sit down. It was quite quick, the Brown says. They had been asked where you were, and ' +
      'said that you’d be wherever you had left your gloves. There is a thimble. The Brown was told that you were to have it.',
    choices: [
      {
        label: 'Put it on',
        effects: [told, morale(-4), command(3)],
        resultText: 'It’s too small. It always was. You used to wear it on your thumb, and be a giant.',
      },
      {
        label: 'Ask what they were charged with, exactly',
        effects: [told, morale(-4), trust(1)],
        resultText:
          '"Making beds," says the Brown. "That’s what it said. It had the dates." It is a long way back. You find the ' +
          'Brown a blanket and a cart, and the Reds, who don’t give up a cart for you, give it up for that.',
      },
    ],
  },
  {
    ...SPINE4,
    id: 'h4.spine.01_p4_parent_renounced',
    title: 'No kin of theirs',
    cast: { parent: { ...PARENT, tags: [...(PARENT.tags ?? []), FAMILY_RENOUNCED_TAG] } },
    conditions: [...letterGate, punished('renounced', 'npc_heir_parent')],
    text:
      '{parent.firstName} has sworn, in front of everyone, that you are no child of theirs. They play it on every wavelength, ' +
      'and the cook has a set. It’s a good clear voice. There were two births, says {parent.firstName}, and one was a ' +
      'mistake in the books. Then you can hear a page turn. There wasn’t a second page. You know, because you know how long ' +
      'they can talk without taking a breath.',
    choices: [
      {
        label: 'Answer on the same wavelength that it is quite true',
        effects: [told, opinion('parent', 15), morale(-3), command(-3)],
        resultText:
          'You say that you never had a family. You do it in one breath, as you were taught. It ought to keep the roof on.',
      },
      {
        label: 'Ask the cook to turn it off',
        effects: [told, morale(-2)],
        resultText:
          'The cook does, and then goes on wiping the same pot. "Mine said that," says the cook. "When I went for a cook. ' +
          'She came round."',
      },
    ],
  },
  {
    ...SPINE4,
    id: 'h4.spine.01_p5_parent_stripped',
    title: 'On the back of a bill',
    cast: { parent: { ...PARENT, tags: [...(PARENT.tags ?? []), FAMILY_PAID_TAG] } },
    conditions: [...letterGate, punished('stripped', 'npc_heir_parent')],
    text:
      'There is a letter from {parent.firstName}, on the back of a grocer’s bill. They have taken away the quota books. ' +
      'The house has been struck off the rolls, after nine generations, by a clerk whom {parent.firstName} trained. "He ' +
      'blotted it," writes {parent.firstName}. "I don’t ask you why. I taught you to add up, and I suppose you did." There ' +
      'is a line at the bottom, squeezed in. It wants to know if you have a warm coat.',
    choices: [
      {
        label: 'Write back that you have',
        effects: [told, opinion('parent', 12), morale(4), command(-2)],
        resultText:
          'You cover two sides, and it is all about the coat. The Sons read it before it goes, and the one who reads it ' +
          'hands it back and says that you’ve missed out a comma.',
      },
      {
        label: 'Write back, and tell them why',
        effects: [
          told,
          opinion('parent', -6),
          morale(6),
          remember('parent', 'witnessed', 'you wrote from the mines and told them why'),
        ],
        resultText:
          'It takes you all night, and it comes to six lines. The answer is on another bill. "Yes," it says. "I see that. ' +
          'You might have waited until I was dead."',
      },
      {
        label: 'Leave it unanswered, for their sake',
        effects: [told, morale(-4), command(3)],
        resultText: 'Letters from you are evidence. You are nearly sure that they’ll have worked that out.',
      },
    ],
  },
];

// ---------------------------------------------------------------------------------------------------------------
// Beat 2: the first march, or a town to hold

const SONS_DOUBT: Condition = { k: 'flag', flag: 'a3.sons_trust', op: '<=', v: 1 };

const marchVersion = (named: boolean): HeirVersion => {
  const who = named ? '{second.name}' : 'an old driller';
  const them = named ? '{second.firstName}' : 'the driller';
  return {
    text:
      'You have drawn the roads on the back of a loss table. The one that goes anywhere goes to {place}, which is the ' +
      'thinnest held of anything you can reach. You explain it to them twice, very clearly. Nobody moves. Then ' +
      `${who} says it over again, in half as many words, and they all get up. "It’s not the plan," ${them} tells you, at ` +
      'the door. "They like the plan."',
    variants: [
      {
        when: [SONS_DOUBT],
        text:
          'The cells have sent you a map with {place} ringed in red. With it, by mistake, is a note meant for somebody else, ' +
          'asking what your face did when you saw it. They’re right about {place}, though: it is the thinnest held of ' +
          `anything you can reach. You say so. Nobody moves, until ${who} says so too. "It’s a good road," says ${them}, ` +
          'afterwards. "It’s only who was pointing."',
      },
    ],
    choices: {
      1: {
        result:
          'The column goes out on the {place} road singing. It is a song about a Gold and a lift shaft. By the second mile ' +
          'you have the chorus.',
      },
      2: {
        pass:
          'Nobody looks at a sweeper. You never did. By the time the column sets out, half the guns on that side of {place} ' +
          'will not fire, and the sweepers have gone home.',
      },
    },
  };
};

const firstMarch: EventDef[] = [
  ...(['a_lieutenant', 'b_cell', 'c_alone'] as const).flatMap((key) =>
    (['1_roads', '2_road'] as const).map((roads) =>
      heirOf(`a4.spine.02_march_${key}_${roads}`, marchVersion(key !== 'c_alone')),
    ),
  ),
  heirOf('a4.spine.02_march_other'),
  heirOf('a4.spine.02_march_y_lost', {
    text:
      'The Sons do not hold a single town tonight. Lykos is behind wire again, and what is left of the army is living ' +
      'underneath it, in galleries that nobody ever mapped. That isn’t quite so. Your family has them down: nine, ten and ' +
      'eleven, "worked out", with a line through. Through the rock you can hear boots, and a kettle. According to the ' +
      'plan there is a way up. According to the plan it comes out in a pantry.',
  }),
  heirOf('a4.spine.02_march_z'),
];

const holdVersion = (reads: string): HeirVersion => ({
  text:
    `The order is two lines long. The rising wants {place}, and you are to see that it doesn’t get it. ${reads} With the order` +
    ' comes the {place} ledger, because they know your house’s trade: so many mouths, so many loaves, so many who have ' +
    'been heard to talk. You haven’t unpacked yet, and you could tell anybody what {place} had for breakfast.',
  choices: {
    2: {
      pass:
        'You make it sound like strategy. They eat, and they sandbag their own street, and some of them will stand on it ' +
        'with your soldiers when the Sons come. A baker shakes your hand. You had put him down as talk.',
    },
    3: { treason: true },
  },
});
const lieutenantReads = '{second.name} reads it over your arm, and goes to look at the walls.';

const firstTown: EventDef[] = [
  heirOf('a4.spine.02_hold_a_lieutenant', {
    ...holdVersion(
      '{second.firstName} has asked to come with you, and been given leave, and has already found out which roofs.',
    ),
    id: 'h4.spine.02_hold_0_sibling',
    // The shared cards about 'a4-second' let you give them to the inquiry, as one would a stranger.
    untag: 'a4-second',
    cast: { second: SIBLING_FREE },
  }),
  heirOf('a4.spine.02_hold_a_lieutenant', holdVersion(lieutenantReads)),
  heirOf('a4.spine.02_hold_b_sergeant', holdVersion(lieutenantReads)),
  heirOf('a4.spine.02_hold_c_alone', holdVersion('You read it twice, for company.')),
  heirOf('a4.spine.02_hold_d_retake', {
    choices: {
      1: {
        result:
          'You go in with the first company. A window at a time, a stair at a time. They shout to each other by name as they ' +
          'fall back. You find that you know how most of them are spelt.',
      },
      3: { treason: true },
    },
  }),
  heirOf('a4.spine.02_hold_y_over', {
    text:
      'It is over, they say at dinner. The Sons do not hold a town anywhere. You are given the watch on Lykos, which is what ' +
      'one gives an officer when there is nothing left to do: a wire fence, a gatehouse, and a hole in the ground. You know ' +
      'how many are down there. You’ve seen what is being sent in, too, in loaves, and you have divided it. The gate is ' +
      'locked at ten. You have the key.',
    choices: { 2: { treason: true } },
  }),
  heirOf('a4.spine.02_hold_z'),
];

// ---------------------------------------------------------------------------------------------------------------
// Beat 3: whether they will be led by you, or a name that somebody knows

const ORDER_READ =
  'They have put up with you for a season, and now there is a meeting about it. It’s in a laundry, with three hundred ' +
  'people sitting on the tubs.';
const askNames = {
  label: 'Let anybody who wants to come up and ask you about a name',
  result:
    'It takes until midnight. They come up one at a time, and say who. You know more of them than you had hoped to, and can ' +
    'tell them which column. A child asks what a column is.',
};
const account = {
  label: 'Tell them what you did, and what you didn’t, and in which years',
  fail:
    'You have a beautiful speaking voice. You can hear it yourself. They have all been read to in a voice like that, ' +
    'generally from a balcony.',
};
const accountPass =
  'You go through it as one goes through an account, with nothing carried over. It isn’t long. "Is that all of it?" says ' +
  'somebody. You say that it is all of yours.';

const whoseOrders: EventDef[] = [
  heirOf('a4.spine.03_mask_b_cell', {
    id: 'h4.spine.03_orders_a_cell',
    title: 'Next to, and under',
    text:
      `${ORDER_READ} {rival.name}, who leads a cell, has brought something to read out. It is a hanging order from Lykos with ` +
      'your family’s name at the bottom. {rival.firstName} reads it well, and leaves nothing out, and passes it along the ' +
      'front row so that they can see the hand. "I’ll fight next to that," says {rival.firstName}. "I won’t fight under it."',
    variants: [
      {
        when: [SIGNED],
        text:
          `${ORDER_READ} {rival.name}, who leads a cell, has brought something to read out. It is a hanging order from Lykos, ` +
          'and it’s one of yours. {rival.firstName} reads it well, right down to the signature, and passes it along the ' +
          'front row. It is a very neat signature. "I’ll fight next to that," says {rival.firstName}. "I won’t fight under ' +
          'it."',
      },
      {
        when: [any(flagIs('h1.list', 'struck'), flagIs('h1.list', 'bought')), { k: 'not', c: SIGNED }],
        text:
          `${ORDER_READ} Somebody has been telling them that you once saved a Red from the rope. "One," says {rival.name}, who ` +
          'leads a cell. {rival.firstName} has brought the rest of them, with your family’s name on ' +
          'every one, and deals them out along the front row like cards. It takes some time. "I’ll fight next to ' +
          'that," says {rival.firstName}, at the end. "I won’t fight under it."',
      },
    ],
    choices: {
      1: askNames,
      2: { ...account, pass: `${accountPass} {rival.firstName} doesn’t clap, but sits down.` },
      3: {
        result:
          'It is done in a minute, by people with rifles, in front of everyone. It is how your family would have done it, only ' +
          'quicker. {rival.firstName} looks at you a last time, to be sure of knowing you again.',
      },
    },
  }),
  heirOf('a4.spine.03_mask_z', {
    id: 'h4.spine.03_orders_z',
    title: 'Next to, and under',
    text:
      `${ORDER_READ} Somebody has pinned a hanging order to the wall behind you. You know without turning round that it has ` +
      'your family’s name at the bottom, because you can see them reading it over your shoulder. Then a voice from the back, ' +
      'not even angry: "We’ll fight next to that. We’ll not fight under it." A third of them are already looking at the door.',
    choices: { 1: askNames, 2: { ...account, pass: accountPass } },
  }),
];

const TRUCE = 'There is an hour’s truce, to carry off the wounded.';
const signatureChoices = (named: boolean): HeirVersion['choices'] => {
  const them = named ? '{rival.firstName}' : 'the bearer';
  return {
    1: {
      pass:
        `"It", you say, and your sergeant laughs. Over there ${them} folds the form up small, so that the name is on the ` +
        'inside, and puts it away.',
      fail:
        'You start to say something, and it has "sorry" in it. The sergeant hears. ' +
        `So does ${them}, who looks at you as one would at a dog that had stood up and spoken.`,
    },
    2: {
      label: 'Ask what the brother was called',
      result:
        'It is a short name. You say it back, to be sure that you have it right. The stretcher goes across with one end lower ' +
        'than the other, because one of the people carrying it keeps looking round.',
    },
    3: {
      result:
        'One shot, and the white cloth goes down with the pole. Your officers are startled, and then impressed. Somebody ' +
        'picks up the form and files it. It has been signed, after all.',
    },
  };
};

const signature = (redId: string, id: string, who: string): EventDef =>
  heirOf(redId, {
    id,
    title: 'Sign here',
    text:
      `${TRUCE} The Red who comes for theirs is ${who}, {rival.name}, with a white cloth on a drill rod. There is a form, ` +
      'because there is always a form, and you sign it on your knee. {rival.firstName} takes it, and doesn’t go. "I can’t ' +
      'read," says {rival.firstName}. "I know that word, though. The long one, at the end. That was pinned to my brother."',
    variants: [
      {
        when: [SIGNED],
        text:
          `${TRUCE} The Red who comes for theirs is ${who}, {rival.name}, with a white cloth on a drill rod. There is a form, ` +
          'because there is always a form, and you sign it on your knee. {rival.firstName} takes it, and doesn’t go. "I ' +
          'can’t read," says {rival.firstName}. "But I know that. How it goes up at the end. That was pinned to my brother."',
      },
    ],
    choices: signatureChoices(true) ?? {},
    swap: [
      [
        'you answered them in the speech of the deep galleries, with a Gold’s mouth',
        'you asked them, under a white cloth, what their brother was called',
      ],
    ],
  });

const signHere: EventDef[] = [
  signature('a4.spine.03_voice_a_cell', 'h4.spine.03_sign_a_cell', 'a fighter from Lykos'),
  signature('a4.spine.03_voice_b_clan', 'h4.spine.03_sign_b_clan', 'a driller from Lykos'),
  heirOf('a4.spine.03_voice_z', {
    id: 'h4.spine.03_sign_z',
    title: 'Sign here',
    text:
      `${TRUCE} A Red comes across for theirs, bandaged to the eyes, with a white cloth on a drill rod. There is a form, ` +
      'because there is always a form, and you sign it on your knee. The bearer takes it, and doesn’t go. "I can’t read," ' +
      'says the bearer. "I know that word, though. The long one, at the end. That was pinned to my brother."',
    choices: signatureChoices(false) ?? {},
  }),
];

// ---------------------------------------------------------------------------------------------------------------
// Beat 4: what winning costs

const servantsVersion = (named: boolean): HeirVersion => ({
  text:
    'Everything your people need is on the other side of {place}: the road, the grain, enough beds. This morning the Golds ' +
    'there have stood their cooks and sweepers and laundry girls in a line, in front of their own guns, and have sent you a ' +
    'card. "We felt sure that you would like to see some of the staff," it says. ' +
    (named
      ? '{second.name} hands you the glasses, and then watches you, and not the line.'
      : 'You look at them for a long time through the glasses. Somebody has let them bring chairs.'),
  keep: [1],
  choices: {
    1: {
      result:
        'You say it yourself, so that nobody else has to have said it. By noon there is a gap in the line in front of ' +
        '{place}, and the army goes forward through it, looking straight ahead. Nobody will ever ask you again whose side ' +
        'you are on. They move their cups a little, when you sit down.',
    },
    3: {
      pass:
        'They go out by the far gate, with their silver, their swords and their children. Most of the garrison goes with ' +
        'them. Several of them bow to you. Your people line the road, and watch who you have let live, and how many of ' +
        'them you know.',
    },
    4: {
      result:
        'You take the army home the way it came. The old and the very young go first, as they do. There’s a table for it. You ' +
        'used to copy it out.',
    },
  },
});

const SHIFT_BELL =
  'It is worked from the surface, like the fans. Nobody below has ever argued with that bell. They come up in the dark, ' +
  'swearing, with their boots in their hands, and in the morning the gas goes down to nobody. There is an inquiry. It wants ' +
  'to know who had the timetable.';
const gasVersion = (text: string): HeirVersion => ({
  text,
  choices: {
    3: { label: 'Sign, and send the gas down a gallery the book says is empty', treason: true },
    4: { label: 'Have the shift bell rung, at three in the morning', result: SHIFT_BELL, treason: true },
  },
  swap: [
    ['you knocked on the pipes the night before the gas', 'you had the shift bell rung the night before the gas'],
    [
      'Someone knocked the old gas warning on the pipes, and the tunnels were empty by morning.',
      'Someone rang the shift bell at the wrong hour, and the tunnels were empty by morning.',
    ],
  ],
});

const cost: EventDef[] = [
  heirOf('a4.spine.04_cost_a_second', servantsVersion(true)),
  heirOf('a4.spine.04_cost_b', servantsVersion(false)),
  heirOf('a4.spine.04_cost_y_lost', {
    text:
      'The Sons hold nothing now but the dark. Up in Lykos there is a notice on the lift gate. Ten people will hang each ' +
      'morning until you are given up, and they are to be taken from the ration list in order, so that everyone can work ' +
      'out their day. Nobody has given you up. Somebody has copied out the list, and left it where you would find it. They ' +
      'needn’t have. It’s your family’s list. You know what comes next.',
    choices: {
      3: {
        pass:
          'It is one of their own captains, dead of a fever, in your coat, with your ring on. They hang him anyway. The list ' +
          'comes down. Half your own army thinks that it was you, and you get to see how they took it.',
        fail: 'Somebody up there was at school with him. The next morning they start the list again from the top.',
      },
    },
  }),
  heirOf('a4.spine.04_cost_z'),
  heirOf(
    'a4.spine.04_gas_a_lykos',
    gasVersion(
      'The order comes in a flat white envelope. The Sons are sleeping in the deep galleries of Lykos, some four hundred of ' +
        'them, and whoever came down with them. The big fans still run from the surface. Someone has worked out how much gas ' +
        'it would take, and shown the working, and you know the working. It’s out of your family’s book. You did the air for ' +
        'those galleries yourself once, as a lesson. There is a space at the bottom about as long as your name.',
    ),
  ),
  heirOf(
    'a4.spine.04_gas_b_held',
    gasVersion(
      'The order comes in a flat white envelope. The Sons are sleeping in the service tunnels under {place}, some four ' +
        'hundred of them, and whoever lives down there in the ordinary way. Someone has calculated how much gas it would ' +
        'take. "Perhaps you would check the sum," says the note, "as you have the head for it." You do, without meaning to. ' +
        'It’s right. There is a box to tick if you would like photographs, and a space about as long as your name.',
    ),
  ),
  heirOf(
    'a4.spine.04_gas_z',
    gasVersion(
      'The order comes in a flat white envelope. There are Sons in the old workings outside Lykos, some four hundred of ' +
        'them, with their families. Nobody has dug there for a century. Your house has those galleries down as empty, and ' +
        'has been paid for saying so, every quarter. One vent goes down. Someone has worked out how much gas it would take, ' +
        'and shown the working. There is a space at the bottom about as long as your name.',
    ),
  ),
];

export const heirAct4Opening: readonly EventDef[] = [
  books,
  underLykos,
  ...morningGold,
  ...letters,
  ...firstMarch,
  ...firstTown,
  ...whoseOrders,
  ...signHere,
  ...cost,
];
