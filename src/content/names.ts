import type { Color, FillerSpec, NameTable } from '../sim/types';

// Original names in each Color's canon style (WORLD_BIBLE.md §3). Particles (au, ag, cu, xe) are added by
// worldgen in ticket 1.3; Reds, Grays and other Colors without a known particle get a given name only.
export const names: Partial<Record<Color, NameTable>> = {
  red: {
    given: [
      'Tam', 'Bran', 'Orla', 'Cael', 'Fenn', 'Mairin', 'Sefa', 'Doran', 'Ewan', 'Bram',
      'Talla', 'Keane', 'Rua', 'Niall', 'Aed', 'Mave', 'Corran', 'Lir', 'Dara', 'Sile',
    ],
  },
  gray: {
    given: ['Vorn', 'Kale', 'Brusk', 'Tolan', 'Hask', 'Merrit', 'Drave', 'Corl', 'Sten', 'Ivo'],
  },
  copper: {
    given: ['Albin', 'Cassor', 'Oswin', 'Pellam', 'Quill', 'Rufin', 'Tobiah', 'Delm'],
    family: ['Varro', 'Pell', 'Noddin', 'Quarle', 'Hesk', 'Brannick'],
  },
  gold: {
    given: [
      'Lucius', 'Marcia', 'Gaius', 'Livia', 'Quintus', 'Aurelia', 'Septimus', 'Drusilla',
      'Felix', 'Cornelia', 'Decimus', 'Valeria', 'Tullius', 'Flavia', 'Servius', 'Junia',
    ],
    family: ['Cornelii', 'Aemilii', 'Flavii', 'Sempronii', 'Licinii', 'Caecilii', 'Domitii', 'Junii'],
  },
};

// Groups of generated NPCs; worldgen (ticket 1.3) turns these into Npc records with the seeded RNG.
export const fillers: FillerSpec[] = [
  { id: 'lykos-clansfolk', color: 'red', count: 20, location: 'loc_lykos', faction: null, ageRange: [14, 50], tags: ['clan'] },
  { id: 'lykos-sons-cell', color: 'red', count: 3, location: 'loc_lykos', faction: 'fac_sons', ageRange: [18, 45], tags: ['sons-cell', 'secret-member'] },
  { id: 'yorkton-sons-cell', color: 'red', count: 4, location: 'loc_yorkton', faction: 'fac_sons', ageRange: [18, 45], tags: ['sons-cell'] },
  { id: 'lykos-grays', color: 'gray', count: 3, location: 'loc_lykos', faction: 'fac_augustus', ageRange: [22, 50], tags: ['garrison'] },
  { id: 'agea-grays', color: 'gray', count: 3, location: 'loc_agea', faction: 'fac_augustus', ageRange: [22, 50], tags: ['garrison'] },
  { id: 'yorkton-grays', color: 'gray', count: 2, location: 'loc_yorkton', faction: 'fac_augustus', ageRange: [22, 50], tags: ['garrison'] },
  { id: 'olympia-grays', color: 'gray', count: 2, location: 'loc_olympia', faction: 'fac_bellona', ageRange: [22, 50], tags: ['garrison'] },
  { id: 'lykos-coppers', color: 'copper', count: 2, location: 'loc_lykos', faction: 'fac_augustus', ageRange: [30, 60], tags: ['administrator'] },
  { id: 'agea-coppers', color: 'copper', count: 2, location: 'loc_agea', faction: 'fac_augustus', ageRange: [30, 60], tags: ['administrator'] },
  { id: '542nd-class', color: 'gold', count: 12, location: 'loc_agea', faction: null, ageRange: [15, 17], tags: ['542nd-class'] },
];
