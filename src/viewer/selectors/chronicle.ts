// Chronicle selectors (ticket 2.5): the filterable event feed and the causality trace behind any event.

import type { EventId, GameState, WorldEvent, WorldEventType } from '../../sim';

/** Short labels for event types, used in cause summaries and filter chips. */
export const EVENT_TYPE_LABELS: Record<WorldEventType, string> = {
  quota_shortfall: 'Shortfall',
  quota_raised: 'Quota raised',
  quota_lowered: 'Quota lowered',
  crackdown: 'Crackdown',
  riot: 'Riot',
  revolt: 'Revolt',
  invest: 'Investment',
  alliance: 'Alliance',
  scheme: 'Scheme',
  scheme_exposed: 'Scheme exposed',
  petition: 'Petition',
  arbitration: 'Arbitration',
  house_punished: 'Punishment',
  knights_sent: 'Knights',
  recruit: 'Recruitment',
  sabotage: 'Sabotage',
  infiltrate: 'Infiltration',
  lie_revealed: 'Lie revealed',
  war_declared: 'War',
  battle: 'Battle',
  control_change: 'Land changes hands',
  peace: 'Peace',
  house_fall: 'House fall',
  campaign_advance: 'Campaign advances',
  route_cut: 'Route cut',
  route_restored: 'Route restored',
  npc_death: 'Death',
  birth: 'Birth',
  succession: 'Succession',
  succession_disputed: 'Disputed succession',
  dispute_ended: 'Dispute ended',
  regency: 'Regency',
  regency_ended: 'Regency ended',
  intervention: 'Intervention',
  story: 'Story',
  suspicion: 'Suspicion',
};

export const eventTypeLabel = (type: WorldEventType): string => EVENT_TYPE_LABELS[type];

const indexById = (state: GameState): Map<EventId, WorldEvent> => new Map(state.chronicle.map((e) => [e.id, e]));

// ---- filterChronicle ----

export interface ChronicleFilter {
  /** Only events whose refs include this id. */
  entity?: string;
  /** Only these types (empty = all). */
  types?: readonly WorldEventType[];
  /** Only events carrying at least one of these tags (empty = all). */
  tags?: readonly string[];
  /** Case-insensitive substring of the event text (blank = all). */
  text?: string;
  /** Inclusive turn range. */
  fromTurn?: number;
  toTurn?: number;
}

/** The chronicle filtered, newest first. All conditions must hold. */
export function filterChronicle(state: GameState, filter: ChronicleFilter = {}): WorldEvent[] {
  const { entity, types, tags, fromTurn, toTurn } = filter;
  const text = filter.text?.trim().toLowerCase() ?? '';
  const out: WorldEvent[] = [];
  for (let i = state.chronicle.length - 1; i >= 0; i--) {
    const e = state.chronicle[i];
    if (!e) continue;
    if (entity !== undefined && !(e.refs as string[]).includes(entity)) continue;
    if (types && types.length > 0 && !types.includes(e.type)) continue;
    if (tags && tags.length > 0 && !e.tags.some((t) => tags.includes(t))) continue;
    if (text && !e.text.toLowerCase().includes(text)) continue;
    if (fromTurn !== undefined && e.turn < fromTurn) continue;
    if (toTurn !== undefined && e.turn > toTurn) continue;
    out.push(e);
  }
  return out;
}

// ---- traceCauses ----

export interface TraceRow {
  event: WorldEvent;
  /** 0 for the traced event, 1 for its direct causes, … */
  depth: number;
  /** Already shown higher up the trace; its causes are not expanded again. */
  repeated: boolean;
}

/**
 * The causality trace as flat rows for an indented tree, depth first. The same rule as `simulate --why`: an event
 * shared by several branches is expanded the first time only; later appearances are marked `repeated`. Events at
 * `maxDepth` are shown but not expanded. Causes missing from the chronicle are skipped. Unknown id → [].
 */
export function traceCauses(state: GameState, eventId: string, maxDepth = 12): TraceRow[] {
  const events = indexById(state);
  const rows: TraceRow[] = [];
  const shown = new Set<EventId>();
  const walk = (id: EventId, depth: number): void => {
    const event = events.get(id);
    if (!event) return;
    const repeated = shown.has(id);
    rows.push({ event, depth, repeated });
    if (repeated) return;
    shown.add(id);
    if (depth >= maxDepth) return;
    for (const cause of event.causes) walk(cause, depth + 1);
  };
  walk(eventId as EventId, 0);
  return rows;
}

// ---- causeSummary ----

/** How many levels of causes a summary follows, and how many cause groups it lists per level. */
export const SUMMARY_LEVELS = 3;
export const SUMMARY_GROUPS = 3;

/**
 * A one-line summary of an event's cause chain, e.g. "Revolt ← Crackdown ×3 + Shortfall ← Shortfall".
 *
 * Rule: start with the event's type label. At each level, group the current event's direct causes by type (in the
 * order they are listed, "×n" when more than one, at most SUMMARY_GROUPS groups and then "+ n more"). Then follow the
 * main cause: the largest group (the first listed on a tie), and within it its most recent event. Stop after
 * SUMMARY_LEVELS levels, at an event with no known causes, or on an event already visited. Unknown id → "".
 */
export function causeSummary(state: GameState, eventId: string): string {
  const events = indexById(state);
  let current = events.get(eventId as EventId);
  if (!current) return '';
  const parts = [eventTypeLabel(current.type)];
  const visited = new Set<EventId>([current.id]);
  for (let level = 0; level < SUMMARY_LEVELS; level++) {
    const causes = current.causes.map((c) => events.get(c)).filter((e): e is WorldEvent => e !== undefined);
    if (causes.length === 0) break;
    const groups: { type: WorldEventType; events: WorldEvent[] }[] = [];
    for (const c of causes) {
      const group = groups.find((g) => g.type === c.type);
      if (group) group.events.push(c);
      else groups.push({ type: c.type, events: [c] });
    }
    const shown = groups
      .slice(0, SUMMARY_GROUPS)
      .map((g) => `${eventTypeLabel(g.type)}${g.events.length > 1 ? ` ×${String(g.events.length)}` : ''}`);
    if (groups.length > SUMMARY_GROUPS) shown.push(`${String(groups.length - SUMMARY_GROUPS)} more`);
    parts.push(shown.join(' + '));

    const main = groups.reduce((best, g) => (g.events.length > best.events.length ? g : best));
    const next = main.events.reduce((latest, e) =>
      e.turn > latest.turn || (e.turn === latest.turn && e.id > latest.id) ? e : latest,
    );
    if (visited.has(next.id)) break;
    visited.add(next.id);
    current = next;
  }
  return parts.join(' ← ');
}

// ---- eventEntities ----

/** Ids to highlight in the graph for an event: its refs, then its direct causes' refs, de-duplicated. */
export function eventEntities(state: GameState, eventId: string): string[] {
  const events = indexById(state);
  const event = events.get(eventId as EventId);
  if (!event) return [];
  const ids = new Set<string>(event.refs);
  for (const c of event.causes) for (const r of events.get(c)?.refs ?? []) ids.add(r);
  return [...ids];
}
