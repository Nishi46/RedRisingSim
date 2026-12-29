import { HEIR_NPC } from '../../../sim/constants';
import type { Condition, Effect, EventDef } from '../../../sim/events/dsl';
import type { NpcId } from '../../../sim/types';
import { not } from './shared';

// Somebody at home is killed in the fighting. The world does it, in any act once you have left home, so there is a card
// in each. (Put to death for your treason is another matter: act4Opening's letters.) The dead can't be cast, so nobody
// is named.

/** Before nearly anything else, in the first season without a beat. */
const WEIGHT = 30_000;
/** Beats can fill several seasons running, so the news may be a while on the way. */
const WITHIN = 8;

const morale = (d: number): Effect => ({ k: 'player', field: 'morale', d });

interface Loss {
  who: 'parent' | 'sibling' | 'nurse';
  npc: NpcId;
  title: string;
  text: string;
  choices: { label: string; morale: number; resultText: string }[];
}

const losses: Loss[] = [
  {
    who: 'parent',
    npc: `${HEIR_NPC}_parent`,
    title: 'Next of kin',
    text:
      'There is a letter from a clerk. There was fighting, it says, and your parent was killed in it. They had gone back for ' +
      'their spectacles. The clerk feels sure you would wish to know that the spectacles were found, and aren’t broken. ' +
      'There’s a form to go with them. It asks for your name, and then how you are related, and you hold the pen over that ' +
      'one for some time, as if it were a sum.',
    choices: [
      {
        label: 'Fill in the form',
        morale: -8,
        resultText:
          'You put "child". It looks wrong at your age. You blot it, and it’s very neat, and there is nobody to show.',
      },
      {
        label: 'Try on the spectacles',
        morale: -5,
        resultText:
          'Everything a long way off goes soft, and the page comes up as sharp as a pin. So that was how it looked to them. ' +
          'You keep them on until your head aches.',
      },
    ],
  },
  {
    who: 'sibling',
    npc: `${HEIR_NPC}_sibling`,
    title: 'By house, and then by age',
    text:
      'There is a list, as there is after any fighting. It goes by house, and then by age. You run your finger down it for ' +
      'people you know, which is how everybody does it, and your finger stops. It’s your sibling. It says "fell", and where, ' +
      'and that’s all there is room for. You find that you have gone on to the next line, and read that as well.',
    choices: [
      {
        label: 'Go back up a line',
        morale: -9,
        resultText:
          'It still says it. Somebody behind you is waiting for the list, and coughs, and then sees your face, and goes away.',
      },
      {
        label: 'Read it to the end, every name',
        morale: -6,
        resultText:
          'There are two hundred and eleven. You had told them once that one ought to. It takes a quarter of an hour.',
      },
    ],
  },
  {
    who: 'nurse',
    npc: `${HEIR_NPC}_nurse`,
    title: 'Not on any list',
    text:
      'There isn’t a list for servants. You have it from somebody who had it from a cook. There was fighting, and your nurse ' +
      'was killed in it. Everyone had been told to stop in the cellar, and your nurse had gone up to see to the fire. ' +
      '"I thought somebody would have written to you," says the person who tells you, and then sees that nobody would have ' +
      'known who to write to.',
    choices: [
      {
        label: 'Write it down yourself',
        morale: -5,
        resultText:
          'You rule a line, and put the name, and the day. Under what they died of you put "the fire", and leave it.',
      },
      {
        label: 'Ask whether the fire was lit',
        morale: -7,
        resultText:
          'They don’t know. It’s an odd thing to ask. You go on wondering, on and off, for the rest of the year.',
      },
    ],
  },
];

const mourned = (who: Loss['who']): string => `heir.mourned.${who}`;

export const heirMourning: readonly EventDef[] = ([2, 3, 4] as const).flatMap((act) =>
  losses.map((l): EventDef => {
    const conditions: Condition[] = [
      { k: 'happened', type: 'npc_death', who: l.npc, tag: 'battle', within: WITHIN },
      not({ k: 'flag', flag: mourned(l.who) }),
    ];
    return {
      id: `h${String(act)}.mourning.${l.who}`,
      act,
      kind: 'ambient',
      unique: true,
      weight: WEIGHT,
      conditions,
      title: l.title,
      text: l.text,
      choices: l.choices.map((c) => ({
        label: c.label,
        effects: [{ k: 'flag', flag: mourned(l.who), v: true }, morale(c.morale)],
        resultText: c.resultText,
      })),
    };
  }),
);
