import type { PlayerDef } from '../sim/types';

// The default player: an original young Red of Lykos, named per seed. Darrow stays a character the world runs; playing
// as him is a planned later option. Stats are sim tuning: strong from the mines, unschooled, untried among the high
// Colors.
export const lykosRed: PlayerDef = {
  location: 'loc_lykos',
  stats: { might: 5, cunning: 4, bearing: 2, lore: 3 },
  health: 80,
  morale: 60,
};
