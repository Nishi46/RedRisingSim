// Going down into a place (docs/PLACES.md): a moment after the camera arrives over it, the place's own scene fades in.
// "From above" goes back to the map view of the place; Esc leaves for its world, as everywhere.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PlaceStage } from '../places/PlaceStage';
import { hasScene } from '../places/scenes';
import type { SpotId } from '../places/types';
import { placeView } from '../places/view';
import type { LocId } from '../sim';
import { useViewer } from './StoreContext';
import { TOUCH } from './WorldsNav';
import { currentState } from './worldStore';

/** How long the place is seen from above first. Lykos opens its wedge and shows the Lie, which takes reading. */
const LOOK_MS = 600;
const LYKOS_LOOK_MS = 5000;

export interface StandHereProps {
  id: LocId;
  /** The place whose scene now covers the map, or null. */
  onStanding: (id: LocId | null) => void;
}

export function StandHere({ id, onStanding }: StandHereProps) {
  const state = useViewer(currentState);
  const select = useViewer((s) => s.select);
  const [down, setDown] = useState(false);
  const [failed, setFailed] = useState(false);
  const chosen = useRef(false);
  const view = useMemo(() => placeView(state, id), [state, id]);

  useEffect(() => {
    const timer = setTimeout(
      () => {
        if (!chosen.current) setDown(true);
      },
      id === 'loc_lykos' ? LYKOS_LOOK_MS : LOOK_MS,
    );
    return () => {
      clearTimeout(timer);
      onStanding(null);
    };
  }, [id, onStanding]);

  const onReady = useCallback(() => {
    // Whoever had the place's label focused now has the place itself.
    const now = document.activeElement;
    const held = now instanceof HTMLElement && now.dataset['subject'] === id;
    if (held) document.querySelector<HTMLElement>('.place-region')?.focus({ preventScroll: true });
    onStanding(id);
  }, [id, onStanding]);
  const onFail = useCallback(() => {
    setFailed(true);
    onStanding(null);
  }, [onStanding]);

  if (!hasScene(id) || !view || failed) return null;
  const onSpot = (spot: SpotId) => {
    if (spot === 'news' && view.news) select({ kind: 'event', id: view.news.id }, { fly: false });
    else select({ kind: 'node', id: spot === 'seat' ? view.holder.id : id }, { fly: false });
  };
  return (
    <>
      {down && <PlaceStage view={view} onSpot={onSpot} onReady={onReady} onFail={onFail} />}
      <button
        type="button"
        className={`btn absolute right-2 z-5 max-lg:top-2 lg:bottom-11 ${TOUCH}`}
        onClick={() => {
          chosen.current = true;
          if (down) onStanding(null);
          setDown(!down);
        }}
      >
        {down ? 'From above' : 'Stand here'}
      </button>
    </>
  );
}
