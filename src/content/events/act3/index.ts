import type { EventDef } from '../../../sim/events/dsl';
import { sortForBorn } from '../gold';
import { forBorn } from '../playing';
import { act3Ambient } from './ambient';
import { act3Books } from './books';
import { act3Verdicts } from './gold';
import { act3Heads } from './heads';
import { act3Memory } from './memory';
import { act3Regents } from './regents';
import { act3Spine } from './spine';

// Act 3, the Court (docs/ACT3_STORY.md): the spine's seven beats from the Oath (three openings) to the Strike, with
// the Act 3 confrontation (spine.ts), the ambient pool (ambient.ts), and the callbacks that pay off NPC memory
// (memory.ts, ticket 7.2), and the cards that answer a house or the throne changing hands (heads.ts) or held for a child
// (regents.ts), and what a game that follows the books adds (books.ts).
// The spine is a Red's: the heir's beats are tickets G.4-G.6. The rest is sorted card by card for the heir (gold.ts).
export const act3Events: readonly EventDef[] = [
  ...forBorn('red', act3Spine),
  ...sortForBorn([...act3Ambient, ...act3Memory, ...act3Heads, ...act3Regents, ...act3Books], act3Verdicts),
];
