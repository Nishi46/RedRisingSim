import type { EventDef } from '../../../sim/events/dsl';
import { heirAct3Ambient } from './act3Ambient';
import { heirAct3Spine } from './act3Spine';
import { heirAct3Strike } from './act3Strike';

/** The heir's Act 3, the Court (docs/GOLD_STORY.md). Beats in act3Spine.ts, the Strike in act3Strike.ts, the rest in act3Ambient.ts. */
export const heirAct3: readonly EventDef[] = [...heirAct3Spine, ...heirAct3Strike, ...heirAct3Ambient];
