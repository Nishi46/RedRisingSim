import type { CastRole, Effect, EventDef } from '../../../sim/events/dsl';
import type { MemoryKind } from '../../../sim/types';

// Act 1 callbacks (ticket 7.2, docs/CONTENT_GUIDE.md "Memory"): the clan of Omicron remembering, within the same act,
// what the player did to them. Each casts its person with `remembers`, so it can only come once the memory exists,
// and each is unique. Acts 2 and 3 call back more (their memory.ts), since Act 1 is the past that comes back.

const health = (d: number): Effect => ({ k: 'player', field: 'health', d });
const morale = (d: number): Effect => ({ k: 'player', field: 'morale', d });
const opinion = (role: string, d: number): Effect => ({ k: 'opinion', role, d });
const rep = (fac: 'fac_sons' | 'fac_augustus', d: number): Effect => ({ k: 'rep', fac, d });

/** Callbacks are rarer than the clan's everyday cards in total, but likelier than any one of them. */
const CALLBACK_WEIGHT = 14;

const nearbyRed = (kinds: MemoryKind[]): CastRole => ({
  color: ['red'],
  remembers: kinds,
  sameLocationAsPlayer: true,
});

const debtRepaid: EventDef = {
  id: 'a1.memory.debt_repaid',
  act: 1,
  kind: 'ambient',
  unique: true,
  weight: CALLBACK_WEIGHT,
  cast: { friend: { ...nearbyRed(['saved', 'owed']), notTags: ['player-family'] } },
  title: 'Paid back',
  text:
    'At the end of a long shift {friend.firstName} falls into step beside you on the lift and pushes a cloth bundle ' +
    'into your hands: half a loaf, still warm, and a twist of salt. "For what you did. Don’t argue." Then, lower: ' +
    '"The Grays search {player.clan} tomorrow. Hide anything you’d hate to lose."',
  choices: [
    {
      label: 'Take the bread, and the warning',
      effects: [health(8), morale(4)],
      resultText: 'The search comes at dawn, as promised. The Grays turn your room over and find nothing worth taking.',
    },
    {
      label: 'Give the bread back: clansfolk keep no tally',
      effects: [
        opinion('friend', 15),
        morale(6),
        { k: 'remember', role: 'friend', kind: 'owed', note: 'you gave back the bread they brought to repay you' },
      ],
      resultText: '{friend.firstName} stares, then laughs and takes it home to the children. The warning you keep.',
    },
    {
      label: 'Pass the warning down the whole tunnel',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 9,
          pass: [rep('fac_sons', 5), morale(5)],
          fail: [rep('fac_augustus', -5), health(-5)],
          passText:
            'By morning every family in the tunnel has its forbidden things under the floor stones. The Grays leave ' +
            'empty-handed and angry.',
          failText:
            'Someone talks too loudly at the still. The Grays come a day early, and they come to your door first.',
        },
      ],
    },
  ],
};

const oldAccount: EventDef = {
  id: 'a1.memory.old_account',
  act: 1,
  kind: 'ambient',
  unique: true,
  weight: CALLBACK_WEIGHT,
  cast: { wronged: nearbyRed(['betrayed', 'wronged']) },
  title: 'An old account',
  text:
    'Someone has scratched a word into your family’s door in the night: the word the tunnels use for a Gray’s ' +
    'tongue. At the lift {wronged.firstName} does not look away from you. Half of {player.clan} knows what you did. The ' +
    'other half will by the end of the shift.',
  choices: [
    {
      label: 'Say you were wrong, in front of everyone',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 8,
          pass: [opinion('wronged', 25), morale(-3)],
          fail: [opinion('wronged', 5), morale(-8)],
          passText:
            '{wronged.firstName} hears you out in silence, then spits on the floor beside your boot, not on it. In ' +
            'the tunnels that is nearly forgiveness.',
          failText: 'Your words come out thin and wrong. Someone at the back laughs. The word stays on your door.',
        },
      ],
    },
    {
      label: 'Settle it behind the slag heaps',
      effects: [
        rep('fac_sons', -5),
        {
          k: 'roll',
          stat: 'might',
          dc: 9,
          pass: [
            opinion('wronged', -10),
            morale(4),
            { k: 'remember', role: 'wronged', kind: 'wronged', note: 'you beat them bloody behind the slag heaps' },
          ],
          fail: [health(-10), morale(-4)],
          passText: 'You win. Nobody in {player.clan} thinks better of you for it.',
          failText: '{wronged.firstName} fights like someone with a reason. You limp home with a split lip.',
        },
      ],
    },
    {
      label: 'Scrape the door clean and keep your head down',
      effects: [morale(-6), rep('fac_sons', -3)],
      resultText: 'The word comes off. The looks do not.',
    },
  ],
};

const clerksLedger: EventDef = {
  id: 'a1.memory.clerks_ledger',
  act: 1,
  kind: 'ambient',
  unique: true,
  weight: CALLBACK_WEIGHT,
  cast: { clerk: { color: ['copper'], remembers: ['witnessed'], sameLocationAsPlayer: true } },
  title: 'The clerk’s ledger',
  text:
    '{clerk.name} stops you at the ration window with a smile that goes nowhere near the eyes. "I keep a ledger of ' +
    'everything. Including what you slipped me at the audit. A Red with black-market goods to spare is a Red worth ' +
    'watching. Unless the watching is paid for."',
  choices: [
    {
      label: 'Pay again',
      effects: [health(-6), morale(-4), opinion('clerk', 5)],
      resultText: 'You pay. You will pay again next quarter, and both of you know it.',
    },
    {
      label: 'Remind {clerk.firstName} that taking bribes hangs a clerk too',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 9,
          pass: [
            opinion('clerk', -15),
            morale(6),
            {
              k: 'remember',
              role: 'clerk',
              kind: 'wronged',
              note: 'you threatened to tell the magistrate about their bribes',
            },
          ],
          fail: [rep('fac_augustus', -10), health(-5)],
          passText: 'The smile goes. {clerk.firstName} closes the ledger and serves the next in line.',
          failText:
            '{clerk.firstName} only laughs. Your family’s rations come up short for a month, and the Grays search ' +
            'your room twice.',
        },
      ],
    },
    {
      label: 'Tell the Sons where the clerk drinks',
      requires: [{ k: 'flag', flag: 'a1.sons_contact' }],
      effects: [rep('fac_sons', 5), opinion('clerk', -20)],
      resultText: 'Nobody touches {clerk.firstName}. Someone only stands at the end of the bar, every night, watching.',
    },
  ],
};

export const act1Memory: readonly EventDef[] = [debtRepaid, oldAccount, clerksLedger];
