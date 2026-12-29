import type { Condition, Effect, EventDef } from '../../../sim/events/dsl';
import { KEEPER_TAG } from '../act2/ambient';
import { HELM_TAG } from '../../canon';
import { BLOOD_GRUDGE_TAG } from '../darrow/tags';
import { COMMAND_GAIN, TRUST_DOWN, TRUST_UP } from './ambient';

// Act 3 callbacks (ticket 7.2, docs/CONTENT_GUIDE.md "Memory"): at court and in command the past comes due. Reds of
// Lykos reach the player as a petition or a prisoner on the gallows; a Gray who saw the Red in the player serves in
// their command; classmates of the Institute sit at court; and anyone the player once spared or helped can pay it
// back before the Strike. Each card casts its person with `remembers`, is unique, waits for the oath (a3.beat1), and,
// like the rest of the Act 3 pool, offers a way to bring exposure down.

const morale = (d: number): Effect => ({ k: 'player', field: 'morale', d });
const exposure = (d: number): Effect => ({ k: 'player', field: 'exposure', d });
/** Command gains are scaled as in the ambient pool (ticket 6.6); losses are not. */
const command = (d: number): Effect => ({ k: 'player', field: 'command', d: d > 0 ? Math.round(d * COMMAND_GAIN) : d });
const opinion = (role: string, d: number): Effect => ({ k: 'opinion', role, d });
const learns = (role: string): Effect[] => [
  { k: 'reveal', role },
  { k: 'npcTag', role, tag: KEEPER_TAG },
];

const SWORN: Condition = { k: 'flag', flag: 'a3.beat1' };
const IN_COMMAND: Condition = { k: 'flag', flag: 'a3.beat2' };
const AT_WAR: Condition = { k: 'flag', flag: 'a3.beat4' };
const CALLBACK_WEIGHT = 24;

// ---- Lykos comes to court ----

const petition: EventDef = {
  id: 'a3.memory.petition',
  act: 3,
  kind: 'ambient',
  unique: true,
  weight: CALLBACK_WEIGHT,
  cast: { petitioner: { color: ['red'], notTags: ['player-family'], remembers: ['saved', 'owed', 'spared'] } },
  conditions: [SWORN],
  title: 'A petition from Lykos',
  text:
    'Among the petitions the Silvers read aloud at court is one from the mines of Lykos. After another missed ' +
    'quota, a clan begs that its rations not be cut again. It is signed with a thumbprint and a name you know: ' +
    '{petitioner.name}. The court laughs, and then waits to see what the new Peerless will do.',
  choices: [
    {
      label: 'Laugh with them, and call the next petition',
      effects: [exposure(-8), morale(-8), TRUST_DOWN],
      resultText: 'The parchment goes on the pile for burning. You laugh well. You have had practice.',
    },
    {
      label: 'Grant it, and call it good husbandry: starving miners dig slowly',
      effects: [
        opinion('petitioner', 10),
        {
          k: 'roll',
          stat: 'bearing',
          dc: 9,
          pass: [command(4), { k: 'loc', loc: 'loc_lykos', field: 'unrest', d: -3 }],
          fail: [exposure(8)],
          passText: 'A Gold who counts the helium is a Gold the court understands. They nod, bored, and move on.',
          failText: 'You argue it a little too warmly. Somebody at the high table remembers that.',
        },
      ],
    },
    {
      label: 'Grant it, and let your eyes rest on the name a moment too long',
      tags: ['redInstinct'],
      effects: [
        exposure(8),
        morale(10),
        opinion('petitioner', 20),
        TRUST_UP,
        { k: 'loc', loc: 'loc_lykos', field: 'unrest', d: -5 },
      ],
      resultText:
        '{player.clan} eats this winter. Word goes back down the chain that a Peerless at court once knew the name on ' +
        'the petition.',
    },
  ],
};

const gallowsFace: EventDef = {
  id: 'a3.memory.gallows_face',
  act: 3,
  kind: 'ambient',
  unique: true,
  weight: CALLBACK_WEIGHT,
  cast: { prisoner: { color: ['red'], notTags: ['player-family'], remembers: ['betrayed', 'wronged'] } },
  conditions: [SWORN],
  title: 'A face at the gallows',
  text:
    'The Grays are hanging Sons in the low quarter, and your rank puts you on the reviewing stand. The third ' +
    'prisoner brought up the steps is {prisoner.name} of Lykos, thinner, older, and certain. Their eyes find you ' +
    'among the Golds and stay there. It is the look of someone who has worked out who you are, and has nothing ' +
    'left to lose by saying so.',
  choices: [
    {
      label: 'Pardon {prisoner.firstName}, as a whim of the high-born',
      tags: ['redInstinct'],
      effects: [
        exposure(8),
        command(-6),
        morale(8),
        opinion('prisoner', 30),
        TRUST_UP,
        { k: 'remember', role: 'prisoner', kind: 'spared', note: 'you pardoned them on the gallows steps' },
      ],
      resultText:
        'You call it a game, and the court laughs. {prisoner.firstName} walks down the steps alive, and says ' +
        'nothing to anyone. Not yet.',
    },
    {
      label: 'Have the prisoner gagged before the rope',
      effects: [
        exposure(-6),
        morale(-12),
        TRUST_DOWN,
        { k: 'kill', role: 'prisoner', cause: 'was hanged in the low quarter of Agea, gagged' },
      ],
      resultText: 'Whatever {prisoner.firstName} meant to say goes into the ground. You will never know what it was.',
    },
    {
      label: 'Let it go on, and hold their eye to the end',
      effects: [
        { k: 'kill', role: 'prisoner', cause: 'was hanged in the low quarter of Agea' },
        {
          k: 'roll',
          stat: 'bearing',
          dc: 10,
          pass: [morale(-8)],
          fail: [exposure(12), morale(-6)],
          passText: 'You do not look away, and neither does {prisoner.firstName}. Neither of you says a word.',
          failText:
            'From the platform {prisoner.firstName} shouts a name: your old one. Most of the crowd does not ' +
            'understand it. Someone on the stand does.',
        },
      ],
    },
  ],
};

// ---- In command ----

const grayRemembers: EventDef = {
  id: 'a3.memory.gray_remembers',
  act: 3,
  kind: 'ambient',
  unique: true,
  weight: CALLBACK_WEIGHT,
  cast: { soldier: { color: ['gray'], remembers: ['witnessed'] } },
  conditions: [SWORN, IN_COMMAND],
  title: 'A Gray with a long memory',
  text:
    '{soldier.name}, a Gray of your command, asks to speak with you alone, helmet under one arm. "Begging your ' +
    'pardon. I’ve seen you when you weren’t being a Gold. I remember it." A pause. "I can forget it, for the right ' +
    'reason."',
  choices: [
    {
      label: 'Buy the forgetting',
      effects: [command(-5), exposure(-8), opinion('soldier', 10)],
      resultText: 'A purse, a promotion, a better billet. {soldier.firstName} salutes, and forgets.',
    },
    {
      label: 'Send {soldier.firstName} to the far end of the line',
      effects: [
        exposure(-10),
        morale(-6),
        opinion('soldier', -25),
        {
          k: 'remember',
          role: 'soldier',
          kind: 'wronged',
          note: 'you sent them to the worst of the line to keep them quiet',
        },
      ],
      resultText: 'The orders go out that night. Nobody at the far end of the line has time to talk.',
    },
    {
      label: 'Tell {soldier.firstName} the truth, and ask for loyalty instead',
      effects: [opinion('soldier', 20), morale(8), command(6), TRUST_UP, ...learns('soldier')],
      resultText:
        '{soldier.firstName} listens to the whole of it, then puts the helmet back on. "Then I serve better than ' +
        'I thought I did."',
    },
  ],
};

// ---- Old classmates at court ----

const oldDebt: EventDef = {
  id: 'a3.memory.old_debt',
  act: 3,
  kind: 'ambient',
  unique: true,
  weight: CALLBACK_WEIGHT,
  cast: {
    peer: {
      color: ['gold'],
      tags: ['542nd-class'],
      notTags: [BLOOD_GRUDGE_TAG, HELM_TAG],
      remembers: ['spared', 'owed'],
    },
  },
  conditions: [SWORN],
  title: 'An old debt at court',
  text:
    '{peer.name} crosses the hall to stand at your shoulder, in front of everyone who matters. Since the Institute ' +
    '{peer.firstName} has done well. "I remember what you did for me in the valley," {peer.firstName} says, loud ' +
    'enough to carry. "Whoever wants a quarrel with you can have one with me."',
  choices: [
    {
      label: 'Accept the friendship before the court',
      effects: [exposure(-10), command(5), opinion('peer', 5)],
      resultText: 'The whispers about you go quiet for a season. Nobody wants that quarrel.',
    },
    {
      label: 'Ask for men instead of words',
      effects: [command(12), opinion('peer', -5)],
      resultText: 'Two hundred of {peer.firstName}’s soldiers march under your banner by the end of the month.',
    },
    {
      label: 'Ask {peer.firstName} to find out who is asking about your past',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 9,
          pass: [exposure(-14)],
          fail: [exposure(-4), opinion('peer', -5)],
          passText: 'A name comes back, and a debt of its own. The questions stop.',
          failText: '{peer.firstName} finds little, and wonders aloud why you wanted to know.',
        },
      ],
    },
  ],
};

export const oldGrudge: EventDef = {
  id: 'a3.memory.old_grudge',
  act: 3,
  kind: 'ambient',
  unique: true,
  weight: CALLBACK_WEIGHT,
  // Grown: a child heir whose regent you helped remembers it too (regents.ts), but isn't this enemy.
  cast: { enemy: { color: ['gold'], age: [16, 200], notTags: [BLOOD_GRUDGE_TAG], remembers: ['wronged', 'betrayed'] } },
  conditions: [SWORN],
  title: 'An old grudge at court',
  text:
    '{enemy.name} has risen too, and has never forgotten who put the blame on them. Now {enemy.firstName} has ' +
    'hired a Silver to trace your family, estate by estate, and is telling the court so.',
  choices: [
    {
      label: 'Offer amends in private: a post, a favour, an apology',
      effects: [command(-6), opinion('enemy', 25), exposure(-4)],
      resultText: '{enemy.firstName} takes the post and the favour, and calls off the Silver. The apology is ignored.',
    },
    {
      label: 'Destroy {enemy.firstName} before the Silver finds anything',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 11,
          pass: [
            exposure(-10),
            command(5),
            opinion('enemy', -20),
            {
              k: 'remember',
              role: 'enemy',
              kind: 'wronged',
              note: 'you ruined them at court before they could ruin you',
            },
          ],
          fail: [exposure(12), ...learns('enemy')],
          passText:
            'Debts, a letter, a duel nobody saw. {enemy.firstName} leaves court, and the Silver is out of work.',
          failText:
            'The Silver finds the gap in your family before you find the leverage. {enemy.firstName} does not tell ' +
            'the court yet. {enemy.firstName} tells you, smiling.',
        },
      ],
    },
    {
      label: 'Let the Silver find a past: pay for a forged family',
      effects: [command(-4), exposure(-6), morale(-4)],
      resultText: 'Somewhere on Mars a minor estate acquires a dead cousin with your face. It costs a great deal.',
    },
  ],
};

// ---- Before the end ----

const debtRepaid: EventDef = {
  id: 'a3.memory.debt_repaid',
  act: 3,
  kind: 'ambient',
  unique: true,
  weight: CALLBACK_WEIGHT,
  cast: { debtor: { color: ['red', 'gray', 'brown', 'pink'], remembers: ['saved', 'spared', 'owed'] } },
  conditions: [SWORN, AT_WAR],
  title: 'A door no Gold is watching',
  text:
    'A message comes up the back stairs from {debtor.name}, who has not forgotten what you once did. It holds a ' +
    'key, a map of the service tunnels under the citadel, and one line: "For when you need a door no Gold is ' +
    'watching."',
  choices: [
    {
      label: 'Keep the key for the day the Sons rise',
      tags: ['treason'],
      effects: [command(10), morale(5), opinion('debtor', 10)],
      resultText: 'You sew the key into the lining of your coat. It weighs nothing, and it is never not there.',
    },
    {
      label: 'Send it on to the Sons',
      tags: ['treason'],
      effects: [TRUST_UP, { k: 'rep', fac: 'fac_sons', d: 10 }, exposure(3)],
      resultText: 'The cell sends back a single mark: a broken chain. They know whose door it is now.',
    },
    {
      label: 'Burn it: a door that opens one way opens the other',
      effects: [exposure(-8), morale(-4), opinion('debtor', -10)],
      resultText: 'The map curls in the brazier. {debtor.firstName} will hear that it did, and wonder why.',
    },
  ],
};

export const act3Memory: readonly EventDef[] = [petition, gallowsFace, grayRemembers, oldDebt, oldGrudge, debtRepaid];
