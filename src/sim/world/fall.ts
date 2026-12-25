// A house falls (ARCHITECTURE.md §7.4–7.5). Shared by the NPC system (no heir) and war (landless and broken), so a
// fallen house never keeps land or fights on: its holdings escheat to the throne and its conflicts end.

import { emit } from '../chronicle';
import type { EntityId, EventId, FacId, GameState } from '../types';
import { controlledLocations, getFaction, livingFactions } from './helpers';

export interface FallInput {
  text: string;
  causes: (EventId | null)[];
  /** Others named in the fall besides the house, e.g. the lord who died without an heir. */
  refs?: EntityId[];
  tags?: string[];
}

export function fallHouse(draft: GameState, factionId: FacId, input: FallInput): EventId {
  const world = draft.world;
  const faction = getFaction(world, factionId);
  faction.alive = false;
  delete faction.dispute;
  delete faction.regency;
  const fallId = emit(draft, {
    type: 'house_fall',
    text: input.text,
    refs: [factionId, ...(input.refs ?? [])],
    causes: input.causes,
    deltas: [{ entity: factionId, field: 'alive', from: 1, to: 0 }],
    tags: input.tags ?? [],
  });

  const throne = livingFactions(world).find((f) => f.kind === 'throne');
  if (throne) {
    for (const loc of controlledLocations(world, factionId)) {
      loc.controller = throne.id;
      emit(draft, {
        type: 'control_change',
        text: `${loc.name} passed to ${throne.name} on the fall of ${faction.name}.`,
        refs: [throne.id, factionId, loc.id],
        causes: [fallId],
        tags: ['escheat'],
      });
    }
  }

  world.conflicts = world.conflicts.filter((c) => c.attacker !== factionId && c.defender !== factionId);
  return fallId;
}
