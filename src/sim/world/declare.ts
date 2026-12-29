// Opening a war (ARCHITECTURE.md §7.4): the declaration in the chronicle, and the conflict that the war system fights
// with it as its origin. Shared by the houses' own choices (factionAI.ts) and canon mode (canonTick.ts).

import { emit } from '../chronicle';
import type { ConflictId, EntityId, EventId, FacId, GameState, LocId } from '../types';

export interface WarInput {
  id: ConflictId;
  attacker: FacId;
  defender: FacId;
  target: LocId;
  text: string;
  causes: (EventId | null | undefined)[];
  /** Others with a part in it, e.g. the ally whose war it joins. */
  others?: EntityId[];
  tags?: string[];
}

export function openWar(draft: GameState, war: WarInput): EventId {
  const { id, attacker, defender, target, text, causes, others = [], tags = [] } = war;
  const origin = emit(draft, {
    type: 'war_declared',
    text,
    refs: [attacker, defender, target, ...others],
    causes,
    tags,
  });
  draft.world.conflicts.push({
    id,
    kind: 'war',
    attacker,
    defender,
    target,
    startedTurn: draft.turn,
    defenderLossStreak: 0,
    origin,
  });
  return origin;
}
