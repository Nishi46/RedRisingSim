import {
  CONFRONT_EXPOSURE,
  CONFRONT_RESET,
  ENDING_FLAG,
  KEEPER_SAFE_OPINION,
  PATRON_FLAG,
  SIDE_FLAG,
  TRUST_FLAG,
  TRUST_MAX,
} from '../../../sim/constants';
import type { CastRole, ChoiceDef, Condition, Effect, EventDef, FacRef, TextVariant } from '../../../sim/events/dsl';
import type { FacId, FlagValue, LocId } from '../../../sim/types';
import { HELM_TAG } from '../../canon';
import { BLOOD_GRUDGE_TAG } from '../darrow/tags';

// The Act 3 spine (docs/ACT3_STORY.md, "Spine"): Oath → First command → The court → A war you're sent to → The price
// → Discovery → The Strike, plus the confrontation exposure 100 brings. Each beat sets the next one's flag and waits
// for a minimum number of seasons since Act 3 began (`actTurn`; Act 2's Placement runs setAct 3 and starts the count).
//
// One spine, three openings (decision 1A). Beat 1 has a version for each way Act 2 ended (the flag a2.placed: a great
// house's FacId, 'fleet' or 'sons') and records the patron in PATRON_FLAG: the house's FacId, 'fac_sovereign' for the
// fleet, 'sons' for the Sons (which no FacRef resolves, so Sons cards name their factions outright). From beat 2 on the
// beats are shared, with a Sons version where the orders come from Ares instead of a Gold.
//
// Variants. The spine draws the first eligible card in id order, so a beat's variants are lettered in the order they
// are tried, and the last letter of a beat needs no one at all: whoever the world has killed, the act goes on.
// - beat 1: per house, a grown Gold of it takes your oath ('a3-patron' tag), else the house without a name; a fallen house sends
//   you to the fleet. The fleet: a Grimmus officer, else the fleet alone. The Sons: Ares, else Dancer, else a cell.
// - beat 2: the Sons' raid (a cell fighter, or nobody), else the riot you are sent to put down (a Gray sergeant, or
//   nobody). The sergeant or fighter is tagged 'a3-lieutenant'.
// - beat 3: the court. The rival is the Act 2 rival, else the Jackal; the friend the Act 2 friend, else Mustang. Every
//   pairing, then a rival alone, a friend alone, and an empty feast. They are tagged 'a3-rival' / 'a3-friend'.
// - beat 4: the Sons set two houses at war; else your patron's own war (atWar patron: push it, burn it, sabotage it, end
//   it); else your patron starts one against an old enemy; else (a fallen patron) a quiet front.
// - beat 5: the price. The Sons: Ares asks you to let servants die with the Golds. A house: hang the strike leaders at
//   Lykos. The fleet: space a Red deckhand. Else (a fallen patron) the Board's quota. Refusing a Gold costs `rep` with
//   the patron; obeying costs morale and a rung, and moves the world (Lykos, or here).
// - beat 6: discovery. The court rival ('a3-rival'), else a generated Gold, has a file; with a keeper (an 'a2-keeper',
//   Ares or the Act 2 friend who knows the secret and has opinion ≥ KEEPER_SAFE_OPINION) a fourth choice lets them
//   vouch. Then the rival or Gold alone, then a rumour with no one.
// - the confrontation (trigger 'confrontation', not drawn): a keeper variant per keeper kind while a3.keeper_saved is
//   unset, then the rolls alone. Passing leaves exposure at CONFRONT_RESET; failing ends the game 'exposed'.
// - beat 7: the Strike, one card per command band × trust band × world (see STRIKE below for the dc). Three ways to
//   strike (Might, Cunning, Bearing; the gates need the Sons), or keep your power; with the Sons' trust gone, keeping
//   it means the Sons' knife (a Might roll). A failed Strike or the knife ends the game. A Strike that works, power
//   kept and a knife that missed go on into Act 4 (TO_WAR). All of them set ENDING_FLAG.
//
// Sons' trust is a ladder, not a meter: the flag TRUST_FLAG holds a rung 0..TRUST_MAX, set at the Oath and moved by
// 'bump' effects (`RUNG.down` for orders that hurt lowColors, `RUNG.up` for ones that serve the Sons).
// Flags: a3.beat1..a3.beat7, a3.patron (PATRON_FLAG), a3.sons_trust (TRUST_FLAG), a3.keeper_saved (the keeper's one
// rescue at the confrontation), a3.ending (ENDING_FLAG: 'rising', 'gold', 'fallen', or 'knifed' for the Sons' knife),
// a3.knife_missed (KNIFE_FLAG) and a4.side (SIDE_FLAG, which side of Act 4's war you are on). NPC tags added: 'a3-patron',
// 'a3-lieutenant', 'a3-rival', 'a3-friend'.

// ---------------------------------------------------------------------------------------------------------------
/** The flag naming the player's patron (see the header); the engine reads it for the FacRef 'patron'. */
export { PATRON_FLAG };
/** The Sons' trust ladder (see the header). */
export { TRUST_FLAG, TRUST_MAX };
/** The rung each opening starts on: a Gold's servant is half-trusted, Ares's own agent fully. */
export const TRUST_START = { gold: 2, sons: 3 } as const;

/**
 * The first season since Act 3 began that each beat can fire (actTurn: 0 is the Placement's own season). The Strike
 * at 12 makes the act about 12–13 seasons (docs/ACT3_STORY.md: 10–14); the ambient pool fills the seasons between.
 */
export const BEAT_FROM = {
  oath: 1,
  command: 2,
  court: 4,
  war: 6,
  price: 8,
  discovery: 10,
  strike: 12,
} as const;

// Small builders

const flag = (f: string): Condition => ({ k: 'flag', flag: f });
const notFlag = (f: string): Condition => ({ k: 'not', c: flag(f) });
const flagIs = (f: string, v: FlagValue): Condition => ({ k: 'flag', flag: f, op: '==', v });
const set = (f: string, v: FlagValue = true): Effect => ({ k: 'flag', flag: f, v });
export const fromSeason = (v: number): Condition => ({ k: 'actTurn', op: '>=', v });
const morale = (d: number): Effect => ({ k: 'player', field: 'morale', d });
const health = (d: number): Effect => ({ k: 'player', field: 'health', d });
const exposure = (d: number): Effect => ({ k: 'player', field: 'exposure', d });
/** Act 3 balance (ticket 6.6): command gains as written are scaled by this, so forces built up reach the Strike's
 * better odds; losses are not scaled. */
export const COMMAND_GAIN = 2;
export const command = (d: number): Effect => ({
  k: 'player',
  field: 'command',
  d: d > 0 ? Math.round(d * COMMAND_GAIN) : d,
});
const opinion = (role: string, d: number): Effect => ({ k: 'opinion', role, d });
const tag = (role: string, t: string): Effect => ({ k: 'npcTag', role, tag: t });
export const force = (fac: FacRef, field: 'reserve' | 'power' | 'wealth', d: number): Effect => ({
  k: 'force',
  fac,
  field,
  d,
});
const story = (text: string, scope: 'world' | 'player' = 'player'): Effect => ({ k: 'chronicle', text, scope });
const gate = (prev: string, done: string, from: number): Condition[] => [flag(prev), notFlag(done), fromSeason(from)];
const optional = (r: CastRole): CastRole => ({ ...r, optional: true });
const isSons = flagIs(PATRON_FLAG, 'sons');

// What the text variants read about the run so far.
const DOWNCAST: Condition = { k: 'player', field: 'morale', op: '<', v: 35 };
/** Hanged at Lykos and cut down by the Sons: the original Red's second rope, or Darrow's own gallows. */
const HANGED: Condition = { k: 'any', of: [flag('a1.cut_down'), flag('d1.hanged')] };
/** Ares has already laughed one accusation away, on Olympus (Act 2). */
const ARES_SPENT = flag('a2.ares_saved');
const SONS_DOUBT: Condition = { k: 'flag', flag: TRUST_FLAG, op: '<=', v: 1 };
const feels = (role: string, op: '<=' | '>=', v: number): Condition => ({ k: 'cast', role, field: 'opinion', op, v });

/** A step on the Sons' trust ladder: 'bump' adds to the flag, kept in 0..TRUST_MAX. */
interface Rung {
  down: Effect;
  up: Effect;
}

const RUNG: Rung = {
  down: { k: 'bump', flag: TRUST_FLAG, d: -1, min: 0, max: TRUST_MAX },
  up: { k: 'bump', flag: TRUST_FLAG, d: 1, min: 0, max: TRUST_MAX },
};

/** The cards whose choices move the ladder (one copy each, since 'bump' reads the rung at play time). */
function rungs(build: (r: Rung) => EventDef[]): EventDef[] {
  return build(RUNG);
}

// ---------------------------------------------------------------------------------------------------------------
// Beat 1: Oath (three openings, by where Act 2's Placement sent you)

const oathGate: Condition[] = [notFlag('a3.beat1'), fromSeason(BEAT_FROM.oath)];
const OATH_BASE = { act: 3, kind: 'spine', unique: true, title: 'The oath' } as const;

/**
 * Exposure the oath takes off: the Institute's whispers stay at the Institute, and a sworn Peerless with a patron is
 * harder to question than a student.
 */
export const OATH_FRESH_START = 35;

/** What every oath does: Act 3 (if the Placement hasn't already), the patron, the ladder's first rung, the move. */
const sworn = (patron: string, trust: number, to: LocId, extra: Effect[]): Effect[] => [
  exposure(-OATH_FRESH_START),
  { k: 'setAct', act: 3 },
  set(PATRON_FLAG, patron),
  set(TRUST_FLAG, trust),
  set('a3.beat1'),
  { k: 'move', to },
  ...extra,
];

export interface House {
  fac: FacId;
  name: string;
  seat: LocId;
  /** Where the oath is sworn, for the card's text. */
  hall: string;
  /** An old enemy the house would start a war with (beat 4); one that holds places, so there is something to take. */
  enemy: FacId;
  enemyName: string;
}

export const HOUSES: readonly House[] = [
  {
    fac: 'fac_augustus',
    name: 'House Augustus',
    seat: 'loc_agea',
    hall: 'the ArchGovernor’s citadel above Agea',
    enemy: 'fac_bellona',
    enemyName: 'House Bellona',
  },
  {
    fac: 'fac_bellona',
    name: 'House Bellona',
    seat: 'loc_olympia',
    hall: 'the war-house’s black hall at Olympia',
    enemy: 'fac_augustus',
    enemyName: 'House Augustus',
  },
  {
    fac: 'fac_telemanus',
    name: 'House Telemanus',
    seat: 'loc_agea',
    hall: 'the Telemanus estate in the hills outside Agea',
    enemy: 'fac_bellona',
    enemyName: 'House Bellona',
  },
  {
    fac: 'fac_julii',
    name: 'House Julii',
    seat: 'loc_agea',
    hall: 'the Julii counting-palace in Agea',
    enemy: 'fac_bellona',
    enemyName: 'House Bellona',
  },
];

/** Who speaks for a house: a grown Gold of it, not a student, a generated kinsman or a newborn. */
export const lordOf = (fac: FacId): CastRole => ({
  faction: fac,
  color: ['gold'],
  notTags: ['542nd-class', 'kin', 'born'],
});

const houseOathChoices = (h: House, named: boolean): ChoiceDef[] => {
  const lord = named ? [tag('lord', 'a3-patron')] : [];
  const line = story(`{player.name} swore an oath to ${h.name}.`);
  const swear = (extra: Effect[]): Effect[] => sworn(h.fac, TRUST_START.gold, h.seat, [...lord, line, ...extra]);
  return [
    {
      label: 'Kneel and swear as a Gold swears',
      effects: swear([
        ...(named ? [opinion('lord', 10)] : []),
        {
          k: 'roll',
          stat: 'bearing',
          dc: 9,
          pass: [exposure(-10), command(5)],
          fail: [exposure(5)],
          passText:
            'You kneel as if your knees were made for nothing else and say the old words without a stumble. The ' +
            'hall approves. A Peerless who kneels well is a Peerless who can be trusted.',
          failText:
            'Your knee finds the stone a beat too fast, the way a servant kneels. Nobody says anything. Somebody ' +
            'notices.',
        },
      ]),
    },
    {
      label: 'Swear, and ask for men to lead at once',
      effects: swear([command(10), ...(named ? [opinion('lord', -5)] : []), morale(5)]),
      resultText: named
        ? '{lord.firstName} raises an eyebrow at the cheek of it, then laughs. "Hungry. Good. You will have them."'
        : 'The steward who takes your oath writes your request down without looking up. You will have them.',
    },
    {
      label: 'Swear, and under your breath say the miners’ oath instead',
      tags: ['redInstinct'],
      effects: swear([exposure(OATH_FRESH_START + 5), morale(10)]),
      resultText:
        'Your lips shape the Gold words. Your breath carries the old ones: to the dark, to the drill, to the ' +
        'ones beside you. Nobody hears. You do.',
    },
  ];
};

const houseOaths: EventDef[] = HOUSES.flatMap((h, i): EventDef[] => {
  const placed: Condition[] = [
    ...oathGate,
    flagIs('a2.placed', h.fac),
    { k: 'faction', fac: h.fac, field: 'alive', op: '==', v: true },
  ];
  const key = h.fac.replace('fac_', '');
  const letter = String.fromCharCode('a'.charCodeAt(0) + i);
  return [
    {
      ...OATH_BASE,
      id: `a3.spine.01_oath_${letter}1_${key}_lord`,
      cast: { lord: lordOf(h.fac) },
      conditions: placed,
      text:
        `They bring you to ${h.hall} in a car with the house’s sigil on its doors. {lord.name} speaks for ${h.name} ` +
        'and receives you in front of the whole household. The scar on your cheek is the only thing about you anyone ' +
        'here respects. "You are ours now," says {lord.firstName}. "Swear it."',
      variants: [
        {
          text:
            `They bring you to ${h.hall}, and the whole household is drawn up to look at you, down to the cooks. ` +
            '{lord.name} walks once around you, the way you would walk around a horse, and stops at the scar on ' +
            'your cheek. "Good," says {lord.firstName}. "That is what we paid for. The rest of you we will find ' +
            `out about. You belong to ${h.name} now. Say so."`,
        },
      ],
      choices: houseOathChoices(h, true),
    },
    {
      ...OATH_BASE,
      id: `a3.spine.01_oath_${letter}2_${key}`,
      conditions: placed,
      text:
        `They bring you to ${h.hall}. The head of ${h.name} is away, or dead, or too grand to see you; a steward ` +
        'with a ledger takes your oath in an empty hall while the household watches from the gallery. The scar on ' +
        'your cheek is the only thing about you anyone here respects.',
      choices: houseOathChoices(h, false),
    },
  ];
});

const fleetOathChoices = (named: boolean): ChoiceDef[] => {
  const line = story('{player.name} swore an oath to the Sovereign and took a commission in the fleet.');
  const swear = (extra: Effect[]): Effect[] => sworn('fac_sovereign', TRUST_START.gold, 'loc_phobos', [line, ...extra]);
  return [
    {
      label: 'Swear to the Sovereign, crisp as a blade',
      effects: swear([
        ...(named ? [opinion('legate', 10)] : []),
        {
          k: 'roll',
          stat: 'bearing',
          dc: 9,
          pass: [exposure(-10), command(5)],
          fail: [exposure(5)],
          passText: 'You give the oath like a lash. The officers on the deck stop looking at the new lieutenant.',
          failText: 'You stumble over a phrase every Gold child knows by heart. You see someone file it away.',
        },
      ]),
    },
    {
      label: 'Swear, then go below and learn your crew’s names',
      effects: swear([command(10), morale(5)]),
      resultText: named
        ? '{legate.firstName} finds it odd that a Gold should care. Your crew does not.'
        : 'No Gold officer learns a Gray’s name. Your crew notices that you did.',
    },
    {
      label: 'Swear, and look too long at the Reds scrubbing the deck',
      tags: ['redInstinct'],
      effects: swear([exposure(OATH_FRESH_START + 5), morale(10)]),
      resultText:
        'A Red boy is scrubbing the deck plates on his knees. He is the age you were when you went down the shaft. ' +
        'You look away a breath too late.',
    },
  ];
};

const FLEET_TEXT =
  'No great house bought you, so the Society did. A shuttle takes you up to the fleet’s docks at Phobos, where the ' +
  'Sovereign’s warships hang in the dark like knives on a wall.';

const fleetOaths: EventDef[] = [
  {
    ...OATH_BASE,
    id: 'a3.spine.01_oath_e1_fleet_legate',
    cast: { legate: { faction: 'fac_sovereign', color: ['gold'], notTags: ['sovereign', 'heir', 'born'] } },
    conditions: [...oathGate, flagIs('a2.placed', 'fleet')],
    text:
      `${FLEET_TEXT} {legate.name} of the Grimmus household, whose name makes admirals stand straighter, takes your ` +
      'oath on the flagship’s deck. "The Sovereign does not care who your father was," says {legate.firstName}. ' +
      '"Neither do I. Swear, and be useful."',
    variants: [
      {
        text:
          'From the shuttle the Sovereign’s fleet looks like a second set of stars, until the docks at Phobos ' +
          'turn and you see the guns. The Peerless no great house would bid for end up here sooner or later. ' +
          '{legate.name} of the Grimmus household is waiting on the flagship’s deck, holding your record from ' +
          'the Institute, still sealed. "I have not opened it," says {legate.firstName}. "I would rather see for ' +
          'myself. Swear, and show me."',
      },
    ],
    choices: fleetOathChoices(true),
  },
  {
    ...OATH_BASE,
    id: 'a3.spine.01_oath_e2_fleet',
    conditions: [...oathGate, flagIs('a2.placed', 'fleet')],
    text:
      `${FLEET_TEXT} A tired Gold captain takes your oath on a cold deck and hands you a lieutenant’s badge, a ` +
      'cabin the size of a mine cart, and the ear of nobody.',
    choices: fleetOathChoices(false),
  },
];

const sonsOathChoices = (who: 'ares' | 'none'): ChoiceDef[] => {
  const line = story('{player.name} went back to the Sons of Ares in a Gold’s face.');
  const swear = (trust: number, extra: Effect[]): Effect[] => sworn('sons', trust, 'loc_yorkton', [line, ...extra]);
  return [
    {
      label: 'Take your orders without question',
      effects: swear(TRUST_START.sons, [command(5), ...(who === 'ares' ? [opinion('ares', 10)] : [])]),
      resultText: 'You are a weapon. Weapons do not ask what they are for. You hope that is true for long enough.',
    },
    {
      label: 'Demand a say in how your orders are used',
      effects: swear(TRUST_START.gold, [command(10), ...(who === 'ares' ? [opinion('ares', -5)] : [])]),
      resultText:
        'There is a silence in the cellar. Then a few of the fighters at the back nod. You have your own people ' +
        'now, and the Sons have one more reason to watch you.',
    },
    {
      label: 'Go down to the Red quarter first, and see your own people',
      tags: ['redInstinct'],
      effects: swear(TRUST_START.sons, [exposure(OATH_FRESH_START + 5), morale(15)]),
      resultText:
        'A Gold walking the Red quarter at night draws every eye in the street. You do not care. You have not ' +
        'heard your own accent in a year.',
    },
  ];
};

const SONS_TEXT =
  'You left Olympus with no house, and the Sons pulled you out through the kitchens. Now you are back in Yorkton, in a ' +
  'cellar under a dyer’s shop, a Gold among Reds who flinch when you move too fast.';

const sonsOaths: EventDef[] = [
  {
    ...OATH_BASE,
    id: 'a3.spine.01_oath_f1_sons_ares',
    cast: { ares: { tags: ['ares'] } },
    conditions: [...oathGate, flagIs('a2.placed', 'sons')],
    text:
      `${SONS_TEXT} {ares.name} sits on a crate with his boots up, grinning. "A Gold nobody owns," he says. "Do ` +
      'you know how rare that is? Swear to me, and I will spend you wisely."',
    variants: [
      {
        text:
          'The dye has got into the cellar walls, so the lamplight comes back blue. You are in Yorkton again, ' +
          'under a dyer’s shop. Somebody has found you a chair, and nobody will stand within arm’s reach of it. ' +
          'They are Reds, and you are the biggest Gold they have ever been shut in with. {ares.name} has his ' +
          'boots up on a crate and is enjoying himself. "A Peerless with no lord," he says. "I have waited years ' +
          'for one. Swear to me, and I will not waste you."',
      },
      {
        when: [ARES_SPENT],
        text:
          '"You owe me a joke," says {ares.name}. He has his boots up on a crate in a cellar in Yorkton, under a ' +
          'dyer’s shop, and the Reds along the wall are watching your hands. "I had a good one saved, and I ' +
          'spent it on Olympus, getting you off that floor." He is grinning, but he lets you see that he has ' +
          'counted the cost. "Never mind. A Gold nobody owns is worth it. Swear to me, and start paying it back."',
      },
      {
        when: [DOWNCAST],
        text:
          'You thought that coming back would feel like coming home. The cellar under the dyer’s shop in Yorkton ' +
          'is full of your own people, and when you reach for the water jug three of them flinch. {ares.name} ' +
          'sees it from his crate, and sees your face. "That part does not get better," he says, and for once ' +
          'the grin is a small one. "Some of the rest does. A Gold nobody owns can go anywhere. Swear to me, and ' +
          'I will give you somewhere to go."',
      },
    ],
    choices: sonsOathChoices('ares'),
  },
  {
    ...OATH_BASE,
    id: 'a3.spine.01_oath_f2_sons_dancer',
    cast: { ares: { tags: ['sons-leader'] } },
    conditions: [...oathGate, flagIs('a2.placed', 'sons')],
    text:
      `${SONS_TEXT} {ares.name} speaks for Ares now. "You have their face and their manners," {ares.firstName} ` +
      'says. "What we need to know is whether you still have ours. Swear."',
    choices: sonsOathChoices('ares'),
  },
  {
    ...OATH_BASE,
    id: 'a3.spine.01_oath_f3_sons',
    conditions: [...oathGate, flagIs('a2.placed', 'sons')],
    text:
      `${SONS_TEXT} The leaders you knew are dead or gone. A woman with a burned hand speaks for what is left ` +
      'of the cell. "We are fewer than we were," she says. "You will have to be worth a hundred of us. Swear."',
    choices: sonsOathChoices('none'),
  },
];

/** Whoever placed you is gone (a house fell between the Placement and the oath): the fleet takes the orphans. */
const fallenOath: EventDef = {
  ...OATH_BASE,
  id: 'a3.spine.01_oath_z_orphaned',
  conditions: oathGate,
  text:
    'The house that bought you at the Institute is gone before you reach it: its banners down, its lands given to ' +
    'the throne. A Peerless with no house belongs to the Society, and the Society sends you to the fleet at Phobos.',
  choices: [
    {
      label: 'Swear to the Sovereign and start again',
      effects: sworn('fac_sovereign', TRUST_START.gold, 'loc_phobos', [
        morale(-5),
        command(5),
        story('{player.name} lost a patron before the oath and took a commission in the fleet.'),
      ]),
      resultText: 'Another oath, another master. Golds change masters often. So, it seems, do you.',
    },
    {
      label: 'Swear, and quietly mourn the house you never served',
      effects: sworn('fac_sovereign', TRUST_START.gold, 'loc_phobos', [morale(-10), exposure(-5)]),
      resultText: 'You wear a black band for a week. It makes you look loyal. It is the cheapest loyalty you own.',
    },
  ],
};

// ---------------------------------------------------------------------------------------------------------------
// Beat 2: First command (the Sons' raid, or the riot you are sent to put down)

const commanded = set('a3.beat2');
const commandGate = gate('a3.beat1', 'a3.beat2', BEAT_FROM.command);
const COMMAND_BASE = { act: 3, kind: 'spine', unique: true, title: 'First command' } as const;
export const GRAY_SERGEANT: CastRole = { color: ['gray'], tags: ['garrison'] };
export const CELL_FIGHTER: CastRole = { tags: ['sons-cell'], notTags: ['sons-leader', 'etiquette-tutor', 'carver'] };

const sonsRaidChoices = (r: Rung, named: boolean): ChoiceDef[] => {
  const lt = named ? [tag('lieutenant', 'a3-lieutenant')] : [];
  return [
    {
      label: 'Lead the raid on the armoury yourself',
      effects: [
        commanded,
        ...lt,
        {
          k: 'roll',
          stat: 'might',
          dc: 10,
          pass: [
            { k: 'garrison', loc: 'here', d: -5 },
            force('fac_augustus', 'reserve', -2),
            command(10),
            r.up,
            ...(named ? [opinion('lieutenant', 15)] : []),
            story('Raiders struck the garrison armoury at {here.name} and were gone by dawn.', 'world'),
          ],
          fail: [health(-20), exposure(5), command(5)],
          passText:
            'You walk in through the front gate in your Gold face and the guards salute you. By the time they ' +
            'understand, the racks are empty.',
          failText:
            'A sergeant does not salute. The fight in the armoury yard is short and ugly, and you carry a wound out ' +
            'with the rifles.',
        },
      ],
    },
    {
      label: 'Forge orders that send the garrison away for a night',
      effects: [
        commanded,
        ...lt,
        {
          k: 'roll',
          stat: 'cunning',
          dc: 10,
          pass: [{ k: 'garrison', loc: 'here', d: -8 }, command(5), r.up],
          fail: [exposure(10)],
          passText:
            'The orders are perfect, down to the seal. Half the garrison marches off to guard an empty road, and ' +
            'the Sons walk through the gap.',
          failText: 'A clerk checks the seal against the register. Somewhere, someone starts asking who wrote it.',
        },
      ],
    },
    {
      label: 'Refuse: the Golds hang ten Reds for every Gray',
      effects: [commanded, ...lt, r.down, morale(5), ...(named ? [opinion('lieutenant', -10)] : [])],
      resultText:
        'You have seen what a reprisal looks like from the bottom of it. The cell hears you out in silence and ' +
        'calls you a Gold behind your back.',
    },
  ];
};

const RAID_TEXT =
  'Ares wants rifles, and the garrison at {here.name} has a full armoury and a lazy watch. Nobody questions a Gold ' +
  'officer at a gate.';

const goldRiotChoices = (r: Rung, named: boolean): ChoiceDef[] => {
  const lt = named ? [tag('lieutenant', 'a3-lieutenant')] : [];
  return [
    {
      label: 'Clear the barricades by force',
      effects: [
        commanded,
        ...lt,
        r.down,
        { k: 'loc', loc: 'here', field: 'oppression', d: 10 },
        { k: 'loc', loc: 'here', field: 'unrest', d: -10 },
        force('patron', 'power', 2),
        morale(-10),
        {
          k: 'roll',
          stat: 'might',
          dc: 9,
          pass: [command(10), ...(named ? [opinion('lieutenant', 10)] : [])],
          fail: [command(5), health(-15)],
          passText:
            'The barricades go down in an hour. Your lancers follow you as if you had been born to it. You do not ' +
            'look at what is under the rubble.',
          failText: 'A thrown brick opens your scalp. Your lancers finish the job for you, and do it harder.',
        },
        story('{player.name} cleared the lowColor barricades at {here.name} by force.', 'world'),
      ],
    },
    {
      label: 'Hold the lifts and wait them out',
      effects: [
        commanded,
        ...lt,
        { k: 'garrison', loc: 'here', d: 5 },
        command(5),
        {
          k: 'roll',
          stat: 'cunning',
          dc: 10,
          pass: [{ k: 'loc', loc: 'here', field: 'unrest', d: -5 }],
          fail: [morale(-5), { k: 'loc', loc: 'here', field: 'resentment', d: 5 }],
          passText: 'Hunger and boredom do what lances would have done. They come out in a week, alive.',
          failText: 'It takes a month, and the quarter remembers every day of it. Nobody died. Nobody will thank you.',
        },
      ],
    },
    {
      label: 'Walk in alone and hear what they want',
      tags: ['redInstinct'],
      effects: [
        commanded,
        ...lt,
        r.up,
        exposure(8),
        morale(10),
        { k: 'loc', loc: 'here', field: 'unrest', d: -10 },
        {
          k: 'roll',
          stat: 'bearing',
          dc: 10,
          pass: [],
          fail: [exposure(5), command(-5)],
          passText:
            'You listen like a Gold doing them a favour, and you give them half of what they ask. They go back to ' +
            'work. Your lancers call it a trick. Let them.',
          failText:
            'You listen too well. An old woman at the barricade looks at you the way the old women at home did, and ' +
            'your lancers see her do it.',
        },
      ],
    },
  ];
};

const RIOT_TEXT =
  'Your first command: thirty lancers and a problem. The lowColor quarter of {here.name} has stopped work and ' +
  'barricaded the lifts, and your patron wants it open by the end of the week. How is up to you. It will be written ' +
  'down either way.';

/** `end` is who waits for the order; the plain card has nobody. */
const riotVariants = (end: string): TextVariant[] => [
  {
    text:
      'They give you thirty lancers, a map and five days. On the map the lowColor quarter of {here.name} is ' +
      'shaded in, with the lifts crossed out: the people who live there have stopped work and piled carts and ' +
      'bed frames across the doors. Your patron does not say how you are to clear it. The order says only that ' +
      `the report will carry your name.${end}`,
  },
  {
    when: [{ k: 'atWar', fac: 'patron' }],
    text:
      'Your patron is at war and has no patience to spare for a strike. The lowColor quarter of {here.name} has ' +
      'downed tools and barricaded the lifts, and it has picked the worst week of the year to do it. So it is ' +
      'yours, your first command: thirty lancers, the end of the week, and no advice. Somebody will write down ' +
      `how you did it.${end}`,
  },
];

const command2: EventDef[] = rungs((r) => [
  {
    ...COMMAND_BASE,
    id: 'a3.spine.02_command_a_sons_fighter',
    cast: { lieutenant: CELL_FIGHTER },
    conditions: [...commandGate, isSons],
    text:
      `${RAID_TEXT} The cell gives you {lieutenant.name} and four others, and the order from Ares is short: bring ` +
      'them back, and the rifles too.',
    variants: [
      {
        text:
          'The armoury at {here.name} is a low building with two guards and a card game. You have walked past it ' +
          'three times this week, and been saluted every time. Ares wants the rifles inside. The cell is lending ' +
          'you {lieutenant.name} and four more, all of them good and none of them happy about your face, and the ' +
          'order that comes with them is one line long: bring back the rifles, and bring back my people.',
      },
      {
        when: [{ k: 'flag', flag: TRUST_FLAG, op: '<=', v: 2 }],
        text:
          'The Sons are not wholly sure of you, so your first command is a test, and everybody is polite enough ' +
          'not to say it. The garrison at {here.name} has a full armoury and a lazy watch, and Ares wants the ' +
          'rifles. You are to have {lieutenant.name} and four others. You are to bring them all back. ' +
          '{lieutenant.firstName} looks you over slowly, from the good boots to the gold hair, and asks what the ' +
          'plan is.',
      },
    ],
    choices: sonsRaidChoices(r, true),
  },
  {
    ...COMMAND_BASE,
    id: 'a3.spine.02_command_b_sons',
    conditions: [...commandGate, isSons],
    text: `${RAID_TEXT} The cell gives you the four fighters it can spare. They do not like taking orders from a Gold.`,
    choices: sonsRaidChoices(r, false),
  },
  {
    ...COMMAND_BASE,
    id: 'a3.spine.02_command_c_sergeant',
    cast: { lieutenant: GRAY_SERGEANT },
    conditions: commandGate,
    text: `${RIOT_TEXT} Your sergeant, a scarred Gray called {lieutenant.name}, waits to hear what kind of Gold you are.`,
    variants: riotVariants(
      ' {lieutenant.name}, your sergeant, a scarred Gray, has seen other officers given jobs like this one, and ' +
        'waits to see how you mean to do it.',
    ),
    choices: goldRiotChoices(r, true),
  },
  {
    ...COMMAND_BASE,
    id: 'a3.spine.02_command_z',
    conditions: commandGate,
    text: RIOT_TEXT,
    variants: riotVariants(''),
    choices: goldRiotChoices(r, false),
  },
]);

// ---------------------------------------------------------------------------------------------------------------
// Beat 3: The court (Bearing and Cunning; the rival makes a move, a friend may warn you)

const courted = set('a3.beat3');
const courtGate = gate('a3.beat2', 'a3.beat3', BEAT_FROM.court);
const COURT_BASE = { act: 3, kind: 'spine', unique: true, title: 'The feast' } as const;
/** Whoever wears the helm of Ares is hunted, and at no Gold’s table (canon games). */
const RIVALS: readonly CastRole[] = [{ tags: ['a2-rival'], notTags: [HELM_TAG] }, { tags: ['jackal'] }];
/** An Act 2 friend whose brother you killed is no friend at court (Darrow's game only). */
const FRIENDS: readonly CastRole[] = [
  { tags: ['a2-friend'], notTags: [BLOOD_GRUDGE_TAG, HELM_TAG] },
  { tags: ['mustang'] },
];

const FEAST =
  'The feast runs three days, in a hall lit by a thousand candles and served by Pinks who never meet your eye. Every ' +
  'toast is a test, every seat a statement, and your scar has bought you a place at the high table.';

const courtChoices = (rival: boolean, friend: boolean): ChoiceDef[] => {
  const marks = [...(rival ? [tag('rival', 'a3-rival')] : []), ...(friend ? [tag('friend', 'a3-friend')] : [])];
  const out: ChoiceDef[] = [
    {
      label: rival ? 'Out-talk {rival.firstName} in front of the hall' : 'Hold the high table with your wit',
      effects: [
        courted,
        ...marks,
        {
          k: 'roll',
          stat: 'bearing',
          dc: 11,
          pass: [exposure(-10), command(5), ...(rival ? [opinion('rival', -10)] : [])],
          fail: [exposure(10), morale(-5)],
          passText: rival
            ? 'You answer every barb from so high up that by the third day the hall laughs at {rival.firstName}, ' +
              'not with them.'
            : 'By the third day the old lords lean in to hear what you will say next.',
          failText: 'A joke misses. A fork is held wrong. A Gold at the end of the table smiles into a goblet.',
        },
      ],
    },
    {
      label: rival ? 'Find out what {rival.firstName} is planning' : 'Find out who is planning what',
      effects: [
        courted,
        ...marks,
        {
          k: 'roll',
          stat: 'cunning',
          dc: 11,
          pass: [exposure(-15), ...(rival ? [opinion('rival', -20)] : [])],
          fail: [exposure(10)],
          passText: rival
            ? 'A Pink with a grudge tells you everything for a kind word. {rival.firstName} has been asking about ' +
              'your childhood. Now the court is asking about theirs.'
            : 'A Pink with a grudge tells you everything for a kind word. By the end you know every plot at the ' +
              'table, and none of them are about you.',
          failText: 'You ask one question too many. Now people are asking about you.',
        },
      ],
    },
  ];
  if (friend) {
    out.push({
      label: 'Let {friend.firstName} speak for you, and owe them',
      effects: [courted, ...marks, opinion('friend', 10), exposure(-5), morale(5)],
      resultText:
        '{friend.firstName} vouches for you to every lord who asks, with a grin that dares them to doubt it. You ' +
        'owe a debt now, and {friend.firstName} will not forget it.',
    });
  }
  out.push({
    label: 'Thank the Pink who refills your cup, by name',
    tags: ['redInstinct'],
    effects: [courted, ...marks, exposure(8), morale(10)],
    resultText:
      'She freezes. Nobody at this table has ever thanked her. Two seats down, someone stops talking to watch you ' +
      'do it.',
  });
  return out;
};

const courtText = (rival: boolean, friend: boolean): string =>
  FEAST +
  (rival ? ' {rival.name} is here too, and has been asking questions about you in quiet corners.' : '') +
  (friend ? ' {friend.name} catches your eye across the hall and raises a cup.' : '');

/** The same feast in other words, and for a guest with no house behind them. */
const FEAST_AGAIN =
  'For three days nobody leaves the hall. The candles are changed and the plates are changed, and the Pinks who ' +
  'change them keep their eyes on the floor. You have a chair at the high table because of the scar on your ' +
  'cheek, and you have learned already that where a chair stands is an insult to somebody.';
const FEAST_UNOWNED =
  'No house sent you to this feast. You came in on a scar and a good coat, and the scar did the talking: a place ' +
  'at the high table, a Pink for your cup who will not look at you, three days of toasts under a thousand ' +
  'candles. Everyone else here belongs to somebody. Sooner or later they all ask who you belong to.';

/** Who is there is said in every wording: `rival` and `friend` are the lines for them, when the card casts them. */
const courtVariants = (rival: boolean, friend: boolean): TextVariant[] => {
  const say = (feast: string, rivalLine: string, friendLine: string): string =>
    feast + (rival ? rivalLine : '') + (friend ? friendLine : '');
  const ASKS =
    ' {rival.name} is four places down, asking people about you, and taking care to look bored by the answers.';
  const CUP = ' Across the hall {friend.name} has seen you, and lifts a cup.';
  const alone = !rival && !friend ? ' You look for a face you know, and the ones you knew are dead.' : '';
  const out: TextVariant[] = [
    { text: say(FEAST_AGAIN, ASKS, CUP) + alone },
    { when: [isSons], text: say(FEAST_UNOWNED, ASKS, CUP) + alone },
  ];
  if (rival) {
    out.push(
      {
        when: [feels('rival', '>=', 50)],
        text: say(
          FEAST_AGAIN,
          ' {rival.name} embraces you like family on the first night, and then goes round the tables, asking everyone ' +
            'else what they know about you.',
          CUP,
        ),
      },
      {
        when: [feels('rival', '<=', -25)],
        text: say(
          FEAST,
          ' {rival.name} is here too, still hates you, and does not trouble to be quiet about it: who are your people, ' +
            'and has anybody ever met them?',
          CUP,
        ),
      },
    );
  }
  if (friend) {
    out.push({
      when: [{ k: 'remembers', role: 'friend', kinds: ['owed'] }],
      text: say(
        FEAST,
        ' {rival.name} has been round the hall already, asking questions about you.',
        ' {friend.name}, who does not forget a good turn, stands up to raise a cup to you, so that people will see it.',
      ),
    });
  }
  return out;
};

const courtCards: EventDef[] = [];
const courtLetter = (): string => String.fromCharCode('a'.charCodeAt(0) + courtCards.length);
for (const rival of RIVALS) {
  for (const friend of FRIENDS) {
    courtCards.push({
      ...COURT_BASE,
      id: `a3.spine.03_court_${courtLetter()}_pair`,
      cast: { rival, friend },
      conditions: courtGate,
      text: courtText(true, true),
      variants: courtVariants(true, true),
      choices: courtChoices(true, true),
    });
  }
}
for (const rival of RIVALS) {
  courtCards.push({
    ...COURT_BASE,
    id: `a3.spine.03_court_${courtLetter()}_rival`,
    cast: { rival },
    conditions: courtGate,
    text: courtText(true, false),
    variants: courtVariants(true, false),
    choices: courtChoices(true, false),
  });
}
for (const friend of FRIENDS) {
  courtCards.push({
    ...COURT_BASE,
    id: `a3.spine.03_court_${courtLetter()}_friend`,
    cast: { friend },
    conditions: courtGate,
    text: courtText(false, true),
    variants: courtVariants(false, true),
    choices: courtChoices(false, true),
  });
}
courtCards.push({
  ...COURT_BASE,
  id: 'a3.spine.03_court_z',
  conditions: courtGate,
  text: `${courtText(false, false)} Nobody you know is left alive to share it with.`,
  variants: courtVariants(false, false),
  choices: courtChoices(false, false),
});

// ---------------------------------------------------------------------------------------------------------------
// Beat 4: A war you're sent to (the Sons' war, your patron's own war, or the one your patron starts)

const warred = set('a3.beat4');
const warGate = gate('a3.beat3', 'a3.beat4', BEAT_FROM.war);
const WAR_BASE = { act: 3, kind: 'spine', unique: true, title: 'The war' } as const;
const LIEUTENANT = optional({ tags: ['a3-lieutenant'] });
/** Choices that only Ares's trusted can take. */
const trusted: Condition = { k: 'flag', flag: TRUST_FLAG, op: '>=', v: 2 };

const sonsWar = (r: Rung): EventDef => ({
  ...WAR_BASE,
  id: 'a3.spine.04_war_a_sons',
  cast: { lieutenant: LIEUTENANT },
  conditions: [...warGate, isSons],
  text:
    'Word comes down from Ares: a use for a Gold nobody owns. Augustus and Bellona hate each other already. The ' +
    'Sons want them bleeding each other white, and too busy to look down. An insult at the right table, a convoy ' +
    'burned under the wrong colours. The choice is yours.',
  variants: [
    {
      text:
        'The order comes down from Ares inside a dyer’s account book, between the indigo and the lye. House ' +
        'Augustus and House Bellona have hated each other for as long as anyone in the cell can remember, and ' +
        'the Sons would like some use to come of it. Two ways are pencilled in the margin: the ' +
        'wrong words at the right table, or a convoy burned under somebody else’s flag. You are the only one ' +
        'here who could pass for either house.',
    },
    {
      when: [SONS_DOUBT],
      text:
        'Orders reach you slowly now. The cell talks in the other room, and stops, and then somebody comes in to ' +
        'tell you. This one is from Ares: Augustus and Bellona hate each other, and the Sons want them at war ' +
        'and bleeding, too busy to look down. It could be done with an insult, or with a burned convoy and the ' +
        'wrong colours left in the ash. It needs a Gold. They would use another one if they had one.',
    },
  ],
  choices: [
    {
      label: 'Forge the insult that starts their war',
      effects: [
        warred,
        {
          k: 'roll',
          stat: 'cunning',
          dc: 12,
          pass: [
            { k: 'war', op: 'start', attacker: 'fac_bellona', defender: 'fac_augustus', target: 'contested' },
            r.up,
            command(5),
          ],
          fail: [exposure(15), morale(-5)],
          passText:
            'A letter in the right hand, a seal that is nearly right, and a proud old Bellona reads it aloud to his ' +
            'sons. By the next season the two houses are at war, and neither knows why.',
          failText: 'The forgery is caught before it is read. Someone is now looking for the forger.',
        },
      ],
    },
    {
      label: 'Burn an Augustan convoy under Bellona colours',
      effects: [
        warred,
        {
          k: 'roll',
          stat: 'might',
          dc: 11,
          pass: [force('fac_augustus', 'reserve', -4), r.up, command(10), opinion('lieutenant', 10)],
          fail: [health(-20), command(5)],
          passText: 'The convoy burns. Bellona banners are left in the ash for Augustus to find.',
          failText: 'The escort is heavier than Ares promised. You get out, and the convoy gets away.',
        },
      ],
    },
    {
      label: 'Refuse: when Golds go to war, Red towns burn first',
      tags: ['redInstinct'],
      effects: [warred, r.down, exposure(5), morale(5), opinion('lieutenant', -5)],
      resultText:
        'The cell hears you out and does not argue. That frightens you more than shouting would. "Then you will ' +
        'have to win this some other way," is all the answer you get.',
    },
  ],
});

const patronWar = (r: Rung): EventDef => ({
  ...WAR_BASE,
  id: 'a3.spine.04_war_b_at_war',
  cast: { lieutenant: LIEUTENANT },
  conditions: [...warGate, { k: 'atWar', fac: 'patron' }],
  text:
    'Your patron is at war, and wars eat young officers. You are given a command at the front: lancers, ships, and ' +
    'an enemy that has been bleeding your patron for a season. Your orders are to end it. How is up to you.',
  choices: [
    {
      label: 'Lead the assault on their lines',
      effects: [
        warred,
        force('patronEnemy', 'reserve', -5),
        force('patron', 'power', 3),
        {
          k: 'roll',
          stat: 'might',
          dc: 11,
          pass: [command(15), opinion('lieutenant', 10)],
          fail: [health(-25), command(5)],
          passText:
            'You go in first and they break in front of you. Men who have never met you start saying your name.',
          failText: 'The line holds longer than you did. You wake in a field hospital, and the war goes on.',
        },
      ],
    },
    {
      label: 'Burn the enemy’s mines and starve their war',
      effects: [
        warred,
        r.down,
        force('patronEnemy', 'wealth', -30),
        command(5),
        morale(-15),
        story('{player.name} burned the enemy’s mines, with the miners still below.', 'world'),
      ],
      resultText:
        'It works. Their war chest dries up in a season. You do not ask how many Reds were down the shafts when the ' +
        'charges went. You know the number anyway.',
    },
    {
      label: 'Let the enemy slip away, and blame the weather',
      requires: [trusted],
      effects: [
        warred,
        force('patron', 'reserve', -4),
        r.up,
        {
          k: 'roll',
          stat: 'cunning',
          dc: 12,
          pass: [],
          fail: [exposure(15), command(-5)],
          passText:
            'A storm, a late signal, a wrong map. The enemy is gone and your patron is weaker. Ares sends no message, ' +
            'which is the Sons’ way of saying well done.',
          failText: 'Your lieutenant looks at the map, then at you, and says nothing for a long time.',
        },
      ],
    },
    {
      label: 'Broker a truce under a white banner',
      effects: [
        warred,
        {
          k: 'roll',
          stat: 'bearing',
          dc: 12,
          pass: [{ k: 'war', op: 'end', between: ['patron', 'patronEnemy'] }, command(5), morale(5)],
          fail: [morale(-5)],
          passText:
            'You walk into their camp alone and talk like a lord with nothing to lose. Both sides go home. Neither ' +
            'is sure who won.',
          failText: 'They hear you out and send you back with a message for your patron. It is not a truce.',
        },
      ],
    },
  ],
});

const startWar = (h: { fac: FacId; enemy: FacId; enemyName: string; who: string }, key: string): EventDef[] =>
  rungs((r) => [
    {
      ...WAR_BASE,
      id: `a3.spine.04_war_c_start_${key}`,
      cast: { lieutenant: LIEUTENANT },
      conditions: [
        ...warGate,
        flagIs(PATRON_FLAG, h.fac),
        { k: 'faction', fac: h.fac, field: 'alive', op: '==', v: true },
      ],
      text:
        `${h.who} wants a war with ${h.enemyName}. The grievance is old, the excuse is new, and the first blow will ` +
        'be yours to strike. The lowColors along the border will be the ground it is fought on.',
      choices: [
        {
          label: 'Strike first, and strike hard',
          effects: [
            warred,
            { k: 'war', op: 'start', attacker: 'patron', defender: h.enemy, target: 'contested' },
            {
              k: 'roll',
              stat: 'might',
              dc: 10,
              pass: [command(15), opinion('lieutenant', 10)],
              fail: [health(-20), command(5)],
              passText: 'Your first blow lands before they know there is a war. Your soldiers start to believe in you.',
              failText: 'They were readier than your patron thought. You come back from the first battle carried.',
            },
          ],
        },
        {
          label: 'Counsel raids instead of a war',
          effects: [warred, force(h.enemy, 'reserve', -4), command(5)],
          resultText:
            'You burn their outposts and come home before anyone can call it a war. Your patron calls it timid, ' +
            'and takes the spoils.',
        },
        {
          label: 'Talk your patron out of it',
          effects: [
            warred,
            {
              k: 'roll',
              stat: 'bearing',
              dc: 12,
              pass: [morale(5), r.up],
              fail: [
                { k: 'war', op: 'start', attacker: 'patron', defender: h.enemy, target: 'contested' },
                command(-5),
              ],
              passText: 'You make peace sound like cunning. The war is put away for another year.',
              failText:
                'Your patron hears caution as cowardice. The war comes anyway, and you are not trusted with it.',
            },
          ],
        },
        {
          label: 'Get word to the border towns before the war reaches them',
          tags: ['redInstinct'],
          effects: [
            warred,
            { k: 'war', op: 'start', attacker: 'patron', defender: h.enemy, target: 'contested' },
            exposure(10),
            r.up,
            morale(10),
          ],
          resultText:
            'The war comes, as wars do. But the mine towns in its path are empty when it gets there, and a Gold ' +
            'officer is asked, quietly, why they were sending messages to Reds.',
        },
      ],
    },
  ]);

const startWars: EventDef[] = [
  ...HOUSES.flatMap((h) => startWar({ ...h, who: `The head of ${h.name}` }, h.fac.replace('fac_', ''))),
  ...startWar(
    { fac: 'fac_sovereign', enemy: 'fac_augustus', enemyName: 'House Augustus', who: 'The Sovereign' },
    'sovereign',
  ),
];

/** The patron is gone, or the Sons have no war for you: a quiet front. */
const quietFront: EventDef = {
  ...WAR_BASE,
  id: 'a3.spine.04_war_z_quiet',
  conditions: warGate,
  title: 'A quiet front',
  text:
    'There is no war for you this year, only a garrison at the edge of things and soldiers with nothing to do but ' +
    'drink and fight each other. A command is what you make of it.',
  choices: [
    {
      label: 'Drill them until they are the best in the Society',
      effects: [warred, command(10), morale(-5)],
      resultText: 'They hate you for a season, and then they would follow you anywhere.',
    },
    {
      label: 'Let them rest, and learn who they are',
      effects: [warred, command(5), morale(5)],
      resultText: 'You learn their names and their towns. Most of them are lowColors. You remember that.',
    },
  ],
};

const war4: EventDef[] = [...rungs((r) => [sonsWar(r), patronWar(r)]), ...startWars, quietFront];

// ---------------------------------------------------------------------------------------------------------------
// Beat 5: The price (the Society asks what a Red can't give; Ares asks a price of his own)

const priced = set('a3.beat5');
const priceGate = gate('a3.beat4', 'a3.beat5', BEAT_FROM.price);
const PRICE_BASE = { act: 3, kind: 'spine', unique: true, title: 'The price' } as const;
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
const rep = (fac: FacId, d: number): Effect => ({ k: 'rep', fac, d });

/** What refusing the patron's price costs in reputation with them: a clean refusal, and a clumsy one. */
export const PRICE_REFUSED = { graceful: -5, clumsy: -15 } as const;
/** What obeying it is worth in reputation, and costs in morale. */
export const PRICE_OBEYED = { rep: 10, morale: -20 } as const;

/** A Gold patron's price, with the four answers every Gold version offers. */
interface Price {
  fac: FacId;
  /** The card's text after the opening line. */
  text: string;
  variants: TextVariant[];
  /** The order, in the obey label: 'Give the order, and watch the ropes'. */
  obey: string;
  obeyText: string;
  /** Where obeying moves the world, and its chronicle line. */
  obeyWorld: Effect[];
  obeyLine: string;
  refuse: string;
  trick: string;
  trickPass: string;
  trickFail: string;
  warn: string;
  warnText: string;
}

const goldPriceChoices = (r: Rung, p: Price): ChoiceDef[] => [
  {
    label: p.obey,
    effects: [
      priced,
      r.down,
      rep(p.fac, PRICE_OBEYED.rep),
      morale(PRICE_OBEYED.morale),
      command(5),
      ...p.obeyWorld,
      story(p.obeyLine, 'world'),
    ],
    resultText: p.obeyText,
  },
  {
    label: p.refuse,
    effects: [
      priced,
      r.up,
      {
        k: 'roll',
        stat: 'bearing',
        dc: 11,
        pass: [rep(p.fac, PRICE_REFUSED.graceful)],
        fail: [rep(p.fac, PRICE_REFUSED.clumsy), exposure(5)],
        passText:
          'You refuse the way a Gold refuses a dish: bored, faintly insulted. Your patron is displeased, and finds ' +
          'someone else. Nobody wonders why.',
        failText:
          'You refuse too hotly, like someone who cares what happens to them. Your patron notes it. So does the room.',
      },
    ],
  },
  {
    label: p.trick,
    effects: [
      priced,
      {
        k: 'roll',
        stat: 'cunning',
        dc: 12,
        pass: [lykos('unrest', -5), morale(-5), exposure(5)],
        fail: [rep(p.fac, PRICE_REFUSED.clumsy), exposure(15)],
        passText: p.trickPass,
        failText: p.trickFail,
      },
    ],
  },
  {
    label: p.warn,
    tags: ['redInstinct'],
    effects: [priced, r.up, exposure(12), morale(10), rep(p.fac, -10), lykos('unrest', 10)],
    resultText: p.warnText,
  },
];

const housePrice = (h: House): Price => ({
  fac: h.fac,
  text:
    `${h.name}’s helium comes up through Lykos, and Lykos has stopped digging. The order comes sealed: ` +
    'the strike leaders are to hang in the township common, where the whole shift can see, and the officer who ' +
    'signs it is to be you. Somebody wants to know what their new Peerless is made of.',
  variants: [
    {
      text:
        'The order is one page, already written out, and all it lacks is a name. Lykos has put down its drills, ' +
        `${h.name} is losing helium by the hour, and the strike leaders are to hang in the township common with ` +
        'the whole shift made to watch. There were older officers to ask. They have asked you, and someone has ' +
        'come along with it to see your hand while you sign.',
    },
    {
      when: [HANGED],
      text:
        'You know the common at Lykos. You have seen it from the scaffold, with the rope already on. Now Lykos ' +
        `has stopped digging, ${h.name} wants its helium, and there are strike leaders to be hanged on the same ` +
        'spot. The order comes sealed. The officer who signs it is to be you, because somebody would like to ' +
        'know what their new Peerless is made of.',
    },
  ],
  obey: 'Sign the order, and watch the ropes',
  obeyText:
    'You watch, because a Gold who looks away is a Gold who is noticed. You know two of the faces. You will know ' +
    'them for the rest of your life.',
  obeyWorld: [lykos('oppression', 15), lykos('unrest', -15), lykos('resentment', 15)],
  obeyLine: 'Strike leaders were hanged in the common at Lykos, on the order of {player.name}.',
  refuse: 'Refuse: a Peerless is not a hangman',
  trick: 'Hang the dead instead: the last cave-in’s, hooded',
  trickPass:
    'Hoods, a dawn hanging, a crowd kept well back. The Grays never look under a hood. The leaders are carried out ' +
    'of Lykos in ore carts, alive, and your patron hears that the common was full of ropes.',
  trickFail:
    'A Gray sergeant lifts a hood to spit at the face under it, and finds a man a month dead. The story reaches ' +
    'your patron before you do.',
  warn: 'Send word down the shafts to run before the order comes',
  warnText:
    'You send it in the old hand-signs, through a Red porter, and pray he is who you think he is. When the Grays ' +
    'come for the leaders, the bunks are cold.',
});

const fleetPrice: Price = {
  fac: 'fac_sovereign',
  text:
    'A Red boy from the lower decks has been caught with a Sons’ sigil scratched inside his locker. He is from a ' +
    'Martian mine, like you, and he is fifteen. The legate wants him put out of the airlock in front of the crew, ' +
    'and wants you to give the word.',
  variants: [
    {
      text:
        'They found it when they turned out the lockers on the lower decks: a Sons’ sigil, scratched small on ' +
        'the inside of the door, where only the boy who slept beside it would see. He is Red, he is fifteen, and ' +
        'he is out of a mine on Mars, like you. He looks at every officer in the passage in turn, and he looks ' +
        'at you no longer than the rest. The legate wants the airlock, with the crew drawn up to watch, and ' +
        'wants the word to be yours.',
    },
  ],
  obey: 'Give the word, and watch the airlock',
  obeyText:
    'The crew watches you, and you watch the boy, because that is what an officer does. It is quick. It is ' +
    'nowhere near quick enough.',
  obeyWorld: [here('oppression', 10), lykos('resentment', 10)],
  obeyLine: 'A Red deckhand was put out of an airlock in the Sovereign’s fleet, on the word of {player.name}.',
  refuse: 'Refuse: an officer of the fleet is not an executioner',
  trick: 'Space an empty suit, and ship the boy out as cargo',
  trickPass:
    'An empty suit tumbles into the dark, and the crew cheers it. The boy goes down to Mars in a crate of ' +
    'machine parts, with a name that is not his.',
  trickFail:
    'The suit tumbles away too light, and an Obsidian on the deck sees it spin. The boy is found in the crate by ' +
    'nightfall, and the legate asks who packed it.',
  warn: 'Speak to him once, in the mine tongue, before the end',
  warnText:
    'Two words, in the accent of the deep shafts. The boy’s eyes go wide. Whatever happens to him now, he knows ' +
    'one of you made it to the top. Behind you, someone heard an accent no Gold should have.',
};

const goldPrices = (r: Rung): EventDef[] => [
  ...HOUSES.map((h, i): EventDef => {
    const p = housePrice(h);
    return {
      ...PRICE_BASE,
      id: `a3.spine.05_price_${String.fromCharCode('b'.charCodeAt(0) + i)}_${h.fac.replace('fac_', '')}`,
      conditions: [
        ...priceGate,
        flagIs(PATRON_FLAG, h.fac),
        { k: 'faction', fac: h.fac, field: 'alive', op: '==', v: true },
      ],
      text: p.text,
      variants: p.variants,
      choices: goldPriceChoices(r, p),
    };
  }),
  {
    ...PRICE_BASE,
    id: 'a3.spine.05_price_f_fleet',
    conditions: [
      ...priceGate,
      flagIs(PATRON_FLAG, 'fac_sovereign'),
      { k: 'faction', fac: 'fac_sovereign', field: 'alive', op: '==', v: true },
    ],
    text: fleetPrice.text,
    variants: fleetPrice.variants,
    choices: goldPriceChoices(r, fleetPrice),
  },
];

/** Ares's price: not to do harm, but to let it happen. Refusing the Sons costs their trust, the Sons' reputation. */
const sonsPrice = (r: Rung): EventDef => ({
  ...PRICE_BASE,
  id: 'a3.spine.05_price_a_sons',
  cast: { ares: optional({ tags: ['ares'] }) },
  conditions: [...priceGate, isSons],
  text:
    'The Sons have a bomb under the floor of a Gold feast in {here.name}, and the order from Ares is the hardest ' +
    'yet: do nothing. The Pinks and Browns who serve the feast will be in the hall when it goes. If they are sent ' +
    'home, the Golds will smell it. The cause needs the Golds dead more than it needs the servants alive.',
  variants: [
    {
      text:
        'There is a bomb under the floor of a Gold feast in {here.name}, and for once Ares asks nothing of you. ' +
        'That is the order: nothing. The Pinks who carry the plates are not to be warned, or the Browns who ' +
        'carry the coals, because a feast that loses its servants is a feast the Golds walk out of. The cause ' +
        'can spare them, it says. You read it twice, looking for the line where somebody is sorry.',
    },
    {
      when: [SONS_DOUBT],
      text:
        'The cell tells you late, and watches your face while it tells you. There is a bomb under the floor of a ' +
        'Gold feast in {here.name}. The Pinks and Browns who serve will be in the hall when it goes, since ' +
        'sending them home would warn the Golds, and Ares has decided the cause can bear it. Your part is to do ' +
        'nothing. You have been told, you suspect, so that they can see whether you will.',
    },
  ],
  choices: [
    {
      label: 'Let it happen',
      effects: [
        priced,
        r.up,
        morale(-25),
        command(5),
        here('unrest', 15),
        force('fac_sons', 'power', 5),
        opinion('ares', 10),
        story('A bomb tore through a Gold feast at {here.name}. The servants died with the guests.', 'world'),
      ],
      resultText:
        'You are three streets away when it goes. You count the servants you saw carrying the wine in. You do not ' +
        'stop counting for a long time.',
    },
    {
      label: 'Refuse: you did not climb this high to kill Reds',
      effects: [priced, r.down, rep('fac_sons', -10), morale(5), opinion('ares', -10)],
      resultText:
        'The bomb is pulled from under the floor, and the feast goes on with its laughter. The cell does not argue ' +
        'with you. It stops telling you things.',
    },
    {
      label: 'Have the feast moved an hour, after the servants are dismissed',
      effects: [
        priced,
        {
          k: 'roll',
          stat: 'cunning',
          dc: 12,
          pass: [here('unrest', 10), morale(-5)],
          fail: [r.down, exposure(10)],
          passText:
            'A word to a steward about a lucky hour, and the toasts start late. The servants are home when the floor ' +
            'goes up. Ares sends no message, which means he knows what you did.',
          failText:
            'The steward will not move the hour, and asks why a guest cares. The bomb is pulled. Two people now ' +
            'wonder about you, and one of them is Ares.',
        },
      ],
    },
    {
      label: 'Find the Pink who serves the high table, and send her home sick',
      tags: ['redInstinct'],
      effects: [priced, exposure(12), morale(10), here('unrest', 15)],
      resultText:
        'One. You save one, a girl with a cough she did not have before you spoke to her. A Gold asked after a ' +
        'servant’s health tonight, and somebody saw it.',
    },
  ],
});

/** Whoever you serve is gone, or the throne has nothing to ask: the Board of Quality Control asks instead. */
const boardPrice = (r: Rung): EventDef => ({
  ...PRICE_BASE,
  id: 'a3.spine.05_price_z_board',
  conditions: priceGate,
  text:
    'A Copper from the Board of Quality Control brings a document to sign: a higher quota for Lykos, and the ' +
    'rations cut to pay for it. It needs a Gold’s seal. Yours will do. The Copper does not care whose.',
  choices: [
    {
      label: 'Sign it',
      effects: [priced, r.down, morale(-15), lykos('unrest', 10), lykos('resentment', 10)],
      resultText: 'Your seal is very clean on the page. Somewhere far below, a ration line gets shorter.',
    },
    {
      label: 'Lose it in a drawer for a year',
      effects: [
        priced,
        {
          k: 'roll',
          stat: 'cunning',
          dc: 10,
          pass: [r.up],
          fail: [exposure(10), command(-5)],
          passText: 'The Board has ten thousand documents. Yours is never asked for again.',
          failText: 'The Copper comes back in a month, with a superior, and a question about your drawers.',
        },
      ],
    },
    {
      label: 'Tear it up in front of the Copper',
      tags: ['redInstinct'],
      effects: [priced, r.up, exposure(10), morale(10)],
      resultText: 'The Copper picks up the pieces very carefully, one by one, and writes something down.',
    },
  ],
});

const price5: EventDef[] = rungs((r) => [sonsPrice(r), ...goldPrices(r), boardPrice(r)]);

// ---------------------------------------------------------------------------------------------------------------
// Beat 6: Discovery (the rival closes in with proof; a keeper may vouch for you)

const discovered = set('a3.beat6');
const discoveryGate = gate('a3.beat5', 'a3.beat6', BEAT_FROM.discovery);
const DISCOVERY_BASE = { act: 3, kind: 'spine', unique: true, title: 'The file' } as const;
/** Who closes in: the court rival, else a Gold of the court with a grudge and good eyes. */
const WATCHERS: readonly { key: string; role: CastRole; who: string }[] = [
  { key: 'rival', role: { tags: ['a3-rival'], notTags: [HELM_TAG] }, who: 'Your rival {watcher.name}' },
  {
    key: 'gold',
    role: { color: ['gold'], tags: ['filler'], notTags: ['born'] },
    who: '{watcher.name}, a Gold of the court with a grudge,',
  },
];

/**
 * Who has kept your secret and would speak for you: someone who learned it at the Institute ('a2-keeper'), Ares, or
 * the Act 2 friend, if they know it and like you well enough to keep it (KEEPER_SAFE_OPINION).
 */
const KEEPERS: readonly { key: string; tag: string }[] = [
  { key: 'keeper', tag: 'a2-keeper' },
  { key: 'ares', tag: 'ares' },
  { key: 'friend', tag: 'a2-friend' },
];
const keeperRole = (t: string): CastRole => ({ tags: [t], notTags: [HELM_TAG], opinion: [KEEPER_SAFE_OPINION, 100] });
const keeperKnows: Condition = { k: 'cast', role: 'keeper', field: 'knowsSecret', op: '==', v: true };

const PROOF3 =
  'a sealed file: your Institute record beside a Carver’s ledger page, a mine registry from Lykos, and a face that ' +
  'is almost yours';

const discoveryChoices = (keeper: boolean): ChoiceDef[] => {
  const out: ChoiceDef[] = [
    {
      label: 'Bluff: laugh it off as a lowColor fairy tale',
      effects: [
        discovered,
        {
          k: 'roll',
          stat: 'bearing',
          dc: 12,
          pass: [exposure(-15), opinion('watcher', -10)],
          fail: [exposure(15)],
          passText:
            'You read the file aloud to the room in a bored voice, and by the third page they are laughing at ' +
            '{watcher.firstName}, who has been fooled by a forger with a grudge.',
          failText: 'Your laugh is a moment late. {watcher.firstName} closes the file and smiles. That is worse.',
        },
      ],
    },
    {
      label: 'Turn it: make the file look like a forgery',
      effects: [
        discovered,
        {
          k: 'roll',
          stat: 'cunning',
          dc: 12,
          pass: [exposure(-15), opinion('watcher', -20)],
          fail: [exposure(15)],
          passText:
            'A wrong date here, a seal from the wrong year there: you find the flaws you put in yourself, and the ' +
            'court decides {watcher.firstName} paid a great deal for a fake.',
          failText: 'The flaws you point to are not flaws. The registry clerk is very sure of her dates.',
        },
      ],
    },
    {
      label: 'End it, before the file reaches anyone else',
      effects: [
        discovered,
        {
          k: 'roll',
          stat: 'might',
          dc: 13,
          pass: [
            { k: 'kill', role: 'watcher', cause: 'was found at the foot of a stair, the file burned in the grate' },
            exposure(-10),
            morale(-15),
          ],
          fail: [health(-30), exposure(20)],
          passText:
            'It is done in a stairwell, with no one to see. The file burns. You sit beside the grate until it is ash, ' +
            'and a while after.',
          failText:
            '{watcher.firstName} fights like a Peerless, because that is what they are. You get away with a wound. ' +
            'The file gets away too.',
        },
      ],
    },
  ];
  if (keeper) {
    out.push({
      label: 'Let {keeper.firstName} vouch for you',
      effects: [discovered, exposure(-20), opinion('keeper', -10), opinion('watcher', -10)],
      resultText:
        '{keeper.firstName} looks at the file, then at {watcher.firstName}, and says it is a lie, in a voice nobody ' +
        'has ever doubted. It holds. It costs {keeper.firstName} something to say it. You both know what.',
    });
  }
  return out;
};

const discoveryVariants = (watcher: (typeof WATCHERS)[number], keeper: boolean): TextVariant[] => {
  const seen = keeper ? ' {keeper.name} has seen it too, from the window, and is looking at you.' : '';
  const out: TextVariant[] = [
    {
      text:
        `{watcher.name} waits for a quiet corner of the room, and shows you ${PROOF3}. "You will want to know ` +
        `who else has seen this," says {watcher.firstName}, squaring the edges. "Nobody. So far."${seen}`,
    },
    {
      when: [feels('watcher', '>=', 15)],
      text:
        `You had almost begun to like {watcher.name}. Now {watcher.firstName} is holding ${PROOF3}. The hand ` +
        'that holds it stays low, where the rest of the room cannot see. "I have not shown it to anyone. I ' +
        `wanted to watch your face first."${seen}`,
    },
  ];
  if (watcher.key === 'rival') {
    out.push({
      when: [feels('watcher', '<=', -25)],
      text:
        `{watcher.name} has wanted something like this for a long time, and now has ${PROOF3}. "I could have ` +
        `sent it on this morning," says {watcher.firstName}. "But then I would have missed this part."${seen}`,
    });
  }
  return out;
};

const discoveryCards: EventDef[] = [];
for (const [w, watcher] of WATCHERS.entries()) {
  for (const [k, keeper] of [...KEEPERS, null].entries()) {
    const letter = String.fromCharCode('a'.charCodeAt(0) + w * (KEEPERS.length + 1) + k);
    discoveryCards.push({
      ...DISCOVERY_BASE,
      id: `a3.spine.06_discovery_${letter}_${watcher.key}${keeper ? `_${keeper.key}` : ''}`,
      cast: keeper ? { watcher: watcher.role, keeper: keeperRole(keeper.tag) } : { watcher: watcher.role },
      conditions: keeper ? [...discoveryGate, keeperKnows] : discoveryGate,
      text:
        `${watcher.who} has ${PROOF3}. "I have not shown it to anyone," says {watcher.firstName}. "Yet."` +
        (keeper ? ' Across the room, {keeper.name} has seen the file too.' : ''),
      variants: discoveryVariants(watcher, keeper !== null),
      choices: discoveryChoices(keeper !== null),
    });
  }
}
discoveryCards.push({
  ...DISCOVERY_BASE,
  id: 'a3.spine.06_discovery_z_rumour',
  conditions: discoveryGate,
  text:
    'Somebody at court has bought a file with your face in it. You never learn who. You only see the doors that ' +
    'close a little sooner, and hear the talk that stops when you come in.',
  choices: [
    {
      label: 'Buy the file back through a Silver',
      effects: [
        discovered,
        {
          k: 'roll',
          stat: 'cunning',
          dc: 10,
          pass: [exposure(-10)],
          fail: [exposure(10)],
          passText: 'It costs a fortune, and arrives in a plain box. You burn it unread.',
          failText: 'The Silver takes your money, and sells the file twice more.',
        },
      ],
    },
    {
      label: 'Outlast it',
      effects: [
        discovered,
        {
          k: 'roll',
          stat: 'bearing',
          dc: 10,
          pass: [],
          fail: [exposure(10)],
          passText: 'You give the court nothing new to look at, and it finds something else to look at.',
          failText: 'The court has a long memory and nothing better to do.',
        },
      ],
    },
  ],
});

// ---------------------------------------------------------------------------------------------------------------
// The Act 3 confrontation: exposure 100 brings it instead of the end (src/sim/events/exposure.ts). A keeper can save
// you once (a3.keeper_saved); otherwise it is the rolls, and failing them ends the game as 'exposed'.

const confrontReset = exposure(CONFRONT_RESET - CONFRONT_EXPOSURE);
const exposedEnd = (text: string): Effect => ({ k: 'end', status: 'exposed', text });
/** The Act 3 confrontation's rolls (ticket 6.6): a Peerless of rank has more to stand on than a student. */
export const CONFRONT_DC = 10;

const CONFRONT_BASE = {
  act: 3,
  kind: 'spine',
  trigger: 'confrontation',
  title: 'The accusation',
  text:
    'You are summoned before your patron’s court with the doors shut behind you. Someone has laid it all out: the ' +
    'file, the slang, the mercies, the scar under your hair. Nobody draws a blade yet. They ask you to explain, and ' +
    'they are listening for an accent.',
} as const;

/** `end` names the keeper at the side of the hall, or nobody. */
const confrontVariants = (end: string): TextVariant[] => [
  {
    text:
      'The doors are shut before you have crossed the floor. On a long table somebody has set out your life in ' +
      'order: a file, a list of odd words, the names of people you were kind to, a drawing of the scar under ' +
      'your hair. The Golds along the walls keep their hands off their blades. They would like you to talk, and ' +
      `they do not much mind what about. They are listening to the vowels.${end}`,
  },
  {
    when: [isSons],
    text:
      'You have no house to send for, and they know it. The Golds of {here.name} have you in a hall with the ' +
      'doors shut, and one of them is reading aloud: the file, the slang, the mercies, the scar under your hair. ' +
      '"And no patron," he finishes. "We asked everywhere. Nobody could tell us whose you were." No blade has ' +
      `been drawn yet. They want to hear you explain, and they want to hear your accent while you do it.${end}`,
  },
  {
    when: [isSons],
    text:
      '"Who speaks for this one?" somebody asks, and the hall in {here.name} stays quiet, because no house does. ' +
      'The doors are shut. You have heard the charge now from end to end, the slang and the mercies and the file ' +
      'and the scar under your hair, and it is a good one. Nobody has reached for a blade. They are waiting for ' +
      `you to explain yourself, with their heads a little to one side, like people trying to place a tune.${end}`,
  },
  {
    when: [notFlag('a3.beat1')],
    text:
      'You have the scar and you have not yet sworn to anyone, and that is as far as you get. They shut the ' +
      'doors on you before you can leave the Institute behind. Everything has been saved up and laid out in one ' +
      'place, the slang, the mercies, the scar under your hair, and a file to keep it all in. Nobody draws a ' +
      `blade. They ask you to explain, and they are listening for an accent.${end}`,
  },
  {
    when: [ARES_SPENT],
    text:
      'You have stood on a floor like this before, on Olympus, and that time somebody laughed. Nobody is going ' +
      'to laugh today. The doors are shut, and this court has the file as well as the slang, and the mercies, ' +
      'and the scar under your hair. They ask you to explain, quite civilly, with their blades still at their ' +
      `belts. Then they stop talking, all of them at once, so as not to miss a word of how you say it.${end}`,
  },
];

const confrontRolls: ChoiceDef[] = [
  {
    label: 'Stand on your rank, and dare them',
    effects: [
      {
        k: 'roll',
        stat: 'bearing',
        dc: CONFRONT_DC,
        pass: [confrontReset, story('{player.name} was accused before the court, and stared the accusers down.')],
        fail: [
          exposedEnd(
            'You are very good, and it is not enough. Someone says a word in the mine tongue, and you answer it ' +
              'before you can stop yourself. The court is quiet for a long time. Then it is not.',
          ),
        ],
        passText:
          'You ask which of them would like to put a Peerless’s honour to the blade. Nobody would. The accusation ' +
          'dies in the silence.',
      },
    ],
  },
  {
    label: 'Name the accuser’s motive, and the accuser’s debts',
    effects: [
      {
        k: 'roll',
        stat: 'cunning',
        dc: CONFRONT_DC,
        pass: [confrontReset, story('{player.name} was accused before the court, and turned it on the accuser.')],
        fail: [
          exposedEnd(
            'They have the Carver’s ledger and the mine registry and a witness from Lykos. The Society takes back the ' +
              'face it never meant to give you, and writes you out of every record it keeps.',
          ),
        ],
        passText:
          'By the end of the hour the court is asking who paid for the file, and why. It is not asking about you.',
      },
    ],
  },
];

const confrontCards: EventDef[] = [
  ...KEEPERS.map((k, i): EventDef => ({
    ...CONFRONT_BASE,
    id: `a3.spine.confront_${String.fromCharCode('a'.charCodeAt(0) + i)}_${k.key}`,
    cast: { keeper: keeperRole(k.tag) },
    conditions: [keeperKnows, notFlag('a3.keeper_saved')],
    text: `${CONFRONT_BASE.text} At the side of the hall, {keeper.name} catches your eye.`,
    variants: confrontVariants(' {keeper.name} is standing at the side of the hall, and catches your eye.'),
    choices: [
      ...confrontRolls,
      {
        label: 'Call on {keeper.firstName}, who has kept your secret',
        effects: [
          confrontReset,
          set('a3.keeper_saved'),
          opinion('keeper', -15),
          morale(-10),
          story('{player.name} was accused before the court, and {keeper.name} swore the charge was a lie.'),
        ],
        resultText:
          '{keeper.firstName} steps forward and swears on their own name that the charge is a lie. It is the ' +
          'kind of name that ends arguments. Afterwards, alone, {keeper.firstName} says: "Not again. I cannot ' +
          'spend it twice."',
      },
    ],
  })),
  { ...CONFRONT_BASE, id: 'a3.spine.confront_z', variants: confrontVariants(''), choices: confrontRolls },
];

// ---------------------------------------------------------------------------------------------------------------
// Beat 7: The Strike (decision 2A: turn what you command against the Society, or keep the power you built)
//
// The Strike is a roll, and its dc is STRIKE.base less a bonus from each of three things: the command meter's band,
// the Sons' trust (and whether the Sons still stand), and the world (a revolt in the last STRIKE.ripeWithin seasons,
// Lykos at STRIKE.lykosUnrest unrest or more, or the Lie broadcast). The DSL has no arithmetic, so there is one card
// per combination (3 × 3 × 2), each with its dc worked out here.

/** a3.ending: what Act 3 came to. 'fallen' is a Strike (or the Sons' knife) that failed. */
export { ENDING_FLAG };
export type Ending = 'rising' | 'gold' | 'fallen' | 'knifed';

export const STRIKE = {
  base: 15,
  min: 6,
  max: 15,
  /** Command bands, lowest first: from this much command, this much off the dc. */
  command: [
    { key: 'low', from: 0, bonus: 0 },
    { key: 'mid', from: 25, bonus: 2 },
    { key: 'high', from: 50, bonus: 4 },
  ],
  /** The Sons' trust: rung 0 (or the Sons fallen) makes the Strike harder; they rise with a trusted Strike. */
  trust: [
    { key: 'alone', bonus: -1 },
    { key: 'trusted', bonus: 1 },
    { key: 'sworn', bonus: 2 },
  ],
  ripe: 2,
  ripeWithin: 8,
  lykosUnrest: 60,
  /** The Sons' knife, when you keep your power with their trust gone: this less the command bonus. */
  knife: 13,
} as const;

export type CommandBand = (typeof STRIKE.command)[number]['key'];
export type TrustBand = (typeof STRIKE.trust)[number]['key'];

export function strikeDc(cmd: CommandBand, trust: TrustBand, ripe: boolean): number {
  const c = STRIKE.command.find((b) => b.key === cmd)?.bonus ?? 0;
  const t = STRIKE.trust.find((b) => b.key === trust)?.bonus ?? 0;
  return Math.min(STRIKE.max, Math.max(STRIKE.min, STRIKE.base - c - t - (ripe ? STRIKE.ripe : 0)));
}

export function knifeDc(cmd: CommandBand): number {
  return STRIKE.knife - (STRIKE.command.find((b) => b.key === cmd)?.bonus ?? 0);
}

const struck = set('a3.beat7');
const strikeGate = [...gate('a3.beat6', 'a3.beat7', BEAT_FROM.strike), notFlag(ENDING_FLAG)];
const ending = (v: Ending): Effect => set(ENDING_FLAG, v);
const STRIKE_BASE = { act: 3, kind: 'spine', unique: true, title: 'The Strike' } as const;

export const commandIn = (cmd: CommandBand): Condition => {
  const i = STRIKE.command.findIndex((b) => b.key === cmd);
  const from: Condition = { k: 'player', field: 'command', op: '>=', v: STRIKE.command[i]?.from ?? 0 };
  const next = STRIKE.command[i + 1];
  return next ? { k: 'all', of: [from, { k: 'player', field: 'command', op: '<', v: next.from }] } : from;
};
export const sonsStand: Condition = { k: 'faction', fac: 'fac_sons', field: 'alive', op: '==', v: true };
const rungIs = (op: '==' | '>=', v: number): Condition => ({ k: 'flag', flag: TRUST_FLAG, op, v });
const TRUST_IN: Record<'trusted' | 'sworn', Condition> = {
  trusted: { k: 'all', of: [rungIs('==', 1), sonsStand] },
  sworn: { k: 'all', of: [rungIs('>=', 2), sonsStand] },
};
const trustIn = (t: TrustBand): Condition =>
  t === 'alone' ? { k: 'not', c: { k: 'any', of: [TRUST_IN.trusted, TRUST_IN.sworn] } } : TRUST_IN[t];
export const RIPE: Condition = {
  k: 'any',
  of: [
    { k: 'happened', type: 'revolt', within: STRIKE.ripeWithin },
    { k: 'loc', loc: 'loc_lykos', field: 'unrest', op: '>=', v: STRIKE.lykosUnrest },
    { k: 'world', field: 'lieRevealed', v: true },
  ],
};

/** Set when the Sons' knife came and missed: Act 4's morning after reads it. */
export const KNIFE_FLAG = 'a3.knife_missed';
/**
 * The bridge into Act 4 (docs/ACT4_STORY.md): the side, the act, and the war on the map. On the Gold side the mines
 * rise without you, so the war is the same one; only a Strike that worked tells the world what you are. A Gold starts
 * the war with WAR_FRESH_START: while the Reds in the mines are shooting, fewer people wonder about the one at dinner.
 */
export const WAR_FRESH_START = { exposure: 40, morale: 30 } as const;
export const TO_WAR: Record<'rising' | 'gold', Effect[]> = {
  rising: [set(SIDE_FLAG, 'rising'), { k: 'setAct', act: 4 }, { k: 'rising' }, { k: 'unmask' }],
  gold: [
    set(SIDE_FLAG, 'gold'),
    { k: 'setAct', act: 4 },
    { k: 'rising' },
    exposure(-WAR_FRESH_START.exposure),
    morale(WAR_FRESH_START.morale),
  ],
};

/** What a Strike that works does to the world: the mines rise, the patron's forces break, the Sons grow. */
export const ROSE: Effect[] = [
  lykos('unrest', 25),
  here('unrest', 20),
  force('patron', 'reserve', -10),
  force('patron', 'power', -10),
  force('fac_sons', 'reserve', 10),
  force('fac_sons', 'power', 10),
];
/** What a Strike that fails costs: the reprisal falls on Lykos, and the Sons lose the fighters who rose with you. */
export const CRUSHED: Effect[] = [lykos('oppression', 15), lykos('resentment', 10), force('fac_sons', 'reserve', -5)];

interface Way {
  label: string;
  stat: 'might' | 'cunning' | 'bearing';
  /** Only with the Sons' trust: they have to come when you open the gates. */
  needsSons: boolean;
  extra: Effect[];
  line: string;
  passText: string;
  failLine: string;
  failEnd: string;
}

const WAYS: readonly Way[] = [
  {
    label: 'Turn your soldiers on your masters',
    stat: 'might',
    needsSons: false,
    extra: [opinion('lieutenant', 20), { k: 'garrison', loc: 'here', d: -10 }],
    line: '{player.name} turned the soldiers under their command on their own masters at {here.name}.',
    passText:
      'You tell them the truth on the parade ground, all of it, the scar and the mine and the name. There is a ' +
      'silence long enough to die in. Then the first of them steps forward, and the rest follow.',
    failLine: '{player.name} tried to turn their soldiers on their masters at {here.name}, and was cut down.',
    failEnd:
      'Half of them follow you. Half is not enough. You die in a courtyard of polished stone, a long way from the ' +
      'dark you were born in, and the reprisals reach Lykos before the season ends.',
  },
  {
    label: 'Open the gates to the Sons',
    stat: 'cunning',
    needsSons: true,
    extra: [{ k: 'garrison', loc: 'here', d: -15 }, opinion('ares', 15)],
    line: '{player.name} opened the gates of {here.name} to the Sons of Ares.',
    passText:
      'The right codes at the right hour, the watch sent the wrong way, the gates opening on their own. The Sons ' +
      'pour in out of the night, and by morning the colours on the walls are not Gold.',
    failLine: '{player.name} tried to open {here.name} to the Sons of Ares, and the gates held.',
    failEnd:
      'A Gray at the gatehouse checks the codes twice. The gates stay shut, the Sons die in the open ground before ' +
      'them, and you are hanged from the wall above, in the face they gave you.',
  },
  {
    label: 'Broadcast the truth from the Golds’ own towers',
    stat: 'bearing',
    needsSons: false,
    extra: [lykos('resentment', -10), { k: 'loc', loc: 'loc_yorkton', field: 'unrest', d: 15 }],
    line: '{player.name} broadcast to every mine on Mars that a Red had become a Peerless.',
    passText:
      'You take off nothing. You stand in front of the cameras in your Gold face and tell every mine on Mars that ' +
      'you were born in one. Below, in Lykos, they stop the drills to listen. They do not start them again.',
    failLine: '{player.name} tried to broadcast the truth to the mines, and was silenced mid-sentence.',
    failEnd:
      'They cut the feed after the first sentence. Nobody below hears it. The Society says you died in an accident, ' +
      'and in Lykos nobody ever learns that one of theirs reached the top.',
  },
];

/** What every Strike that works comes to, after its own lines. */
const ROSE_TEXT =
  'By the end of the week Lykos has risen and thrown its masters out, and for the first time the Sons have an army. ' +
  'It starts with you, and it does not stop.';

const strikeChoice = (w: Way, dc: number): ChoiceDef => ({
  label: w.label,
  effects: [
    struck,
    {
      k: 'roll',
      stat: w.stat,
      dc,
      pass: [ending('rising'), ...ROSE, ...w.extra, story(w.line, 'world'), ...TO_WAR.rising],
      fail: [ending('fallen'), ...CRUSHED, story(w.failLine, 'world'), { k: 'end', status: 'dead', text: w.failEnd }],
      passText: `${w.passText} ${ROSE_TEXT}`,
    },
  ],
});

const keepPower: ChoiceDef = {
  label: 'Keep the power you built',
  effects: [
    struck,
    ending('gold'),
    force('patron', 'power', 5),
    story('{player.name} chose to stay what the Society had made of them.'),
    ...TO_WAR.gold,
  ],
  resultText:
    'You keep your rank, your command and your face, and you send no word to anyone. It makes no difference. By the ' +
    'end of the week the mines have risen without you. Lykos goes first.',
};

const knifeChoice = (cmd: CommandBand): ChoiceDef => ({
  label: 'Keep the power you built, and wait for the Sons’ knife',
  effects: [
    struck,
    {
      k: 'roll',
      stat: 'might',
      dc: knifeDc(cmd),
      pass: [
        ending('gold'),
        set(KNIFE_FLAG),
        force('fac_sons', 'reserve', -5),
        story('Sons of Ares came for {player.name} in the night, and did not leave.', 'world'),
        ...TO_WAR.gold,
      ],
      fail: [
        ending('knifed'),
        story('{player.name} was killed in the night by the Sons of Ares.', 'world'),
        {
          k: 'end',
          status: 'dead',
          text:
            'They come for you in the night, Reds with your old accent. The last thing you hear is a word in the ' +
            'mine tongue: traitor. It is the first time in years anyone has called you by what you were.',
        },
      ],
      passText:
        'They come for you in the night, Reds with your old accent, and your guards kill them all. You keep your ' +
        'rank and your face. By the end of the week the mines have risen without you, and Lykos went first.',
    },
  ],
});

const MUSTER: Record<CommandBand, string> = {
  low: 'A handful of soldiers would follow you anywhere. A handful is not many.',
  mid: 'A company would follow you into fire, and has.',
  high: 'Ships and lancers and whole garrisons answer to your name before any lord’s.',
};
const CALL: Record<TrustBand, string> = {
  alone: 'The Sons send no word. If you strike, you strike alone, and they may come for you whether you strike or not.',
  trusted: 'Word comes from the Sons, guarded: they will rise if you do. Some of them.',
  sworn: 'Word comes from Ares himself: the cells are armed, the mines are ready, and they are waiting on you.',
};
const WORLD_NOW = {
  ripe: 'Below, the lowColors are already in the streets.',
  quiet: 'Below, the mines are quiet. For now.',
};

/** `now` is the card's own three lines: who follows, what the Sons say, and what the mines are doing. */
const strikeVariants = (now: string): TextVariant[] => [
  {
    text:
      `You have a rank now, and people who wait to hear what you will do with it. ${now} There will not be a ` +
      'better night than this one, and there may not be another. You look at the face in the dark glass, the one ' +
      'they gave you. What was it all for?',
  },
  {
    when: [isSons],
    text:
      'The Sons put you among the Golds with a stolen face and nobody’s name behind it, and you have made ' +
      `something of that. ${now} No lord has ever owned you. No one is going to order you to do this, either. ` +
      'What was it all for?',
  },
  {
    when: [flag('a3.keeper_saved')],
    text:
      'Once already you have stood accused behind shut doors, and walked out on somebody else’s word. That word ' +
      'has been spent. What you have left is a rank, a command, and a face that people are starting to look at ' +
      `twice. ${now} You could wait. You have a fair idea of how waiting ends. What was it all for?`,
  },
  {
    when: [HANGED],
    text:
      'They hanged you at Lykos, and everything since has been extra: the face, the rank, the command, every ' +
      `morning you woke up in it. You have tried to spend it well. ${now} You catch yourself with a hand at your ` +
      'throat, where there is no mark. What was it all for?',
  },
];

const strikeCards: EventDef[] = [];
for (const c of STRIKE.command) {
  for (const t of STRIKE.trust) {
    for (const ripe of [true, false]) {
      const dc = strikeDc(c.key, t.key, ripe);
      const ways = WAYS.filter((w) => t.key !== 'alone' || !w.needsSons).map((w) => strikeChoice(w, dc));
      strikeCards.push({
        ...STRIKE_BASE,
        id: `a3.spine.07_strike_${c.key}_${t.key}_${ripe ? 'ripe' : 'quiet'}`,
        cast: { lieutenant: LIEUTENANT, ares: optional({ tags: ['ares'] }) },
        conditions: [...strikeGate, commandIn(c.key), trustIn(t.key), ripe ? RIPE : { k: 'not', c: RIPE }],
        text:
          'Everything you have built is in your hands: a rank, a command, a patron’s trust, a face. ' +
          `${MUSTER[c.key]} ${CALL[t.key]} ${ripe ? WORLD_NOW.ripe : WORLD_NOW.quiet} What was it all for?`,
        variants: strikeVariants(`${MUSTER[c.key]} ${CALL[t.key]} ${ripe ? WORLD_NOW.ripe : WORLD_NOW.quiet}`),
        choices: [...ways, t.key === 'alone' ? knifeChoice(c.key) : keepPower],
      });
    }
  }
}

export const act3Spine: readonly EventDef[] = [
  ...houseOaths,
  ...fleetOaths,
  ...sonsOaths,
  fallenOath,
  ...command2,
  ...courtCards,
  ...war4,
  ...price5,
  ...discoveryCards,
  ...confrontCards,
  ...strikeCards,
];
