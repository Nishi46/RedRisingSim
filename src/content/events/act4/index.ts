import type { EventDef } from '../../../sim/events/dsl';
import { act4Ambient } from './ambient';
import { act4Finale } from './finale';
import { act4Opening } from './opening';

// Act 4, the Rising (docs/ACT4_STORY.md): the war after the Strike, played from either side. The spine's beats 1-4
// (opening.ts) and 5-7 with the endings (finale.ts), and the ambient pool (ambient.ts).
export const act4Events: readonly EventDef[] = [...act4Opening, ...act4Finale, ...act4Ambient];
