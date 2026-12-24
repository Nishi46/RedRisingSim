import type { EventDef } from '../../sim/events/dsl';
import type { NpcId } from '../../sim/types';

/** The cards, each only for one player: someone playing this NPC, or (null) an original Red. */
export const forPlayer = (npc: NpcId | null, defs: readonly EventDef[]): readonly EventDef[] =>
  defs.map((d) => ({ ...d, conditions: [{ k: 'playing', npc }, ...(d.conditions ?? [])] }));
