// The Inspector's view of a selected chronicle event: what happened, when, and the entities it touched (its refs and
// its causes' refs), each clickable. The Why panel carries the full cause tree.

import type { GameState } from '../../../sim';
import { seasonLabel } from '../../../sim';
import { eventEntities, eventTypeLabel, kindOf, nameOf } from '../../selectors';
import type { Selection } from '../../worldStore';

const KIND_LABEL = { faction: 'house', location: 'place', npc: 'person', color: 'Color' } as const;

export function EventView({
  state,
  id,
  onSelect,
}: {
  state: GameState;
  id: string;
  onSelect: (selection: Selection) => void;
}) {
  const event = state.chronicle.find((e) => e.id === id);
  if (!event) {
    return (
      <>
        <h2 className="panel-title">{id}</h2>
        <p className="empty">This event comes after the season on the timeline. Move forward to see it.</p>
      </>
    );
  }
  const entities = eventEntities(state, id).filter((e) => kindOf(state, e) !== null);
  return (
    <>
      <h2 className="panel-title">{eventTypeLabel(event.type)}</h2>
      <p className="m-0 font-mono text-[11px] text-text-faint">
        {event.id} · {seasonLabel(event.turn, state.startYear)}
      </p>
      <p className="mb-0 mt-1.5">{event.text}</p>
      <section aria-label="Tied to">
        <h3 className="section-title">Tied to</h3>
        {entities.map((e) => {
          const kind = kindOf(state, e);
          return (
            <button
              key={e}
              type="button"
              className="block w-full cursor-pointer border-0 bg-transparent px-0 py-0.5 text-left text-[12.5px] text-text-muted hover:text-text"
              onClick={() => {
                onSelect({ kind: 'node', id: e });
              }}
            >
              <b className="font-medium text-text">{nameOf(state, e)}</b> {kind ? KIND_LABEL[kind] : ''}
            </button>
          );
        })}
      </section>
    </>
  );
}
