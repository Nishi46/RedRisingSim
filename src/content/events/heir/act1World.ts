import type { EventDef } from '../../../sim/events/dsl';
import { health, morale, notFlag } from '../act1/spine';
import {
  DIGGER,
  GUILTY,
  PARENT,
  YOUNGER,
  debt,
  doubt,
  exposure,
  lykos,
  lykosHeld,
  opinion,
  rep,
  treason,
} from './shared';

// World reactions for the heir's Act 1: what the last season did, as it reaches a breakfast table in Agea. Each waits
// for the chronicle event it answers. They come beside the season's own card, so each comes once.

const card = { act: 1, kind: 'world', unique: true } as const;

const redFigure: EventDef = {
  ...card,
  id: 'h1.world.red_figure',
  cast: { parent: PARENT },
  conditions: [{ k: 'happened', type: 'quota_shortfall', at: 'loc_lykos' }, lykosHeld],
  title: 'Nine in the hundred',
  text:
    'Lykos has missed its quota. The figure at the bottom of the page is in red, and the ArchGovernor’s office has sent a ' +
    'note asking what your house proposes. "We have to find nine in the hundred," says {parent.firstName}, moving the ' +
    'butter so as to unfold the sheet. "Bread, lamps or doctors. I generally do it with bread. It’s the only one that comes ' +
    'out even."',
  variants: [
    {
      text:
        '"How do you feel about bread?" says {parent.firstName}, behind the red sheet. You say that you like it. "At Lykos," ' +
        'says {parent.firstName}. They have missed the quota down there, and the ArchGovernor’s office would like to know, by ' +
        'noon, where your house means to find nine in the hundred. It has to come off something. It can be bread, or lamps, or ' +
        'doctors. {parent.firstName} has sharpened two pencils, and one of them is for you.',
    },
  ],
  choices: [
    {
      label: 'Take it off the bread',
      effects: [lykos('oppression', 3), lykos('resentment', 5), opinion('parent', 6), morale(-7)],
      resultText:
        'It does come out even. {parent.firstName} is right about that. You finish your toast, since it would be stupid not ' +
        'to.',
    },
    {
      label: 'Take it off the doctors',
      effects: [lykos('resentment', 4), rep('fac_augustus', 2), morale(-4)],
      resultText:
        'It’s a smaller number of people, you explain. {parent.firstName} looks at you with real interest. "That’s just what ' +
        'I used to say," they tell you, "until the winter."',
    },
    {
      label: 'Offer to make it up out of your house’s share',
      effects: [debt(2), opinion('parent', -10), lykos('unrest', -3), morale(3)],
      resultText:
        'It has never been done. The office is so taken aback that it accepts. At Lykos nobody is told, because it would only ' +
        'puzzle them, and {parent.firstName} begins going round the house at night with a pencil, looking at the pictures.',
    },
  ],
};

const levy: EventDef = {
  ...card,
  // An ordinary card, not a reaction: House Augustus is nearly always at war, and a reaction came in nearly every game.
  kind: 'ambient',
  weight: 16,
  id: 'h1.world.levy',
  cast: { parent: PARENT },
  conditions: [{ k: 'atWar', fac: 'fac_augustus' }],
  title: 'Twenty Grays, or the price of twenty',
  text:
    'House Augustus is at war, and has sent round for some of it. Your house’s share is twenty Grays, or the price ' +
    'of twenty. You have four. They stand at your door in turns, and one of them taught you to whistle. "They would go if one ' +
    'asked," says {parent.firstName}, turning the paper over to see if it’s any better on the back.',
  variants: [
    {
      text:
        'There is a band in the street, so there must be a war. The great houses fight it, and the small ones get a letter. ' +
        'Yours has to find twenty Grays by the end of the month, or else what twenty Grays would cost. You have four, on the ' +
        'door, turn about. One of them taught you to whistle. "I could say that they were very good ones," says ' +
        '{parent.firstName}, and puts the letter down on the pile, and then moves it to the top.',
    },
  ],
  choices: [
    {
      label: 'Send the money',
      effects: [debt(2), rep('fac_augustus', 5), opinion('parent', 2)],
      resultText:
        'It is borrowed at a rate that {parent.firstName} says out loud, once, and then doesn’t mention again. The Gray on the ' +
        'door salutes you that evening just as usual. You don’t think they know.',
    },
    {
      label: 'Send the four, and an apology for the sixteen',
      effects: [rep('fac_augustus', 3), morale(-9)],
      resultText:
        'They polish their boots for it. The one who whistles gives you a button to look after. The door has nobody at it now, ' +
        'and you keep hearing it.',
    },
    {
      label: 'Write that your house regrets it can’t',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 13,
          pass: [morale(4), rep('fac_augustus', -4)],
          fail: [rep('fac_augustus', -14), opinion('parent', -8), debt(1), morale(-3)],
          passText:
            'It takes you seven drafts. It’s so sorry, and so loyal, that the office files it under gifts received.',
          failText:
            'It comes back with one word underlined. After that your house’s letters are answered last, and there is a fine for ' +
            'the paper.',
        },
      ],
    },
  ],
};

const smoke: EventDef = {
  ...card,
  id: 'h1.world.smoke',
  cast: { parent: PARENT },
  conditions: [{ k: 'happened', type: 'riot', at: 'loc_lykos' }, lykosHeld],
  title: 'They’ve burned the book',
  text:
    'There has been a riot at Lykos. They went past the ration store, with the bread in it, and burned the tally office. ' +
    '{parent.firstName} takes it hard. "Forty years of figures," says {parent.firstName}, getting their coat. They mean to go ' +
    'down there tonight, and see what can be saved, before the Grays go in and tread on everything. They would like it if you ' +
    'came.',
  choices: [
    {
      label: 'Go down with them',
      effects: [
        opinion('parent', 12),
        {
          k: 'roll',
          stat: 'might',
          dc: 10,
          pass: [health(-8), morale(3)],
          fail: [health(-50), morale(-3)],
          passText:
            'You carry out what there is, in a tin bath, through people who could have stopped you. A woman holds the gate. The ' +
            'pages are burnt round the edges, and the middles are all right. Nobody has said a word to you either way.',
          failText:
            'Half a brick. You never see who. {parent.firstName} carries you up four hundred steps, at their age, with the ' +
            'ledger inside their shirt, and when you wake, it’s your hand that they’re holding.',
        },
      ],
    },
    {
      label: 'Say that nobody should go',
      effects: [opinion('parent', -8), morale(-3), rep('fac_augustus', -4)],
      resultText:
        '{parent.firstName} takes the coat off again, one arm at a time. By the morning there’s nothing left to fetch. The new ' +
        'figures have to be made up out of people’s heads, and they come out rather higher.',
    },
    {
      label: 'Stay, and copy out what you remember of it',
      effects: [morale(-4), { k: 'stat', stat: 'lore', d: 1 }, lykos('resentment', 2)],
      resultText:
        'You remember a great deal. By dawn you’ve got every debt that Lykos owes back on paper, in a fair hand, and ' +
        '{parent.firstName} has come home with singed eyebrows and nothing at all, and weeps, and calls you a treasure.',
    },
  ],
};

/** The books' hanging, when the world carries it out by itself and not your list. */
const holo: EventDef = {
  ...card,
  id: 'h1.world.holo',
  cast: { sibling: YOUNGER },
  conditions: [
    { k: 'happened', type: 'npc_death', at: 'loc_lykos', who: 'npc_eo', tag: 'canon:eo', within: 2 },
    notFlag('h1.beat4'),
  ],
  title: 'The girl at Lykos',
  text:
    'There’s a holo going round. {sibling.firstName} got it from somebody at fencing. It is a girl being hanged at Lykos, a ' +
    'Red, no older than you are, and she’s singing. It is only a minute long. They have hanged people for having it. ' +
    '{sibling.firstName} has watched it over and over and wants to know what the words mean. "She’s in your book," says ' +
    '{sibling.firstName}. "She must be. Isn’t she?"',
  choices: [
    {
      label: 'Look her up',
      effects: [doubt(1), morale(-8), { k: 'stat', stat: 'lore', d: 1 }],
      resultText:
        'She’s there. Weaver, one married bunk, a ration of so much. The line has been ruled off, and in the next ' +
        'column somebody has put what they saved.',
    },
    {
      label: 'Wipe it, and tell {sibling.firstName} to forget it',
      effects: [opinion('sibling', -7), morale(-4), doubt(-1)],
      resultText:
        '"You can’t wipe it," says {sibling.firstName}. "Everyone’s got it." They’re humming at supper. You kick them under ' +
        'the table, and they hum it in a different key.',
    },
    {
      label: 'Watch it with them, once, to the end',
      effects: [opinion('sibling', 6), doubt(1), morale(-4)],
      resultText:
        'At the end somebody comes out of the crowd to pull her feet, because it isn’t a long enough drop. The holo stops. ' +
        '"Why would they do that?" says {sibling.firstName}. You tell them. It’s in the tables.',
    },
  ],
};

const broadcast: EventDef = {
  ...card,
  id: 'h1.world.broadcast',
  cast: { parent: PARENT, sibling: YOUNGER },
  conditions: [{ k: 'happened', type: 'lie_revealed', within: 2 }],
  title: 'Every holo in the mines',
  text:
    'The Sons have shown the mines the sky. It went out on every holo they have down there: parks, bridges, people with ' +
    'umbrellas. One of the people is {sibling.firstName}, eating an ice. {parent.firstName} has watched it through twice. ' +
    '"Well," says {parent.firstName}. "They know what we look like." The street outside is very quiet. Somebody has already ' +
    'asked your house for a list of who might have helped.',
  choices: [
    {
      label: 'Say it’s as well that they know',
      effects: [opinion('parent', -8), doubt(1), morale(6), rep('fac_augustus', -4)],
      resultText:
        '"Is it?" says {parent.firstName}. "What will they do now, do you think? They’ll go to work." And in the morning, at ' +
        'Lykos, most of them did.',
    },
    {
      label: 'Help to draw up the list',
      effects: [rep('fac_augustus', 10), morale(-11), lykos('oppression', 4)],
      resultText:
        'You have the best memory in the house for who asks questions. It comes to thirty-one. {parent.firstName} checks it ' +
        'against the wages, and takes out two, because they are good workers.',
    },
    {
      label: 'Help with the list, and leave out the ones you’re sure of',
      effects: [...treason(20), morale(2)],
      resultText:
        'Four names. You leave gaps where they should have been, and then see that it looks like gaps, and close them up. ' +
        'Nobody else would know. You know the alphabet, that’s all, and so does anyone who checks.',
    },
  ],
};

/** The garrison counts what it has done. Only when there is something of yours to be frightened for. */
const curfew: EventDef = {
  ...card,
  id: 'h1.world.curfew',
  cast: { digger: DIGGER },
  conditions: [{ k: 'happened', type: 'crackdown', at: 'loc_lykos' }, lykosHeld, GUILTY],
  title: 'For countersignature',
  text:
    'The garrison is clearing Lykos bunk by bunk, and wants the warrants countersigned by whoever keeps the book. They have ' +
    'come up in a bundle, tied with tape. The top one says {digger.name}, and a number, and "talks". You would only need to ' +
    'lose one. It would have to be this one, as it’s the only one that you have read.',
  choices: [
    {
      label: 'Lose it',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 10,
          pass: [exposure(10), morale(4)],
          fail: [exposure(22), morale(-3)],
          passText:
            'Behind the radiator, where things do fall. {digger.firstName} will never hear of it. There were fifty-three others ' +
            'under it, and you countersign them, because you couldn’t very well lose the lot.',
          failText:
            'The bundle was numbered. A very civil note comes up asking if you have number one. You find it behind the radiator, ' +
            'with exclamations.',
        },
      ],
    },
    {
      label: 'Countersign them all',
      effects: [
        exposure(-8),
        rep('fac_augustus', 5),
        morale(-11),
        lykos('resentment', 4),
        { k: 'kill', role: 'digger', cause: 'was taken from a bunk at Lykos on a signed warrant, and not seen again' },
      ],
      resultText:
        'Fifty-four. Your hand aches. You had wondered how people did it, and it turns out that they do it in tens.',
    },
    {
      label: 'Send them back, and say that the form is out of date',
      effects: [exposure(6), rep('fac_augustus', -5), morale(1), lykos('oppression', 2)],
      resultText:
        'It is, by a year. It buys two days. On the third day the garrison sends the right form, and by then they have stopped ' +
        'waiting for signatures.',
    },
  ],
};

export const heirAct1World: readonly EventDef[] = [redFigure, levy, smoke, holo, broadcast, curfew];
