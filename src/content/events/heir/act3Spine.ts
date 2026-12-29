import {
  CONFRONT_EXPOSURE,
  CONFRONT_RESET,
  ENDING_FLAG,
  FAMILY_ANSWERED_FLAG,
  FAMILY_SPARED_FLAG,
  FAMILY_PAID_TAG,
  FAMILY_RENOUNCED_TAG,
  HELD_TAG,
  KEEPER_SAFE_OPINION,
  PATRON_FLAG,
  TRUST_FLAG,
  TRUST_MAX,
} from '../../../sim/constants';
import type { CastRole, ChoiceDef, Condition, Effect, EventDef, TextVariant } from '../../../sim/events/dsl';
import type { FacId, LocId } from '../../../sim/types';
import { HELM_TAG } from '../../canon';
import { flag, gone, health, morale, notFlag, optional, set } from '../act1/spine';
import { KEEPER_TAG } from '../act2/ambient';
import {
  BEAT_FROM,
  CELL_FIGHTER,
  CONFRONT_DC,
  GRAY_SERGEANT,
  HOUSES,
  TRUST_START,
  command,
  force,
  fromSeason,
  lordOf,
  type House,
} from '../act3/spine';
import {
  DIGGER,
  FOUND_DID_FLAG,
  FOUND_FLAG,
  GUILTY,
  MATCH_FLAG,
  MATCH_TAG,
  NURSE,
  PARENT,
  PRICE_FLAG,
  YOUNGER,
  alive,
  any,
  apartFromSons,
  debt,
  doubt,
  exposure,
  flagIs,
  lykos,
  lykosHeld,
  not,
  opinion,
  owesAtLeast,
  personal,
  remember,
  rep,
  reveal,
  siblingDoubts,
  treason,
  withSons,
} from './shared';

// The heir's Act 3, "The Court" (docs/GOLD_STORY.md): The oath → First command → The match → The war → The pen → The
// file → The Strike (act3Strike.ts), on the Red's seasons (BEAT_FROM in act3/spine.ts), and the confrontation. The
// engine draws the first eligible spine card in id order, so within a beat the letters are the order of preference, and
// the last letter needs nobody.
//
// Who gives the orders. When h.sons is 'with', a strip of cloth says what the Sons want of each beat, beside what the
// house wants (or instead of it, when the Sons are all the patron you have). When it is 'apart', only the house speaks.
//
// Flags:
// - a3.beat1..a3.beat7, a3.patron, a3.sons_trust, a3.ending, a3.knife_missed, a3.keeper_saved: as the Red's spine sets them.
//   The trust starts at 0 for an heir who is apart: the shared cards in which the Sons write wait for 1.
// - h3.match: 'married' | 'promised' | 'refused', and the tag h3-match on the person (none if there was only a portrait)
// - h3.price: 'stopped' | 'signed' | 'let'
// - h3.doubt (0–4): kindnesses that a loyal heir would not have done. From 2 up, the Strike is open to one who is apart.
// - h3.unsaid: you left "and mine" out of the oath, and nobody noticed
// - h3.books_lost: your parent has been relieved of the quota books, by your word
// - h3.asked: you have been before the five with the coloured paper, and talked your way out
// - h3.broke: you swore to the Sons and told them that you had finished (act3Ambient.ts)
// Tags: a3-patron, a3-lieutenant, a3-rival, a3-friend, as the Red's spine gives them; the match is an a3-friend unless refused.

const SPINE = { act: 3, kind: 'spine', unique: true } as const;
export const DOUBT = 'h3.doubt';
const MISGIVINGS_MAX = 4;
/** One kindness is a mood. From MISGIVINGS on, it's a habit, and an heir who is apart may go over at the Strike. */
export const MISGIVINGS = 2;
export const MISGIVING: Effect = { k: 'bump', flag: DOUBT, d: 1, min: 0, max: MISGIVINGS_MAX };
export const UNSAID = 'h3.unsaid';
export const BOOKS_LOST = 'h3.books_lost';
export const LET_DOWN = 'h3.broke';

export const story = (text: string): Effect => ({ k: 'chronicle', text, scope: 'world' });
export const tag = (role: string, t: string): Effect => ({ k: 'npcTag', role, tag: t });
export const here = (field: 'unrest' | 'oppression' | 'resentment', d: number): Effect => ({
  k: 'loc',
  loc: 'here',
  field,
  d,
});
export const trust = (d: 1 | -1): Effect => ({ k: 'bump', flag: TRUST_FLAG, d, min: 0, max: TRUST_MAX });
export const patronIsSons = flagIs(PATRON_FLAG, 'sons');

/** Not one the Society has already made pay for you, or who has sworn that you are no kin: they don't come to breakfast. */
const PAID = [FAMILY_PAID_TAG, FAMILY_RENOUNCED_TAG, HELD_TAG];
export const MOTHER_OR_FATHER: CastRole = { ...PARENT, notTags: PAID };
export const SIB: CastRole = { ...YOUNGER, notTags: PAID };
export const OLD_NURSE: CastRole = { ...NURSE, notTags: PAID };
/** People who are not what they seem, or whom the books need elsewhere: never cast by accident. */
export const NOT_THEM = ['carved', 'family', HELM_TAG, 'player-family', FAMILY_PAID_TAG];
/** A generated Gold of your own year. */
export const CLASSMATE: CastRole = { color: ['gold'], tags: ['542nd-class', 'filler'], notTags: NOT_THEM };

const gate = (prev: string, done: string, from: number): Condition[] => [flag(prev), notFlag(done), fromSeason(from)];
const letters = 'abcdefghijklmnopqrstuvwxyz';
const letter = (i: number): string => letters.charAt(i);

// ---------------------------------------------------------------------------------------------------------------
// Beat 1: the oath. The one your parent swore.

const oathGate: Condition[] = [notFlag('a3.beat1'), fromSeason(BEAT_FROM.oath)];
/** New people, who haven't heard the talk. Less of it is lost than a Red's: yours comes with the family name. */
const FRESH_START = 15;
/** The year is over, and there is a door that shuts. An heir comes out of the Institute lower than a Red does. */
const FRESH_HEART = 20;
/** What every oath does. The trust is the Sons', so there is none for an heir who isn't theirs. */
const sworn = (patron: string, sons: boolean, to: LocId, start: number = TRUST_START.gold): Effect[] => [
  exposure(-FRESH_START),
  morale(FRESH_HEART),
  { k: 'setAct', act: 3 },
  set(PATRON_FLAG, patron),
  set(TRUST_FLAG, sons ? start : 0),
  set('a3.beat1'),
  { k: 'move', to },
];

const GLOVE = {
  oath: ' There is a strip of cloth in your left glove. Swear whatever they like, it says. We don’t mind.',
  riot: ' In your glove there is a strip of cloth. Nine days, it says, if you can.',
  war: ' In your glove there is a strip of cloth. It says: lose.',
  towns: ' In your glove there is a strip of cloth. They’re all three ours, it says.',
  pen: ' In your pocket is a strip of cloth. Let it go through, it says. Lykos is nearly ready.',
} as const;

const oathChoices = (o: {
  patron: FacId;
  name: string;
  sons: boolean;
  seat: LocId;
  lord: boolean;
  parent: boolean;
}) => {
  const swear = (...extra: Effect[]): Effect[] => [
    ...sworn(o.patron, o.sons, o.seat),
    ...(o.lord ? [tag('lord', 'a3-patron')] : []),
    personal(`{player.name} swore the oath to ${o.name}.`),
    ...extra,
  ];
  const lordFeels = (d: number): Effect[] => (o.lord ? [opinion('lord', d)] : []);
  const parentFeels = (d: number): Effect[] => (o.parent ? [opinion('parent', d)] : []);
  return [
    {
      label: 'Say it as you were taught it',
      effects: swear(...lordFeels(6), ...parentFeels(8), {
        k: 'roll',
        stat: 'bearing',
        dc: 10,
        pass: [command(6)],
        fail: [command(2), morale(-4)],
        passText: o.parent
          ? 'You don’t stumble. At "and mine" you see {parent.firstName}’s lips move as well. Somebody writes down the ' +
            'time, and that’s you, and anyone you ever have.'
          : 'You don’t stumble. Somebody writes down the time, and blots it, and that’s you, and anyone you ever have.',
        failText:
          'You leave a gap before "and mine". It isn’t on purpose, it’s only a breath. They wait for it, with their ' +
          'eyebrows up, until you fill it in.',
      }),
    },
    {
      label: 'Say it, and ask for soldiers and not a desk',
      effects: swear(command(10), ...lordFeels(-5), ...parentFeels(-4), morale(2)),
      resultText: o.parent
        ? 'They had thought of you for the accounts. It’s in the blood, they say, looking at {parent.firstName}, who looks at ' +
          'the floor, and smiles. You get your soldiers. You get the accounts as well.'
        : 'They had thought of you for the accounts. It’s in the blood, they say. You get your soldiers. You get the accounts ' +
          'as well.',
    },
    {
      label: 'Leave out "and mine"',
      tags: ['conscience'],
      effects: swear({
        k: 'roll',
        stat: 'cunning',
        dc: 10,
        pass: [set(UNSAID), morale(8)],
        fail: [command(-4), ...lordFeels(-8), ...parentFeels(-6), morale(-3)],
        passText:
          'You turn it into a cough. It is a small, tidy cough. Nobody stops you, so there are two words that you haven’t ' +
          'said, and you go down the steps carrying them, as if they might spill.',
        failText:
          '"And mine," they prompt you, kindly, as one tells a person that they’ve dropped a glove. So you say it, and as ' +
          'you were stopped, it comes out louder than anybody in the hall has ever said it.',
      }),
    },
  ] satisfies ChoiceDef[];
};

/** With your parent there to hear it, then with nobody of yours, then with nobody of theirs. */
const OATH_SCENES = ['parent', 'lord', 'steward'] as const;
const houseOath = (
  h: House,
  scene: (typeof OATH_SCENES)[number],
  sons: boolean,
): Pick<EventDef, 'text' | 'variants'> => {
  const same = h.fac === 'fac_augustus' ? 'to the same house' : 'to another house';
  const end = sons ? GLOVE.oath : '';
  if (scene === 'parent')
    return {
      text:
        `You swear in ${h.hall}. {parent.firstName} has come to hear it, and is standing at the back, by the umbrellas, so ` +
        'as not to be in anybody’s way. {lord.name} is holding the card, in case you need it. You don’t. It is the oath that ' +
        `{parent.firstName} swore, ${same}, the year before you were born. "For me and mine," it says, "until there are ` +
        `none of us."${end}`,
      variants: [
        {
          when: [not(owesAtLeast(1))],
          text:
            `You swear in ${h.hall}. {lord.name} has a folder, with the receipts for your family’s debts in it, and has put ` +
            'the oath on top. {parent.firstName} has come to hear it, and has a clean handkerchief ready. It’s the oath {parent.firstName} ' +
            `swore, ${same}, the year before you were born. "For me and mine," it says, "until there are none of us."${end}`,
        },
      ],
    };
  if (scene === 'lord')
    return {
      text:
        `You swear in ${h.hall}. {lord.name} is holding the card, in case you need it. You don’t. It’s the oath your parent ` +
        `swore, ${same}, and you have had it by heart since you were seven. "For me and mine," it says, "until there are ` +
        `none of us." There’s a chair out for your family. Nobody is in it, and nobody has liked to take it away.${end}`,
    };
  return {
    text:
      `You swear in ${h.hall}, to a Copper with a ledger, because everybody else is busy. It’s cold, and you have to keep one ` +
      `hand on the book. It is the oath your parent swore, ${same}. "For me and mine," it says, "until there are none of ` +
      `us." The Copper asks how many of you there are, at present, for the form.${end}`,
  };
};

const houseOaths: EventDef[] = HOUSES.flatMap((h, i) =>
  OATH_SCENES.flatMap((scene, j) =>
    [true, false].map((sons): EventDef => {
      const lord = scene !== 'steward';
      const parent = scene === 'parent';
      return {
        ...SPINE,
        id: `h3.spine.01_${letter(i)}${String(j + 1)}_${h.fac.replace('fac_', '')}_${scene}${sons ? '_sons' : ''}`,
        cast: { ...(lord ? { lord: lordOf(h.fac) } : {}), ...(parent ? { parent: MOTHER_OR_FATHER } : {}) },
        conditions: [
          ...oathGate,
          flagIs('a2.placed', h.fac),
          { k: 'faction', fac: h.fac, field: 'alive', op: '==', v: true },
          sons ? withSons : apartFromSons,
        ],
        title: 'For me and mine',
        ...houseOath(h, scene, sons),
        choices: oathChoices({ patron: h.fac, name: h.name, sons, seat: h.seat, lord, parent }),
      };
    }),
  ),
);

const FLEET = { patron: 'fac_sovereign', name: 'the Sovereign', seat: 'loc_phobos', lord: false } as const;
const fleetOaths: EventDef[] = [true, false].flatMap((sons): EventDef[] => [
  {
    ...SPINE,
    id: `h3.spine.01_e1_fleet_parent${sons ? '_sons' : ''}`,
    cast: { parent: MOTHER_OR_FATHER },
    conditions: [...oathGate, flagIs('a2.placed', 'fleet'), sons ? withSons : apartFromSons],
    title: 'For me and mine',
    text:
      'You have no house, so you have the fleet. Twelve of you swear together on a cold deck at Phobos, reading off one card. ' +
      '{parent.firstName} has come up on the night shuttle to hear it, and has been ill, and is standing very straight. It’s ' +
      'the oath {parent.firstName} swore, with the Sovereign’s name put in where the house goes. "For me and mine," it says, ' +
      `"until there are none of us."${sons ? GLOVE.oath : ''}`,
    choices: oathChoices({ ...FLEET, sons, parent: true }),
  },
  {
    ...SPINE,
    id: `h3.spine.01_e2_fleet${sons ? '_sons' : ''}`,
    conditions: [...oathGate, flagIs('a2.placed', 'fleet'), sons ? withSons : apartFromSons],
    title: 'For me and mine',
    text:
      'You have no house, so you have the fleet. Twelve of you swear together on a cold deck at Phobos, reading off one card. ' +
      'It’s the oath your parent swore, with the Sovereign’s name put in where the house goes. "For me and mine," it says, ' +
      '"until there are none of us." The captain asks if anybody’s family has come up for it. You all look at the door, to be ' +
      `polite.${sons ? GLOVE.oath : ''}`,
    choices: oathChoices({ ...FLEET, sons, parent: false }),
  },
]);

/** The Sons, who don't take families. */
const CELLAR: CastRole = { color: ['red'], tags: ['sons-cell', 'filler'] };
const sonsOathChoices = (named: boolean): ChoiceDef[] => {
  const swear = (start: number, ...extra: Effect[]): Effect[] => [
    ...sworn('sons', true, 'loc_yorkton', start),
    personal('{player.name} left Olympus without a house, and went to the Sons of Ares.'),
    ...extra,
  ];
  const feels = (d: number): Effect[] => (named ? [opinion('contact', d)] : []);
  return [
    {
      label: 'Swear for yourself, then',
      effects: swear(TRUST_START.sons, command(5), ...feels(8), morale(4)),
      resultText:
        'It’s much shorter. You keep thinking that you must have left something out. "That’s it," they tell you. "You can sit ' +
        'down." Nobody has a stool to spare, so you sit on the stairs.',
    },
    {
      label: 'Say that yours will pay for it whether they’re in it or not',
      effects: swear(TRUST_START.sons, command(3), ...feels(12), morale(-5)),
      resultText:
        'Nobody argues. "So will ours," says a voice by the vats, after a bit. They ask for the names, all the same, and ' +
        'where the house is, and which of the windows would be the best one to get somebody out of.',
    },
    {
      label: 'Ask what they mean to use you for',
      effects: swear(TRUST_START.gold, command(9), ...feels(-6)),
      resultText:
        '"Doors," they say. "You can walk through them." There’s some discussion of what else. You have a good memory, and ' +
        'write a fair hand. In the end somebody puts down "doors", and underlines it.',
    },
  ];
};
const SONS_PLACE =
  'You left Olympus with no house. You’re in a cellar under a dyer’s in Yorkton, with eleven Reds, who have all moved ' +
  'their stools back a little. ';
const sonsOaths: EventDef[] = [
  {
    ...SPINE,
    id: 'h3.spine.01_f1_sons_contact',
    cast: { contact: CELLAR },
    conditions: [...oathGate, flagIs('a2.placed', 'sons'), withSons],
    title: 'For me and mine',
    text:
      SONS_PLACE +
      '"Well, swear something," says {contact.firstName}. You only know the one oath. It’s the one your parent swore. You ' +
      'have got as far as "for me and mine" when {contact.firstName} holds up a hand, blue to the wrist. "Just you," says ' +
      '{contact.firstName}. "We don’t take families."',
    choices: sonsOathChoices(true),
  },
  {
    ...SPINE,
    id: 'h3.spine.01_f2_sons',
    conditions: [...oathGate, flagIs('a2.placed', 'sons'), withSons],
    title: 'For me and mine',
    text:
      SONS_PLACE +
      '"Well, swear something," says somebody. You only know the one oath. It’s the one your parent swore. You have got as ' +
      'far as "for me and mine" when they stop you. "Just you," says the same voice. "We don’t take families."',
    choices: sonsOathChoices(false),
  },
];

/** The house that chose you has fallen, or you have left the Sons who did: there is always the fleet. */
const lostOaths: EventDef[] = [true, false].map((sons) => ({
  ...SPINE,
  id: `h3.spine.01_z_lost${sons ? '_sons' : ''}`,
  conditions: [...oathGate, sons ? withSons : apartFromSons],
  title: 'For me and mine',
  text:
    'Between Olympus and here, your place has gone. There’s a line through it, done with a ruler. ' +
    'A Peerless with nowhere to go goes to the fleet, so there is a cold deck at Phobos, and a captain with a card. It’s the ' +
    'oath your parent swore. "For me and mine, until there are none of us, and so on," says the captain. "You can take it as ' +
    `read, if you like. It counts the same."${sons ? GLOVE.oath : ''}`,
  choices: oathChoices({ ...FLEET, sons, parent: false }),
}));

// ---------------------------------------------------------------------------------------------------------------
// Beat 2: first command. A strike in the low quarter, and a form with a box on it.

const commanded = set('a3.beat2');
const commandGate = gate('a3.beat1', 'a3.beat2', BEAT_FROM.command);
const LIEUTENANT = tag('lieutenant', 'a3-lieutenant');

const auditChoices = (named: boolean): ChoiceDef[] => {
  const lt = (...e: Effect[]): Effect[] => (named ? e : []);
  return [
    {
      label: 'Audit the armoury, and take away what’s over',
      effects: [
        commanded,
        ...lt(LIEUTENANT),
        {
          k: 'roll',
          stat: 'cunning',
          dc: 10,
          pass: [
            { k: 'garrison', loc: 'here', d: -6 },
            force('fac_augustus', 'reserve', -2),
            command(9),
            trust(1),
            ...treason(4),
            ...lt(opinion('lieutenant', 12)),
            story(
              'A hundred rifles were found to be surplus at {here.name}, and nobody could say who had signed for them.',
            ),
          ],
          fail: [...treason(13), command(2), morale(-3)],
          passText:
            'Their book says four hundred and six. There are four hundred and six. You tell them that it ought to be three ' +
            'hundred. They are so ashamed that they help to load the cart.',
          failText:
            'The quartermaster used to be a clerk, and is delighted, and gets out a slate. By the end of it the figure is quite ' +
            'right, and the one thing that doesn’t come out is you.',
        },
      ],
    },
    {
      label: 'Go in over the wall with the rest of them',
      effects: [
        commanded,
        ...lt(LIEUTENANT),
        {
          k: 'roll',
          stat: 'might',
          dc: 10,
          pass: [{ k: 'garrison', loc: 'here', d: -5 }, command(10), trust(1), ...lt(opinion('lieutenant', 15))],
          fail: [health(-22), ...treason(6), command(4)],
          passText:
            'You are the only one of them who has ever been taught to climb. Afterwards somebody hands you a cup of something, ' +
            'and then looks to see if they mind having done it.',
          failText:
            'There’s glass along the top. You knew that. It’s in the garrison accounts, under gardens. They have to go back for ' +
            'you.',
        },
      ],
    },
    {
      label: 'Say what it’ll cost them: ten hanged for a rifle',
      effects: [commanded, ...lt(LIEUTENANT, opinion('lieutenant', -8)), trust(-1), morale(-3), command(2)],
      resultText:
        '"Twelve," somebody says. "It went up." They had it worked out before you came down the stairs. They aren’t angry. They ' +
        'go without you, and they come back two short, and with the rifles.',
    },
  ];
};

const riotChoices = (sons: boolean, named: boolean): ChoiceDef[] => {
  const lt = (...e: Effect[]): Effect[] => (named ? e : []);
  return [
    {
      label: 'Clear the barricades',
      effects: [
        commanded,
        ...lt(LIEUTENANT),
        ...(sons ? [trust(-1)] : []),
        here('oppression', 10),
        here('unrest', -10),
        here('resentment', 6),
        force('patron', 'power', 2),
        exposure(-3),
        morale(-8),
        story('{player.name} cleared the barricades in the low quarter of {here.name}.'),
        {
          k: 'roll',
          stat: 'might',
          dc: 9,
          pass: [command(10), ...lt(opinion('lieutenant', 8))],
          fail: [command(5), health(-16)],
          passText:
            'It takes an hour. It comes to thirty-one, so you rub out the forty. "Under," says the office, and sends you a case ' +
            'of wine.',
          failText:
            'Somebody drops a stove on you from a second floor. Your lancers finish it for you, and do it thoroughly, being ' +
            'upset. You fill the form in lying down. The pencil was nearly right.',
        },
      ],
    },
    sons
      ? {
          label: 'Find something the matter with every plan, for nine days',
          effects: [
            commanded,
            ...lt(LIEUTENANT),
            command(3),
            {
              k: 'roll',
              stat: 'cunning',
              dc: 10,
              pass: [trust(1), ...treason(4), here('unrest', 4), morale(3)],
              fail: [...treason(13), command(-5), morale(-3)],
              passText:
                'You have the maps redrawn. You send back the ladders. On the tenth morning the barricade is standing there with ' +
                'nobody behind it, and wherever it is that they’ve gone, there are sixty of them there now who weren’t. You put ' +
                'nought in the box.',
              failText:
                'On the seventh day an officer comes down to see what is keeping you, and is through the barricade by lunch. ' +
                'The officer isn’t cross. The officer asks if you’d like to talk about anything.',
            },
          ],
        }
      : {
          label: 'Turn the water off, and wait',
          effects: [
            commanded,
            ...lt(LIEUTENANT),
            { k: 'garrison', loc: 'here', d: 4 },
            command(6),
            {
              k: 'roll',
              stat: 'cunning',
              dc: 10,
              pass: [here('unrest', -6), morale(-4)],
              fail: [here('resentment', 6), morale(-10)],
              passText:
                'They come out on the sixth day, quite quietly, with the children in front. You put nought in the box. The form ' +
                'doesn’t ask how, so you don’t say.',
              failText:
                'It takes three weeks. A baby, and two people who were old. That’s three. You sit for some time with the pencil, ' +
                'working out whether they go in the box.',
            },
          ],
        },
    {
      label: 'Go in by yourself, and ask them what they want',
      tags: ['conscience'],
      effects: [
        commanded,
        ...lt(LIEUTENANT),
        MISGIVING,
        here('unrest', -8),
        ...(sons ? treason(5) : []),
        {
          k: 'roll',
          stat: 'bearing',
          dc: 11,
          pass: [morale(8), command(2)],
          fail: [command(-5), morale(-4)],
          passText:
            'It’s written down. They’ve had it ready for two years, on the back of a ration form, in case anybody came. It’s ' +
            'four things. You can do one of them, and you say so. They tell you which one it’ll be, as if they had known. By ' +
            'noon the lifts are running.',
          failText:
            'They find you a stool. They’d like to know your name, so you give it, and it goes quiet. Two of them came up from ' +
            'Lykos. It’s the name on the bread notice. Somebody takes back the stool.',
        },
      ],
    },
  ];
};

const RIOT =
  'Your first command is thirty lancers and a form. The low quarter of {here.name} has stopped work and barricaded the ' +
  'lifts, and the office would like it open by Friday. There’s a box on the form for the dead. Somebody has written forty in ' +
  'it already, in pencil, to help you.';
const RIOT_AGAIN =
  'They’ve given you thirty lancers, a street plan, and a form. The low quarter of {here.name} has put its beds across the ' +
  'lifts and sat down behind them. It’s to be open by Friday. The form has a box on it for the dead, and in the box, in ' +
  'pencil, so that you can change it, somebody has put forty.';
const AUDIT =
  'You’re the only one the Sons have got who can walk into an armoury and tell it that it’s wrong. The one at {here.name} has ' +
  'four hundred rifles, a cat, and a quartermaster who is afraid of the inspectorate. They want a hundred. They don’t mind ' +
  'how. They’ve bought you a clipboard, out of the bread money.';

const sergeantEnd =
  ' {lieutenant.name}, your sergeant, a Gray with one good ear, would like to know which end you’ll start.';

const command2: EventDef[] = [
  {
    ...SPINE,
    id: 'h3.spine.02_a_audit_fighter',
    cast: { lieutenant: CELL_FIGHTER },
    conditions: [...commandGate, patronIsSons],
    title: 'The clipboard',
    text: `${AUDIT} {lieutenant.name} is to carry it.`,
    choices: auditChoices(true),
  },
  {
    ...SPINE,
    id: 'h3.spine.02_b_audit',
    conditions: [...commandGate, patronIsSons],
    title: 'The clipboard',
    text: AUDIT,
    choices: auditChoices(false),
  },
  ...[true, false].flatMap((sons, i): EventDef[] =>
    [true, false].map((named, j): EventDef => {
      const end = (named ? sergeantEnd : '') + (sons ? GLOVE.riot : '');
      return {
        ...SPINE,
        id: `h3.spine.02_${letter(2 + i * 2 + j)}_riot${sons ? '_sons' : ''}${named ? '_sergeant' : ''}`,
        ...(named ? { cast: { lieutenant: GRAY_SERGEANT } } : {}),
        conditions: [...commandGate, sons ? withSons : apartFromSons],
        title: 'A box for the dead',
        text: RIOT + end,
        variants: [{ text: RIOT_AGAIN + end }],
        choices: riotChoices(sons, named),
      };
    }),
  ),
];

// ---------------------------------------------------------------------------------------------------------------
// Beat 3: the match. In place of the Red's feast, so it also settles who is your rival and your friend at court.

const matchGate = gate('a3.beat2', 'a3.beat3', BEAT_FROM.court);
const DEBT_ALL = -6;
const courtRoles = {
  rival: optional({ tags: ['a2-rival'], notTags: NOT_THEM }),
  friend: optional({ tags: ['a2-friend'], notTags: NOT_THEM }),
};
const courtTags: Effect[] = [tag('rival', 'a3-rival'), tag('friend', 'a3-friend')];
const settled = (how: 'married' | 'promised' | 'refused'): Effect[] => [
  set('a3.beat3'),
  set(MATCH_FLAG, how),
  ...courtTags,
];
/** They will be on your side at court, whatever they think of you at home. */
const joins: Effect[] = [tag('match', MATCH_TAG), tag('match', 'a3-friend')];

const matchChoices = (parent: boolean): ChoiceDef[] => {
  const feels = (d: number): Effect[] => (parent ? [opinion('parent', d)] : []);
  return [
    {
      label: 'Sign at every tab',
      effects: [
        ...settled('married'),
        ...joins,
        opinion('match', 8),
        ...feels(10),
        debt(DEBT_ALL),
        command(6),
        exposure(-4),
        morale(-5),
        personal('{player.name} married {match.name}.'),
      ],
      resultText:
        'There are four hundred people and a cake. In the car {match.firstName} takes their shoes off. "Which side do you sleep ' +
        'on?" says {match.firstName}. It turns out you both want the one by the wall, where you can see the door.',
    },
    {
      label: 'Say yes, and ask for a year',
      effects: [
        ...settled('promised'),
        ...joins,
        opinion('match', -2),
        ...feels(3),
        debt(-2),
        command(2),
        exposure(-2),
        personal('{player.name} was promised to {match.name}.'),
      ],
      resultText:
        '"A year," says {match.firstName}. "Is it me? Or is something going to happen?" They’re smiling. You say that it’s the ' +
        'chairs, that you haven’t enough chairs, and {match.firstName} laughs, and doesn’t look away.',
    },
    {
      label: 'Say that you won’t',
      effects: [
        ...settled('refused'),
        tag('match', MATCH_TAG),
        opinion('match', -18),
        ...feels(-12),
        debt(1),
        command(-3),
        morale(3),
        personal('{player.name} would not marry {match.name}.'),
      ],
      resultText: parent
        ? 'The folder is shut. {parent.firstName} smooths it, and says that of course it was only an idea. Later you find out that ' +
          'they had been to have the pale place on the wall measured.'
        : 'The folder is shut, and goes back into its case. {match.firstName} is told by letter. You hear that they read it at ' +
          'breakfast, and asked for some more tea, and that nobody else at the table was able to finish.',
    },
    {
      label: 'Show {match.firstName} the fourth clause, and tell them why it matters',
      requires: [GUILTY],
      effects: [
        reveal('match'),
        {
          k: 'roll',
          stat: 'bearing',
          dc: 11,
          pass: [
            ...settled('married'),
            ...joins,
            tag('match', KEEPER_TAG),
            { k: 'opinion', role: 'match', d: 60 },
            ...feels(10),
            remember('match', 'witnessed', 'you showed them the fourth clause before they signed it'),
            debt(DEBT_ALL),
            command(6),
            exposure(-4),
            morale(8),
            personal('{player.name} married {match.name}.'),
          ],
          fail: [
            ...settled('refused'),
            tag('match', MATCH_TAG),
            opinion('match', -20),
            ...feels(-8),
            exposure(12),
            morale(-6),
          ],
          passText:
            '"So if they hang you," says {match.firstName}, with a finger on the place, "they hang me." You say yes. ' +
            '{match.firstName} thinks about it. "Nobody ever tells me anything," they say, and sign it, quite hard.',
          failText:
            '{match.firstName} reads it twice, and rings for their coat. They are extremely nice about it. They say that they ' +
            'won’t tell a soul, and at the door they say it again.',
        },
      ],
    },
  ];
};

const TABS =
  ' Under the second tab is what their people will pay. Under the fourth it says that two houses joined answer for one ' +
  'another, in law, for anything that either does.';

const FRIEND_MATCH: CastRole = { color: ['gold'], tags: ['h1-friend'], notTags: NOT_THEM };
const PEER_MATCH: CastRole = { ...CLASSMATE, notTags: [...NOT_THEM, 'a2-rival', 'a3-rival'] };

const matchCards: EventDef[] = [
  {
    ...SPINE,
    id: 'h3.spine.03_a_sons',
    cast: { match: PEER_MATCH, ...courtRoles },
    conditions: [...matchGate, patronIsSons],
    title: 'The fourth clause',
    text:
      'The Sons would like you to get married. A Gold with no house is asked where they sleep, they say, and a Gold with a ' +
      'spouse is asked to dinner. They’ve picked {match.name}, who was in your year at the Institute, and whose people will ' +
      'take anybody with a scar. The contract has tabs.' +
      TABS,
    choices: matchChoices(false),
  },
  {
    ...SPINE,
    id: 'h3.spine.03_b_friend_parent',
    cast: { match: FRIEND_MATCH, parent: MOTHER_OR_FATHER, ...courtRoles },
    conditions: matchGate,
    title: 'The fourth clause',
    text:
      'A marriage has been arranged for you. {parent.firstName} has it in a folder, with tabs. "It’s somebody you know," says ' +
      '{parent.firstName}. It’s {match.name}. You’ve known {match.firstName} since you were four. There used to be a pony. You ' +
      'once told a roomful of people that {match.firstName} was the one you’d least like to meet.' +
      TABS,
    choices: matchChoices(true),
  },
  {
    ...SPINE,
    id: 'h3.spine.03_c_friend',
    cast: { match: FRIEND_MATCH, ...courtRoles },
    conditions: matchGate,
    title: 'The fourth clause',
    text:
      'A marriage has been arranged for you. A steward has it in a folder, with tabs, and hopes you’ll be pleased, as it’s ' +
      'somebody you know. It’s {match.name}. You’ve known {match.firstName} since you were four. You once told a roomful of ' +
      'people that {match.firstName} was the one you’d least like to meet.' +
      TABS,
    choices: matchChoices(false),
  },
  {
    ...SPINE,
    id: 'h3.spine.03_d_peer_parent',
    cast: { match: PEER_MATCH, parent: MOTHER_OR_FATHER, ...courtRoles },
    conditions: matchGate,
    title: 'The fourth clause',
    text:
      'A marriage has been arranged for you. {parent.firstName} has it in a folder, with tabs, and has been up since ' +
      'five. It’s {match.name}, who was at the Institute in your year. "So you’ll have that to talk about," says ' +
      '{parent.firstName}.' +
      TABS +
      ' {match.firstName} is in the next room, looking at your books.',
    variants: [
      {
        when: [owesAtLeast(3)],
        text:
          '"I don’t want you to think it’s the money," says {parent.firstName}, and puts a folder on your knee. It’s a marriage. ' +
          'It has tabs. It’s to {match.name}, who was at the Institute in your year.' +
          TABS +
          ' {match.firstName} is in the next room, looking at your books. {parent.firstName} has the pen ready, and is ' +
          'holding it behind their back.',
      },
    ],
    choices: matchChoices(true),
  },
  {
    ...SPINE,
    id: 'h3.spine.03_e_peer',
    cast: { match: PEER_MATCH, ...courtRoles },
    conditions: matchGate,
    title: 'The fourth clause',
    text:
      'A marriage has been arranged for you. A steward has it in a folder, with tabs. It’s to {match.name}, who was at the ' +
      'Institute in your year. "So there’ll be plenty to talk about," says the steward.' +
      TABS +
      ' {match.firstName} is in the next room, looking at your books. You can hear them put one back, in the wrong place, and ' +
      'then find the right one.',
    choices: matchChoices(false),
  },
  {
    ...SPINE,
    id: 'h3.spine.03_z_portrait',
    cast: courtRoles,
    conditions: matchGate,
    title: 'The fourth clause',
    text:
      'A marriage has been arranged for you, with somebody’s cousin, who hasn’t been told yet. A steward has it in a folder, ' +
      'with tabs, and a portrait, which has been touched up.' +
      TABS +
      ' "It’s a very good likeness of the family," says the steward.',
    choices: [
      {
        label: 'Sign at every tab',
        effects: [...settled('married'), debt(DEBT_ALL), command(6), exposure(-4), morale(-6)],
        resultText:
          'They live at Olympia, for the air, and you live here. You write to one another on the first of the month. It’s a good ' +
          'hand. After a time you find that you have been keeping the letters.',
      },
      {
        label: 'Say yes, and ask for a year',
        effects: [...settled('promised'), debt(-2), command(2), exposure(-2)],
        resultText: 'The steward writes "a year". They leave you the portrait, so that you can get used to it.',
      },
      {
        label: 'Say that you won’t',
        effects: [...settled('refused'), debt(1), command(-3), morale(3)],
        resultText:
          'The portrait goes back in its paper. "I don’t suppose that they’ll mind," says the steward. "I don’t suppose they’ll ' +
          'know."',
      },
    ],
  },
];

// ---------------------------------------------------------------------------------------------------------------
// Beat 4: the war. You are given soldiers because you can add.

const warred = set('a3.beat4');
const warGate = gate('a3.beat3', 'a3.beat4', BEAT_FROM.war);
const LT = optional({ tags: ['a3-lieutenant'] });

const letterWar: EventDef = {
  ...SPINE,
  id: 'h3.spine.04_a_letter',
  cast: { lieutenant: LT },
  conditions: [
    ...warGate,
    patronIsSons,
    { k: 'faction', fac: 'fac_augustus', field: 'alive', op: '==', v: true },
    { k: 'faction', fac: 'fac_bellona', field: 'alive', op: '==', v: true },
    not({
      k: 'all',
      of: [
        { k: 'atWar', fac: 'fac_augustus' },
        { k: 'atWar', fac: 'fac_bellona' },
      ],
    }),
  ],
  title: 'The right letter',
  text:
    'House Augustus and House Bellona have hated one another for so long that they’ve stopped noticing. The Sons would like ' +
    'them to notice. You have been to both their parties. You know what each says of the other when the plates have gone out. ' +
    'It would only take one letter, the Sons think. When great houses fight, somebody has to feed them, and it comes out of ' +
    'the mines. Nobody in the cellar mentions that. You do the sum by yourself.',
  choices: [
    {
      label: 'Write the letter',
      effects: [
        warred,
        {
          k: 'roll',
          stat: 'cunning',
          dc: 11,
          pass: [
            { k: 'war', op: 'start', attacker: 'fac_bellona', defender: 'fac_augustus', target: 'contested' },
            trust(1),
            command(6),
            ...treason(3),
            morale(-6),
          ],
          fail: [...treason(14), morale(-5)],
          passText:
            'It’s nine lines, and eight of them are compliments. By the end of the season there are ships over Mars. You had ' +
            'thought you’d feel something, and what you feel is that the seventh line could have been better.',
          failText:
            'They’ve seen the hand before. They can’t think where. It’s on something quite dull, somebody says, that comes ' +
            'every quarter.',
        },
      ],
    },
    {
      label: 'Burn a grain convoy, and leave an eagle in the ashes',
      effects: [
        warred,
        {
          k: 'roll',
          stat: 'might',
          dc: 11,
          pass: [force('fac_augustus', 'reserve', -4), trust(1), command(9), opinion('lieutenant', 10), morale(-4)],
          fail: [health(-22), command(3)],
          passText:
            'It burns for two days. It smells of breakfast. You hadn’t thought of where the grain was going, and then the wind ' +
            'goes round, and you do.',
          failText:
            'The escort was heavier than you were told. You had it in your own handwriting, too. Four. It was fourteen.',
        },
      ],
    },
    {
      label: 'Tell them who’ll be paying for it',
      tags: ['conscience'],
      effects: [warred, trust(-1), morale(5), command(2), opinion('lieutenant', -4)],
      resultText:
        'You’ve brought the figures. They pass the sheet along the wall, each to the next. "We know what we eat," says the last ' +
        'of them, and gives it back. They’ll find another way, they say. They don’t say that they’ll find another you.',
    },
  ],
};

/** The Society's own mines feed the Society's army. A house at war with Mars's governor has only what is behind it. */
const thursdayText = (lykosFeeds: boolean): string =>
  'Your patron is at war. They have given you three hundred lancers, because you can add. An army gets through a mine’s worth ' +
  'of bread in a week, and yours has enough until Thursday. There’s the enemy, over the ridge, with bread of their own. And ' +
  (lykosFeeds ? 'there’s Lykos, which' : 'there are the mines behind you, which') +
  ' can be told to send some. "You’ll know how that’s done," says the marshal. You do. There’s a form.';

const thursdayChoices = (sons: boolean, lykosFeeds: boolean): ChoiceDef[] => [
  {
    label: 'Go over the ridge before Thursday',
    effects: [
      warred,
      force('patronEnemy', 'reserve', -5),
      force('patron', 'power', 3),
      ...(sons ? [trust(-1)] : []),
      {
        k: 'roll',
        stat: 'might',
        dc: 10,
        pass: [command(14), opinion('lieutenant', 10), morale(3)],
        fail: [health(-25), command(5)],
        passText:
          'You go first, since you can’t think how else one does it. By noon you’re eating their bread. It’s rather better than ' +
          'yours. There are sixty-two fewer of you to eat it, and so it lasts until Sunday.',
        failText:
          'You wake up under a cart. It’s Saturday. The sums have come out after all, somebody tells you. There were a good many ' +
          'fewer mouths.',
      },
    ],
  },
  {
    label: 'Fill in the form',
    effects: [
      warred,
      ...(sons ? [trust(-1)] : []),
      force('patron', 'reserve', 5),
      ...(lykosFeeds ? [lykos('oppression', 6), lykos('resentment', 10)] : [here('resentment', 6)]),
      command(7),
      exposure(-3),
      morale(-12),
      story(
        `${lykosFeeds ? 'Lykos was' : 'The mines behind the lines were'} put on short bread, to feed an army they had never heard of.`,
      ),
    ],
    resultText:
      'It comes on the Wednesday, still warm. It’s good bread. Every loaf has the mark of a thumb in it, pressed in before it was ' +
      'baked. Three hundred lancers think that it’s the pattern.',
  },
  ...(sons
    ? [
        {
          label: 'Lose',
          effects: [
            warred,
            force('patron', 'reserve', -5),
            trust(1),
            {
              k: 'roll',
              stat: 'cunning',
              dc: 11,
              pass: [...treason(4), command(-2), morale(2)],
              fail: [...treason(15), command(-7), morale(-4)],
              passText:
                'You do it very well. It takes eleven hours. Hardly anybody is hurt, a map is blamed, and the marshal says that it ' +
                'was the best withdrawal anyone has made at your age.',
              failText:
                'Your own sergeant hands you back the map, the right way up. "I thought you might be wanting this," says the ' +
                'sergeant, not loudly. There’s a report. It’s puzzled, more than anything.',
            },
          ],
        } satisfies ChoiceDef,
      ]
    : []),
  {
    label: 'Walk across with a white cloth, and show them both columns',
    effects: [
      warred,
      {
        k: 'roll',
        stat: 'bearing',
        dc: 12,
        pass: [{ k: 'war', op: 'end', between: ['patron', 'patronEnemy'] }, command(4), morale(8)],
        fail: [command(-3), morale(-5)],
        passText:
          'You have put what each side has spent so far on the one page. It has never been done. They look at it for a long ' +
          'time, and send for their own clerk, and the clerk says yes. Both armies go home. Neither has anything to put on a flag.',
        failText:
          'They give you a chair, and a glass of something, and read it. "But it’s a war," they say. You walk back. It’s ' +
          'further, going back.',
      },
    ],
  },
];

const lykosFeedsYou: Condition = {
  k: 'all',
  of: [lykosHeld, any(flagIs(PATRON_FLAG, 'fac_augustus'), flagIs(PATRON_FLAG, 'fac_sovereign'))],
};
const thursday: EventDef[] = [true, false].flatMap((feeds, i) =>
  [true, false].map((sons, j): EventDef => ({
    ...SPINE,
    id: `h3.spine.04_${letter(1 + i * 2 + j)}_thursday${feeds ? '_lykos' : ''}${sons ? '_sons' : ''}`,
    cast: { lieutenant: LT },
    conditions: [
      ...warGate,
      { k: 'atWar', fac: 'patron' },
      feeds ? lykosFeedsYou : not(lykosFeedsYou),
      sons ? withSons : apartFromSons,
    ],
    title: 'Until Thursday',
    text: thursdayText(feeds) + (sons ? GLOVE.war : ''),
    choices: thursdayChoices(sons, feeds),
  })),
);

/** The Sons are all your patron, and the great houses have started without them, or one of them is past it. */
const cellarQuiet: EventDef = {
  ...SPINE,
  id: 'h3.spine.04_a2_cellar',
  conditions: [...warGate, patronIsSons],
  title: 'A stool by the vats',
  text:
    'The Sons had wanted the great houses at each other’s throats this year, and the great houses have seen to it by themselves. ' +
    'So there’s nothing for you to do. You sit in the cellar in Yorkton. They’ve found you a stool. When somebody says a figure, ' +
    'they look round at you, and you say if it’s right. It’s mostly bread, and it’s mostly wrong, and always the same way.',
  choices: [
    {
      label: 'Show them how the bread is counted',
      effects: [warred, trust(1), command(3), lykos('unrest', 4), ...treason(3), morale(3)],
      resultText:
        'It takes four evenings. When you’ve got to the end of it there’s a silence. You’d thought they would be angry. "It’s just ' +
        'take-aways," says somebody. "I thought it’d be cleverer."',
    },
    {
      label: 'Go out with the next lot, and carry something',
      effects: [
        warred,
        {
          k: 'roll',
          stat: 'might',
          dc: 10,
          pass: [command(11), trust(1), morale(3)],
          fail: [health(-20), command(4)],
          passText:
            'You carry a crate for nine miles, and nobody tells you what it is. When you put it down they say thanks. It’s the ' +
            'first time that anybody has said it to you without getting up.',
          failText:
            'There’s a patrol at the bridge. You talk to them, in the voice, and it very nearly works. They bring you home on the ' +
            'crate.',
        },
      ],
    },
    {
      label: 'Learn to dye',
      effects: [warred, morale(7), command(2)],
      resultText:
        'It’s harder than it looks. You spoil forty yards. Your hands are blue to the wrist, and don’t come clean, and for as long ' +
        'as it lasts you have to wear gloves at dinner.',
    },
  ],
};

const THREE_TOWNS: readonly { fac: FacId; name: string; enemy: FacId; enemyName: string }[] = [
  ...HOUSES,
  { fac: 'fac_sovereign', name: 'The Sovereign', enemy: 'fac_augustus', enemyName: 'House Augustus' },
];
const threeTowns: EventDef[] = THREE_TOWNS.flatMap((h) =>
  [true, false].map((sons): EventDef => {
    const war: Effect = { k: 'war', op: 'start', attacker: 'patron', defender: h.enemy, target: 'contested' };
    return {
      ...SPINE,
      id: `h3.spine.04_f_towns_${h.fac.replace('fac_', '')}${sons ? '_sons' : ''}`,
      cast: { lieutenant: LT },
      conditions: [
        ...warGate,
        flagIs(PATRON_FLAG, h.fac),
        { k: 'faction', fac: h.fac, field: 'alive', op: '==', v: true },
        { k: 'faction', fac: h.enemy, field: 'alive', op: '==', v: true },
        sons ? withSons : apartFromSons,
      ],
      title: 'Three towns',
      text:
        `${h.name} would like a war with ${h.enemyName}. There’s a reason, and if you don’t care for it, there is another. You’re ` +
        'to begin it, being young, and because the scar looks well in pictures. What’s left to settle is where. There are three ' +
        'towns along the border, and on the map each has a small drawing of what it makes: a lamp, a loaf, a boot.' +
        (sons ? GLOVE.towns : ''),
      choices: [
        {
          label: 'Begin at the boot',
          effects: [
            warred,
            war,
            morale(-5),
            {
              k: 'roll',
              stat: 'might',
              dc: 10,
              pass: [command(13), opinion('lieutenant', 10), exposure(-2)],
              fail: [health(-22), command(5)],
              passText:
                'They hadn’t heard that there was a war. It’s over by dinner. For the rest of the season your lancers are ' +
                'beautifully shod, and it’s some days before you notice, and then you can’t stop hearing them.',
              failText:
                'The boot has a garrison in it, which isn’t on the drawing. You’re carried back past the lamp and the loaf, and ' +
                'people have come out on their steps to look.',
            },
          ],
        },
        {
          label: 'Suggest a smaller war',
          effects: [warred, force(h.enemy, 'reserve', -4), command(5), morale(-2)],
          resultText:
            'You offer them a bridge, two barns and an insult. They’re disappointed, but it’s cheap. The bridge had people on it.',
        },
        {
          label: 'Price it for them, by the week',
          effects: [
            warred,
            {
              k: 'roll',
              stat: 'bearing',
              dc: 12,
              pass: [morale(7), command(2)],
              fail: [war, command(-5), morale(-3)],
              passText:
                'You stop at the ninth week, because somebody has got up and gone to the window. It’s put off until the spring. ' +
                'You’re thanked, as one thanks a dentist.',
              failText:
                '"How very thorough," they say, and pay it. The war goes to somebody else to begin. You are asked to stay on, and ' +
                'keep the account.',
            },
          ],
        },
        {
          label: 'Get word to the three towns first',
          tags: ['conscience', 'treason'],
          effects: [warred, war, ...treason(12), MISGIVING, ...(sons ? [trust(1)] : []), morale(6)],
          resultText:
            'In the morning there’s nobody in any of them. In the one with the loaf it’s still in the oven, and your lancers eat it. ' +
            '"What luck," says the marshal, going from door to door, opening them. "What extraordinary luck."',
        },
      ],
    };
  }),
);

/** Nobody is fighting, or whoever you swore to is past it. */
const quiet: EventDef = {
  ...SPINE,
  id: 'h3.spine.04_z_quiet',
  cast: { lieutenant: LT },
  conditions: warGate,
  title: 'A great many keys',
  text:
    'There isn’t a war for you this year. You’ve been given a garrison at the end of a line, and forty Grays, and a great many ' +
    'keys. There are nineteen locks. You’ve counted. In the evenings the Grays play cards for one another’s boots, and when you ' +
    'come in they all stand up, some of them in socks.',
  choices: [
    {
      label: 'Drill them until they’re good at it',
      effects: [warred, command(10), morale(-4), opinion('lieutenant', 3)],
      resultText:
        'It takes the whole season. By the end they can turn on a plate. They would go anywhere you said, and there isn’t ' +
        'anywhere, so you turn them round again.',
    },
    {
      label: 'Sit down, and lose your boots',
      effects: [warred, command(5), morale(7), opinion('lieutenant', 8)],
      resultText:
        'It’s cold on the feet. You find out where all of them come from. It’s mostly nowhere, and then the barracks. One of ' +
        'them gives you your boots back on the last day, polished, and won’t say how many hands it took to win them.',
    },
    {
      label: 'Find out what the other keys are for',
      effects: [warred, command(2), morale(-5), { k: 'stat', stat: 'lore', d: 1 }],
      resultText:
        'They’re for a town that was here. It has been written off, neatly, a hundred years ago, for reasons of economy. You ' +
        'can still see the step of the bakery. You hang the keys back up in order of size.',
    },
  ],
};

// ---------------------------------------------------------------------------------------------------------------
// Beat 5: the price. The pen goes to your sibling this time.

const priceGate = gate('a3.beat4', 'a3.beat5', BEAT_FROM.price);
const priced = (how: 'stopped' | 'signed' | 'let'): Effect[] => [set('a3.beat5'), set(PRICE_FLAG, how)];
const HANGED_AGAIN = 'was hanged at Lykos, on a list signed at breakfast in Agea';
const hanging: Effect[] = [
  { k: 'kill', role: 'condemned', cause: HANGED_AGAIN },
  lykos('oppression', 12),
  lykos('unrest', -12),
  lykos('resentment', 14),
];
const CONDEMNED = { condemned: optional(DIGGER) };

interface Pen {
  doubts: boolean;
  parent: boolean;
  sons: boolean;
}

const penText = ({ doubts, parent, sons }: Pen): Pick<EventDef, 'text' | 'variants'> => {
  const picksUp = doubts
    ? ' {sibling.firstName} has the pen, and isn’t using it. They’re looking at you.'
    : ' {sibling.firstName} picks up the pen.';
  const end = picksUp + (sons ? GLOVE.pen : '');
  const home =
    'You’re at home for two days. {sibling.firstName} is back from the Institute, with the scar, and has the chair that ' +
    'faces the door. ';
  const tray = 'There’s been trouble at Lykos, so when the list comes up with the breakfast tray it’s three names. ';
  const lost =
    'Lykos has changed hands, but the garrison brought prisoners out, so there’s still a list. It’s three names. ';
  const passes = parent
    ? '{parent.firstName} signs it, and turns it round on the cloth, and then turns it a little further, past you. "It’s ' +
      'time," says {parent.firstName}.'
    : 'The clerk turns it round on the cloth, and then a little further, past you. "This one’s turn, I think," says the clerk.';
  const again = parent
    ? '{parent.firstName} signs it, and passes it across without looking. They’ve done this since you put the pen down.'
    : 'The clerk doesn’t even look at you. {sibling.firstName} has done these since you put the pen down.';
  return {
    text: home + tray + passes + end,
    variants: [
      { when: [not(lykosHeld)], text: home + lost + passes + end },
      {
        when: [lykosHeld, flag('h1.sibling_signed'), notFlag('h1.sibling_stopped')],
        text: home + tray + again + end,
      },
    ],
  };
};

const penChoices = ({ doubts, parent, sons }: Pen): ChoiceDef[] => {
  const feels = (d: number): Effect[] => (parent ? [opinion('parent', d)] : []);
  const stops: Effect[] = [
    ...priced('stopped'),
    MISGIVING,
    ...hanging,
    ...feels(-12),
    rep('fac_augustus', -8),
    command(-3),
    remember('sibling', 'witnessed', 'you would not let them sign the list'),
  ];
  return [
    {
      label: 'Take the pen away from {sibling.firstName}',
      tags: ['conscience'],
      effects: doubts
        ? [...stops, doubt(1), opinion('sibling', 14), morale(2)]
        : [
            {
              k: 'roll',
              stat: 'bearing',
              dc: 11,
              pass: [...stops, doubt(1), opinion('sibling', -8), morale(1)],
              fail: [
                ...priced('let'),
                MISGIVING,
                ...hanging,
                doubt(-1),
                opinion('sibling', -14),
                ...feels(-6),
                morale(-12),
              ],
              passText:
                '"Read them out first," you say. {sibling.firstName} gets to the second. "That’s my birthday," they say, ' +
                'annoyed, and then go on being annoyed, and put down the pen so as to have both hands for the argument. The noon ' +
                'car goes with one name on the page. One’s enough. It isn’t theirs.',
              failText:
                'You have hold of the pen, and so have they, and they were taught at the same place as you, a year more recently. ' +
                '{sibling.firstName} signs it with your hand still on theirs. It isn’t a bad signature, considering.',
            },
          ],
      ...(doubts
        ? {
            resultText:
              'They let go of it at once. The page goes down on the noon car with one name at the bottom, and one’s enough. That ' +
              'night you sit up on the roof, the two of you, among the chimneys. {sibling.firstName} says thank you. Neither ' +
              'of you says who for.',
          }
        : {}),
    },
    {
      label: 'Sign it yourself, before they can',
      effects: [
        ...priced('signed'),
        ...hanging,
        ...feels(8),
        opinion('sibling', doubts ? -6 : -8),
        command(5),
        exposure(-4),
        morale(-13),
        remember('sibling', 'witnessed', 'you signed the list so that they would not have to'),
      ],
      resultText: doubts
        ? 'Your hand does it by itself. You see that you’ve got your parent’s capital. "You didn’t even stop," says ' +
          '{sibling.firstName}, and it takes you a moment to understand that they aren’t grateful.'
        : 'Your hand does it by itself. You see that you’ve got your parent’s capital. "It was my turn," says ' +
          '{sibling.firstName}. You say that there’ll be another. You’re both quite sure of that.',
    },
    {
      label: 'Pass the marmalade',
      effects: [
        ...priced('let'),
        ...hanging,
        ...feels(6),
        doubt(-1),
        opinion('sibling', doubts ? -10 : 8),
        command(4),
        exposure(-3),
        morale(-10),
      ],
      resultText: doubts
        ? 'They wait a while longer. Then they sign it. All your life {sibling.firstName} has looked at you to see what you ' +
          'thought, and you had never noticed them do it until that morning, when they stop.'
        : 'It’s very neat. It’s three names, and then theirs. "Is that all it is?" says {sibling.firstName}, and has the last of ' +
          'the toast.',
    },
    {
      label: 'Let them sign it, and get word down before the noon car',
      tags: ['treason'],
      effects: [
        ...priced('let'),
        ...(sons ? [trust(-1)] : []),
        {
          k: 'roll',
          stat: 'cunning',
          dc: 11,
          pass: [...treason(12), lykos('unrest', 8), opinion('sibling', -10), morale(5)],
          fail: [...treason(20), ...hanging, opinion('sibling', -6), morale(-10)],
          passText:
            'There are three ropes, and nobody to go in them. The bunks are cold. Somebody comes to the house to ask who had seen ' +
            'the page, and {sibling.firstName}, who can’t lie, says everyone, it was breakfast. They’re asked about it four ' +
            'times. Theirs is the last name on it.',
          failText:
            'The word gets there an hour after the car does. They hang on the Friday. On the Saturday someone asks the lift crew ' +
            'who has been sending messages from Agea, and the lift crew really don’t know, and are asked again.',
        },
      ],
    },
  ];
};

const pens: EventDef[] = [true, false].flatMap((parent, i) =>
  [true, false].flatMap((doubts, j) =>
    [true, false].map((sons, k): EventDef => {
      const pen = { doubts, parent, sons };
      return {
        ...SPINE,
        id: `h3.spine.05_${letter(i * 4 + j * 2 + k)}_pen${parent ? '_parent' : ''}${doubts ? '_doubts' : ''}${sons ? '_sons' : ''}`,
        cast: { sibling: SIB, ...(parent ? { parent: MOTHER_OR_FATHER } : {}), ...CONDEMNED },
        conditions: [...priceGate, doubts ? siblingDoubts : not(siblingDoubts), sons ? withSons : apartFromSons],
        title: 'The pen',
        ...penText(pen),
        choices: penChoices(pen),
      };
    }),
  ),
);

/** Nobody is left at home to sign for the house but you. */
const penAlone: EventDef[] = [true, false].map((sons) => ({
  ...SPINE,
  id: `h3.spine.05_z_stamp${sons ? '_sons' : ''}`,
  cast: CONDEMNED,
  conditions: [...priceGate, sons ? withSons : apartFromSons],
  title: 'The pen',
  text:
    'The list from Lykos has had to come and find you. There’s nobody at home now who can sign for the house. The clerk has ' +
    'carried it all this way on a tray, with a napkin, as that’s how it was always done. It is three names. "Your sibling ' +
    'would have been about ready for it," says the clerk, meaning nothing by it. There’s a pen, and beside the pen a rubber ' +
    `stamp.${sons ? GLOVE.pen : ''}`,
  choices: [
    {
      label: 'Sign it',
      effects: [...priced('signed'), ...hanging, rep('fac_augustus', 5), command(5), exposure(-4), morale(-15)],
      resultText: 'You do it standing up. The clerk folds the napkin, and asks if you’d like the same time next month.',
    },
    {
      label: 'Let the clerk use the stamp',
      effects: [...priced('let'), ...hanging, exposure(-4), morale(-10)],
      resultText:
        'It has your family’s name on it, and it needs ink. It’s made of rubber. It bounces a little. "They’re very good, ' +
        'these," says the clerk.',
    },
    {
      label: 'Mislay it until the quarter has closed',
      tags: ['treason'],
      effects: [
        set('a3.beat5'),
        MISGIVING,
        ...(sons ? [trust(-1)] : []),
        {
          k: 'roll',
          stat: 'cunning',
          dc: 11,
          pass: [set(PRICE_FLAG, 'stopped'), ...treason(10), lykos('unrest', 5), morale(6)],
          fail: [set(PRICE_FLAG, 'let'), ...treason(18), ...hanging, morale(-9)],
          passText:
            'It can’t be carried over. There’s a rule. Three people go back on shift, and are told that it was a clerical matter, ' +
            'and so it was.',
          failText:
            'The clerk is back inside the hour, with the stamp, and the tray. "It does happen," the clerk says. "I’ve put down ' +
            'that it happened."',
        },
      ],
    },
  ],
}));

// ---------------------------------------------------------------------------------------------------------------
// Beat 6: the file. It is all true.

const filed = set('a3.beat6');
const fileGate = gate('a3.beat5', 'a3.beat6', BEAT_FROM.discovery);
const RIVAL_WATCHER: CastRole = { tags: ['a3-rival'], notTags: NOT_THEM };
const GOLD_WATCHER: CastRole = {
  color: ['gold'],
  tags: ['filler'],
  notTags: [...NOT_THEM, 'born', 'kin', 'a3-friend', MATCH_TAG],
};
const WATCHERS = [
  ['rival', RIVAL_WATCHER],
  ['jackal', { tags: ['jackal'], notTags: NOT_THEM } satisfies CastRole],
  ['gold', GOLD_WATCHER],
] as const;

const found = (who: string, did: string): Condition[] => [flagIs(FOUND_FLAG, who), flagIs(FOUND_DID_FLAG, did)];
/** The true thing on the first page: what you did, read from the flags. */
const FIRST_PAGES: readonly { when: Condition[]; page: string }[] = [
  {
    when: [flagIs('h1.list', 'struck')],
    page:
      'The first page is an order for a hanging at Lykos, in a clerk’s copy. It has the name that you wrote in. Pinned to it is ' +
      'a certificate, to say that the person died in the spring.',
  },
  {
    when: [flagIs('h1.nurse', 'delivered')],
    page:
      'The first page is a drawing of a school coat, from the back, with an arrow to the hem. There’s a street, and a bell, and a ' +
      'fruit seller who remembered the crest.',
  },
  {
    when: [flagIs('h1.nurse', 'burned')],
    page:
      'The first page is about your nurse, and a strip of cloth, and a smell of burnt hair in an upstairs passage one morning ' +
      'years ago, which a footman had thought was worth writing down.',
  },
  {
    when: [any(flagIs('h1.sons', 'sworn'), flagIs('h1.sons', 'helped'))],
    page:
      'The first page is a page of the Lykos book. It was found behind a vat, in a dyer’s cellar. It’s in your writing. They’ve ' +
      'pinned a school exercise of yours beside it, to show the sevens.',
  },
  {
    when: [flagIs('h1.sons', 'refused'), notFlag('h1.cellar_told')],
    page:
      'The first page is about a dyer’s shop. You went down the cellar stair at ten past three, and came up at twenty to four, ' +
      'and you never told a soul. It’s the last part that has been underlined.',
  },
  {
    when: found('titus', 'kept'),
    page:
      'The first page is Titus. It has what he was, and the week in which you knew it. After that there are three pages for what ' +
      'you did about it, and they’re blank.',
  },
  {
    when: found('titus', 'used'),
    page:
      'The first page is Titus. It has what he was, and then what he did for you, once you’d told him that you knew. It’s set out ' +
      'as a bill.',
  },
  {
    when: found('titus', 'given'),
    page:
      'The first page is Titus. It has the day that you gave him up. It has the day you found him out, as well, and somebody has ' +
      'put a ring round the days in between.',
  },
  {
    // Whoever holds the file doesn't know which of the class it was, and this card doesn't tell them.
    when: [flagIs(FOUND_FLAG, 'darrow'), any(flagIs(FOUND_DID_FLAG, 'kept'), flagIs(FOUND_DID_FLAG, 'used'))],
    page:
      'The first page is a list of your class, with a question mark by each of the names. One of them wasn’t what they said, it ' +
      'says at the bottom, and you knew which. All the question marks are in pencil. Yours is in ink.',
  },
  {
    when: found('darrow', 'given'),
    page:
      'The first page is Darrow. It has the day that you gave him up. It has the day you found him out, as well, and somebody has ' +
      'put a ring round the days in between.',
  },
];

const fileText = (page: string): string =>
  '{watcher.name} has asked for ten minutes of your time, and has brought a file. It’s thin, and it has your name on it. "I ' +
  `kept thinking it must be wrong," says {watcher.firstName}, "so I had it checked." You read it standing up. ${page} There’s ` +
  'more. None of it is wrong.';

const fileChoices: ChoiceDef[] = [
  {
    label: 'Say that it’s all true, and ask what it costs',
    effects: [
      filed,
      tag('watcher', 'a3-rival'),
      reveal('watcher'),
      { k: 'opinion', role: 'watcher', d: 15 },
      exposure(-9),
      debt(2),
      command(-6),
      morale(-7),
    ],
    resultText:
      'It costs a post for a cousin, and a vote, and the name of your Silver. It’s all quite reasonable. "I’ll keep it ' +
      'somewhere safe," says {watcher.firstName}, and squares the edges, and asks after your family. You see that you’re going ' +
      'to have to go on being friends.',
  },
  {
    label: 'Ask to see the first page again, and put it in the stove',
    effects: [
      filed,
      tag('watcher', 'a3-rival'),
      {
        k: 'roll',
        stat: 'cunning',
        dc: 11,
        pass: [exposure(-13), opinion('watcher', -20), morale(3)],
        fail: [exposure(18), opinion('watcher', -10)],
        passText:
          'It’s surprising how little there is without it. The second page says "as above". So does the third. ' +
          '{watcher.firstName} looks through them, one after the other, and then at the stove.',
        failText:
          '"Oh, that’s the copy," says {watcher.firstName}, warming their hands at it. "I thought that you might. I’ve put down ' +
          'that you did."',
      },
    ],
  },
  {
    label: 'See {watcher.firstName} out, by the back stairs',
    effects: [
      filed,
      tag('watcher', 'a3-rival'),
      {
        k: 'roll',
        stat: 'might',
        dc: 12,
        pass: [
          { k: 'kill', role: 'watcher', cause: 'was found at the foot of a back stair, with one shoe on' },
          exposure(-9),
          morale(-15),
        ],
        fail: [health(-28), exposure(18), opinion('watcher', -40)],
        passText:
          'They’re steep. You go back up for the shoe, and stand there with it, and then you can’t think why you did. The file ' +
          'burns quite easily. At dinner they leave a chair empty, and you pass the salt across it.',
        failText:
          'You had both been taught the same trick with stairs. {watcher.firstName} goes home with the file, and you go home with ' +
          'a towel held to your side, and have to think of something to say about the towel.',
      },
    ],
  },
  {
    label: 'Point out whose handwriting your family’s books are in',
    requires: [alive('parent')],
    effects: [
      filed,
      tag('watcher', 'a3-rival'),
      set(BOOKS_LOST),
      exposure(-18),
      opinion('parent', -25),
      remember('parent', 'betrayed', 'you let a file about you be a file about them'),
      debt(1),
      morale(-15),
      personal('The quota books of Lykos were taken from {player.name}’s family, after forty years.'),
    ],
    resultText:
      'It’s perfectly true. You learned to write from it. By the end of the week they have taken the books away from your ' +
      'parent, very civilly, and given them a clock. Your parent has written to tell you, so that you wouldn’t hear it from ' +
      'somebody else. They hope that it hasn’t made things awkward for you.',
  },
];

const ORDERS = ' After that it’s the Lykos orders, one to a page, with your family’s name at the bottom of each.';
const loyalPages: readonly { when: Condition[]; page: string }[] = [
  {
    when: [flagIs('h1.nurse', 'reported')],
    page:
      'It’s about the Brown who raised you, for the Sons of Ares, for fifteen years. You gave them up yourself, and that’s in ' +
      'it too, with a commendation.' +
      ORDERS,
  },
  {
    when: found('titus', 'given'),
    page:
      'It’s about Titus, and how you gave him up. "And you’d had supper with him all that time," says {watcher.firstName}.' +
      ORDERS,
  },
];
const loyalFileText = (page: string): string =>
  '{watcher.name} has a file on you, and has come to say how disappointing it is. "There’s nothing in it," says ' +
  `{watcher.firstName}. "So I’ve just put down what there is." ${page} They mean to read some of it out at dinner. It’s all ` +
  'correct. You could wish that it weren’t.';

const loyalFileChoices: ChoiceDef[] = [
  {
    label: 'Ask to read the last page yourself',
    tags: ['conscience'],
    effects: [
      filed,
      MISGIVING,
      tag('watcher', 'a3-rival'),
      {
        k: 'roll',
        stat: 'bearing',
        dc: 11,
        pass: [morale(6), command(5), opinion('watcher', -8)],
        fail: [morale(-10), command(-3)],
        passText:
          'You read it at dinner, slowly, in the voice for the Laurel. They’re only names. After the first dozen nobody is ' +
          'chewing. {watcher.firstName} asks if that isn’t enough, and you say that it’s nearly the end of the column.',
        failText:
          'You lose your place. You had only got to the second one. It’s so quiet that you can hear somebody trying to put down ' +
          'a spoon.',
      },
    ],
  },
  {
    label: 'Pay {watcher.firstName} to have a cold on the day',
    effects: [filed, tag('watcher', 'a3-rival'), debt(2), opinion('watcher', 6), morale(-5)],
    resultText:
      'They have a dreadful cold. They come to dinner all the same, and sit across from you, and hold a handkerchief, and every ' +
      'so often they catch your eye and cough.',
  },
  {
    label: 'Say that it was before your time',
    effects: [filed, tag('watcher', 'a3-rival'), command(4), morale(-9)],
    resultText:
      '"Was it?" says {watcher.firstName}, and finds the date. You hadn’t meant to look. It’s the year that you were given the ' +
      'pen. At dinner they leave out the dates, and everybody says how well you took it.',
  },
];

const fileCards: EventDef[] = WATCHERS.flatMap(([key, watcher], i): EventDef[] => [
  {
    ...SPINE,
    id: `h3.spine.06_${letter(i * 2)}_${key}`,
    cast: { watcher, parent: optional(MOTHER_OR_FATHER) },
    conditions: [...fileGate, GUILTY],
    title: 'None of it is wrong',
    text: fileText(
      'It has places in it, and dates, and what you were wearing. It has a thing that you said to somebody on a stair, when you ' +
        'thought they were the only one there.',
    ),
    variants: FIRST_PAGES.map((p): TextVariant => ({ when: p.when, text: fileText(p.page) })),
    choices: fileChoices,
  },
  {
    ...SPINE,
    id: `h3.spine.06_${letter(i * 2 + 1)}_${key}_loyal`,
    cast: { watcher },
    conditions: [...fileGate, not(GUILTY)],
    title: 'What there is',
    text: loyalFileText(
      'It’s the Lykos orders, back to when you were a child, with your family’s name at the bottom of each one, and at the top ' +
        'whoever it was. "I’d no idea there were so many," says {watcher.firstName}. "You must be very proud."',
    ),
    variants: loyalPages.map((p): TextVariant => ({ when: p.when, text: loyalFileText(p.page) })),
    choices: loyalFileChoices,
  },
]);

/** Every Gold who might have brought it is dead. */
const fileByPost: EventDef[] = [
  {
    ...SPINE,
    id: 'h3.spine.06_y_post',
    conditions: [...fileGate, GUILTY],
    title: 'None of it is wrong',
    text:
      'A file comes in the post. It has your name on it, and there’s no other name anywhere. You read it standing up. It has ' +
      'places in it, and dates, and what you were wearing. None of it is wrong. On the last page there’s a line for the ' +
      'signature of whoever drew it up, and somebody has written, very small: not yet.',
    choices: [
      {
        label: 'Burn it, and wait for the other copy',
        effects: [
          filed,
          {
            k: 'roll',
            stat: 'bearing',
            dc: 11,
            pass: [exposure(-4), morale(-3)],
            fail: [exposure(12), morale(-6)],
            passText:
              'It doesn’t come. You go down for the post yourself every morning, and the footman has started to be sorry for you.',
            failText: 'It has gone to three of your neighbours. They’ve each sent theirs on to you, with a kind note.',
          },
        ],
      },
      {
        label: 'Pay a Silver to find who has it',
        effects: [filed, debt(2), exposure(-12), morale(-4)],
        resultText: 'The Silver finds it in a day. The Silver has read it, naturally. The Silver’s rates go up.',
      },
    ],
  },
  {
    ...SPINE,
    id: 'h3.spine.06_z_post_loyal',
    conditions: fileGate,
    title: 'What there is',
    text:
      'A file comes in the post, with your name on it. There’s nothing in it that you ever did wrong. It’s the Lykos orders, ' +
      'copied out, back to when you were a child: your family’s name at the bottom of each, and somebody else’s at the top. ' +
      'There’s no letter. Someone has only thought that you would like to have it.',
    choices: [
      {
        label: 'Read it through',
        tags: ['conscience'],
        effects: [filed, MISGIVING, morale(-8), { k: 'stat', stat: 'lore', d: 1 }],
        resultText: 'It takes until the lamp goes. The copyist has got one name wrong. You put it right.',
      },
      {
        label: 'Put it with the others, on the shelf',
        effects: [filed, command(3), morale(-4)],
        resultText: 'It’s the right size for the shelf. You wouldn’t know which it was, now, except that you do.',
      },
    ],
  },
];

// ---------------------------------------------------------------------------------------------------------------
// The confrontation: exposure at the top. Once, somebody who loves you can stand up.

const SAVED = 'a3.keeper_saved';
/** You have sat in that chair before, and talked your way out of it. */
const ASKED = 'h3.asked';
const confrontReset = exposure(CONFRONT_RESET - CONFRONT_EXPOSURE);
const exposedEnd = (text: string): Effect => ({ k: 'end', status: 'exposed', text });

const LAID_OUT =
  'They send for you after dinner, so as not to spoil it. There are five of them down one side of a table, and one chair on ' +
  'the other. It’s all laid out, in order, with slips of coloured paper. "We’ve asked somebody to sit with your family," says ' +
  'the one in the middle, "until it’s cleared up." They’d like you to begin wherever you like.';

const LAID_OUT_AGAIN =
  'They send for you after dinner again. It’s the same five, and the same chair, and there’s a good deal more of the coloured ' +
  'paper. "We did enjoy it last time," says the one in the middle. "We’ve asked somebody to sit with your family." They’d ' +
  'like you to begin wherever you like.';

const confrontRolls: ChoiceDef[] = [
  {
    label: 'Be bored by it, from beginning to end',
    effects: [
      {
        k: 'roll',
        stat: 'bearing',
        dc: CONFRONT_DC + 2,
        pass: [
          confrontReset,
          morale(-4),
          set(ASKED),
          personal('{player.name} was asked to explain, after dinner, and yawned.'),
        ],
        fail: [
          exposedEnd(
            'You do it as well as it can be done. When you have finished, the one in the middle turns over a slip of green ' +
              'paper, and reads out what you’ve just said, word for word. It was written on Tuesday. "People do say it," they ' +
              'explain. They have a list of your family there as well, and somebody has begun to tick it.',
          ),
        ],
        passText:
          'You ask if there’s any more of the wine. By the end of the hour two of the five are looking at the clock, and the slips ' +
          'of paper go back in their box. The one in the middle keeps the green one.',
      },
    ],
  },
  {
    label: 'Ask what each of the five of them owes, and to whom',
    effects: [
      {
        k: 'roll',
        stat: 'cunning',
        dc: CONFRONT_DC,
        pass: [
          confrontReset,
          command(-3),
          morale(-2),
          set(ASKED),
          personal('{player.name} was asked to explain, after dinner, and asked about money.'),
        ],
        fail: [
          exposedEnd(
            'You have the figures by heart, and they’re right, too. It makes no difference. They all owe the same Silver, and the ' +
              'Silver is sitting behind you. "Thank you," says the one in the middle. "I think that’s everybody." They mean your ' +
              'family. The cars had gone for them before you’d finished your soup.',
          ),
        ],
        passText:
          'It’s remarkable what you pick up, keeping books. You begin at the left. By the time you’ve got to the third of them the ' +
          'other two have remembered that it’s late.',
      },
    ],
  },
];

const confess: ChoiceDef = {
  label: 'Say that it was only ever you, and sign it',
  effects: [
    // Owning up buys the others off, as in Act 1: the house has answered (events/family.ts).
    set(FAMILY_ANSWERED_FLAG),
    set(FAMILY_SPARED_FLAG),
    exposedEnd(
      'It’s one page. They’ve left the names of your family off it, and they show you that they have. You read it through, and ' +
        'put in a comma. "You’ve a very clear hand," says the one in the middle, blotting it. Somebody goes to tell the person ' +
        'who is sitting with your family that they can come away now, and to say thank you for the tea.',
    ),
  ],
};

const loves = (r: CastRole): CastRole => ({ ...r, opinion: [KEEPER_SAFE_OPINION, 100] });
const keeperKnows: Condition = { k: 'cast', role: 'saviour', field: 'knowsSecret', op: '==', v: true };
const SAVERS: readonly {
  key: string;
  role: CastRole;
  conditions?: Condition[];
  stands: string;
  result: string;
  extra: Effect[];
}[] = [
  {
    key: 'parent',
    role: loves(MOTHER_OR_FATHER),
    stands: ' {saviour.name} is on the bench outside, in the good coat. You can see the elbow through the door.',
    result:
      '{saviour.firstName} has brought forty years of the books, on a porter’s trolley, and goes through them with the five, page ' +
      'by page, until two in the morning. Every figure’s right. "I think that you’ll find it was somebody else’s child," says ' +
      '{saviour.firstName}. On the stairs they have to sit down. "I shan’t be able to do that again," they say. "I put up the ' +
      'house."',
    extra: [debt(3), opinion('saviour', -5)],
  },
  {
    key: 'sibling',
    role: loves(SIB),
    conditions: [fromSeason(5)],
    stands: ' {saviour.name} has come with you, and is by the door, with their razor on.',
    result:
      '{saviour.firstName} says that you were with them, that night, and the other night, and every one of the nights. They’re a ' +
      'dreadful liar. They go red to the ears. But they’ve put the razor down on the table while they say it, and nobody ' +
      'likes to be the one to mention the ears. "Don’t ever ask me what I think of you," {saviour.firstName} says, in the car.',
    extra: [doubt(1), opinion('saviour', -14)],
  },
  {
    key: 'match',
    role: loves({ tags: [MATCH_TAG], notTags: NOT_THEM }),
    conditions: [not(flagIs(MATCH_FLAG, 'refused'))],
    stands: ' {saviour.name} is there too, on account of the fourth clause, taking off their gloves.',
    result:
      '{saviour.firstName} tells the five of them where you were, on each of the nights, and what you were doing, and goes into ' +
      'such detail that two of them have to look at the ceiling. None of it’s true. "Well," says {saviour.firstName} ' +
      'afterwards, putting their gloves back on, "now you’ll have to be nice to me."',
    extra: [opinion('saviour', -8)],
  },
  {
    key: 'keeper',
    role: loves({ tags: [KEEPER_TAG], notTags: [...NOT_THEM, MATCH_TAG] }),
    conditions: [keeperKnows],
    stands: ' {saviour.name} has been asked to sit in, and is at the end of the table, sharpening a pencil.',
    result:
      '{saviour.firstName} asks if they might see the green slip, and the yellow, and drops them, and picks them up in the wrong ' +
      'order. After that nobody can make it come out. "I’m so sorry," says {saviour.firstName}. Passing you in the doorway they ' +
      'say, without moving their mouth, that it’s the last time.',
    extra: [opinion('saviour', -15)],
  },
];

const confrontation: EventDef[] = [
  ...SAVERS.map((s, i): EventDef => ({
    ...SPINE,
    unique: false,
    id: `h3.spine.x_confrontation_${letter(i)}_${s.key}`,
    trigger: 'confrontation',
    cast: { saviour: s.role },
    conditions: [notFlag(SAVED), ...(s.conditions ?? [])],
    title: 'Coloured paper',
    text: LAID_OUT + s.stands,
    variants: [{ when: [flag(ASKED)], text: LAID_OUT_AGAIN + s.stands }],
    choices: [
      ...confrontRolls,
      {
        label: 'Let {saviour.firstName} speak for you',
        effects: [
          confrontReset,
          set(SAVED),
          ...s.extra,
          morale(-8),
          personal('{player.name} was asked to explain, after dinner, and {saviour.name} did it for them.'),
        ],
        resultText: s.result,
      },
      confess,
    ],
  })),
  {
    ...SPINE,
    unique: false,
    id: 'h3.spine.x_confrontation_z',
    trigger: 'confrontation',
    title: 'Coloured paper',
    text: LAID_OUT,
    variants: [
      { when: [flag(ASKED), notFlag(SAVED)], text: LAID_OUT_AGAIN },
      {
        when: [flag(SAVED)],
        text:
          'They send for you after dinner again. It’s the same five, and the same chair, and there’s a good deal more of the ' +
          'coloured paper. "Nobody has come to speak for you this time," says the one in the middle, looking past you to be sure ' +
          'of it. "We’ve asked somebody to sit with your family." They’d like you to begin wherever you like.',
      },
    ],
    choices: [...confrontRolls, confess],
  },
];

export { SAVED as KEEPER_SAVED };
/** Nobody of the house is left for the Society to send for. */
export const nobodyLeft: Condition[] = [gone('parent'), gone('sibling'), gone('nurse')];
export const kin = {
  parent: optional(MOTHER_OR_FATHER),
  sibling: optional(SIB),
  nurse: optional(OLD_NURSE),
};
export const notYetStruck: Condition[] = [...gate('a3.beat6', 'a3.beat7', BEAT_FROM.strike), notFlag(ENDING_FLAG)];

export const heirAct3Spine: readonly EventDef[] = [
  ...houseOaths,
  ...fleetOaths,
  ...sonsOaths,
  ...lostOaths,
  ...command2,
  ...matchCards,
  letterWar,
  cellarQuiet,
  ...thursday,
  ...threeTowns,
  quiet,
  ...pens,
  ...penAlone,
  ...fileCards,
  ...fileByPost,
  ...confrontation,
];
