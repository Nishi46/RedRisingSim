// One season of the world (ARCHITECTURE.md §6, world-only mode). Order matters: economy sets this season's shortfall,
// society reacts to it and to the crackdowns it caused, factions decide, wars resolve, then people age and die.

import { produce } from 'immer';
import { pruneCauseIndex } from '../chronicle';
import { applyInterventions } from '../interventions';
import type { GameState, Intervention } from '../types';
import { economyTick } from './economy';
import { factionAITick } from './factionAI';
import { npcsTick } from './npcs';
import { societyTick } from './society';
import { warTick } from './war';

export const WORLD_SYSTEMS = [economyTick, societyTick, factionAITick, warTick, npcsTick] as const;

export function worldTick(state: GameState, interventions: readonly Intervention[] = []): GameState {
  return produce(state, (draft) => {
    applyInterventions(draft, interventions);
    for (const system of WORLD_SYSTEMS) system(draft);
    draft.turn += 1;
    pruneCauseIndex(draft);
  });
}
