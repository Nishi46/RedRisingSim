import type { EventDef } from '../../../sim/events/dsl';
import { act1Ambient } from './ambient';
import { act1Spine } from './spine';

// Act 1 (docs/ACT1_STORY.md): the six spine beats and the ambient pool.
export const act1Events: readonly EventDef[] = [...act1Spine, ...act1Ambient];
