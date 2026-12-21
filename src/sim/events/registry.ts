// The event registry: every EventDef of the content, by id. Built once from the content's list and passed to
// startGame/advance/getPending, so the state stores only card ids and stays plain JSON.

import type { EventDef } from './dsl';

export type EventRegistry = Readonly<Record<string, EventDef>>;

/** The defs by id. Throws on a duplicate id, naming it. */
export function buildRegistry(defs: readonly EventDef[]): EventRegistry {
  const out: Record<string, EventDef> = {};
  for (const def of defs) {
    if (Object.hasOwn(out, def.id)) throw new Error(`Duplicate event id '${def.id}'`);
    out[def.id] = def;
  }
  return out;
}

/** The def with this id, or a clear error naming what asked for it. */
export function lookupEvent(events: EventRegistry, id: string, what: string): EventDef {
  const def = Object.hasOwn(events, id) ? events[id] : undefined;
  if (!def) throw new Error(`${what}: unknown event '${id}' (not in the event registry)`);
  return def;
}
