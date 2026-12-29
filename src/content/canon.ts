// What canon mode pushes toward (docs/CANON_MODE.md): the books' story as beats on the sim's calendar, and how long
// each character is needed alive. Turn 0 is spring 737. Order and events are the novels'; the years after 738 are a
// sim choice (WORLD_BIBLE.md §2), and every number is tuning.

import {
  COHORT_TAG,
  DARROW_CLASS_FLAG,
  DARROW_GOLD_NAME,
  DARROW_NPC,
  HEIR_NPC,
  PASSAGE_KILLER_TAG,
  SEASON_NAMES,
  SEASONS_PER_YEAR,
} from '../sim/constants';
import type { CanonBeat, CanonBook, NpcId } from '../sim/types';

const START_YEAR = 737;
/** On whoever wears the helm of Ares since Fitchner: no guest at a Gold court any more (src/content/events). */
export const HELM_TAG = 'ares-helm';
/** The tags of what the books' beats write, for the cards that answer them. */
export const beatTag = (id: string): string => `canon:${id}`;
type Season = (typeof SEASON_NAMES)[number];
const on = (season: Season, year: number): number =>
  (year - START_YEAR) * SEASONS_PER_YEAR + SEASON_NAMES.indexOf(season);

// `chance` counts only the runs in which a beat stays possible, so one that hangs on others needs a higher one. They
// are set together so that each beat comes in 60 to 85 runs of 100, and all fifteen in fewer than 5.

// Four beats also run in the heir's game (docs/GOLD_STORY.md, "Darrow in your class"), where he may turn up in their
// class. They aren't told what he is, so `secret` keeps it from the screens until they find out (src/sim/events/mask.ts).

const beats: CanonBeat[] = [
  {
    id: 'eo',
    title: 'Eo is hanged for her song',
    from: on('Spring', 737),
    until: on('Winter', 737),
    chance: 0.83,
    inGame: { playing: HEIR_NPC },
    needs: [{ k: 'alive', npc: 'npc_eo' }],
    does: [
      {
        k: 'kill',
        npc: 'npc_eo',
        at: 'loc_lykos',
        text: 'Eo of Lykos sang a forbidden song under the whip, and was hanged for it in front of her people.',
      },
      { k: 'loc', loc: 'loc_lykos', field: 'resentment', d: 12 },
      { k: 'loc', loc: 'loc_lykos', field: 'unrest', d: 8 },
      { k: 'cells', loc: 'loc_lykos', d: 1 },
    ],
    causes: [
      { entity: 'loc_lykos', type: 'crackdown' },
      { entity: 'loc_lykos', type: 'quota_shortfall' },
    ],
    alike: [{ type: 'npc_death', refs: ['npc_eo'] }],
  },
  {
    id: 'carved',
    title: 'Darrow is Carved into a Gold',
    from: on('Summer', 737),
    until: on('Summer', 738),
    chance: 0.87,
    inGame: {
      playing: HEIR_NPC,
      // The heir's own list can hang her a year late (heir/act1Spine.ts, beat 4).
      trails: 'eo',
      // He has to be ready before the class gathers.
      needs: [
        { k: 'alive', npc: DARROW_NPC },
        { k: 'standing', fac: 'fac_sons' },
        { k: 'act', is: 1 },
      ],
      secret: 'unheard',
    },
    after: ['eo'],
    needs: [
      { k: 'alive', npc: 'npc_darrow' },
      { k: 'standing', fac: 'fac_sons' },
    ],
    does: [
      { k: 'npc', npc: 'npc_darrow', faction: 'fac_sons', location: 'loc_yorkton', tags: ['carved', 'secret-member'] },
    ],
    // His Color stays Red in the data: it is what he is, and it keeps him from ever inheriting a house.
    line: {
      type: 'infiltrate',
      text: 'Lykos hanged Darrow for burying his wife. The Sons of Ares cut him down alive, and Carved him into a Gold.',
      refs: ['fac_sons', 'npc_darrow', 'loc_lykos', 'loc_yorkton'],
    },
  },
  {
    id: 'julian',
    title: 'Julian dies in the Passage',
    from: on('Spring', 738),
    until: on('Autumn', 738),
    chance: 0.51,
    // The heir's class meets later than the books' does. With Darrow in it, the Passage pairs the two of them.
    inGame: {
      playing: HEIR_NPC,
      flag: DARROW_CLASS_FLAG,
      chance: 1,
      needs: [
        { k: 'alive', npc: 'npc_julian' },
        { k: 'alive', npc: DARROW_NPC },
      ],
      does: [
        {
          k: 'kill',
          npc: 'npc_julian',
          at: 'loc_institute',
          text: 'Julian au Bellona died in the Passage. The Proctors do not say who was paired with whom.',
        },
        { k: 'npc', npc: DARROW_NPC, tags: [PASSAGE_KILLER_TAG] },
        { k: 'npc', npc: 'npc_cassius', tags: ['julians-avenger'] },
      ],
      secret: 'beat',
    },
    needs: [
      { k: 'alive', npc: 'npc_julian' },
      { k: 'alive', npc: 'npc_cassius' },
    ],
    does: [
      {
        k: 'kill',
        npc: 'npc_julian',
        at: 'loc_institute',
        text: 'Julian au Bellona died in the Passage, on the first night of the Institute. Nobody would tell Cassius whose hands did it.',
      },
      { k: 'npc', npc: 'npc_cassius', tags: ['julians-avenger'] },
    ],
    // In a game, the gathering of the class; a world without a player has no such line.
    causes: [{ entity: 'npc_julian', type: 'story' }],
    alike: [{ type: 'npc_death', refs: ['npc_julian'] }],
  },
  {
    id: 'institute',
    title: 'Titus and Pax die at the Institute',
    from: on('Summer', 738),
    until: on('Spring', 739),
    chance: 0.61,
    needs: [{ k: 'anyAlive', npcs: ['npc_titus', 'npc_pax'] }],
    does: [
      {
        k: 'kill',
        npc: 'npc_titus',
        at: 'loc_institute',
        text: 'Titus was put to death by his own House Mars, for what he had done to the students he took as slaves.',
      },
      {
        k: 'kill',
        npc: 'npc_pax',
        at: 'loc_institute',
        text: 'Pax au Telemanus was killed at the Institute by the Jackal’s people, standing in front of his friends.',
      },
      { k: 'relation', a: 'fac_augustus', b: 'fac_telemanus', d: -10 },
    ],
    alike: [
      { type: 'npc_death', refs: ['npc_titus'] },
      { type: 'npc_death', refs: ['npc_pax'] },
    ],
  },
  {
    id: 'lancer',
    title: 'Darrow wins, and serves Augustus',
    from: on('Spring', 739),
    until: on('Winter', 739),
    chance: 0.87,
    // In the heir's game he graduates with them.
    afterClass: [1, 3],
    inGame: {
      playing: HEIR_NPC,
      needs: [
        { k: 'alive', npc: DARROW_NPC },
        { k: 'tagged', npc: DARROW_NPC, tag: COHORT_TAG },
        { k: 'standing', fac: 'fac_augustus' },
      ],
      line: {
        type: 'alliance',
        text: `House Augustus took ${DARROW_GOLD_NAME}, of the 542nd class, into its service.`,
        refs: ['fac_augustus', DARROW_NPC, 'loc_agea'],
      },
      secret: 'beat',
    },
    after: ['carved'],
    needs: [
      { k: 'alive', npc: 'npc_darrow' },
      { k: 'standing', fac: 'fac_augustus' },
    ],
    does: [
      { k: 'npc', npc: 'npc_darrow', faction: 'fac_augustus', location: 'loc_agea' },
      { k: 'relation', a: 'fac_augustus', b: 'fac_bellona', d: -15 },
    ],
    line: {
      type: 'infiltrate',
      text: 'A nobody called Darrow au Andromedus won the Institute, and House Augustus took him into its service.',
      refs: ['fac_augustus', 'npc_darrow', 'fac_sons', 'loc_agea'],
    },
  },
  {
    id: 'summit',
    title: 'A duel on Luna turns the feud into war',
    from: on('Spring', 740),
    until: on('Spring', 741),
    chance: 0.8,
    inGame: true,
    needs: [
      { k: 'standing', fac: 'fac_sovereign' },
      { k: 'standing', fac: 'fac_augustus' },
      { k: 'standing', fac: 'fac_bellona' },
    ],
    does: [
      { k: 'relation', a: 'fac_augustus', b: 'fac_bellona', d: -30 },
      { k: 'relation', a: 'fac_sovereign', b: 'fac_bellona', d: 25 },
      { k: 'relation', a: 'fac_sovereign', b: 'fac_augustus', d: -25 },
      { k: 'war', a: 'fac_augustus', b: 'fac_bellona' },
    ],
    line: {
      type: 'arbitration',
      text: 'The Sovereign called House Augustus and House Bellona to Luna to end their feud. A duel there ended in blood instead, and the throne took Bellona’s side.',
      refs: ['fac_sovereign', 'fac_augustus', 'fac_bellona', 'loc_luna'],
    },
    causes: [
      { entity: 'fac_bellona', type: 'war_declared' },
      { entity: 'fac_bellona', type: 'arbitration' },
    ],
    alike: [{ type: 'war_declared', refs: ['fac_augustus', 'fac_bellona'], since: on('Spring', 740) }],
  },
  {
    id: 'lorn',
    title: 'Lorn is drawn back in',
    from: on('Spring', 741),
    until: on('Winter', 741),
    chance: 0.65,
    inGame: true,
    needs: [
      { k: 'alive', npc: 'npc_lorn' },
      { k: 'standing', fac: 'fac_augustus' },
    ],
    does: [{ k: 'npc', npc: 'npc_lorn', faction: 'fac_augustus' }],
    line: {
      type: 'alliance',
      text: 'Lorn au Arcos had sworn to be done with the wars of the great houses. House Augustus came asking, and the old knight took up the razor again.',
      refs: ['fac_augustus', 'npc_lorn'],
    },
    causes: [
      { entity: 'fac_augustus', type: 'war_declared' },
      { entity: 'fac_augustus', type: 'battle' },
    ],
  },
  {
    id: 'rain',
    title: 'The battle for Mars: Tiberius and Karnus fall',
    from: on('Spring', 741),
    until: on('Summer', 742),
    chance: 0.95,
    inGame: true,
    after: ['summit'],
    needs: [
      { k: 'atWar', a: 'fac_augustus', b: 'fac_bellona' },
      { k: 'alive', npc: 'npc_tiberius' },
    ],
    does: [
      { k: 'reserve', fac: 'fac_augustus', d: 20 },
      { k: 'reserve', fac: 'fac_bellona', d: -20 },
      { k: 'kill', npc: 'npc_tiberius', text: 'Tiberius au Bellona was killed in the battle for Mars.' },
      { k: 'kill', npc: 'npc_karnus', text: 'Karnus au Bellona was killed in the battle for Mars.' },
    ],
    line: {
      type: 'battle',
      text: 'House Augustus sent an Iron Rain down on Mars, and broke the strength of House Bellona under it.',
      refs: ['fac_augustus', 'fac_bellona'],
    },
    causes: [{ entity: 'fac_bellona', type: 'war_declared' }],
    alike: [
      { type: 'npc_death', refs: ['npc_tiberius'] },
      { type: 'npc_death', refs: ['npc_karnus'] },
    ],
    steer: [
      { fac: 'fac_augustus', action: 'attack', target: 'fac_bellona' },
      { fac: 'fac_bellona', action: 'attack', target: 'fac_augustus' },
    ],
    steerFrom: on('Autumn', 740),
  },
  {
    id: 'triumph',
    title: 'Adrius kills Lorn and Nero, and takes the house',
    from: on('Spring', 742),
    until: on('Autumn', 742),
    // Adrius is in the player's class: the oath is sworn first (season 1), so a patron can fall here.
    afterClass: [2, 6],
    chance: 0.95,
    inGame: true,
    after: ['rain'],
    needs: [
      { k: 'leads', npc: 'npc_nero', fac: 'fac_augustus' },
      { k: 'member', npc: 'npc_adrius', fac: 'fac_augustus' },
      { k: 'holds', fac: 'fac_augustus', loc: 'loc_agea' },
    ],
    does: [
      {
        k: 'kill',
        npc: 'npc_nero',
        at: 'loc_agea',
        text: 'Adrius au Augustus killed Nero au Augustus at the Triumph in Agea, and with that the head of the house was dead.',
      },
      {
        k: 'kill',
        npc: 'npc_lorn',
        at: 'loc_agea',
        text: 'Lorn au Arcos was cut down at the Triumph in Agea.',
      },
      {
        k: 'kill',
        npc: 'npc_agrippina',
        at: 'loc_agea',
        text: 'Agrippina au Julii was killed at the Triumph in Agea.',
      },
      {
        k: 'kill',
        npc: 'npc_fitchner',
        text: 'Fitchner au Barca was unmasked as Ares, founder of the Sons, and killed for it.',
      },
    ],
    // Adrius is next in line, so the house goes to the killer by the ordinary order of succession.
    line: {
      type: 'scheme',
      text: 'Agea held a Triumph for the victory on Mars, and Adrius au Augustus had made a trap of it.',
      refs: ['fac_augustus', 'npc_adrius', 'loc_agea'],
    },
    alike: [
      { type: 'npc_death', refs: ['npc_nero'] },
      { type: 'succession', refs: ['fac_augustus', 'npc_adrius'] },
    ],
  },
  {
    id: 'ares',
    title: 'Sevro leads the Sons',
    from: on('Spring', 742),
    until: on('Winter', 742),
    // So is Sevro.
    afterClass: [2, 8],
    chance: 0.97,
    inGame: true,
    // Not `after` the Triumph: however Fitchner died, the helm is empty.
    needs: [
      { k: 'dead', npc: 'npc_fitchner' },
      { k: 'alive', npc: 'npc_sevro' },
    ],
    does: [
      {
        k: 'seat',
        npc: 'npc_sevro',
        fac: 'fac_sons',
        text: 'Sevro au Barca, child of Fitchner, put on the helm of Ares and took command of the Sons',
      },
      { k: 'npc', npc: 'npc_sevro', tags: [HELM_TAG] },
    ],
    causes: [{ entity: 'npc_fitchner', type: 'npc_death' }],
    alike: [{ type: 'succession', refs: ['fac_sons', 'npc_sevro'] }],
  },
  {
    id: 'rim',
    title: 'The Rim breaks with the throne',
    from: on('Summer', 742),
    until: on('Summer', 743),
    chance: 0.76,
    inGame: true,
    needs: [
      { k: 'standing', fac: 'fac_rim' },
      { k: 'standing', fac: 'fac_sovereign' },
    ],
    does: [
      { k: 'relation', a: 'fac_rim', b: 'fac_sovereign', d: -90 },
      {
        k: 'war',
        a: 'fac_sovereign',
        b: 'fac_rim',
        text: 'The Moon Lords declared the Rim free of the throne, and the Sovereign sent the fleet to Jupiter to take it back.',
      },
    ],
    causes: [
      { entity: 'fac_rim', type: 'house_punished' },
      { entity: 'fac_rim', type: 'scheme_exposed' },
      { entity: 'fac_sovereign', type: 'quota_raised' },
    ],
    alike: [{ type: 'war_declared', refs: ['fac_sovereign', 'fac_rim'] }],
  },
  {
    id: 'rising',
    title: 'The Reds rise',
    from: on('Spring', 743),
    until: on('Autumn', 743),
    chance: 0.8,
    needs: [{ k: 'standing', fac: 'fac_sons' }],
    does: [{ k: 'rising' }],
    causes: [
      { entity: 'fac_sons', type: 'succession' },
      { entity: 'loc_lykos', type: 'crackdown' },
      { entity: 'loc_lykos', type: 'riot' },
      { entity: 'loc_lykos', type: 'recruit' },
    ],
    // Any town the Sons have taken for themselves by then is a rising.
    alike: [{ type: 'control_change', refs: ['fac_sons'], by: 'fac_sons', since: on('Spring', 742) }],
  },
  {
    id: 'ilium',
    title: 'Roque dies at Jupiter',
    from: on('Summer', 743),
    until: on('Winter', 743),
    chance: 0.79,
    after: ['rim'],
    needs: [{ k: 'alive', npc: 'npc_roque' }],
    does: [
      {
        k: 'kill',
        npc: 'npc_roque',
        at: 'loc_rim',
        text: 'Roque au Fabii died at Jupiter, in command of the Sovereign’s fleet, when the battle against the Rim was lost.',
      },
      { k: 'reserve', fac: 'fac_sovereign', d: -15 },
    ],
    alike: [{ type: 'npc_death', refs: ['npc_roque'] }],
  },
  {
    id: 'luna',
    title: 'Octavia, Aja and Adrius die',
    from: on('Winter', 743),
    until: on('Summer', 744),
    chance: 0.9,
    after: ['rising'],
    needs: [
      { k: 'anyAlive', npcs: ['npc_octavia', 'npc_aja', 'npc_adrius'] },
      { k: 'standing', fac: 'fac_sons' },
      // The rising still stands.
      { k: 'holds', fac: 'fac_sons' },
    ],
    does: [
      {
        k: 'kill',
        npc: 'npc_octavia',
        at: 'loc_luna',
        text: 'Octavia au Lune was killed in the Citadel of Light, after more than forty years on the throne.',
      },
      {
        k: 'kill',
        npc: 'npc_aja',
        at: 'loc_luna',
        text: 'Aja au Grimmus fell in the Citadel of Light, sword in hand to the last.',
      },
      {
        k: 'kill',
        npc: 'npc_adrius',
        at: 'loc_luna',
        text: 'Adrius au Augustus was taken alive on Luna, and hanged.',
      },
    ],
    line: {
      type: 'infiltrate',
      text: 'While the rising held on Mars, a small band from it reached Luna and got inside the Citadel of Light.',
      refs: ['fac_sons', 'fac_sovereign', 'loc_luna'],
    },
    alike: [
      { type: 'npc_death', refs: ['npc_octavia'] },
      { type: 'npc_death', refs: ['npc_aja'] },
      { type: 'npc_death', refs: ['npc_adrius'] },
    ],
  },
  {
    id: 'mustang',
    title: 'Virginia is Sovereign',
    from: on('Spring', 744),
    until: on('Winter', 744),
    chance: 0.93,
    after: ['luna'],
    needs: [
      { k: 'alive', npc: 'npc_virginia' },
      { k: 'dead', npc: 'npc_octavia' },
    ],
    does: [
      {
        k: 'seat',
        npc: 'npc_virginia',
        fac: 'fac_sovereign',
        text: 'Virginia au Augustus took the throne on Luna, and was named Sovereign of the Society',
      },
      { k: 'npc', npc: 'npc_virginia', location: 'loc_luna' },
      { k: 'relation', a: 'fac_sovereign', b: 'fac_sons', d: 40 },
    ],
    causes: [{ entity: 'npc_octavia', type: 'npc_death' }],
    alike: [{ type: 'succession', refs: ['fac_sovereign', 'npc_virginia'] }],
  },
];

/** The season each character's part in the books is over; anyone not named takes their chances. */
const shields: Partial<Record<NpcId, number>> = {
  npc_eo: on('Winter', 737),
  npc_darrow: on('Winter', 744),
  npc_narol: on('Winter', 743),
  npc_dancer: on('Winter', 744),
  npc_julian: on('Autumn', 738),
  npc_cassius: on('Winter', 744),
  npc_titus: on('Spring', 739),
  npc_pax: on('Spring', 739),
  npc_sevro: on('Winter', 744),
  npc_virginia: on('Winter', 744),
  npc_adrius: on('Summer', 744),
  npc_roque: on('Winter', 743),
  npc_tactus: on('Winter', 741),
  npc_victra: on('Winter', 744),
  npc_antonia: on('Winter', 743),
  npc_agrippina: on('Autumn', 742),
  npc_nero: on('Autumn', 742),
  npc_lorn: on('Autumn', 742),
  npc_fitchner: on('Autumn', 742),
  npc_tiberius: on('Summer', 742),
  npc_karnus: on('Summer', 742),
  npc_kavax: on('Winter', 744),
  npc_octavia: on('Summer', 744),
  npc_aja: on('Summer', 744),
  npc_magnus: on('Winter', 744),
  npc_lysander: on('Winter', 744),
  npc_romulus: on('Winter', 744),
};

export const canon: CanonBook = { beats, shields };
