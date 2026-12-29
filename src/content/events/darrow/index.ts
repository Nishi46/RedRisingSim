import type { EventDef } from '../../../sim/events/dsl';
import { forPlayer } from '../playing';
import { darrowAct1 } from './act1';
import { darrowAct4 } from './act4';
import { darrowLater } from './later';

// Cards only Darrow sees (docs/DARROW_STORY.md): his Act 1 (act1.ts, ticket D.2) and his lines in Acts 2-3 (later.ts,
// ticket D.3) and Act 4 (act4.ts, ticket A4.3). The gate is added here, so a card needn't say it itself.
export const darrowEvents: readonly EventDef[] = forPlayer('npc_darrow', [
  ...darrowAct1,
  ...darrowLater,
  ...darrowAct4,
]);
