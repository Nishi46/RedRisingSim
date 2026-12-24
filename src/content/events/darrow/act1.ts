import type { EventDef } from '../../../sim/events/dsl';
import { darrowAct1Ambient } from './act1Ambient';
import { darrowAct1Spine } from './act1Spine';

// Darrow's Act 1 (docs/DARROW_STORY.md, ticket D.2): his own six beats and his own ambient cards. The shared ambient,
// memory and world cards play beside them, cast with his family. index.ts adds the "playing Darrow" gate.
export const darrowAct1: readonly EventDef[] = [...darrowAct1Spine, ...darrowAct1Ambient];
