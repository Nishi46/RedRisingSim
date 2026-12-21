import type { EventDef } from '../../sim/events/dsl';

// The event registry: every EventDef the game can draw (ARCHITECTURE.md §3, §8; how to write one: docs/CONTENT_GUIDE.md).
// Act 1 events arrive in ticket 3.5 (the spine) and 3.6 (ambient), in act1/; world reactions arrive in 3.6, in world/.
// Each folder exports its list and this file joins them. The engine takes events separately from canonContent, and
// `npm run lint:content` checks this list.
export const events: readonly EventDef[] = [];
