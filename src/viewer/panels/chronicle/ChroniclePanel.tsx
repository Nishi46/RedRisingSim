// The Chronicle (viewer.md § Chronicle and Why): every event up to the timeline cursor, newest first, filterable by
// entity (follows the node selection, cleared with ✕), type and text. Picking a row selects its event.

import { useMemo, useState } from 'react';
import type { WorldEventType } from '../../../sim';
import { EVENT_TYPE_LABELS, eventTypeLabel, filterChronicle, nameOf } from '../../selectors';
import { useViewer } from '../../StoreContext';
import { currentState, type Selection } from '../../worldStore';
import { ChronicleList } from './ChronicleList';

const EVENT_TYPES = Object.keys(EVENT_TYPE_LABELS) as WorldEventType[];

const isEventType = (value: string): value is WorldEventType => (EVENT_TYPES as string[]).includes(value);

export function ChroniclePanel() {
  const state = useViewer(currentState);
  const selection = useViewer((s) => s.selection);
  const tags = useViewer((s) => s.filters.tags);
  const select = useViewer((s) => s.select);
  const setFilters = useViewer((s) => s.setFilters);

  // The entity filter follows node selections; picking an event (from here or the Why tree) leaves it alone.
  const [entity, setEntity] = useState<string | null>(selection?.kind === 'node' ? selection.id : null);
  const [seen, setSeen] = useState<Selection | null>(selection);
  if (selection !== seen) {
    setSeen(selection);
    if (selection === null) setEntity(null);
    else if (selection.kind === 'node') setEntity(selection.id);
  }

  const [type, setType] = useState<WorldEventType | ''>('');
  const [text, setText] = useState('');

  const events = useMemo(
    () =>
      filterChronicle(state, {
        ...(entity !== null && { entity }),
        types: type === '' ? [] : [type],
        tags,
        text,
      }),
    [state, entity, type, tags, text],
  );

  const selectedId = selection?.kind === 'event' ? selection.id : null;
  const filtered = entity !== null || type !== '' || text.trim() !== '' || tags.length > 0;
  const clearFilters = () => {
    setEntity(null);
    setType('');
    setText('');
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
          </div>
          {events.length === 0 ? (
            <p className="empty">
              No events match.{' '}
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
              selectedId={selectedId}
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
