import { SUSPICION_EXPOSURE } from '../../../sim/constants';
import type { CastRole, Condition, Effect, EventDef, FacRef } from '../../../sim/events/dsl';
import type { FlagValue } from '../../../sim/types';
import { HELM_TAG } from '../../canon';
import { KEEPER_TAG } from '../act2/ambient';
import { PATRON_FLAG, TRUST_FLAG, TRUST_MAX } from './spine';

// Act 3 ambient cards (docs/ACT3_STORY.md, "Ambient pool"): the seasons at court and in command between the spine's
// beats. Four groups (command, the court, the world, the secret), then the suspicion cards, which only come once
// exposure reaches SUSPICION_EXPOSURE. Every card waits for the oath (a3.beat1); the command cards also wait for the
// first command (a3.beat2), when the player has men to lose.
//
// Exposure is Act 3's big risk: the player arrives from Act 2 near 80 and passing costs a little every season, more
// above SUSPICION_EXPOSURE. So most cards offer a way down: a Bearing roll that hides the Red, a Cunning choice that
// turns suspicion onto someone else (their opinion falls), or a keeper, friend or lieutenant who covers for the player.
// Choices tagged 'redInstinct' are the Red showing through and raise exposure by 5..10, but pay in morale, command or
// people saved. Orders land in the world: 'force' on the patron, 'garrison' and 'loc' on places, a truce with 'war'.
// Choices that hurt the lowColors step the Sons' trust down a rung, and ones that serve the Sons step it up.
//
// Fallbacks: a card whose role nobody can fill never fires. Two cards have a second version for when their person is
// gone (the lieutenant's family: any Gray soldier; the keeper's request: Ares), lettered _a and _b, the _b version
// gated on the _a role being empty (an optional role that is unbound fails its 'cast' condition). Thirteen cards cast
// nobody and need only the oath, or the first command, so the act never stalls.
// Own flag: a3.amb_betrothed (accepted the patron's match; the aching-scar card comes more often after it).

// ---------------------------------------------------------------------------------------------------------------
// Small builders

const flag = (f: string): Condition => ({ k: 'flag', flag: f });
const flagIs = (f: string, v: FlagValue): Condition => ({ k: 'flag', flag: f, op: '==', v });
const not = (c: Condition): Condition => ({ k: 'not', c });
const set = (f: string): Effect => ({ k: 'flag', flag: f, v: true });
const health = (d: number): Effect => ({ k: 'player', field: 'health', d });
const morale = (d: number): Effect => ({ k: 'player', field: 'morale', d });
const exposure = (d: number): Effect => ({ k: 'player', field: 'exposure', d });
/** Act 3 balance (ticket 6.6): command gains as written are scaled by this, so forces built up reach the Strike's
 * better odds; losses are not scaled. */
export const COMMAND_GAIN = 2;
const command = (d: number): Effect => ({ k: 'player', field: 'command', d: d > 0 ? Math.round(d * COMMAND_GAIN) : d });
const opinion = (role: string, d: number): Effect => ({ k: 'opinion', role, d });
const rep = (fac: 'fac_sons' | 'fac_sovereign' | 'fac_rim', d: number): Effect => ({ k: 'rep', fac, d });
const force = (fac: FacRef, field: 'reserve' | 'power' | 'wealth', d: number): Effect => ({
  k: 'force',
  fac,
  field,
  d,
});
const lykos = (field: 'unrest' | 'oppression' | 'resentment', d: number): Effect => ({
  k: 'loc',
  loc: 'loc_lykos',
  field,
  d,
});
const here = (field: 'unrest' | 'oppression' | 'resentment', d: number): Effect => ({
  k: 'loc',
  loc: 'here',
  field,
  d,
});
const optional = (r: CastRole): CastRole => ({ ...r, optional: true });
/** The role's NPC learns the secret and is tagged as a keeper, as Act 2's cards do, so the keeper card can find them. */
const learns = (role: string): Effect[] => [
  { k: 'reveal', role },
  { k: 'npcTag', role, tag: KEEPER_TAG },
];

/** The Sons' trust ladder (spine.ts): one rung down for an order that hurts the lowColors, one up for the Sons. */
export const TRUST_DOWN: Effect = { k: 'bump', flag: TRUST_FLAG, d: -1, min: 0, max: TRUST_MAX };
export const TRUST_UP: Effect = { k: 'bump', flag: TRUST_FLAG, d: 1, min: 0, max: TRUST_MAX };

/** The oath is sworn: the player has a patron (or Ares) and a place at court. */
const SWORN = flag('a3.beat1');
/** The first command is given: the player has men. */
const COMMANDING = flag('a3.beat2');
const SERVES_GOLD = not(flagIs(PATRON_FLAG, 'sons'));
const SUSPECTED: Condition = { k: 'player', field: 'exposure', op: '>=', v: SUSPICION_EXPOSURE };
const HIGH_EXPOSURE = 75;
/** Suspicion cards come thick and fast just after the whispers start, and when exposure climbs further. */
const suspicionWeights = [
  { when: { k: 'happened', type: 'suspicion', within: 2 } as Condition, mul: 3 },
  { when: { k: 'player', field: 'exposure', op: '>=', v: HIGH_EXPOSURE } as Condition, mul: 2 },
];

/** A Gray under the player's command: any Gray soldier but Lykos's own captain. */
const GRAY_SOLDIER: CastRole = { color: ['gray'], notTags: ['garrison-captain'] };
const LIEUTENANT: CastRole = { tags: ['a3-lieutenant'] };
const RIVAL: CastRole = { tags: ['a3-rival'], notTags: [HELM_TAG] };
const FRIEND: CastRole = { tags: ['a3-friend'], notTags: [HELM_TAG] };
/** A young Peerless from the player's year: a Gold of the 542nd, not a carved Red, not the friend or rival. */
const PEER: CastRole = {
  color: ['gold'],
  tags: ['542nd-class'],
  notTags: ['carved', 'a3-friend', 'a3-rival', HELM_TAG],
};

const base = { act: 3, kind: 'ambient' } as const;

// ---------------------------------------------------------------------------------------------------------------
// Command

const deserter: EventDef = {
  ...base,
  id: 'a3.command.deserter',
  cooldown: 7,
  weight: 9,
  cast: { deserter: GRAY_SOLDIER },
  conditions: [SWORN, COMMANDING],
  title: 'A deserter',
  text:
    'Your sentries drag {deserter.name} back through the gate at dawn, caught on the road with a stolen ration bag. ' +
    'The law is plain: a deserter hangs, and the whole company watches. Every face in the yard turns to you.',
  variants: [
    {
      text:
        'They have tied {deserter.name} to the gatepost by the time you come down. It was the sentries on the ' +
        'dawn road who made the catch, and there was a bag of stolen rations with it. For desertion the law has ' +
        'one answer, and it wants the whole company there to see. They are already falling in. They are looking ' +
        'at you.',
    },
  ],
  choices: [
    {
      label: 'Hang {deserter.firstName}, as the law says',
      effects: [
        { k: 'kill', role: 'deserter', cause: 'was hanged for desertion' },
        command(3),
        morale(-6),
        exposure(-8),
        TRUST_DOWN,
      ],
      resultText:
        'You give the order without a tremor. Nobody who watched it will ever wonder whether you are a real Gold.',
    },
    {
      label: 'Have {deserter.firstName} flogged, and keep the man',
      effects: [
        opinion('deserter', 10),
        {
          k: 'roll',
          stat: 'bearing',
          dc: 9,
          pass: [command(5), exposure(-6)],
          fail: [command(-3)],
          passText: 'You make mercy look like contempt. The company calls you hard and fair, which is what they want.',
          failText: 'The yard reads it as softness. Your sergeants grumble about it for a week.',
        },
      ],
    },
    {
      label: 'Let {deserter.firstName} slip away tonight, with your own boots',
      tags: ['redInstinct'],
      effects: [
        exposure(8),
        morale(8),
        opinion('deserter', 25),
        command(-2),
        { k: 'remember', role: 'deserter', kind: 'spared', note: 'you let them run in the night, in your own boots' },
      ],
      resultText:
        'You know what it is to run from a place that eats people. The gate guard saw you walk barefoot back to ' +
        'your tent, and has been wondering why ever since.',
    },
  ],
};

const mutiny: EventDef = {
  ...base,
  id: 'a3.command.mutiny',
  cooldown: 8,
  weight: 8,
  weightMods: [{ when: { k: 'player', field: 'command', op: '<', v: 20 }, mul: 2 }],
  cast: { ringleader: GRAY_SOLDIER },
  conditions: [SWORN, COMMANDING],
  title: 'A mutiny brewing',
  text:
    'The pay is two months late and the men know whose name is on the orders. {ringleader.name} has been talking ' +
    'at the cookfires after dark. Your sergeant thinks it will be knives within the week.',
  variants: [
    {
      text:
        'Your sergeant shuts the door before speaking. It is two months since the men were paid, and it is your ' +
        'name they see at the bottom of the orders. There is talk at the cookfires, after dark, and most of the ' +
        'talking is done by {ringleader.name}. “This week,” says your sergeant. “With knives, I should think.”',
    },
  ],
  choices: [
    {
      label: 'Make an example of {ringleader.firstName}',
      effects: [
        { k: 'kill', role: 'ringleader', cause: 'was shot as a mutineer' },
        command(4),
        exposure(-6),
        morale(-6),
        TRUST_DOWN,
      ],
      resultText: 'The talk at the cookfires stops. So does the singing.',
    },
    {
      label: 'Blame the quartermaster, loudly, in front of them',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 9,
          pass: [command(6), exposure(-7), opinion('ringleader', 5)],
          fail: [command(-4)],
          passText: 'A thieving Copper is a better villain than you are. By supper they are cursing him, not you.',
          failText: 'Nobody believes it. Soldiers can always tell who signs the orders.',
        },
      ],
    },
    {
      label: 'Pay them out of your own purse',
      effects: [
        command(6),
        morale(-2),
        opinion('ringleader', 10),
        { k: 'remember', role: 'ringleader', kind: 'owed', note: 'you paid their back wages out of your own purse' },
      ],
      resultText: 'You sell a ring and a good blade. The men get paid. You get to keep their loyalty, for now.',
    },
    {
      label: 'Sit down at their fire and talk the way they talk',
      tags: ['redInstinct'],
      effects: [
        exposure(7),
        command(10),
        morale(5),
        opinion('ringleader', 20),
        {
          k: 'remember',
          role: 'ringleader',
          kind: 'witnessed',
          note: 'you sat at their fire and cursed the Golds like a lowColor',
        },
      ],
      resultText:
        'You curse the pay, the food and the Golds who sent them here, and they laugh. A Gold who talks like that ' +
        'is a story that travels.',
    },
  ],
};

const familyChoices = (role: string): EventDef['choices'] => [
  {
    label: `Grant ${role === 'lieutenant' ? '{lieutenant.firstName}' : '{soldier.firstName}'} leave, and send money`,
    effects: [opinion(role, 20), command(5), morale(3)],
    resultText: 'Generosity is a Gold virtue, if it is done from above. You do it from above.',
  },
  {
    label: 'Refuse: duty comes first',
    effects: [opinion(role, -15), exposure(-6), morale(-5)],
    resultText: 'Cold, and exactly what the officers expect of you. You hear about the funeral a month later.',
  },
  {
    label: 'Go yourself, hooded, into the low quarter',
    tags: ['redInstinct'],
    effects: [
      exposure(8),
      morale(10),
      opinion(role, 30),
      command(4),
      TRUST_UP,
      { k: 'remember', role, kind: 'owed', note: 'you carried their sick family through the fever yourself' },
    ],
    resultText:
      'You carry the sick in your own arms and pay the Yellow from your own purse. Someone in that quarter saw your ' +
      'eyes under the hood, and will tell the story for years.',
  },
];

const FAMILY_TEXT =
  'has a mother and three small sisters in the low quarter, and the fever has come to their street. The Grays have ' +
  'sealed it off. Nobody goes in or out without a Gold’s word.';

const lieutenantFamily: EventDef = {
  ...base,
  id: 'a3.command.family_a',
  cooldown: 8,
  weight: 8,
  cast: { lieutenant: LIEUTENANT },
  conditions: [SWORN, COMMANDING],
  title: 'A lieutenant’s family',
  text: `{lieutenant.name} stands at your tent flap and does not quite meet your eyes. {lieutenant.firstName} ${FAMILY_TEXT}`,
  variants: [
    {
      text:
        '“It is nothing,” says {lieutenant.name}, and goes on standing there. It is the fever. It has reached the' +
        ' low quarter, and the street where {lieutenant.firstName}’s mother lives, with three small girls. The ' +
        'Grays have closed it at both ends. They would open it for a Gold.',
    },
  ],
  choices: familyChoices('lieutenant'),
};

const soldierFamily: EventDef = {
  ...base,
  id: 'a3.command.family_b',
  cooldown: 8,
  weight: 8,
  // No lieutenant left alive: one of the soldiers asks instead.
  cast: { lieutenant: optional(LIEUTENANT), soldier: GRAY_SOLDIER },
  conditions: [SWORN, COMMANDING, not({ k: 'cast', role: 'lieutenant', field: 'alive', op: '==', v: true })],
  title: 'A soldier’s family',
  text: `{soldier.name} stands at your tent flap and does not quite meet your eyes. {soldier.firstName} ${FAMILY_TEXT}`,
  variants: [
    {
      text:
        '“It is nothing,” says {soldier.name}, and goes on standing there. It is the fever. It has reached the ' +
        'low quarter, and the street where {soldier.firstName}’s mother lives, with three small girls. The Grays ' +
        'have closed it at both ends. They would open it for a Gold.',
    },
  ],
  choices: familyChoices('soldier'),
};

const shortage: EventDef = {
  ...base,
  id: 'a3.command.shortage',
  cooldown: 6,
  weight: 10,
  conditions: [SWORN, COMMANDING],
  title: 'Short of everything',
  text:
    'The supply barge never came. Your quartermaster counts nine days of rations, if nobody eats much. The nearest ' +
    'township is Red, and its granary is full.',
  variants: [
    {
      text:
        'The quartermaster has done the sum three times, and shows you the slate so that you can do it too. ' +
        'Without the barge, there are nine days of food, and those are small days. There is no word of the barge.' +
        ' There is a township over the hill, a Red one, with a granary full to the door.',
    },
  ],
  choices: [
    {
      label: 'Requisition the township’s granary',
      effects: [here('unrest', 4), here('resentment', 4), command(4), exposure(-6), morale(-4), TRUST_DOWN],
      resultText: 'Your men eat. The township does not. A Gold who takes what he needs is not a Gold anyone suspects.',
    },
    {
      label: 'Write up the chain for supplies, and wait',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 9,
          pass: [command(4), force('patron', 'wealth', -3), exposure(-6)],
          fail: [command(-3), morale(-3)],
          passText: 'Your letter is so perfectly haughty that the stewards send double, and apologise.',
          failText: 'The reply takes a month and asks why you could not manage.',
        },
      ],
    },
    {
      label: 'Put everyone on half rations, and eat what they eat',
      tags: ['redInstinct'],
      effects: [exposure(6), command(8), health(-5)],
      resultText:
        'You have been hungrier. The men notice that you never complain, and the officers notice that you never ' +
        'seem to mind.',
    },
  ],
};

const obsidianOath: EventDef = {
  ...base,
  id: 'a3.command.obsidian_oath',
  cooldown: 8,
  weight: 8,
  conditions: [SWORN, COMMANDING],
  title: 'An Obsidian’s oath',
  text:
    'A band of Obsidians is sent to your command from the southern ice. Their chief, a head taller than any man in ' +
    'your camp, kneels in the mud and swears by gods you have never heard of to die for you.',
  variants: [
    {
      text:
        'They come off the transport stooping, because it was not built for them: Obsidians, out of the southern ' +
        'ice, for your command. The biggest walks up to you, and the camp goes quiet. Then he gets down on both ' +
        'knees in the mud. He is still nearly your height. He is promising, by one god after another, to die for ' +
        'you.',
    },
  ],
  choices: [
    {
      label: 'Accept the oath without looking at him, as a Gold does',
      effects: [command(6), force('patron', 'reserve', 2), exposure(-5)],
      resultText: 'You nod once and walk on. The officers approve. The chief stays on his knees until you are gone.',
    },
    {
      label: 'Ask about his gods and his ice',
      effects: [
        {
          k: 'roll',
          stat: 'lore',
          dc: 9,
          pass: [command(10), morale(3)],
          fail: [command(2), exposure(2)],
          passText:
            'You know enough of the old tongue to ask the right questions. The band would follow you onto the ice.',
          failText: 'You ask the wrong question, and an officer asks where a Peerless learned such curiosity.',
        },
      ],
    },
    {
      label: 'Tell him to stand: nobody should kneel in the mud for you',
      tags: ['redInstinct'],
      effects: [exposure(8), command(8), morale(6)],
      resultText:
        'He stands, slowly, as if he does not know how. Your Gold officers stare. No Peerless has ever said that ' +
        'to a slave.',
    },
  ],
};

const drunkCaptain: EventDef = {
  ...base,
  id: 'a3.command.drunk_captain',
  cooldown: 7,
  weight: 8,
  conditions: [SWORN, COMMANDING],
  title: 'A captain who drinks',
  text:
    'The captain of your transport is drunk by noon and brilliant by midnight, and the ship is all he has. His crew ' +
    'would mutiny for him. Your officers want him relieved before he flies you into a moon.',
  variants: [
    {
      text:
        'Your officers have come in a body, which means they have been rehearsing. It is about the captain of the' +
        ' transport. He was asleep on the chart table at noon. Last night he threaded a debris field that had two' +
        ' other pilots praying. He has no home but that ship, and his crew would cut throats to keep him in it. ' +
        '“One day he will hit a moon,” your officers say.',
    },
  ],
  choices: [
    {
      label: 'Relieve him in front of the crew',
      effects: [command(5), exposure(-4), morale(-2)],
      resultText: 'Hard, correct and very Gold. The crew hates you a little, and obeys you a lot.',
    },
    {
      label: 'Drink with him, and listen',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 9,
          pass: [exposure(-8), command(3)],
          fail: [exposure(3)],
          passText:
            'He talks all night about the fleet and who in it is asking about you. By morning he is your man, and ' +
            'he tells the officers you are the truest Gold he ever served.',
          failText: 'You drink too much yourself, and laugh at something a Gold would not find funny.',
        },
      ],
    },
    {
      label: 'Cover for him and keep him flying',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 8,
          pass: [command(6)],
          fail: [command(-2), exposure(2)],
          passText: 'His crew learns who protected him. So does he.',
          failText: 'He lands you hard on Phobos, and the inquiry wants to know why you never reported him.',
        },
      ],
    },
  ],
};

const pressGang: EventDef = {
  ...base,
  id: 'a3.command.press_gang',
  cooldown: 8,
  weight: 8,
  conditions: [SWORN, COMMANDING],
  title: 'The levy',
  text:
    'Orders from above: fill the ranks from the lowColor quarters. Every boy over fourteen. The sergeants have done ' +
    'this before and have brought the chains.',
  variants: [
    {
      text:
        'The order is one line long. The ranks are thin, and the lowColor quarters are full of boys, so everyone ' +
        'over fourteen is to be taken. When you look up from it, the sergeants are waiting in the yard. Nobody ' +
        'had to tell them what to bring. You can hear the chains.',
    },
  ],
  choices: [
    {
      label: 'Carry out the levy',
      effects: [
        force('patron', 'reserve', 5),
        here('unrest', 5),
        here('resentment', 4),
        command(3),
        exposure(-7),
        morale(-5),
        TRUST_DOWN,
      ],
      resultText:
        'The quarter screams for a day and then goes quiet. Nobody who saw you that day thinks of you as anything ' +
        'but Gold.',
    },
    {
      label: 'Take volunteers only, and pay them',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 9,
          pass: [force('patron', 'reserve', 3), command(4)],
          fail: [command(-3), exposure(2)],
          passText: 'Pay is a better recruiter than chains. You fill two companies and nobody bleeds for it.',
          failText: 'Half a company, and a letter from above asking why you are soft on lowColors.',
        },
      ],
    },
    {
      label: 'Warn the quarter, and report it empty',
      tags: ['redInstinct'],
      effects: [exposure(8), morale(8), here('resentment', -3), TRUST_UP],
      resultText:
        'The boys are gone into the tunnels by the time the chains arrive. Your sergeant looks at the empty streets, ' +
        'and then for a long time at you.',
    },
  ],
};

// ---------------------------------------------------------------------------------------------------------------
// The court

const duel: EventDef = {
  ...base,
  id: 'a3.court.duel',
  cooldown: 8,
  weight: 8,
  cast: { challenger: PEER },
  conditions: [SWORN],
  title: 'A duel of honour',
  text:
    '{challenger.name}, who was at the Institute in your year, says something at dinner about Peerless whose ' +
    'families nobody has ever met. Then waits. The whole table waits.',
  variants: [
    {
      text:
        '“I looked for your people in the register,” says {challenger.name}, across the fish. “One likes to know ' +
        'who one was at the Institute with. It is a very thorough register.” Somebody puts down a fork. ' +
        '{challenger.firstName} smiles, and goes on looking at you, and the whole table looks too.',
    },
  ],
  choices: [
    {
      label: 'Call {challenger.firstName} out, and fight',
      effects: [
        {
          k: 'roll',
          stat: 'might',
          dc: 9,
          pass: [exposure(-10), morale(6), opinion('challenger', -15)],
          fail: [health(-15), exposure(3)],
          passText:
            'You cut {challenger.firstName} twice and let them live. Mongrels do not fight like that, they say.',
          failText: '{challenger.firstName} opens your arm to the bone, and the joke goes round again.',
        },
      ],
    },
    {
      label: 'Let it pass with a Gold’s contempt',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 9,
          pass: [exposure(-8)],
          fail: [exposure(3), morale(-4)],
          passText: 'You look at {challenger.firstName} as if a dog had spoken. The table laughs, at them.',
          failText: 'Your silence goes on a moment too long, and becomes an answer.',
        },
      ],
    },
    {
      label: 'Name one of your soldiers as your champion',
      requires: [{ k: 'player', field: 'command', op: '>=', v: 20 }],
      effects: [command(-3), exposure(-4), opinion('challenger', -10)],
      resultText:
        'A Peerless who has men to bleed for them does not need to bleed. It is the most Gold thing you have ever done.',
    },
  ],
};

const pinkGossip: EventDef = {
  ...base,
  id: 'a3.court.pink_gossip',
  cooldown: 6,
  weight: 9,
  // The rival, if there is one, takes the rumour; never named, so the card comes without one.
  cast: { rival: optional(RIVAL) },
  conditions: [SWORN],
  title: 'A Pink’s gossip',
  text:
    'A Pink of the household finds you in a quiet gallery. She knows who sleeps where, who owes whom, and who has ' +
    'been asking questions about you. Everything she knows is for sale.',
  variants: [
    {
      text:
        '“You walk like someone who is being followed,” says a voice in the quiet gallery. It is one of the Pinks' +
        ' of the household, sitting in a window with her shoes off. She hears everything: the beds, the debts, ' +
        'the names of the people who have been asking about you. She will sell you any of it. She says so quite ' +
        'pleasantly.',
    },
  ],
  choices: [
    {
      label: 'Pay for the names of whoever is asking',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 8,
          pass: [exposure(-8)],
          fail: [morale(-2)],
          passText: 'Two names. You buy one off and frighten the other. The questions stop.',
          failText: 'Her names are old news. She smiles as she takes your money.',
        },
      ],
    },
    {
      label: 'Pay her to spread a story about your rival instead',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 9,
          pass: [exposure(-9), opinion('rival', -10)],
          fail: [exposure(3)],
          passText: 'In a week, the court is whispering about someone else’s birth.',
          failText: 'She sells the story to both of you, and then sells who bought it.',
        },
      ],
    },
    {
      label: 'Ask her about her own life, and listen',
      tags: ['redInstinct'],
      effects: [exposure(6), morale(6)],
      resultText:
        'Nobody has asked her that in years. She tells you, and then, frightened, asks why a Peerless wants to know.',
    },
  ],
};

const senatorBribe: EventDef = {
  ...base,
  id: 'a3.court.senator_bribe',
  cooldown: 8,
  weight: 7,
  conditions: [SWORN, SERVES_GOLD],
  title: 'A senator’s purse',
  text:
    'A senator of the Society catches your sleeve after a council. A heavy purse, a soft voice: all he asks is that ' +
    'you mention his name kindly to the house you serve.',
  variants: [
    {
      text:
        'The council is over, and you are nearly at the door when a hand closes on your sleeve. It belongs to a ' +
        'senator. In his other hand is a purse, and he lets you feel the weight of it. He wants so little. If his' +
        ' name should come up, in the house you serve, somebody might say it kindly.',
    },
  ],
  choices: [
    {
      label: 'Take it, and hand it over to the house',
      effects: [force('patron', 'wealth', 4), exposure(-5), morale(-2)],
      resultText: 'Loyal, honest and a little dull. Nobody looks twice at a servant who hands over the bribes.',
    },
    {
      label: 'Keep it, and pay your men with it',
      effects: [
        command(6),
        {
          k: 'roll',
          stat: 'cunning',
          dc: 9,
          pass: [morale(3)],
          fail: [exposure(4)],
          failText: 'The senator talks. Now people know you can be bought, and wonder what else you are.',
        },
      ],
    },
    {
      label: 'Send it to the Sons',
      tags: ['treason'],
      effects: [rep('fac_sons', 8), TRUST_UP, exposure(4)],
      resultText: 'A senator’s gold buys a Sons cell rifles. The money leaves a trail, and trails can be followed.',
    },
  ],
};

const sovereignGift: EventDef = {
  ...base,
  id: 'a3.court.sovereign_gift',
  cooldown: 8,
  weight: 6,
  conditions: [SWORN, { k: 'faction', fac: 'fac_sovereign', field: 'alive', op: '==', v: true }],
  title: 'A gift from Luna',
  text:
    'A courier in the Sovereign’s colours brings a box of black wood: a ring of Luna’s red gold, and a card in her ' +
    'own hand. The Sovereign has heard of you. Everyone at court knows it by evening.',
  variants: [
    {
      text:
        'Everyone at court has found a reason to be in the corridor. The courier wears the Sovereign’s colours, ' +
        'and the black box is for you. Inside is a ring, in the red gold they only have on Luna, and a card. She ' +
        'has written it herself. It says that she has heard of you, and does not say what.',
    },
  ],
  choices: [
    {
      label: 'Wear it at court, where everyone can see',
      effects: [rep('fac_sovereign', 6), exposure(-7), morale(-3)],
      resultText:
        'A Peerless the Sovereign has noticed is a Peerless above suspicion. It sits on your hand like a shackle.',
    },
    {
      label: 'Send humble thanks, and lock it away',
      effects: [rep('fac_sovereign', 2), exposure(-2)],
      resultText: 'Modest and correct. The court forgets about it within the month.',
    },
    {
      label: 'Sell it and spend it on your men',
      effects: [command(8), rep('fac_sovereign', -6), exposure(4)],
      resultText:
        'Your soldiers eat meat for a season. The Sovereign’s people hear where her ring went, and make a note of ' +
        'your name.',
    },
  ],
};

const marriage: EventDef = {
  ...base,
  id: 'a3.court.marriage',
  unique: true,
  weight: 6,
  cast: { match: { color: ['gold'], tags: ['kin'] } },
  conditions: [SWORN, SERVES_GOLD],
  title: 'A marriage alliance',
  text:
    'The house you serve has found you a match: {match.name}, of good blood and better connections. It would bind ' +
    'you to the house for life. Your answer is expected before the season ends.',
  choices: [
    {
      label: 'Accept {match.firstName}',
      effects: [exposure(-10), morale(-6), opinion('match', 15), set('a3.amb_betrothed')],
      resultText:
        'A betrothed Peerless is a settled Peerless, and nobody digs into a settled life. You think of someone under ' +
        'the earth, and say yes.',
    },
    {
      label: 'Ask for time, with every courtesy',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 9,
          pass: [exposure(-6)],
          fail: [exposure(3), opinion('match', -10)],
          passText: 'You make delay sound like devotion. The house is charmed.',
          failText: '{match.firstName} hears what you are not saying.',
        },
      ],
    },
    {
      label: 'Refuse: you are promised to someone already',
      tags: ['redInstinct'],
      effects: [exposure(8), morale(8), opinion('match', -15)],
      resultText:
        'Nobody of any name is promised to you. The court spends a pleasant month trying to guess who it could be.',
    },
  ],
};

const silverLoan: EventDef = {
  ...base,
  id: 'a3.court.silver_loan',
  cooldown: 8,
  weight: 7,
  conditions: [SWORN],
  title: 'A Silver’s loan',
  text:
    'A Silver banker offers credit on easy terms, the way Silvers do when they think a Gold is rising. He also keeps ' +
    'very good books on who owes what to whom.',
  variants: [
    {
      text:
        'The Silver has brought his own chair. He thinks you are going to rise, he says, and he likes to be ' +
        'early. You could have as much as you wanted, on terms so easy that they make you look for the hook. ' +
        'There is a ledger under his arm. Half the court is in it.',
    },
    {
      when: [{ k: 'born', color: 'gold' }],
      text: 'A Silver banker offers credit on easy terms, the way Silvers do when they think a Gold is rising. He also keeps very good books on who owes what to whom. Your family has a page in them. He is too polite to say how long it is.',
    },
    {
      when: [{ k: 'born', color: 'gold' }],
      text: 'The Silver has brought his own chair. He thinks you are going to rise, he says, and he likes to be early. You could have as much as you wanted, on easy terms. There is a ledger under his arm. Half the court is in it, and so is your house, in red ink, and that is why he has come to you and not to your parent.',
    },
  ],
  choices: [
    {
      label: 'Borrow, and arm your men properly',
      effects: [command(8), morale(-3)],
      resultText: 'New rifles, new boots, and a debt that will follow you for years.',
    },
    {
      label: 'Borrow for the war',
      requires: [{ k: 'atWar', fac: 'patron' }],
      effects: [force('patron', 'reserve', 5), command(3), exposure(-3)],
      resultText: 'The men are paid for, and those above you remember who found the money.',
    },
    {
      label: 'Ask to see whose debts he holds',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 9,
          pass: [exposure(-9)],
          fail: [morale(-3)],
          passText:
            'His books show who has paid to have you watched. A quiet word about that man’s own debts, and the ' +
            'watching stops.',
          failText: 'He closes the ledger politely. Silvers sell money, not secrets.',
        },
      ],
    },
  ],
};

const inspection: EventDef = {
  ...base,
  id: 'a3.court.inspection',
  cooldown: 8,
  weight: 7,
  conditions: [SWORN],
  title: 'The Board of Quality Control',
  text:
    'The Board of Quality Control is assessing every officer at court: blood, bone density, old wounds. A Yellow ' +
    'doctor with cold hands is working down the list. Your name is on it.',
  variants: [
    {
      text:
        'There is a queue of officers outside the infirmary, with their collars undone, making jokes. The Board ' +
        'of Quality Control has come to assess the court. A Yellow doctor blows on her cold hands and calls the ' +
        'next name: blood, bones, old wounds and how you got them. Yours is further down the list.',
    },
  ],
  choices: [
    {
      label: 'Submit with a Gold’s boredom',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 9,
          pass: [exposure(-10)],
          fail: [exposure(5)],
          passText: 'The doctor finds a perfect Peerless, a little bored. The Carver’s work holds.',
          failText: 'The doctor pauses over the scans of your spine, and writes something down.',
        },
      ],
    },
    {
      label: 'Pay the doctor to sign without looking',
      effects: [command(-5), exposure(-6)],
      resultText: 'Your men’s pay buys a signature. They do not know why the coin is short this month.',
    },
    {
      label: 'Arrange to be on manoeuvres that week',
      effects: [command(3), exposure(3)],
      resultText: 'You miss the Board. The Board does not forget that you did.',
    },
  ],
};

// ---------------------------------------------------------------------------------------------------------------
// The world

const houseWars: EventDef = {
  ...base,
  id: 'a3.world.house_wars',
  cooldown: 6,
  weight: 9,
  weightMods: [
    { when: { k: 'happened', type: 'war_declared', within: 2 }, mul: 3 },
    { when: { k: 'happened', type: 'battle', within: 2 }, mul: 2 },
  ],
  conditions: [SWORN, SERVES_GOLD, { k: 'atWar', fac: 'patron' }],
  title: 'Dispatches from the front',
  text:
    'The dispatches come in every evening now: the house you serve is at war, and the war is going the way wars go. ' +
    'At the war table, every officer is asked what they would do.',
  variants: [
    {
      text:
        'There is a map on the war table with the house you serve on one side of it and a great many small flags ' +
        'on the other. The evening’s dispatches have moved some of the flags. They have not moved them the right ' +
        'way. Someone begins going round the table, officer by officer: “And what would you do?”',
    },
  ],
  choices: [
    {
      label: 'Ask to be sent to the front',
      effects: [force('patronEnemy', 'reserve', -3), command(6), health(-8), exposure(-5)],
      resultText:
        'You come back with a scar the Carver did not give you. Nobody questions a Gold who bleeds for the house.',
    },
    {
      label: 'Argue for a truce, and carry it yourself',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 9,
          pass: [{ k: 'war', op: 'end', between: ['patron', 'patronEnemy'] }, morale(5), command(3)],
          fail: [exposure(3), command(-3)],
          passText: 'You talk like a war college and bargain like a Silver. The guns go quiet, for now.',
          failText: 'An old general asks who taught you to be so fond of peace.',
        },
      ],
    },
    {
      label: 'Quietly send supplies to the lowColor towns in the war’s path',
      tags: ['redInstinct'],
      effects: [exposure(7), morale(6), force('patron', 'reserve', -2), TRUST_UP],
      resultText: 'The towns eat through the winter. A quartermaster notices the missing crates and wonders.',
    },
  ],
};

const rimEnvoys: EventDef = {
  ...base,
  id: 'a3.world.rim_envoys',
  cooldown: 8,
  weight: 6,
  conditions: [SWORN, { k: 'faction', fac: 'fac_rim', field: 'alive', op: '==', v: true }],
  title: 'Envoys from the Rim',
  text:
    'Envoys of the Moon Lords come in through the court, tall and pale and openly scornful of the Core. They want ' +
    'friends among the young Peerless, and they are not careful who hears them say so.',
  variants: [
    {
      text:
        'You hear the Moon Lords’ envoys before you see them, because they do not lower their voices. The food is' +
        ' too soft here, and so are the people. They are very tall, and pale as candles. But they have come all ' +
        'the way from the Rim for friends, and it is the young Peerless they are looking at.',
    },
  ],
  choices: [
    {
      label: 'Host them, and talk history and poetry',
      effects: [
        {
          k: 'roll',
          stat: 'lore',
          dc: 9,
          pass: [rep('fac_rim', 8), exposure(-7)],
          fail: [rep('fac_rim', -2), exposure(2)],
          passText: 'You quote the right poet. The envoys go home calling you the only cultured Gold on Mars.',
          failText: 'You confuse two of their moons. The envoys are too polite to laugh until they leave.',
        },
      ],
    },
    {
      label: 'Set a man to watch their door',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 9,
          pass: [force('patron', 'power', 2), exposure(-6), command(3)],
          fail: [rep('fac_rim', -6)],
          passText: 'You learn what they offered to whom, and pass it up. The grateful do not ask questions.',
          failText: 'They catch your man at their door and send him back with a polite note.',
        },
      ],
    },
    {
      label: 'Ask them how a Rim mine treats its Reds',
      tags: ['redInstinct'],
      effects: [exposure(6), rep('fac_rim', 3), morale(4)],
      resultText: 'Better than Mars, they say, and look at you with new interest. Who asks such things?',
    },
  ],
};

const revoltHome: EventDef = {
  ...base,
  id: 'a3.world.revolt_home',
  cooldown: 6,
  weight: 12,
  conditions: [
    SWORN,
    {
      k: 'any',
      of: [
        { k: 'happened', type: 'revolt', at: 'loc_lykos', within: 3 },
        { k: 'happened', type: 'riot', at: 'loc_lykos', within: 3 },
        { k: 'loc', loc: 'loc_lykos', field: 'unrest', op: '>=', v: 70 },
      ],
    },
  ],
  title: 'Lykos burns',
  text:
    'The reports come to court as news from nowhere: unrest in a mining colony called Lykos, Reds in the tunnels, ' +
    'a garrison hard pressed. The officers laugh about it over wine. You know every street they are laughing about.',
  variants: [
    {
      text:
        '“Where is Lykos?” somebody asks, and somebody else says that it’s a hole, and they all laugh and pass ' +
        'the wine. The Reds are up in the tunnels there. The garrison is asking for help. An officer has spread a' +
        ' plan of the place on the table, and has it upside down. You could draw it for him in the dark.',
    },
  ],
  choices: [
    {
      label: 'Volunteer to put it down',
      effects: [
        { k: 'garrison', loc: 'loc_lykos', d: 3 },
        lykos('oppression', 5),
        lykos('unrest', -5),
        command(5),
        exposure(-9),
        morale(-8),
        TRUST_DOWN,
      ],
      resultText:
        'You go home in a Gold’s armour and stand where the Grays stood when you were a child. No one at court will ' +
        'ever doubt you again. You will.',
    },
    {
      label: 'Say nothing, and change the subject',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 8,
          pass: [exposure(-6), morale(-4)],
          fail: [exposure(3), morale(-4)],
          passText: 'You talk about horses until they do. Your hands stay still under the table.',
          failText: 'Your cup is shaking. An officer asks if the wine disagrees with you.',
        },
      ],
    },
    {
      label: 'Send word where the garrison is weakest',
      tags: ['redInstinct'],
      effects: [exposure(7), { k: 'garrison', loc: 'loc_lykos', d: -3 }, rep('fac_sons', 5), morale(6), TRUST_UP],
      resultText:
        'A coded line in a letter to a Brown cousin who does not exist. The next week, the garrison at Lykos loses ' +
        'a supply column. Someone at court starts asking who leaks.',
    },
  ],
};

const lieBroadcast: EventDef = {
  ...base,
  id: 'a3.world.lie_broadcast',
  cooldown: 7,
  weight: 8,
  weightMods: [{ when: { k: 'happened', type: 'lie_revealed', within: 4 }, mul: 3 }],
  conditions: [SWORN],
  title: 'The broadcast',
  text:
    'The court watches the season’s broadcast from the mines: brave Red pioneers, sacrificing for the Martians of ' +
    'tomorrow, a girl singing in the dark. The Golds around you find it touching. Some of them weep.',
  variants: [
    {
      when: [{ k: 'world', field: 'lieRevealed', v: true }],
      text:
        'There are Reds who have been told by now, and nobody at court has thought of what to show instead. So it is the ' +
        'brave pioneers again, sacrificing for the Martians of tomorrow, and the girl singing in the dark. Round you the ' +
        'Golds sing along under their breath. One of them is weeping, and says that it’s the old ones that get you.',
    },
    {
      text:
        'They dim the lamps for it, as they do every season. There are the brave Red pioneers, digging so that ' +
        'others may one day live on Mars. There is a girl, singing to them in the dark. Round you the Golds have ' +
        'gone quiet and soft. The one beside you is feeling for a handkerchief.',
    },
  ],
  choices: [
    {
      label: 'Raise your glass with them to the pioneers',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 8,
          pass: [exposure(-9), morale(-6)],
          fail: [exposure(3), morale(-3)],
          passText: 'You toast the lie with a steady hand. It is the hardest thing you have done all year.',
          failText: 'Your glass stops halfway. The Gold beside you follows your eyes to the screen.',
        },
      ],
    },
    {
      label: 'Make a cruel joke about the singing girl',
      effects: [exposure(-5), morale(-6)],
      resultText: 'The table roars. You laugh with them and taste ash.',
    },
    {
      label: 'Leave before the song ends',
      tags: ['redInstinct'],
      effects: [exposure(6), morale(8)],
      resultText: 'You stand in the dark of the gallery until your breathing slows. Someone saw you go.',
    },
  ],
};

const famine: EventDef = {
  ...base,
  id: 'a3.world.famine',
  cooldown: 7,
  weight: 8,
  weightMods: [{ when: { k: 'happened', type: 'quota_raised', within: 3 }, mul: 2 }],
  conditions: [
    SWORN,
    {
      k: 'any',
      of: [
        { k: 'world', field: 'quotaShortfall', v: true },
        { k: 'happened', type: 'quota_raised', within: 3 },
        { k: 'loc', loc: 'loc_lykos', field: 'unrest', op: '>=', v: 50 },
      ],
    },
  ],
  title: 'Hunger in the mines',
  text:
    'The quotas went up and the food shipments did not. In the Martian mines, Reds are starving on half rations. At ' +
    'court it comes up as a line in a report about helium yields.',
  variants: [
    {
      text:
        'It is the fourth item in the report, under helium yields. Quotas have been raised in the Martian mines. ' +
        'Food shipments have not. The Reds are on half rations, and some of them are not living on it, and this ' +
        'is expected to affect output. Someone turns the page.',
    },
    {
      when: [{ k: 'born', color: 'gold' }],
      text: 'The quotas went up and the food shipments did not. In the Martian mines, Reds are starving on half rations. At court it comes up as a line in a report about helium yields. You know the clerk’s hand, and you know how that line is made: you learned to read from those columns.',
    },
    {
      when: [{ k: 'born', color: 'gold' }],
      text: 'It is the fourth item in the report, under helium yields. Quotas have been raised in the Martian mines. Food shipments have not. The Reds are on half rations, and this is expected to affect output. Your family will have sent in the figures for Lykos, neatly ruled and quite correct. Someone turns the page.',
    },
  ],
  choices: [
    {
      label: 'Send grain, and lose it in the accounts',
      tags: ['redInstinct', 'treason'],
      effects: [exposure(6), force('patron', 'wealth', -4), lykos('unrest', -6), morale(6), TRUST_UP],
      resultText: 'The grain goes down the lifts. A steward asks, very politely, why a Peerless cares what Reds eat.',
    },
    {
      label: 'Argue that starving diggers dig less',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 9,
          pass: [lykos('unrest', -4), exposure(-6), command(2)],
          fail: [exposure(2)],
          passText:
            'You make it a question of profit. The Coppers agree, and the rations go back up. Nobody suspects mercy.',
          failText: 'Your numbers are good. Your passion is a little too much.',
        },
      ],
    },
    {
      label: 'Recommend the quota stands',
      effects: [
        force('patron', 'wealth', 3),
        lykos('unrest', 5),
        lykos('resentment', 5),
        exposure(-6),
        morale(-6),
        TRUST_DOWN,
      ],
      resultText: 'The report goes up with your name on it. You do not sleep that night.',
    },
  ],
};

const fallenHeirs: EventDef = {
  ...base,
  id: 'a3.world.fallen_heirs',
  cooldown: 8,
  weight: 12,
  conditions: [SWORN, { k: 'happened', type: 'house_fall', within: 6 }],
  title: 'A fallen house',
  text:
    'A great house has fallen, its lands gone to others. Its children are at court now, without a name worth ' +
    'anything, begging places from the houses that ate theirs.',
  variants: [
    {
      text:
        'You do not recognise them at first, without the servants. A few months ago theirs was one of the great ' +
        'houses. It has fallen, and its lands have been shared out, and here are its children, in last year’s ' +
        'clothes, going from one lord to the next to ask for a place. Some of those lords are wearing their ' +
        'mother’s rings.',
    },
  ],
  choices: [
    {
      label: 'Take one into your service',
      effects: [command(6), morale(3)],
      resultText: 'A Gold who has lost everything makes a fierce officer, and a grateful one.',
    },
    {
      label: 'Hand them over as hostages',
      effects: [force('patron', 'power', 2), exposure(-6), morale(-5)],
      resultText: 'Ruthless, useful and admired. You know what it is to be a pawn. You make them one anyway.',
    },
    {
      label: 'Help them get away to the Rim',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 10,
          pass: [morale(6), rep('fac_rim', 5)],
          fail: [exposure(6)],
          passText: 'A forged pass and a cargo hold. They will owe you, somewhere far away.',
          failText: 'They are caught at the port, and they say your name.',
        },
      ],
    },
  ],
};

// ---------------------------------------------------------------------------------------------------------------
// The secret

const oldSongs: EventDef = {
  ...base,
  id: 'a3.secret.old_songs',
  cooldown: 7,
  weight: 9,
  conditions: [SWORN],
  title: 'The old songs',
  text:
    'A Red girl scrubbing the floor of the gallery is humming under her breath. You know the tune. Every child in ' +
    'the deep mines knows it. Your feet stop on their own.',
  variants: [
    {
      text:
        'It is hardly a sound at all, only breath with a tune in it, in time with the brush. A Red girl is on her' +
        ' knees, scrubbing the gallery floor. She does not know that she is doing it. You were sung to sleep with' +
        ' that, in the deep mines, like everyone else. You find that you have stopped walking.',
    },
  ],
  choices: [
    {
      label: 'Walk past, as Golds walk past Reds',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 8,
          pass: [exposure(-7), morale(-3)],
          fail: [exposure(3)],
          passText: 'You do not look down. She does not look up. That is how it is supposed to be.',
          failText: 'You stood still a moment too long. A Gray at the door noticed.',
        },
      ],
    },
    {
      label: 'Have her sent out of the house',
      effects: [exposure(-7), morale(-6), TRUST_DOWN],
      resultText: 'She is gone by evening. The song is not. It follows you for weeks.',
    },
    {
      label: 'Hum the next line',
      tags: ['redInstinct'],
      effects: [exposure(8), morale(10)],
      resultText:
        'Her head comes up. For one breath you are both home. Then she is staring at your gold eyes, terrified.',
    },
  ],
};

const scarAches: EventDef = {
  ...base,
  id: 'a3.secret.scar_aches',
  cooldown: 6,
  weight: 9,
  weightMods: [{ when: flag('a3.amb_betrothed'), mul: 2 }],
  conditions: [SWORN],
  title: 'A scar that aches',
  text:
    'The cold has got into the Carver’s work. The seams along your spine ache, and your hands, remade for a Gold, ' +
    'cramp the way a digger’s do. You catch yourself rubbing them in council.',
  variants: [
    {
      text:
        'It begins in your hands, halfway through the council. The Carver made them for a Gold, but in the cold ' +
        'they remember, and close up like a digger’s at the end of a shift. Then the long seams down your back ' +
        'begin. You are rubbing your knuckles under the table before you notice, and you may not have been the ' +
        'first to notice.',
    },
  ],
  choices: [
    {
      label: 'Hide the pain behind a Gold’s face',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 9,
          pass: [exposure(-8), health(-3)],
          fail: [exposure(3), health(-3)],
          passText: 'Nobody sees a thing. Golds do not hurt, and you are a Gold.',
          failText: 'You flinch reaching for a cup. A man across the table asks about your old injuries.',
        },
      ],
    },
    {
      label: 'See a house doctor, with a story ready',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 9,
          pass: [health(10), exposure(-3)],
          fail: [health(5), exposure(6)],
          passText: 'A riding fall, you say. The doctor nods and prescribes, and never looks closely.',
          failText: 'The doctor runs a scan you did not ask for, and goes very quiet.',
        },
      ],
    },
    {
      label: 'Endure it alone',
      effects: [health(-6), morale(-3)],
      resultText: 'You sit up at night with your hands in warm water, like your mother did after a shift.',
    },
  ],
};

const sonsMessage: EventDef = {
  ...base,
  id: 'a3.secret.sons_message',
  cooldown: 6,
  weight: 9,
  weightMods: [{ when: flagIs(PATRON_FLAG, 'sons'), mul: 2 }],
  conditions: [SWORN],
  title: 'A message in the bread',
  text:
    'Your morning bread has a slip of paper baked into it. The Sons want troop numbers, ship names, the dates of ' +
    'the next movement. The paper dissolves on your tongue.',
  variants: [
    {
      text:
        'You bite down on paper. The Sons bake small and write smaller: troop numbers, ship names, the date of ' +
        'the next movement, as soon as you can. You read it behind your napkin. It has gone to paste on your ' +
        'tongue before anyone at the table looks up.',
    },
    {
      when: [{ k: 'flag', flag: TRUST_FLAG, op: '<=', v: 1 }],
      text:
        'There is a slip of paper in your morning bread, and no greeting on it. The Sons have not had a good ' +
        'word for you lately. They want troop numbers, ship names, the dates of the next movement, and they want ' +
        'them from you because nobody else of theirs is standing where you are. The paper dissolves on your ' +
        'tongue.',
    },
  ],
  choices: [
    {
      label: 'Send everything they ask for',
      effects: [rep('fac_sons', 6), force('patron', 'reserve', -3), exposure(5), TRUST_UP],
      resultText:
        'Somewhere a convoy is ambushed where you said it would be. An inquiry begins into who knew the route.',
    },
    {
      label: 'Send it, with your own trail carefully hidden',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 9,
          pass: [rep('fac_sons', 4), TRUST_UP, exposure(-5)],
          fail: [rep('fac_sons', 2), exposure(5)],
          passText:
            'The numbers reach Ares through three hands, and the inquiry follows a false trail to a clerk in the ' +
            'wrong office.',
          failText: 'One of the three hands was careless. The inquiry has a description, and it is not far wrong.',
        },
      ],
    },
    {
      label: 'Send nothing: it is too dangerous now',
      effects: [exposure(-4), morale(-4), TRUST_DOWN],
      resultText: 'You eat the next loaf and the next. There are no more papers in them.',
    },
  ],
};

const keeperChoices = (): EventDef['choices'] => [
  {
    label: 'Do what {keeper.firstName} asks, whatever it costs',
    effects: [opinion('keeper', 20), command(-4), morale(2)],
    resultText: 'It costs you favours you were saving. {keeper.firstName} is pleased, and quiet.',
  },
  {
    label: 'Ask {keeper.firstName} to cover for you in return',
    effects: [
      {
        k: 'roll',
        stat: 'bearing',
        dc: 8,
        pass: [exposure(-10), opinion('keeper', 5)],
        fail: [exposure(3), opinion('keeper', -10)],
        passText: 'A word from {keeper.firstName} in the right ear, and the questions about you turn into jokes.',
        failText: '{keeper.firstName} hears a demand, not a bargain, and does not like it.',
      },
    ],
  },
  {
    label: 'Remind {keeper.firstName} that keepers hang beside the kept',
    effects: [
      {
        k: 'roll',
        stat: 'cunning',
        dc: 9,
        pass: [opinion('keeper', 5), exposure(-6)],
        fail: [opinion('keeper', -15)],
        passText: '{keeper.firstName} goes pale, and nods. You are bound together.',
        failText: '{keeper.firstName} laughs. “Who would they believe?”',
      },
    ],
  },
];

const KEEPER_TEXT =
  'knows what you are, and has kept it. Now there is a favour: a cousin who needs a post, a debt that needs paying, ' +
  'a name that needs to disappear from a list.';

const keeperRequest: EventDef = {
  ...base,
  id: 'a3.secret.keeper_a',
  cooldown: 7,
  weight: 10,
  cast: { keeper: { tags: [KEEPER_TAG] } },
  conditions: [SWORN, { k: 'cast', role: 'keeper', field: 'knowsSecret', op: '==', v: true }],
  title: 'A keeper’s request',
  text: `{keeper.name} ${KEEPER_TEXT}`,
  variants: [
    {
      text:
        '{keeper.name} never mentions it, and that is how you know it is about to be mentioned. ' +
        '{keeper.firstName} knows what you are. Nobody has heard it from that quarter, not once. And now there is' +
        ' a small thing you could do: a post for a cousin, a debt paid off, one name taken off a list.',
    },
    {
      when: [{ k: 'born', color: 'gold' }],
      text: '{keeper.name} knows what you have done, and has kept it. Now there is a favour: a cousin who needs a post, a debt that needs paying, a name that needs to disappear from a list.',
    },
    {
      when: [{ k: 'born', color: 'gold' }],
      text: '{keeper.name} never mentions it, and that is how you know it is about to be mentioned. {keeper.firstName} knows what you did. Nobody has heard it from that quarter, not once. And now there is a small thing you could do: a post for a cousin, a debt paid off, one name taken off a list.',
    },
  ],
  choices: keeperChoices(),
};

const aresRequest: EventDef = {
  ...base,
  id: 'a3.secret.keeper_b',
  cooldown: 7,
  weight: 8,
  // Nobody kept the secret from Act 2's cards: Ares, who has always known, asks instead.
  cast: { other: optional({ tags: [KEEPER_TAG] }), keeper: { tags: ['ares'] } },
  conditions: [
    SWORN,
    not({ k: 'cast', role: 'other', field: 'knowsSecret', op: '==', v: true }),
    { k: 'cast', role: 'keeper', field: 'knowsSecret', op: '==', v: true },
  ],
  title: 'A keeper’s request',
  text: `{keeper.name} ${KEEPER_TEXT}`,
  variants: [
    {
      text:
        '{keeper.name} never mentions it, and that is how you know it is about to be mentioned. ' +
        '{keeper.firstName} knows what you are. Nobody has heard it from that quarter, not once. And now there is' +
        ' a small thing you could do: a post for a cousin, a debt paid off, one name taken off a list.',
    },
    {
      when: [{ k: 'born', color: 'gold' }],
      text: '{keeper.name} knows what you have done, and has kept it. Now there is a favour: a cousin who needs a post, a debt that needs paying, a name that needs to disappear from a list.',
    },
    {
      when: [{ k: 'born', color: 'gold' }],
      text: '{keeper.name} never mentions it, and that is how you know it is about to be mentioned. {keeper.firstName} knows what you did. Nobody has heard it from that quarter, not once. And now there is a small thing you could do: a post for a cousin, a debt paid off, one name taken off a list.',
    },
  ],
  choices: keeperChoices(),
};

const carverDebt: EventDef = {
  ...base,
  id: 'a3.secret.carver_debt',
  cooldown: 8,
  weight: 7,
  cast: { carver: { tags: ['carver'] } },
  conditions: [SWORN],
  title: 'The Carver’s debt',
  text:
    'A note in {carver.name}’s elegant hand: your eyes will fade without fresh pigment, and the seams need work. ' +
    'Also, the bill for your face was never quite settled.',
  variants: [
    {
      text:
        'No one else you know writes so beautifully about money. {carver.name} hopes that you are well. ' +
        '{carver.firstName} reminds you that the pigment in your eyes was never meant to last, and that seams are' +
        ' like any others and want looking to. There is a figure at the bottom. It is what you still owe for your' +
        ' face.',
    },
  ],
  choices: [
    {
      label: 'Pay {carver.firstName}, and go under the knife again',
      effects: [command(-5), morale(-3), exposure(-9), opinion('carver', 10)],
      resultText: 'You wake with your eyes burning gold and your purse empty. In the mirror, a perfect stranger.',
    },
    {
      label: 'Threaten {carver.firstName} into doing it for nothing',
      effects: [
        {
          k: 'roll',
          stat: 'might',
          dc: 9,
          pass: [exposure(-5), opinion('carver', -20)],
          fail: [exposure(6), opinion('carver', -25)],
          passText: '{carver.firstName} does the work, with a smile that promises a reckoning someday.',
          failText: '{carver.firstName} laughs at you, and does a hurried, careless job.',
        },
      ],
    },
    {
      label: 'Let the gold fade a little',
      effects: [exposure(4), morale(2)],
      resultText: 'In the right light, your eyes are almost brown. You keep out of the right light.',
    },
  ],
};

// ---------------------------------------------------------------------------------------------------------------
// Suspicion: once exposure reaches SUSPICION_EXPOSURE.

const rivalDossier: EventDef = {
  ...base,
  id: 'a3.suspicion.rival_dossier',
  cooldown: 5,
  weight: 10,
  weightMods: suspicionWeights,
  cast: { rival: RIVAL, scapegoat: PEER },
  conditions: [SWORN, SUSPECTED],
  title: 'A file with your name on it',
  text:
    '{rival.name} has been collecting things: a servant’s story, a doctor’s note, a slip of the tongue at dinner. ' +
    'The file is thin yet. It is getting thicker.',
  variants: [
    {
      text:
        'A clerk lets you see it for the length of one breath, for a price. It is a file. It has your name on it,' +
        ' in {rival.name}’s hand. There is something a servant said, and something from a doctor, and a word you ' +
        'once used at dinner. There are not many pages yet. There is a great deal of room left in the folder.',
    },
    {
      when: [{ k: 'born', color: 'gold' }],
      text: '{rival.name} has been collecting things: a servant’s story, a letter that was opened on its way, a sum in your family’s books that does not come out. The file is thin yet. It is getting thicker.',
    },
    {
      when: [{ k: 'born', color: 'gold' }],
      text: 'A clerk lets you see it for the length of one breath, for a price. It is a file. It has your name on it, in {rival.name}’s hand. There is something a servant said, and a copy of a letter, and a page of your family’s quota books with one figure ringed. There are not many pages yet. There is a great deal of room left in the folder.',
    },
  ],
  choices: [
    {
      label: 'Steal the file and burn it',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 9,
          pass: [exposure(-12)],
          fail: [exposure(4), opinion('rival', -10)],
          passText: 'The file goes into the fire page by page. {rival.firstName} will have to start again.',
          failText: '{rival.firstName}’s man catches you at the desk. Now the file has a new page.',
        },
      ],
    },
    {
      label: 'Feed {rival.firstName} a better suspect: {scapegoat.name}',
      effects: [
        {
          k: 'remember',
          role: 'scapegoat',
          kind: 'wronged',
          note: 'you fed a rival’s file their name instead of yours',
        },
        {
          k: 'roll',
          stat: 'cunning',
          dc: 9,
          pass: [exposure(-12), opinion('scapegoat', -20)],
          fail: [exposure(4), opinion('scapegoat', -10)],
          passText: 'A forged letter, a well-placed rumour. In a week the file is about {scapegoat.firstName}.',
          failText: '{scapegoat.firstName} learns who has been whispering, and so does {rival.firstName}.',
        },
      ],
    },
    {
      label: 'Face {rival.firstName} down in front of the court',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 9,
          pass: [exposure(-9), opinion('rival', -15)],
          fail: [exposure(4)],
          passText: 'You make {rival.firstName} look jealous and petty. The court laughs, and forgets the rumours.',
          failText: '{rival.firstName} stays calm, and you do not. The court remembers who lost their temper.',
        },
      ],
    },
  ],
};

const spymaster: EventDef = {
  ...base,
  id: 'a3.suspicion.spymaster',
  cooldown: 5,
  weight: 10,
  weightMods: suspicionWeights,
  conditions: [SWORN, SUSPECTED],
  title: 'The spymaster’s questions',
  text:
    'A spymaster invites you to supper, alone. Excellent wine, and questions: your estate, ' +
    'your tutors, the year you spent abroad. He smiles at every answer.',
  variants: [
    {
      text:
        'The table is laid for two. The spymaster pours for you himself, and it is the best wine you have ever ' +
        'tasted. Then he would love to hear about your estate. And your tutors, what were they like? And that ' +
        'year abroad? He never writes anything down. He only smiles, each time, as if you had given him a ' +
        'present.',
    },
  ],
  choices: [
    {
      label: 'Answer with the cover story, easy and bored',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 9,
          pass: [exposure(-10)],
          fail: [exposure(4)],
          passText: 'By the cheese course he is asking about your horses instead.',
          failText: 'He asks the same question twice, an hour apart, and you answer it differently.',
        },
      ],
    },
    {
      label: 'Point him at a servant who talks too much',
      effects: [exposure(-8), morale(-6), TRUST_DOWN],
      resultText: 'A Brown footman is questioned, and dismissed, and never seen again. The spymaster thanks you.',
    },
    {
      label: 'Volunteer for the most dangerous post there is',
      effects: [exposure(-8), health(-12), command(4)],
      resultText:
        'You spend a season where the fighting is worst. Nobody asks a Gold who bleeds like that where they were born.',
    },
  ],
};

const servantsTalk: EventDef = {
  ...base,
  id: 'a3.suspicion.servants_talk',
  cooldown: 5,
  weight: 9,
  weightMods: suspicionWeights,
  conditions: [SWORN, SUSPECTED],
  title: 'The household talks',
  text:
    'Your servants fall silent when you come in. A Brown cook makes a sign against bad luck behind your back. ' +
    'Servants talk to servants, and some servants talk to spymasters.',
  variants: [
    {
      text:
        'Your bath is hot, your boots are clean, and nobody in your rooms will look at you. They stop talking ' +
        'when the door opens. You catch the Brown cook in the mirror, making the sign against bad luck at your ' +
        'back. There are people at court who pay for what servants say. They pay quite well.',
    },
  ],
  choices: [
    {
      label: 'Buy their silence with your men’s pay',
      effects: [exposure(-7), command(-5)],
      resultText: 'The silence holds, for a price, for now.',
    },
    {
      label: 'Dismiss the whole household',
      effects: [exposure(-10), morale(-6), TRUST_DOWN],
      resultText: 'Twelve lowColors on the street by nightfall. Their replacements are too frightened to talk.',
    },
    {
      label: 'Ignore it',
      effects: [exposure(3)],
      resultText: 'Whispers do not stop by themselves.',
    },
  ],
};

const friendCovers: EventDef = {
  ...base,
  id: 'a3.suspicion.friend_covers',
  cooldown: 6,
  weight: 10,
  weightMods: suspicionWeights,
  cast: { friend: { ...FRIEND, opinion: [20, 100] } },
  conditions: [SWORN, SUSPECTED],
  title: 'A friend at court',
  text:
    '{friend.name} has heard the rumours, and does not believe them. “Say the word,” {friend.firstName} says, “and I ' +
    'will swear you were with me every night they ask about.”',
  variants: [
    {
      text:
        '“I hit someone for you this morning,” says {friend.name}, looking rather pleased about it. It was over ' +
        'what they are all saying. {friend.firstName} does not believe a word of it. “They want to know where you' +
        ' were on certain nights. You were with me. I will swear to every one of them. You only have to ask.”',
    },
  ],
  choices: [
    {
      label: 'Let {friend.firstName} vouch for you',
      effects: [exposure(-12), opinion('friend', -5)],
      resultText: '{friend.firstName}’s name is good, and the rumours die under it. It costs your friend something.',
    },
    {
      label: 'Tell {friend.firstName} the truth',
      effects: [...learns('friend'), opinion('friend', 10), exposure(-6), morale(8)],
      resultText:
        '{friend.firstName} is silent a long time. Then: “I said I would swear. I did not say to what.” The rumours ' +
        'die anyway.',
    },
    {
      label: 'Refuse: you will not drag {friend.firstName} into this',
      effects: [morale(4), opinion('friend', 5)],
      resultText: '{friend.firstName} thinks you proud. You think of the gallows, and of who stands beside you on one.',
    },
  ],
};

const lieutenantAlibi: EventDef = {
  ...base,
  id: 'a3.suspicion.lieutenant_alibi',
  cooldown: 6,
  weight: 9,
  weightMods: suspicionWeights,
  cast: { lieutenant: LIEUTENANT },
  conditions: [SWORN, COMMANDING, SUSPECTED],
  title: 'Your lieutenant’s word',
  text:
    'An officer is asking where you were on a certain night. {lieutenant.name} heard, and comes to you ' +
    'first. “I can say you were inspecting the pickets with me. All night.”',
  variants: [
    {
      text:
        '{lieutenant.name} shuts the door before speaking, which is not like {lieutenant.firstName}. An officer ' +
        'has been round the barracks, asking about you and one particular night. “It was the night we walked the ' +
        'pickets,” says your lieutenant, looking at the wall behind you. You did not walk the pickets. “All ' +
        'night, as I remember it.”',
    },
    {
      when: [{ k: 'cast', role: 'lieutenant', field: 'opinion', op: '>=', v: 15 }],
      text:
        'Somebody is asking where you were on a certain night, and {lieutenant.name} has come straight from the ' +
        'somebody to you. There is no question in it, and no price. “You were with me, inspecting the pickets, ' +
        'until it got light. I have told the others to remember it the same way. I only need you to say yes.”',
    },
  ],
  choices: [
    {
      label: 'Accept {lieutenant.firstName}’s word',
      effects: [exposure(-10), opinion('lieutenant', 5), command(2)],
      resultText: 'A lowColor lying for a Gold surprises nobody. The officer writes it down and goes away.',
    },
    {
      label: 'Tell {lieutenant.firstName} not to lie for you',
      effects: [exposure(3), opinion('lieutenant', 10), morale(4)],
      resultText: '{lieutenant.firstName} looks at you strangely. Golds do not usually mind who lies for them.',
    },
  ],
};

export const act3Ambient: readonly EventDef[] = [
  deserter,
  mutiny,
  lieutenantFamily,
  soldierFamily,
  shortage,
  obsidianOath,
  drunkCaptain,
  pressGang,
  duel,
  pinkGossip,
  senatorBribe,
  sovereignGift,
  marriage,
  silverLoan,
  inspection,
  houseWars,
  rimEnvoys,
  revoltHome,
  lieBroadcast,
  famine,
  fallenHeirs,
  oldSongs,
  scarAches,
  sonsMessage,
  keeperRequest,
  aresRequest,
  carverDebt,
  rivalDossier,
  spymaster,
  servantsTalk,
  friendCovers,
  lieutenantAlibi,
];
