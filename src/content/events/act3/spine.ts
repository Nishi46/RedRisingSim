import { PATRON_FLAG } from '../../../sim/constants';
import type { CastRole, ChoiceDef, Condition, Effect, EventDef, FacRef } from '../../../sim/events/dsl';
import type { FacId, FlagValue, LocId } from '../../../sim/types';

// The Act 3 spine, beats 1–4 (docs/ACT3_STORY.md, "Spine"): Oath → First command → The court → A war you're sent to,
// then a placeholder end until beats 5–7 are written (ticket 6.3). Each beat sets the next one's flag and waits for a
// minimum number of seasons since Act 3 began (`actTurn`; Act 2's Placement runs setAct 3 and starts the count).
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
//
// Sons' trust is a ladder, not a meter: the flag TRUST_FLAG holds a rung 0..TRUST_MAX, set at the Oath and moved by
// 'bump' effects (`RUNG.down` for orders that hurt lowColors, `RUNG.up` for ones that serve the Sons).
// Flags: a3.beat1..a3.beat4, a3.patron (PATRON_FLAG), a3.sons_trust (TRUST_FLAG). NPC tags added: 'a3-patron',
// 'a3-lieutenant', 'a3-rival', 'a3-friend'.

// ---------------------------------------------------------------------------------------------------------------
/** The flag naming the player's patron (see the header); the engine reads it for the FacRef 'patron'. */
export { PATRON_FLAG };
/** The Sons' trust ladder (see the header). */
export const TRUST_FLAG = 'a3.sons_trust';
export const TRUST_MAX = 3;
/** The rung each opening starts on: a Gold's servant is half-trusted, Ares's own agent fully. */
export const TRUST_START = { gold: 2, sons: 3 } as const;

/**
 * The first season since Act 3 began that each beat can fire (actTurn: 0 is the Placement's own season). Close
 * together for now: Act 3 has no ambient pool yet (ticket 6.4), so the seasons between beats only pass, and every
 * season of passing costs exposure.
 */
export const BEAT_FROM = {
  oath: 1,
  command: 2,
  court: 3,
  war: 5,
  continued: 6,
} as const;

// Small builders

const flag = (f: string): Condition => ({ k: 'flag', flag: f });
const notFlag = (f: string): Condition => ({ k: 'not', c: flag(f) });
const flagIs = (f: string, v: FlagValue): Condition => ({ k: 'flag', flag: f, op: '==', v });
const set = (f: string, v: FlagValue = true): Effect => ({ k: 'flag', flag: f, v });
const fromSeason = (v: number): Condition => ({ k: 'actTurn', op: '>=', v });
const morale = (d: number): Effect => ({ k: 'player', field: 'morale', d });
const health = (d: number): Effect => ({ k: 'player', field: 'health', d });
const exposure = (d: number): Effect => ({ k: 'player', field: 'exposure', d });
const command = (d: number): Effect => ({ k: 'player', field: 'command', d });
const opinion = (role: string, d: number): Effect => ({ k: 'opinion', role, d });
const tag = (role: string, t: string): Effect => ({ k: 'npcTag', role, tag: t });
const force = (fac: FacRef, field: 'reserve' | 'power' | 'wealth', d: number): Effect => ({
  k: 'force',
  fac,
  field,
  d,
});
const story = (text: string, scope: 'world' | 'player' = 'player'): Effect => ({ k: 'chronicle', text, scope });
const gate = (prev: string, done: string, from: number): Condition[] => [flag(prev), notFlag(done), fromSeason(from)];
const optional = (r: CastRole): CastRole => ({ ...r, optional: true });
const isSons = flagIs(PATRON_FLAG, 'sons');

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
export const OATH_FRESH_START = 10;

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

interface House {
  fac: FacId;
  name: string;
  seat: LocId;
  /** Where the oath is sworn, for the card's text. */
  hall: string;
  /** An old enemy the house would start a war with (beat 4); one that holds places, so there is something to take. */
  enemy: FacId;
  enemyName: string;
}

const HOUSES: readonly House[] = [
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
const lordOf = (fac: FacId): CastRole => ({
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
  'You refused every house, and the Sons pulled you out through the kitchens. Now you are back in Yorkton, in a ' +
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
const GRAY_SERGEANT: CastRole = { color: ['gray'], tags: ['garrison'] };
const CELL_FIGHTER: CastRole = { tags: ['sons-cell'], notTags: ['sons-leader', 'etiquette-tutor', 'carver'] };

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

const command2: EventDef[] = rungs((r) => [
  {
    ...COMMAND_BASE,
    id: 'a3.spine.02_command_a_sons_fighter',
    cast: { lieutenant: CELL_FIGHTER },
    conditions: [...commandGate, isSons],
    text:
      `${RAID_TEXT} The cell gives you {lieutenant.name} and four others, and the order from Ares is short: bring ` +
      'them back, and the rifles too.',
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
    choices: goldRiotChoices(r, true),
  },
  {
    ...COMMAND_BASE,
    id: 'a3.spine.02_command_z',
    conditions: commandGate,
    text: RIOT_TEXT,
    choices: goldRiotChoices(r, false),
  },
]);

// ---------------------------------------------------------------------------------------------------------------
// Beat 3: The court (Bearing and Cunning; the rival makes a move, a friend may warn you)

const courted = set('a3.beat3');
const courtGate = gate('a3.beat2', 'a3.beat3', BEAT_FROM.court);
const COURT_BASE = { act: 3, kind: 'spine', unique: true, title: 'The feast' } as const;
const RIVALS: readonly CastRole[] = [{ tags: ['a2-rival'] }, { tags: ['jackal'] }];
const FRIENDS: readonly CastRole[] = [{ tags: ['a2-friend'] }, { tags: ['mustang'] }];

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
        'owe a debt now, to someone who does not know what you are.',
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
    choices: courtChoices(false, true),
  });
}
courtCards.push({
  ...COURT_BASE,
  id: 'a3.spine.03_court_z',
  conditions: courtGate,
  text: `${courtText(false, false)} Nobody you know is left alive to share it with.`,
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
// Placeholder: the story goes on in beats 5–7 (ticket 6.3); until then the act ends here.

const continued: EventDef = {
  id: 'a3.spine.continued',
  act: 3,
  kind: 'spine',
  unique: true,
  conditions: [flag('a3.beat4'), fromSeason(BEAT_FROM.continued)],
  title: 'To be continued',
  text:
    'You have an oath, a command, a place at the high table and a war behind you. Somewhere a Red of Lykos is still ' +
    'inside the Gold, keeping count. What you do with all of it is the rest of the story, and it is not written yet.',
  choices: [
    {
      label: 'Look back at how far you have come',
      effects: [
        { k: 'end', status: 'won', text: 'Your story continues in Act 3’s next chapter, still to be written.' },
      ],
    },
    {
      label: 'Look ahead at what is coming',
      effects: [
        { k: 'end', status: 'won', text: 'Your story continues in Act 3’s next chapter, still to be written.' },
      ],
    },
  ],
};

export const act3Spine: readonly EventDef[] = [
  ...houseOaths,
  ...fleetOaths,
  ...sonsOaths,
  fallenOath,
  ...command2,
  ...courtCards,
  ...war4,
  continued,
];
