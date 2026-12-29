import type { WorldContent } from '../sim/types';
import { canon } from './canon';
import { factions } from './factions';
import { lanes } from './lanes';
import { locations } from './locations';
import { fillers, names } from './names';
import { npcs } from './npcs';
export { darrow, heir, lykosRed } from './player';
import { relations } from './relations';

// The canon starting world, 737 PCE (WORLD_BIBLE.md). Injected into the engine via newGame({ seed, content }).
export const canonContent: WorldContent = {
  startYear: 737,
  quota: 110,
  factions,
  locations,
  relations,
  npcs,
  names,
  fillers,
  // WORLD_BIBLE.md §4: Sons cells in Lykos and Yorkton (sim tuning).
  sonsCells: { loc_lykos: 3, loc_yorkton: 4 },
  lanes,
  canon,
};
