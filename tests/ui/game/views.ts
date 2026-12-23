// Hand-built view objects for the game screen's tests: the seed 42 values the prototype shows in Winter 738
// (.planning/design/screens/game/prototype.html).

import type { PendingView, PlayerView } from '../../../src/sim';
import type { ShownResult } from '../../../src/store/gameStore';

export const doran = (over: Partial<PlayerView> = {}): PlayerView => ({
  name: 'Doran of Lykos',
  trueColor: 'red',
  presentedColor: 'red',
  passing: false,
  affiliation: 'Clan Omicron',
  location: { id: 'loc_lykos', name: 'Lykos' },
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

export const saboteur = (): PendingView => ({
  event: 'a1.beat.saboteur',
  title: 'A saboteur for the quota',
  text: 'The quota fell short again, and the magistrate needs a culprit before the Golds ask why.\n\nIt is Brigid, who talked about the sky as if she had seen it.',
  choices: [
    {
      label: 'Sing the forbidden song at the gallows',
      enabled: false,
      reason: 'needs something from earlier in your story',
      odds: [],
    },
    { label: 'Cut the body down', enabled: true, odds: ['risky'] },
    { label: 'Catch the eye of the Sons in the crowd', enabled: true, odds: [] },
    { label: 'Stand still and watch', enabled: true, odds: [] },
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
