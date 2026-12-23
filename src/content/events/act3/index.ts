import type { EventDef } from '../../../sim/events/dsl';
import { act3Spine } from './spine';

// Act 3, the Court (docs/ACT3_STORY.md): the spine's beats 1–4 with their three openings, and a placeholder end until
// beats 5–7 are written (spine.ts).
export const act3Events: readonly EventDef[] = [...act3Spine];
