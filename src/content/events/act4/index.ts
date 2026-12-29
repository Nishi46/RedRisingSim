import type { EventDef } from '../../../sim/events/dsl';
import { sortForBorn } from '../gold';
import { forBorn } from '../playing';
import { act4Ambient } from './ambient';
import { act4Finale } from './finale';
import { act4Verdicts } from './gold';
import { act4Opening } from './opening';

// Act 4, the Rising (docs/ACT4_STORY.md): the war after the Strike, played from either side. The spine's beats 1-4
// (opening.ts) and 5-7 with the endings (finale.ts), and the ambient pool (ambient.ts).
// The spine is a Red's: the heir's beats are tickets G.4-G.6. The rest is sorted card by card for the heir (gold.ts).
export const act4Events: readonly EventDef[] = [
  ...forBorn('red', [...act4Opening, ...act4Finale]),
  ...sortForBorn(act4Ambient, act4Verdicts),
];
