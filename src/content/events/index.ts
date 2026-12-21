import type { EventDef } from '../../sim/events/dsl';
import { act1Events } from './act1';
import { act2Events } from './act2';
import { worldEvents } from './world';

// The event registry: every EventDef the game can draw (ARCHITECTURE.md §3, §8; how to write one: docs/CONTENT_GUIDE.md).
// Act 1 cards (the spine and the ambient pool) are in act1/; act2/ holds a placeholder that ends the game after the
// Carving until Act 2 is written; world reactions are in world/. Each folder exports its list and this file joins them.
// The engine takes events separately from canonContent, and `npm run lint:content` checks this list.
export const events: readonly EventDef[] = [...act1Events, ...act2Events, ...worldEvents];
