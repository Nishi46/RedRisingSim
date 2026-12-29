import type { Condition, EventDef } from '../../../sim/events/dsl';
import { flag, health, morale } from '../act1/spine';
import { PARENT, any, debt, exposure, lykos, lykosHeld, opinion, rep, treason } from './shared';

// World reactions for the heir at the Institute: what the last season did, as it reaches a student whose family is a
// line in it. The shared war and broadcast cards come beside these; these are about whose child you are. Each comes once.

const card = { act: 2, kind: 'world', unique: true } as const;
/** A quota is missed and a war is on in nearly every game, so those two take their turn with the other cards. */
const asOrdinary = (weight: number) => ({ kind: 'ambient', weight }) as const;
const AT_INSTITUTE = flag('a2.beat1');
const atLykos = (type: 'riot' | 'revolt' | 'quota_shortfall'): Condition => ({
  k: 'happened',
  type,
  at: 'loc_lykos',
  within: 2,
});

/** The quota, in the post. */
const homework: EventDef = {
  ...card,
  ...asOrdinary(40),
  id: 'h2.world.homework',
  cast: { parent: PARENT },
  conditions: [AT_INSTITUTE, lykosHeld, atLykos('quota_shortfall')],
  title: 'Some sums from home',
  text:
    '{parent.firstName} has sent you some sums. Lykos is short again, and they’re short-handed, and you were always quicker at ' +
    'it. There’s nine in the hundred to be found. It can come off the bread or off the doctors. They’ve ruled the columns for ' +
    'you, so there’s only the filling in. "Whenever you have a moment," it says, "but by Tuesday." There’s a bag of toffee in ' +
    'with it.',
  choices: [
    {
      label: 'Take it off the bread',
      effects: [
        opinion('parent', 8),
        lykos('oppression', 3),
        lykos('resentment', 5),
        rep('fac_augustus', 3),
        exposure(-6),
        morale(-7),
      ],
      resultText:
        'It takes you as long as one toffee. You check it by going up the column as well as down. {parent.firstName} writes that it ' +
        'was beautifully clear, and that the ArchGovernor’s office remarked on it.',
    },
    {
      label: 'Make a mistake in their favour',
      effects: [...treason(9), lykos('oppression', -4), opinion('parent', -5), morale(6)],
      resultText:
        'You carry a one that you oughtn’t. It feeds two hundred people until the end of the quarter. {parent.firstName} finds it, ' +
        'of course, and writes back only that you must be tired. They’ve sent it in as it was, over their own name.',
    },
    {
      label: 'Send it back undone, and keep the toffee',
      effects: [opinion('parent', -8), debt(1), morale(-2)],
      resultText:
        'It was done late, so there’s a fine. It was done by {parent.firstName}, at night, off the bread. They hope that you aren’t ' +
        'sickening for something.',
    },
  ],
};

/** Trouble at Lykos, between the weather and the hunting. */
const disturbance: EventDef = {
  ...card,
  id: 'h2.world.disturbance',
  conditions: [AT_INSTITUTE, any(atLykos('riot'), atLykos('revolt'))],
  title: 'Between the weather and the hunting',
  text:
    'The news is read out at supper. There’s been a disturbance at Lykos. It comes between the weather and the hunting. Grays ' +
    'lost, three. For the other side it doesn’t give a number. It says that the number may be had from the quota office. All ' +
    'along the table people have turned to look at you, quite pleasantly, with their forks up, because that’s you.',
  choices: [
    {
      label: 'Give them a number',
      effects: [exposure(-6), morale(-6), rep('fac_augustus', 4), { k: 'stat', stat: 'bearing', d: 1 }],
      resultText:
        'You make it up. Forty. They nod, and go on eating. When the letter comes from home, it wasn’t forty, and you’re surprised by ' +
        'how much you mind having been out.',
    },
    {
      label: 'Say that you hope it was more than three',
      effects: [...treason(16), morale(8)],
      resultText:
        'There’s a silence, and then somebody laughs, as you must have meant the other side. You hadn’t. It’s explained all down the ' +
        'table what you meant, and by the end of it nearly everybody is satisfied.',
    },
    {
      label: 'Say that you’re not hungry, and go up',
      effects: [morale(-4), health(-4), rep('fac_augustus', -4)],
      resultText:
        'From the stairs you hear them get to the hunting. It has been a poor year for it. You lie on your bed, going through the ' +
        'bunk list, by gallery, to see how much of it you still have. It’s all there.',
    },
  ],
};

/** Augustus's wars, as they reach a small house's child. */
const ribbon: EventDef = {
  ...card,
  ...asOrdinary(18),
  id: 'h2.world.ribbon',
  conditions: [AT_INSTITUTE, { k: 'atWar', fac: 'fac_augustus' }, { k: 'happened', type: 'war_declared', within: 2 }],
  title: 'Ribbons',
  text:
    'House Augustus is at war, and the Proctors have hung up a map. Whoever has family in it is given a ribbon to wear, and ' +
    'may be excused drill. There’s a list. The great houses have a page each. Yours is on the back, under Sundries. It’s down for ' +
    'twenty Grays, or the price of twenty. Somebody has put a pencil ring round it, and a question mark, and *does anybody know if ' +
    'they’re good for it?*',
  choices: [
    {
      label: 'Write underneath that they are',
      effects: [debt(1), rep('fac_augustus', 7), morale(3)],
      resultText:
        'Then you have to write home, and tell them that you’ve said so. The answer’s very short. It’s got a lock of the carriage ' +
        'horse’s mane in it, for luck.',
    },
    {
      label: 'Wear the ribbon',
      effects: [exposure(-6), health(5), rep('fac_augustus', 2)],
      resultText:
        'You’re excused drill. You sit in the window with the others, all in ribbons, on both sides of the war, and somebody has a pack ' +
        'of cards. It is the nicest week of the year. Two of them are sent for before the end of it.',
    },
    {
      label: 'Rub it out',
      effects: [morale(4), rep('fac_augustus', -8), exposure(-3)],
      resultText:
        'You do the whole line, and blow away the crumbs. For a fortnight your house isn’t at war with anybody. Then the levy office ' +
        'writes, to say how sorry they are to hear that you’ve died out.',
    },
  ],
};

export const heirAct2World: readonly EventDef[] = [homework, disturbance, ribbon];
