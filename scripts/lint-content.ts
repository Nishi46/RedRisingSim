// Static checks on every event card (ARCHITECTURE.md §8, docs/CONTENT_GUIDE.md), against the canon world's locations,
// factions and NPC tags. Prints warnings, then errors, and exits 1 if there is any error.
//   npm run lint:content

import { canonContent, darrow, heir, lykosRed } from '../src/content';
import { events } from '../src/content/events';
import { lintEvents, lintWorldOf, newGame } from '../src/sim';

const world = lintWorldOf(
  newGame({ seed: 42, content: canonContent, player: lykosRed }),
  newGame({ seed: 42, content: canonContent, player: darrow, canon: true }),
  newGame({ seed: 42, content: canonContent, player: heir }),
);
const { errors, warnings } = lintEvents(events, world);

if (warnings.length > 0) {
  console.log(`Warnings (${String(warnings.length)}):`);
  for (const w of warnings) console.log(`  ${w}`);
}
if (errors.length > 0) {
  console.error(`Errors (${String(errors.length)}):`);
  for (const e of errors) console.error(`  ${e}`);
}
console.log(
  `${String(events.length)} events checked: ${String(errors.length)} errors, ${String(warnings.length)} warnings.`,
);
if (errors.length > 0) process.exit(1);
