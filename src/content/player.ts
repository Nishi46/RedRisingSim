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
