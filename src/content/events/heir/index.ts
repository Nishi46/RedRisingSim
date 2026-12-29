import { HEIR_NPC } from '../../../sim/constants';
import type { EventDef } from '../../../sim/events/dsl';
import { forPlayer } from '../playing';
import { heirAct1Ambient } from './act1Ambient';
import { heirAct1Memory } from './act1Memory';
import { heirAct1Spine } from './act1Spine';
import { heirAct1World } from './act1World';
import { heirAct2 } from './act2';
import { heirAct3 } from './act3';
import { heirAct4 } from './act4';
import { heirAct5 } from './act5';
import { heirDarrow } from './darrow';
import { heirMourning } from './mourning';

// Cards only the heir sees (docs/GOLD_STORY.md): Act 1, "The Ledger", their own beats for Acts 2-4, the years after, and Darrow in their class. The gate is added here, so a card
// needn't say it itself.
export const heirEvents: readonly EventDef[] = forPlayer(HEIR_NPC, [
  ...heirAct1Spine,
  ...heirAct1Ambient,
  ...heirAct1Memory,
  ...heirAct1World,
  ...heirAct2,
  ...heirAct3,
  ...heirAct4,
  ...heirAct5,
  ...heirDarrow,
  ...heirMourning,
]);
