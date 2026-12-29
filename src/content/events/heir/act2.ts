import type { EventDef } from '../../../sim/events/dsl';
import { heirAct2Ambient } from './act2Ambient';
import { heirAct2Memory } from './act2Memory';
import { heirAct2Spine } from './act2Spine';
import { heirAct2World } from './act2World';

// The heir's cards for Act 2, the Institute (docs/GOLD_STORY.md, ticket G.4): the beats and the confrontation
// (act2Spine.ts), their own smaller cards (act2Ambient.ts), callbacks to Act 1 (act2Memory.ts) and answers to the world
// (act2World.ts). The shared cards of Act 2 come beside them.
export const heirAct2: readonly EventDef[] = [
  ...heirAct2Spine,
  ...heirAct2Ambient,
  ...heirAct2Memory,
  ...heirAct2World,
];
