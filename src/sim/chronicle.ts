// The chronicle and the cause index (ARCHITECTURE.md §7.6). Every system records notable changes through emit(), and
// names what caused them with findCause(), so any event can be traced back through its chain of causes.

import { CAUSE_WINDOW } from './constants';
import type { CauseIndex, Delta, EntityId, EventId, GameState, WorldEvent, WorldEventType } from './types';

export interface EmitInput {
  type: WorldEventType;
  text: string;
  /** Every entity involved. The event also becomes the latest `type` event for each of them in the cause index. */
  refs: EntityId[];
  /** Earlier events that led to this one. null/undefined entries (from a findCause miss) are dropped. */
  causes?: (EventId | null | undefined)[];
  deltas?: Delta[];
  tags?: string[];
  scope?: WorldEvent['scope'];
}

/** Records an event on the draft state and returns its id. */
export function emit(draft: GameState, input: EmitInput): EventId {
  const id: EventId = `we_${String(draft.nextEventSeq).padStart(5, '0')}`;
  draft.nextEventSeq += 1;
  const causes = [...new Set(input.causes?.filter((c): c is EventId => c != null))];
  draft.chronicle.push({
    id,
    turn: draft.turn,
    type: input.type,
    scope: input.scope ?? 'world',
    text: input.text,
    refs: [...new Set(input.refs)],
    causes,
    deltas: input.deltas ?? [],
    tags: input.tags ?? [],
  });
  for (const ref of new Set(input.refs)) {
    const byType = (draft.causeIndex[ref] ??= {});
    byType[input.type] = { id, turn: draft.turn };
  }
  return id;
}

/** The latest event of `type` involving `entity` within the last CAUSE_WINDOW seasons (this season included), or null. */
export function findCause(
  state: Pick<GameState, 'causeIndex' | 'turn'>,
  entity: EntityId,
  type: WorldEventType,
  window = CAUSE_WINDOW,
): EventId | null {
  const hit = state.causeIndex[entity]?.[type];
  return hit && state.turn - hit.turn <= window ? hit.id : null;
}

/** findCause for several types at once; misses are dropped. */
export function findCauses(
  state: Pick<GameState, 'causeIndex' | 'turn'>,
  entity: EntityId,
  types: WorldEventType[],
  window = CAUSE_WINDOW,
): EventId[] {
  return types.map((t) => findCause(state, entity, t, window)).filter((id): id is EventId => id !== null);
}

/** Drops cause-index entries older than the window, so the index stays small. Called once per tick. */
export function pruneCauseIndex(draft: GameState, window = CAUSE_WINDOW): void {
  const kept: CauseIndex = {};
  for (const entity of Object.keys(draft.causeIndex).sort() as EntityId[]) {
    const fresh = Object.entries(draft.causeIndex[entity] ?? {}).filter(([, hit]) => draft.turn - hit.turn <= window);
    if (fresh.length > 0) kept[entity] = Object.fromEntries(fresh);
  }
  draft.causeIndex = kept;
}

/** Walks causes recursively into a tree, for `simulate --why` and the viewer's causality trace. */
export interface CauseTree {
  event: WorldEvent;
  causes: CauseTree[];
}

export function causeTree(state: Pick<GameState, 'chronicle'>, id: EventId, maxDepth = 12): CauseTree | null {
  const byId = new Map(state.chronicle.map((e) => [e.id, e]));
  const build = (eventId: EventId, depth: number, seen: Set<EventId>): CauseTree | null => {
    const event = byId.get(eventId);
    if (!event) return null;
    if (depth >= maxDepth || seen.has(eventId)) return { event, causes: [] };
    const next = new Set(seen).add(eventId);
    return {
      event,
      causes: event.causes.map((c) => build(c, depth + 1, next)).filter((t): t is CauseTree => t !== null),
    };
  };
  return build(id, 0, new Set());
}
