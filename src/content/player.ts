import type { PlayerDef } from '../sim/types';

// The default player: an original young Red of Lykos, named per seed. Darrow stays a character the world runs; playing
// as him is a planned later option. Stats are sim tuning: strong from the mines, unschooled, untried among the high
// Colors.
// They belong to Clan Omicron, two tunnels from Darrow's Lambda (docs/ACT1_STORY.md).
export const lykosRed: PlayerDef = {
  location: 'loc_lykos',
  stats: { might: 5, cunning: 4, bearing: 2, lore: 3 },
  health: 80,
  morale: 60,
  // The player's own people at Lykos (src/content/npcs.ts, tagged 'player-family' and 'omicron').
  opinions: { npc_sorcha: 70, npc_tadhg: 60, npc_brigid: 55, npc_faolan: 20 },
};
