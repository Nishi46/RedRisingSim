import type { RelationDef } from '../sim/types';

// WORLD_BIBLE.md §6: one entry per unordered pair, symmetric, -100..100. Tuning values derived from canon tensions.
export const relations: RelationDef[] = [
  { a: 'fac_sovereign', b: 'fac_augustus', value: -15 },
  { a: 'fac_sovereign', b: 'fac_bellona', value: 20 },
  { a: 'fac_sovereign', b: 'fac_telemanus', value: 0 },
  { a: 'fac_sovereign', b: 'fac_julii', value: 15 },
  { a: 'fac_sovereign', b: 'fac_rim', value: 10 },
  { a: 'fac_sovereign', b: 'fac_sons', value: -100 },

  { a: 'fac_augustus', b: 'fac_bellona', value: -80 },
  { a: 'fac_augustus', b: 'fac_telemanus', value: 80 },
  { a: 'fac_augustus', b: 'fac_julii', value: 10 },
  { a: 'fac_augustus', b: 'fac_rim', value: 0 },
  { a: 'fac_augustus', b: 'fac_sons', value: -90 },

  { a: 'fac_bellona', b: 'fac_telemanus', value: -40 },
  { a: 'fac_bellona', b: 'fac_julii', value: 0 },
  { a: 'fac_bellona', b: 'fac_rim', value: 5 },
  { a: 'fac_bellona', b: 'fac_sons', value: -90 },

  { a: 'fac_telemanus', b: 'fac_julii', value: 10 },
  { a: 'fac_telemanus', b: 'fac_rim', value: 10 },
  { a: 'fac_telemanus', b: 'fac_sons', value: -70 },

  { a: 'fac_julii', b: 'fac_rim', value: 0 },
  { a: 'fac_julii', b: 'fac_sons', value: -60 },

  { a: 'fac_rim', b: 'fac_sons', value: -50 },
];
