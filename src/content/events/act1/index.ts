import type { EventDef } from '../../../sim/events/dsl';
import { forPlayer } from '../playing';
import { act1Ambient } from './ambient';
import { act1Memory } from './memory';
import { act1Spine } from './spine';

// Act 1 (docs/ACT1_STORY.md): the six spine beats, the ambient pool, and the callbacks that pay off NPC memory
// (memory.ts, ticket 7.2). The spine is the original Red's; Darrow has his own (darrow/).
export const act1Events: readonly EventDef[] = [...forPlayer(null, act1Spine), ...act1Ambient, ...act1Memory];
