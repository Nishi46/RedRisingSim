// Names for people the engine makes up: worldgen's fillers and the children born later (world/npcs.ts).

import type { Rng } from './rng';
import type { NameTable } from './types';

/** Tries this many draws for an unused name before accepting a duplicate (small tables can run out). */
const NAME_ATTEMPTS = 20;

function drawName(table: NameTable, rng: Rng, family?: string): string {
  const given = rng.pick(table.given);
  if (!table.particle) return given;
  if (family !== undefined) return `${given} ${table.particle} ${family}`;
  return table.family?.length ? `${given} ${table.particle} ${rng.pick(table.family)}` : given;
}

/** A name nobody in `used` has, if the table still has one. */
export function drawNewName(table: NameTable, rng: Rng, used: ReadonlySet<string>, family?: string): string {
  let name = drawName(table, rng, family);
  for (let attempt = 1; attempt < NAME_ATTEMPTS && used.has(name); attempt++) name = drawName(table, rng, family);
  return name;
}

/** "Nero au Augustus" → "Augustus"; undefined for people without a family name. */
export function familyOf(name: string, table: NameTable): string | undefined {
  return table.particle ? name.split(` ${table.particle} `)[1] : undefined;
}
