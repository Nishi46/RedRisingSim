import type { EventDef } from '../../../sim/events/dsl';
import { sortForBorn } from '../gold';
import { forBorn } from '../playing';
import { act2Ambient } from './ambient';
import { act2Verdicts } from './gold';
import { act2Heads } from './heads';
import { act2Memory } from './memory';
import { act2Regents } from './regents';
import { act2Spine } from './spine';

// Act 2, the Institute (docs/ACT2_STORY.md): the seven spine beats and the confrontation (spine.ts), and the ambient
// pool with its suspicion cards (ambient.ts), and the callbacks that pay off NPC memory (memory.ts, ticket 7.2),
// and the cards that answer a house or the throne changing hands (heads.ts) or held for a child
// (regents.ts).
// The spine is a Red's: the heir's beats are tickets G.4-G.6. The rest is sorted card by card for the heir (gold.ts).
export const act2Events: readonly EventDef[] = [
  ...forBorn('red', act2Spine),
  ...sortForBorn([...act2Ambient, ...act2Memory, ...act2Heads, ...act2Regents], act2Verdicts),
];
