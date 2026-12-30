// The marks on the timeline scrubber (viewer.md § Timeline): revolts, house falls, wars and interventions, and in a
// played game the player's own story.
//
// Where a mark sits: an event of turn t happens while season t runs, and history[i] is the state at the START of
// season i, so the event is first in the chronicle at cursor t + 1. A mark sits there and a click lands there. Its
// label names season t, the season the chronicle gives the event.

import { seasonLabel, type GameState, type WorldEvent, type WorldEventType } from '../../sim';

/** In drawing order, top lane to bottom. */
export const MARK_KINDS = ['house_fall', 'revolt', 'war_declared', 'yours', 'intervention', 'parted'] as const;
export type MarkKind = (typeof MARK_KINDS)[number];

const NOUNS: Record<MarkKind, readonly [one: string, many: string]> = {
  house_fall: ['House fall', 'house falls'],
  revolt: ['Revolt', 'revolts'],
  war_declared: ['War', 'wars'],
  yours: ['Your story', 'moments of your story'],
  intervention: ['Intervention', 'interventions'],
  parted: ['The two worlds part', 'partings'],
};

/** How many events a merged mark's label lists before "and n more". */
export const MARK_LABEL_LINES = 6;

export interface TimelineMark {
  /** Stable while the history grows: a later event never changes an earlier mark's id. */
  id: string;
  kind: MarkKind;
  /** The slider position it is drawn at: where its first event becomes visible. */
  at: number;
  /** Where a click goes: the first season in which everything in the mark is visible. */
  land: number;
  label: string;
}

interface Dated {
  turn: number;
  text: string;
}

export interface TimelineMarksInput {
  events: readonly WorldEvent[];
  interventions: readonly Dated[];
  /** What the player's cards wrote, in a played game. */
  yours?: readonly Dated[];
  /** Where the world parts from the one it is compared with. */
  parted?: Dated | null;
  startYear: number;
  maxSeasons: number;
  /** Marks of one kind closer than this many seasons are merged. */
  bucket: number;
}

const MARKED_EVENTS: ReadonlySet<WorldEventType> = new Set(['house_fall', 'revolt', 'war_declared']);

/** The events that get a mark. Interventions come from the input log instead, so scheduled ones show too. */
export function notableEvents(state: Pick<GameState, 'chronicle'>): WorldEvent[] {
  return state.chronicle.filter((e) => MARKED_EVENTS.has(e.type));
}

/** The first slider position at which something that happened in season `turn` is visible. */
export const visibleFrom = (turn: number, maxSeasons: number): number => Math.min(turn + 1, maxSeasons);

function labelFor(kind: MarkKind, items: readonly Dated[], startYear: number): string {
  const [one, many] = NOUNS[kind];
  const seasons = items.map((i) => seasonLabel(i.turn, startYear));
  const first = seasons[0] ?? '';
  const last = seasons[seasons.length - 1] ?? '';
  if (items.length === 1) return `${one}, ${first}: ${items[0]?.text ?? ''}`;
  const span = first === last ? first : `${first} to ${last}`;
  const lines = items.slice(0, MARK_LABEL_LINES).map((item, i) => `${seasons[i] ?? ''}: ${item.text}`);
  if (items.length > MARK_LABEL_LINES) lines.push(`and ${String(items.length - MARK_LABEL_LINES)} more`);
  return [`${String(items.length)} ${many}, ${span}:`, ...lines].join('\n');
}

/**
 * The marks, by season. Merging runs left to right within a kind: a mark takes every event less than `bucket` seasons
 * after its first one. So marks of a kind are always at least a bucket apart, and stay put as the history grows.
 */
export function timelineMarks(input: TimelineMarksInput): TimelineMark[] {
  const { events, interventions, yours = [], parted = null, startYear, maxSeasons, bucket } = input;
  const marks: TimelineMark[] = [];
  for (const kind of MARK_KINDS) {
    const dated: readonly Dated[] =
      kind === 'intervention'
        ? interventions
        : kind === 'yours'
          ? yours
          : kind === 'parted'
            ? parted
              ? [parted]
              : []
            : events.filter((e) => e.type === kind);
    const groups: { at: number; land: number; items: Dated[] }[] = [];
    for (const item of [...dated].sort((a, b) => a.turn - b.turn)) {
      const at = visibleFrom(item.turn, maxSeasons);
      const open = groups[groups.length - 1];
      if (open && at - open.at < bucket) {
        open.items.push(item);
        open.land = at;
      } else groups.push({ at, land: at, items: [item] });
    }
    for (const { at, land, items } of groups)
      marks.push({ id: `${kind}:${String(at)}`, kind, at, land, label: labelFor(kind, items, startYear) });
  }
  return marks.sort((a, b) => a.at - b.at); // stable: lane order within a season
}
