// The Chronicle (viewer.md § Chronicle and Why): every event up to the timeline cursor, newest first, filterable by
// entity (follows the node selection, cleared with ✕), type and text. Picking a row selects its event.

import { useMemo, useState } from 'react';
import type { WorldEventType } from '../../../sim';
import { EVENT_TYPE_LABELS, eventTypeLabel, filterChronicle, nameOf } from '../../selectors';
import { useViewer } from '../../StoreContext';
import { currentState } from '../../worldStore';
import { ChronicleList } from './ChronicleList';
import { useHand } from './HandTag';

const EVENT_TYPES = Object.keys(EVENT_TYPE_LABELS) as WorldEventType[];

const isEventType = (value: string): value is WorldEventType => (EVENT_TYPES as string[]).includes(value);

export function ChroniclePanel() {
  const state = useViewer(currentState);
  const selected = useViewer((s) => s.selection?.id ?? null);
  const pickedEvent = useViewer((s) => s.event);
  const tags = useViewer((s) => s.filters.tags);
  const select = useViewer((s) => s.select);
  const setFilters = useViewer((s) => s.setFilters);

  // The entity filter follows the selection; picking an event (from here or the Why tree) leaves it alone.
  const [entity, setEntity] = useState<string | null>(selected);
  const [seen, setSeen] = useState<string | null>(selected);
  if (selected !== seen) {
    setSeen(selected);
    setEntity(selected);
  }

  const [type, setType] = useState<WorldEventType | ''>('');
  const [text, setText] = useState('');
  const played = useViewer((s) => s.run !== null);
  const [onlyYours, setOnlyYours] = useState(false);
  const yours = played && onlyYours;
  const hand = useHand();

  const events = useMemo(
    () =>
      filterChronicle(state, {
        ...(entity !== null && { entity }),
        types: type === '' ? [] : [type],
        tags,
        text,
      }).filter((e) => !yours || hand.has(e.id)),
    [state, entity, type, tags, text, yours, hand],
  );

  const filtered = entity !== null || type !== '' || text.trim() !== '' || tags.length > 0 || yours;
  const clearFilters = () => {
    setEntity(null);
    setType('');
    setText('');
    setOnlyYours(false);
    if (tags.length > 0) setFilters({ tags: [] });
  };

  return (
    <section className="panel flex flex-col overflow-hidden px-4 py-3" aria-label="Chronicle">
      <span className="eyebrow" aria-hidden="true">
        Chronica
      </span>
      <div className="flex items-baseline gap-2">
        <h2 className="panel-title">The Chronicle</h2>
        {entity !== null && (
          <span className="flex items-center gap-1 text-xs text-text-muted">
            · {nameOf(state, entity)}
            <button
              type="button"
              className="px-1 text-text-muted hover:text-accent"
              aria-label="Clear entity filter"
              onClick={() => {
                setEntity(null);
              }}
            >
              ✕
            </button>
          </span>
        )}
        <span className="ml-auto font-mono text-[11px] text-text-faint">
          {events.length} {events.length === 1 ? 'event' : 'events'}
        </span>
      </div>

      {state.chronicle.length === 0 ? (
        <p className="empty">The year is {state.startYear} PCE. Press Play.</p>
      ) : (
        <>
          <div className="mb-1.5 flex gap-1.5">
            <select
              aria-label="Event type"
              className="rounded-panel border border-hairline bg-glass-raised px-1.5 py-1 text-xs text-text"
              value={type}
              onChange={(e) => {
                const v = e.currentTarget.value;
                setType(isEventType(v) ? v : '');
              }}
            >
              <option value="">All types</option>
              {EVENT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {eventTypeLabel(t)}
                </option>
              ))}
            </select>
            <input
              type="search"
              aria-label="Search the chronicle"
              placeholder="Search the chronicle"
              className="min-w-0 flex-1 rounded-panel border border-hairline bg-glass-raised px-2 py-1 text-xs text-text placeholder:text-text-faint"
              value={text}
              onChange={(e) => {
                setText(e.currentTarget.value);
              }}
            />
            {played && (
              <button
                type="button"
                className="btn px-2 py-1"
                aria-pressed={onlyYours}
                title="Only your story, and what came of it"
                onClick={() => {
                  setOnlyYours(!onlyYours);
                }}
              >
                Yours
              </button>
            )}
          </div>
          {events.length === 0 ? (
            <p className="empty">
              {yours && hand.size === 0 ? 'Nothing of yours is in the chronicle yet.' : 'No events match.'}{' '}
              {filtered && (
                <button type="button" className="text-accent underline" onClick={clearFilters}>
                  Clear filters
                </button>
              )}
            </p>
          ) : (
            <ChronicleList
              events={events}
              startYear={state.startYear}
              selectedId={pickedEvent}
              hand={hand}
              onPick={(id) => {
                select({ kind: 'event', id });
              }}
            />
          )}
        </>
      )}
    </section>
  );
}
