import type { Color, LocationDef } from '../sim/types';

// Population share by Color for places the bible abstracts as "all Colors" (WORLD_BIBLE.md §3, a sim estimate).
const COLOR_SHARE: Record<Color, number> = {
  gold: 0.005,
  silver: 0.01,
  white: 0.005,
  copper: 0.03,
  blue: 0.02,
  yellow: 0.02,
  green: 0.03,
  violet: 0.02,
  orange: 0.05,
  gray: 0.08,
  brown: 0.18,
  pink: 0.03,
  obsidian: 0.02,
  red: 0.5,
};

function spreadByColor(totalThousands: number): Partial<Record<Color, number>> {
  const population: Partial<Record<Color, number>> = {};
  for (const [color, share] of Object.entries(COLOR_SHARE) as [Color, number][]) {
    population[color] = Math.round(totalThousands * share);
  }
  return population;
}

// WORLD_BIBLE.md §5. Population is in thousands; every number is a tuning value.
export const locations: LocationDef[] = [
  {
    id: 'loc_lykos',
    name: 'Lykos',
    controller: 'fac_augustus',
    population: { red: 900, gray: 5, copper: 2 },
    unrest: 40,
    oppression: 60,
    resentment: 55,
    he3Output: 120,
    garrison: 15,
  },
  {
    id: 'loc_yorkton',
    name: 'Yorkton',
    controller: 'fac_augustus',
    population: { brown: 120, red: 40, orange: 40, gray: 20, pink: 10, violet: 5, gold: 1 },
    unrest: 30,
    oppression: 40,
    resentment: 30,
    he3Output: 0,
    garrison: 15,
  },
  {
    id: 'loc_agea',
    name: 'Agea',
    controller: 'fac_augustus',
    population: { brown: 300, gray: 60, copper: 40, silver: 15, yellow: 15, gold: 5 },
    unrest: 15,
    oppression: 45,
    resentment: 20,
    he3Output: 0,
    garrison: 35,
  },
  {
    id: 'loc_olympia',
    name: 'Olympia',
    controller: 'fac_bellona',
    population: { brown: 150, gray: 30, copper: 15, silver: 5, yellow: 5, gold: 3 },
    unrest: 10,
    oppression: 45,
    resentment: 15,
    he3Output: 0,
    garrison: 30,
  },
  {
    id: 'loc_institute',
    name: 'The Institute',
    controller: 'fac_sovereign',
    population: { gold: 0.4, gray: 1, obsidian: 0.2 },
    unrest: 5,
    oppression: 30,
    resentment: 5,
    he3Output: 0,
    garrison: 10,
  },
  {
    id: 'loc_phobos',
    name: 'Phobos',
    controller: 'fac_sovereign',
    population: { orange: 60, blue: 30, brown: 40, gray: 15, silver: 5 },
    unrest: 25,
    oppression: 35,
    resentment: 20,
    he3Output: 0,
    garrison: 10,
  },
  {
    id: 'loc_luna',
    name: 'Luna / Hyperion',
    controller: 'fac_sovereign',
    population: { brown: 1500, gray: 200, copper: 150, silver: 80, white: 30, gold: 25 },
    unrest: 15,
    oppression: 50,
    resentment: 20,
    he3Output: 0,
    garrison: 50,
  },
  {
    id: 'loc_earth',
    name: 'Earth',
    controller: 'fac_sovereign',
    population: spreadByColor(9000),
    unrest: 25,
    oppression: 40,
    resentment: 30,
    he3Output: 0,
    garrison: 40,
  },
  {
    id: 'loc_rim',
    name: 'The Rim',
    controller: 'fac_rim',
    population: spreadByColor(2000),
    unrest: 15,
    oppression: 35,
    resentment: 15,
    he3Output: 0,
    garrison: 45,
  },
];
