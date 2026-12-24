import type { Lane } from '../sim/types';

// The lanes between places (Phase 6): sim tuning, not canon. Mars's towns are joined by surface roads and rail, Agea
// lifts to Phobos (the shipping hub), and the deep lanes run from Phobos to Luna, Earth and the Rim.
export const lanes: Lane[] = [
  { a: 'loc_lykos', b: 'loc_yorkton', kind: 'surface' },
  { a: 'loc_yorkton', b: 'loc_agea', kind: 'surface' },
  { a: 'loc_agea', b: 'loc_olympia', kind: 'surface' },
  { a: 'loc_olympia', b: 'loc_institute', kind: 'surface' },
  { a: 'loc_agea', b: 'loc_phobos', kind: 'orbit' },
  { a: 'loc_phobos', b: 'loc_luna', kind: 'deep' },
  { a: 'loc_luna', b: 'loc_earth', kind: 'deep' },
  { a: 'loc_phobos', b: 'loc_rim', kind: 'deep' },
  // The grown map (Phase 6): Bellona's mine at Cydonia, Telemanus's Elysium and Julii's Hellas, all reaching orbit
  // only through Agea's lift, so whoever holds Agea can close a rival's He-3 road.
  { a: 'loc_cydonia', b: 'loc_olympia', kind: 'surface' },
  { a: 'loc_elysium', b: 'loc_yorkton', kind: 'surface' },
  { a: 'loc_agea', b: 'loc_elysium', kind: 'surface' },
  { a: 'loc_hellas', b: 'loc_olympia', kind: 'surface' },
  { a: 'loc_agea', b: 'loc_hellas', kind: 'surface' },
];
