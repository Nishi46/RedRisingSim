import type { PlayerDef } from '../sim/types';

// The default player: an original young Red of Lykos, named per seed. Darrow stays a character the world runs. Stats are sim tuning: strong from the mines, unschooled, untried among the high
// Colors.
// They belong to Clan Omicron, two tunnels from Darrow's Lambda (docs/ACT1_STORY.md).
export const lykosRed: PlayerDef = {
  location: 'loc_lykos',
  stats: { might: 5, cunning: 4, bearing: 2, lore: 3 },
  health: 80,
  morale: 60,
  // The player's own people at Lykos (src/content/npcs.ts, tagged 'omicron').
  opinions: { npc_sorcha: 70, npc_tadhg: 60, npc_brigid: 55, npc_faolan: 20 },
  kin: {
    npc_sorcha: ['player-family', 'parent'],
    npc_tadhg: ['player-family', 'sibling'],
    npc_brigid: ['player-family', 'beloved'],
    npc_faolan: ['elder'],
  },
};

// Darrow himself (docs/DARROW_STORY.md): a gifted Helldiver of Clan Lambda, unschooled, six months married to Eo. The
// 'sibling' role is a brother in the shared cards, so Leanna is a 'sister' instead.
export const darrow: PlayerDef = {
  npc: 'npc_darrow',
  location: 'loc_lykos',
  stats: { might: 6, cunning: 4, bearing: 2, lore: 2 },
  health: 85,
  morale: 65,
  opinions: {
    npc_eo: 85,
    npc_deanna: 70,
    npc_kieran: 65,
    npc_leanna: 60,
    npc_loran: 60,
    npc_dio: 55,
    npc_narol: 45,
  },
  kin: {
    npc_eo: ['player-family', 'beloved', 'wife'],
    npc_deanna: ['player-family', 'parent'],
    npc_kieran: ['player-family', 'sibling'],
    npc_leanna: ['player-family', 'sister'],
    npc_loran: ['player-family', 'cousin'],
    npc_narol: ['player-family', 'elder', 'uncle'],
  },
};

/** The filler Golds use up their own Color's names, so the house has some nobody else in the world is called. */
const HOUSE_GIVEN = [
  'Horatia',
  'Cyprian',
  'Lavinia',
  'Tarquin',
  'Sabina',
  'Crispin',
  'Claudia',
  'Evander',
  'Rufina',
  'Lucan',
  'Balbina',
  'Leander',
] as const;

// The heir (docs/GOLD_STORY.md): a true-born Gold of a small, indebted house sworn to Augustus, which keeps the quota
// books of Lykos. The house exists only in this player's game. They belong to no faction, so none of them is ever in
// line for a great house's seat. Schooled for the Institute, soft from the citadel.
export const heir: PlayerDef = {
  npc: 'npc_heir',
  born: 'gold',
  location: 'loc_agea',
  stats: { might: 4, cunning: 4, bearing: 6, lore: 5 },
  health: 85,
  morale: 65,
  reputation: { fac_augustus: 10 },
  opinions: { npc_heir_parent: 60, npc_heir_sibling: 65, npc_heir_nurse: 75 },
  household: {
    names: ['Valerii', 'Fulvii', 'Sergii', 'Manlii', 'Porcii', 'Calpurnii'],
    people: [
      {
        id: 'npc_heir',
        blood: true,
        given: HOUSE_GIVEN,
        color: 'gold',
        age: 16,
        faction: null,
        location: 'loc_agea',
        traits: ['curious'],
        loyalty: 60,
        ambition: 40,
        tags: ['heir-house'],
      },
      {
        id: 'npc_heir_parent',
        blood: true,
        given: HOUSE_GIVEN,
        color: 'gold',
        age: 47,
        faction: null,
        location: 'loc_agea',
        traits: ['proud', 'loyal'],
        loyalty: 85,
        ambition: 55,
        tags: ['player-family', 'parent', 'heir-house'],
      },
      {
        id: 'npc_heir_sibling',
        blood: true,
        given: HOUSE_GIVEN,
        color: 'gold',
        age: 15,
        faction: null,
        location: 'loc_agea',
        traits: ['ambitious', 'loyal'],
        loyalty: 80,
        ambition: 65,
        tags: ['player-family', 'younger-sibling', 'heir-house'],
      },
      {
        id: 'npc_heir_nurse',
        blood: false,
        given: ['Tilda', 'Marrow', 'Hesper', 'Odalys', 'Wren'],
        color: 'brown',
        age: 52,
        faction: null,
        location: 'loc_agea',
        traits: ['patient', 'kind'],
        loyalty: 30,
        ambition: 10,
        tags: ['player-family', 'nurse', 'secret-member'],
      },
    ],
  },
};
