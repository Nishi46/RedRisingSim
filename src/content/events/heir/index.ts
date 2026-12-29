import { HEIR_NPC } from '../../../sim/constants';
import type { EventDef } from '../../../sim/events/dsl';
import { forPlayer } from '../playing';
import { heirAct1Ambient } from './act1Ambient';
import { heirAct1Memory } from './act1Memory';
import { heirAct1Spine } from './act1Spine';
import { heirAct1World } from './act1World';

// Cards only the heir sees (docs/GOLD_STORY.md): Act 1, "The Ledger" (ticket G.3). The gate is added here, so a card
// needn't say it itself.
export const heirEvents: readonly EventDef[] = forPlayer(HEIR_NPC, [
  ...heirAct1Spine,
  ...heirAct1Ambient,
  ...heirAct1Memory,
  ...heirAct1World,
]);
