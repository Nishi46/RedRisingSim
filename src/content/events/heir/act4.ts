import type { EventDef } from '../../../sim/events/dsl';
import { heirAct4Ambient } from './act4Ambient';
import { heirAct4Endings } from './act4Endings';
import { heirAct4Finale } from './act4Finale';
import { heirAct4Opening } from './act4Opening';

// The heir's cards for Act 4, the War (docs/GOLD_STORY.md, ticket G.6).
export const heirAct4: readonly EventDef[] = [
  ...heirAct4Opening,
  ...heirAct4Finale,
  ...heirAct4Endings,
  ...heirAct4Ambient,
];
