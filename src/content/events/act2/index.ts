import type { EventDef } from '../../../sim/events/dsl';
import { act2Ambient } from './ambient';
import { act2Spine } from './spine';

// Act 2, the Institute (docs/ACT2_STORY.md): the seven spine beats and the confrontation (spine.ts), and the ambient
// pool with its suspicion cards (ambient.ts).
export const act2Events: readonly EventDef[] = [...act2Spine, ...act2Ambient];
