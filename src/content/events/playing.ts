import type { EventDef } from '../../sim/events/dsl';
import type { NpcId } from '../../sim/types';

/** The cards, each only for one player: someone playing this NPC, or (null) an original Red. */
export const forPlayer = (npc: NpcId | null, defs: readonly EventDef[]): readonly EventDef[] =>
  defs.map((d) => ({ ...d, conditions: [{ k: 'playing', npc }, ...(d.conditions ?? [])] }));

/** The cards, each only for a player born this Color: 'red' is the original Red and Darrow, 'gold' the heir. */
export const forBorn = (color: 'red' | 'gold', defs: readonly EventDef[]): readonly EventDef[] =>
  defs.map((d) => ({ ...d, conditions: [{ k: 'born', color }, ...(d.conditions ?? [])] }));
