import { PATRON_FLAG, TREASON_FLAG, TRUST_FLAG } from '../../../sim/constants';
import type { Condition } from '../../../sim/events/dsl';
import type { Verdict } from '../gold';
import { oldGrudge } from './memory';

// Act 3's shared cards for the heir (docs/GOLD_STORY.md, ticket G.2). Cards not listed are open to all as they stand;
// some of them have a variant for a Gold, where only the text needed other words.

/** The heir has worked for the Sons and not let them down: only then do they write. */
const trusted: Condition = {
  k: 'all',
  // Shared choices move the trust for everybody, so an heir who is apart from the Sons can have some and still not be theirs.
  of: [
    { k: 'flag', flag: TRUST_FLAG, op: '>=', v: 1 },
    { k: 'flag', flag: 'h.sons', op: '==', v: 'with' },
  ],
};
const guilty: Condition = { k: 'flag', flag: TREASON_FLAG };
const patronIsSons: Condition = { k: 'flag', flag: PATRON_FLAG, op: '==', v: 'sons' };

export const act3Verdicts: Readonly<Record<string, Verdict>> = {
  // The Carver's work, twice over; the blood test; a lullaby from the mine.
  'a3.secret.scar_aches': 'red only',
  'a3.secret.carver_debt': 'red only',
  'a3.court.inspection': 'red only',
  'a3.secret.old_songs': 'red only',
  // Someone under the earth. The heir's match is a beat of their own (ticket G.5).
  'a3.court.marriage': 'red only',

  'a3.command.deserter': {
    choices: {
      1: { result: 'You give the order without a tremor. Nobody who watched it will ever call you soft.' },
      3: {
        treason: true,
        result:
          'You know what is done to a deserter’s family as well, so you leave the name out of the report. The gate guard saw you walk barefoot back to your tent, and has been wondering why ever since.',
      },
    },
  },
  'a3.command.press_gang': {
    choices: {
      1: {
        result:
          'The quarter screams for a day and then goes quiet. Nobody who saw you that day will ever ask whose side you are on.',
      },
      3: { treason: true },
    },
  },
  'a3.court.duel': {
    text: '{challenger.name}, who was at the Institute in your year, says something at dinner about small houses that live on credit. Then waits. The whole table waits.',
    variants: [
      {
        text: '“I looked for your people in the register,” says {challenger.name}, across the fish. “One likes to know who one was at the Institute with. In the end I found them in my banker’s.” Somebody puts down a fork. {challenger.firstName} smiles, and goes on looking at you, and the whole table looks too.',
      },
    ],
    choices: {
      1: { pass: 'You cut {challenger.firstName} twice and let them live. Nobody mentions money again that evening.' },
    },
  },
  'a3.court.pink_gossip': {
    choices: { 2: { pass: 'In a week, the court is whispering about your rival’s birth, and not about you.' } },
  },
  'a3.world.house_wars': {
    choices: {
      1: {
        result:
          'You come back with a scar that nobody gave you at a ceremony. Nobody questions a Gold who bleeds for the house.',
      },
      3: { treason: true },
    },
  },
  'a3.world.revolt_home': {
    text: 'The reports come to court as news from nowhere: unrest in a mining colony called Lykos, Reds in the tunnels, a garrison hard pressed. The officers laugh about it over wine. You could tell them how many there are down there, and what each of them eats. Your family wrote it down.',
    variants: [
      {
        text: '“Where is Lykos?” somebody asks, and somebody else says that it’s a hole, and they all laugh and pass the wine. The Reds are up in the tunnels there. The garrison is asking for help. An officer has spread a plan of the place on the table, and has it upside down. You are the only one here who has ever been. You turn it round for him.',
      },
    ],
    choices: {
      1: {
        result:
          'You go back to Lykos in armour, and stand in the common where you once stood in your good clothes. No one at court will ever doubt you again. You will.',
      },
      3: {
        treason: true,
        result:
          'A coded line in a letter to a tailor who does not exist. The next week, the garrison at Lykos loses a supply column. Someone at court starts asking who leaks.',
      },
    },
  },
  'a3.secret.sons_message': {
    conditions: [trusted],
    choices: { 1: { treason: true }, 2: { treason: true } },
  },
  'a3.suspicion.spymaster': {
    text: 'A spymaster invites you to supper, alone. Excellent wine, and questions: your family, the books it keeps, the servants you grew up with. He smiles at every answer.',
    variants: [
      {
        text: 'The table is laid for two. The spymaster pours for you himself, and it is the best wine you have ever tasted. Then he would love to hear about your family. And those quota books, were they very dull? And who brought you up, a Brown, was it? He never writes anything down. He only smiles, each time, as if you had given him a present.',
      },
    ],
    choices: {
      1: { label: 'Answer him, easy and bored' },
      3: {
        result:
          'You spend a season where the fighting is worst. Nobody asks a Gold who bleeds like that what is on their mind.',
      },
    },
  },
  'a3.suspicion.friend_covers': {
    choices: { 2: { requires: [guilty] } },
  },

  'a3.memory.petition': {
    choices: {
      3: {
        result:
          '{petitioner.firstName}’s clan eats this winter. Word goes back down the chain that there is a Gold at court who reads the names.',
      },
    },
  },
  'a3.memory.gallows_face': {
    text: 'The Grays are hanging Sons in the low quarter, and your rank puts you on the reviewing stand. The third prisoner brought up the steps is {prisoner.name} of Lykos, thinner, older, and certain. Their eyes find you among the Golds and stay there. You did {prisoner.firstName} a wrong once, and never asked what came of it. This is what came of it.',
    choices: {
      3: {
        fail: 'From the platform {prisoner.firstName} shouts your name, and then what you did. Most of the crowd does not understand it. Someone on the stand does.',
      },
    },
  },
  'a3.memory.gray_remembers': {
    text: '{soldier.name}, a Gray of your command, asks to speak with you alone, helmet under one arm. "Begging your pardon. I saw you once, when you thought nobody was looking. It wasn’t a thing that Golds do." A pause. "I can forget it, for the right reason."',
    choices: { 3: { requires: [guilty] } },
  },
  'a3.memory.old_grudge': {
    // Not one of the family, who would not need a Silver to see the books.
    cast: {
      ...oldGrudge.cast,
      enemy: { ...oldGrudge.cast?.enemy, notTags: [...(oldGrudge.cast?.enemy?.notTags ?? []), 'player-family'] },
    },
    text: '{enemy.name} has risen too, and has never forgotten who put the blame on them. Now {enemy.firstName} has hired a Silver to go through your family’s books, quarter by quarter, and is telling the court so.',
    choices: {
      2: {
        fail: 'The Silver finds the page that does not add up before you find the leverage. {enemy.firstName} does not tell the court yet. {enemy.firstName} tells you, smiling.',
      },
      3: {
        label: 'Let the Silver find nothing: pay to have the books made perfect',
        result:
          'A clerk you never meet sits up for nine nights with the right brown ink. It costs a great deal. The Silver reports that yours is the most honest house on Mars.',
      },
    },
  },

  'a3.heads.patron_heir_cold': {
    text: 'The one who took your oath is dead, and the high seat has gone to {lord.name}, who has never cared for you. The roll of the sworn is read aloud. At your name {lord.firstName} raises a finger, and the reading stops. "This one came to us with a family, and the family came with debts," says {lord.firstName}. "Remind me why we keep it."',
    choices: {
      3: {
        result:
          'You look at {lord.firstName} as you once looked at columns that would not come out, for as long as it takes. The hall goes very quiet. Your soldiers hear of it by nightfall, and stand straighter.',
      },
    },
  },
  'a3.heads.patron_usurper': {
    choices: {
      3: {
        result:
          'You could not stop thinking about the one coat. The driver is told not to say who sent him. He is asked, of course, and he is only a driver.',
      },
    },
  },
  'a3.books.helm': {
    conditions: [{ k: 'any', of: [trusted, patronIsSons] }],
    choices: { 1: { treason: true } },
  },
};
