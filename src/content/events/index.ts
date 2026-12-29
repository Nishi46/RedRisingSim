import type { EventDef } from '../../sim/events/dsl';
import { act1Events } from './act1';
import { act2Events } from './act2';
import { act3Events } from './act3';
import { act4Events } from './act4';
import { act5Events } from './act5';
import { darrowEvents } from './darrow';
import { heirEvents } from './heir';
import { forBorn } from './playing';
import { worldEvents } from './world';

// The event registry: every EventDef the game can draw (ARCHITECTURE.md §3, §8; how to write one: docs/CONTENT_GUIDE.md).
// Act 1 cards (the spine and the ambient pool) are in act1/; act2/ holds the Act 2
// spine (the Institute); act3/ the Act 3 spine (the Court); act4/ the war after it; act5/ the years after that; Darrow's own cards are in darrow/, the heir's in heir/; world reactions are in world/. Each folder exports its list and this file joins them.
// The engine takes events separately from canonContent, and `npm run lint:content` checks this list.
export const events: readonly EventDef[] = [
  ...act1Events,
  ...act2Events,
  ...act3Events,
  ...act4Events,
  ...act5Events,
  ...darrowEvents,
  ...heirEvents,
  // Each one casts a Red of the clans as the player's neighbour.
  ...forBorn('red', worldEvents),
];
