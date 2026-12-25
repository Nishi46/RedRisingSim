import type { Condition, Effect, EventDef } from '../../../sim/events/dsl';

// Act 2 regents: the throne held for a child, seen from the Institute. In play a regency is nearly always the throne's
// (about 3 in 10 Act 2 games have one), so both cards are about it. A child who hears the truth here remembers it, and
// can come of age on it in Act 3 (act3/regents.ts).

const morale = (d: number): Effect => ({ k: 'player', field: 'morale', d });
const exposure = (d: number): Effect => ({ k: 'player', field: 'exposure', d });
const opinion = (role: string, d: number): Effect => ({ k: 'opinion', role, d });
const throneRep = (d: number): Effect => ({ k: 'rep', fac: 'fac_sovereign', d });

const AT_INSTITUTE: Condition = { k: 'flag', flag: 'a2.beat1' };
/** A regency lasts for years, so these need less of a push than the news in heads.ts. */
const REGENCY_WEIGHT = 40;
const base = { act: 2, kind: 'ambient', unique: true, weight: REGENCY_WEIGHT, conditions: [AT_INSTITUTE] } as const;

const childOnScreen: EventDef = {
  ...base,
  conditions: [AT_INSTITUTE],
  id: 'a2.regents.child_on_screen',
  cast: {
    heir: { regency: { of: 'fac_sovereign', as: 'heir' }, age: [5, 15] },
    regent: { regency: { of: 'fac_sovereign', as: 'regent' } },
  },
  title: 'One question',
  text:
    'The Proctors light a screen as tall as a pine. On it sits {heir.name}, a child in a chair built for somebody ' +
    'else, with {regent.name} standing close behind. One day {heir.firstName} will rule the Society. Until then ' +
    '{regent.firstName} does. The child has been allowed one question for the students, and leans toward you all to ' +
    'ask it. "Is it true that you are hungry?"',
  choices: [
    {
      label: '“Hunger is a teacher, and we are grateful to it”',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 9,
          pass: [exposure(-10), throneRep(3)],
          fail: [exposure(6)],
          passText: 'The Proctors breathe out. The child nods, and looks a little disappointed.',
          failText: 'Your stomach growls in the middle of it, loudly enough to reach Luna. Somebody laughs.',
        },
      ],
    },
    {
      label: 'Say nothing, and watch {regent.firstName}’s hand on the chair',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 10,
          pass: [exposure(-6), morale(4)],
          fail: [exposure(5)],
          passText:
            'The fingers tighten whenever the child leaves the script. By supper you are explaining to your ' +
            'housemates who really rules, and they are listening.',
          failText: 'You stare too long. A Proctor asks what, exactly, you find so interesting about the regent.',
        },
      ],
    },
    {
      label: '“Yes”',
      tags: ['redInstinct'],
      effects: [
        exposure(6),
        morale(8),
        opinion('heir', 20),
        {
          k: 'remember',
          role: 'heir',
          kind: 'owed',
          note: 'you told them the truth when they asked if you were hungry',
        },
      ],
      resultText:
        'Nobody has ever told that child anything so short. {heir.firstName} opens their mouth to ask something else, ' +
        'and the screen goes dark.',
    },
  ],
};

const borrowedSwords: EventDef = {
  ...base,
  conditions: [AT_INSTITUTE],
  id: 'a2.regents.borrowed_swords',
  cast: {
    heir: { regency: { of: 'fac_sovereign', as: 'heir' } },
    regent: { regency: { of: 'fac_sovereign', as: 'regent' } },
  },
  title: 'Swords for a borrowed throne',
  text:
    'An officer in the Sovereign’s colors has come down from orbit with a list. {regent.name} holds the throne only ' +
    'until {heir.name} is grown, and people with borrowed thrones like to have friends. The officer is meeting ' +
    'students one at a time, and asks each the same thing: "When the day comes, would you serve the crown, or the ' +
    'one who wears it?"',
  choices: [
    {
      label: '“The crown.” It is what the oath says',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 9,
          pass: [exposure(-9), throneRep(2)],
          fail: [exposure(5)],
          passText: 'The officer writes one word and does not show you. You have heard that it was "sound".',
          failText: 'You have the oath almost right. The officer finishes the line for you, and makes a note.',
        },
      ],
    },
    {
      label: '“Whoever is asking”',
      effects: [exposure(-4), opinion('regent', 15), morale(-5), throneRep(3)],
      resultText:
        'The officer smiles for the first time that day. You have been understood, and you wish that you had not.',
    },
    {
      label: 'Ask what the child would like',
      tags: ['redInstinct'],
      effects: [exposure(5), morale(8), opinion('regent', -10)],
      resultText: 'The pen stops. "Nobody has asked that," says the officer, and is not sure whether to write it down.',
    },
  ],
};

export const act2Regents: readonly EventDef[] = [childOnScreen, borrowedSwords];
