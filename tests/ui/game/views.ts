// Hand-built view objects for the game screen's tests: the seed 42 values the prototype shows in Winter 738
// (.planning/design/screens/game/prototype.html).

import type {
  CardChoice,
  CardView,
  FactionMark,
  HolderRef,
  LocId,
  PlayerView,
  RunSummary,
  WarView,
} from '../../../src/sim';
import type { ShownResult } from '../../../src/store/gameStore';

export const doran = (over: Partial<PlayerView> = {}): PlayerView => ({
  name: 'Doran of Lykos',
  trueColor: 'red',
  presentedColor: 'red',
  passing: false,
  side: null,
  secretOut: false,
  servingFallen: false,
  standard: null,
  affiliation: 'Clan Omicron',
  location: { id: 'loc_lykos', name: 'Lykos' },
  dead: false,
  away: false,
  act: 1,
  health: 60,
  morale: 78,
  exposure: null,
  command: null,
  patron: null,
  sonsTrust: null,
  sonsGone: false,
  stats: { might: 5, cunning: 4, bearing: 2, lore: 4 },
  reputation: [{ faction: { id: 'fac_sons', name: 'The Sons of Ares' }, value: 16, word: 'noticed' }],
  ...over,
});

/** A choice as cardView gives it, with nothing of Act 4 on it unless told. */
export const choice = (over: Partial<CardChoice> & Pick<CardChoice, 'label'>): CardChoice => ({
  enabled: true,
  odds: [],
  place: null,
  endsStory: false,
  joinsRising: false,
  ...over,
});

export const saboteur = (): CardView => ({
  event: 'a1.beat.saboteur',
  place: null,
  title: 'A saboteur for the quota',
  text: 'The quota fell short again, and the magistrate needs a culprit before the Golds ask why.\n\nIt is Brigid, who talked about the sky as if she had seen it.',
  choices: [
    choice({
      label: 'Sing the forbidden song at the gallows',
      enabled: false,
      reason: 'needs something from earlier in your story',
    }),
    choice({ label: 'Cut the body down', odds: ['risky'] }),
    choice({ label: 'Catch the eye of the Sons in the crowd' }),
    choice({ label: 'Stand still and watch' }),
  ],
});

export const tragedyResult = (over: Partial<ShownResult> = {}): ShownResult => ({
  title: 'A saboteur for the quota',
  chosen: 'Catch the eye of the Sons in the crowd',
  turn: 7,
  texts: ['A hand closes on your arm before you can move. “Not today,” someone breathes.'],
  story: ['Brigid was hanged at Lykos. The Sons of Ares marked who gave the order.'],
  changes: [
    { k: 'meter', meter: 'morale', from: 78, to: 68 },
    { k: 'death', npc: { id: 'npc_brigid', name: 'Brigid' } },
  ],
  meanwhile: [
    {
      turn: 7,
      season: 'Winter 738',
      place: 'Lykos',
      entries: [
        { id: 'we_1', tag: 'shortfall', tone: 'he3', text: 'The quota fell short by 39.7.' },
        { id: 'we_2', tag: 'crackdown', tone: 'war', text: 'House Augustus tightened its grip on Lykos.' },
      ],
      more: 0,
    },
  ],
  endText: null,
  ...over,
});

// ---- Act 4 (game.md § Act 4 on the game screen) ----

const mark = (initial: string, temperament: string, kind = 'house'): FactionMark => ({ initial, temperament, kind });
export const SONS: HolderRef = {
  id: 'fac_sons',
  name: 'The Sons of Ares',
  short: 'Sons of Ares',
  mark: mark('S', 'cunning', 'rebellion'),
};
export const AUGUSTUS: HolderRef = {
  id: 'fac_augustus',
  name: 'House Augustus',
  short: 'Augustus',
  mark: mark('A', 'cunning'),
};
export const RIM: HolderRef = {
  id: 'fac_rim',
  name: 'The Rim (House Raa and the Moon Lords)',
  short: 'Rim',
  mark: mark('R', 'pious'),
};
export const THRONE: HolderRef = {
  id: 'fac_sovereign',
  name: 'The Sovereign (House Lune)',
  short: 'Sovereign',
  mark: mark('L', 'cunning', 'throne'),
};

const NINE: readonly (readonly [LocId, string])[] = [
  ['loc_lykos', 'Lykos'],
  ['loc_phobos', 'Phobos'],
  ['loc_institute', 'The Institute'],
  ['loc_yorkton', 'Yorkton'],
  ['loc_agea', 'Agea'],
  ['loc_olympia', 'Olympia'],
  ['loc_elysium', 'Elysium'],
  ['loc_hellas', 'Hellas'],
  ['loc_cydonia', 'Cydonia'],
];
/** The Sons hold Lykos and Yorkton, Yorkton is fought over, and the player is at Lykos. */
export const warOn = (over: Partial<WarView> = {}): WarView => ({
  phase: 'on',
  places: NINE.map(([id, name]) => {
    const sons = name === 'Lykos' || name === 'Yorkton';
    const holder = sons ? SONS : name === 'Phobos' ? THRONE : AUGUSTUS;
    return { location: { id, name }, holder, sons, fought: name === 'Yorkton', here: name === 'Lykos' };
  }),
  held: 2,
  fights: [{ location: { id: 'loc_yorkton', name: 'Yorkton' }, kind: 'war', attacker: AUGUSTUS, holder: SONS }],
  agea: false,
  phobos: false,
  more: 2,
  outcome: 'truce',
  sincePeace: [],
  ...over,
});

export const act4Run = (over: Partial<NonNullable<RunSummary['act4']>> = {}): NonNullable<RunSummary['act4']> => ({
  side: 'rising',
  changedSides: null,
  outcome: 'truce',
  fate: null,
  held: [
    { id: 'loc_lykos', name: 'Lykos' },
    { id: 'loc_yorkton', name: 'Yorkton' },
  ],
  ...over,
});
