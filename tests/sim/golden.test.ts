// Golden snapshot (ARCHITECTURE.md §12): the full chronicle of seed 42 over 200 seasons. Any change to the engine's
// behaviour shows up here as a text diff. If the change is deliberate, update it in the same PR with
//   npx vitest run tests/sim/golden.test.ts -u
// and read the diff; an unexplained change is a bug.

import { expect, it } from 'vitest';
import { canonContent } from '../../src/content';
import { newGame, runWorld, seasonLabel } from '../../src/sim';

it('seed 42 × 200 seasons tells the same story', async () => {
  const end = runWorld(newGame({ seed: 42, content: canonContent }), 200);
  const lines = end.chronicle.map((e) => `${e.id}  ${seasonLabel(e.turn, end.startYear).padEnd(11)} ${e.text}`);
  await expect(`${lines.join('\n')}\n`).toMatchFileSnapshot('__snapshots__/golden-seed42-200.txt');
});
