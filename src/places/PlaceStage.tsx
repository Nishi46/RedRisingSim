// A place you stand in (docs/PLACES.md), for the viewer and the game: loads the scene, lets you look around by dragging
// or with the arrow keys, and keeps the words and buttons as real HTML over the picture.

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import './places.css';
import { hasScene, loadPlace } from './scenes';
import type { PlaceStageHandle, SpotAt } from './stage';
import type { SpotId } from './types';
import { describePlace, type PlaceView } from './view';

const MOTION = '(prefers-reduced-motion: reduce)';
const FACES = ['600 30px Cinzel', '500 22px "IBM Plex Sans"'];
/** Radians per dragged pixel, and per key press. */
const DRAG = { yaw: 0.0024, pitch: 0.002 };
const KEYS: Readonly<Record<string, readonly [number, number]>> = {
  ArrowLeft: [0.12, 0],
  ArrowRight: [-0.12, 0],
  ArrowUp: [0, 0.08],
  ArrowDown: [0, -0.08],
};

export interface PlaceStageProps {
  view: PlaceView;
  /** Something the scene offers was pressed. Without it the scene is only a backdrop: no buttons, no caption. */
  onSpot?: (spot: SpotId) => void;
  onReady?: () => void;
  /** It couldn't be loaded or drawn; the caller goes on without it. */
  onFail: () => void;
}

function spotsOf(view: PlaceView): readonly (readonly [SpotId, string])[] {
  return [
    ['seat', view.holder.name],
    ['people', view.revolt ? 'The people, in revolt' : 'The people'],
    ...(view.news ? ([['news', 'The latest here']] as const) : []),
  ];
}

export function PlaceStage({ view, onSpot, onReady, onFail }: PlaceStageProps) {
  const region = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const buttons = useRef<Partial<Record<SpotId, HTMLButtonElement | null>>>({});
  const stage = useRef<PlaceStageHandle | null>(null);
  const latest = useRef({ view, onReady, onFail });
  const [ready, setReady] = useState(false);
  const drag = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    latest.current = { view, onReady, onFail };
    stage.current?.show(view);
  }, [view, onReady, onFail]);

  // After the commit that shows it, so whoever asked can move focus into it.
  useEffect(() => {
    if (ready) latest.current.onReady?.();
  }, [ready]);

  const { id } = view;
  useEffect(() => {
    let live = true;
    let shown = false;
    const motion = matchMedia(MOTION);
    const place = (spots: SpotAt) => {
      for (const [spot, at] of Object.entries(spots) as [SpotId, SpotAt[SpotId]][]) {
        const button = buttons.current[spot];
        if (!button) continue;
        // A button out of sight keeps its place in the tab order while it has focus.
        button.dataset['seen'] = String(at !== null);
        if (at) button.style.transform = `translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px) translate(-50%, -50%)`;
      }
      if (shown) return;
      shown = true;
      setReady(true);
    };
    const fail = () => {
      if (live) latest.current.onFail();
    };
    const open = async () => {
      const [{ openStage }, build] = await Promise.all([
        import('./stage'),
        loadPlace(id),
        Promise.allSettled(FACES.map((f) => document.fonts.load(f))),
      ]);
      const start = () => {
        stage.current?.dispose();
        stage.current = null;
        if (!live || !host.current || !build) return;
        stage.current = openStage(host.current, build, latest.current.view, {
          reduced: motion.matches,
          onLost: fail,
          onFrame: place,
        });
      };
      if (!live) return;
      motion.addEventListener('change', start);
      stop = () => {
        motion.removeEventListener('change', start);
      };
      start();
    };
    let stop = () => {
      // Nothing to undo until the scene is open.
    };
    open().catch(fail);
    return () => {
      live = false;
      stop();
      stage.current?.dispose();
      stage.current = null;
      setReady(false);
    };
  }, [id]);

  const onKeyDown = (e: KeyboardEvent) => {
    const by = e.shiftKey || e.ctrlKey || e.metaKey || e.altKey ? undefined : KEYS[e.key];
    if (!by || e.target !== region.current) return;
    e.preventDefault();
    stage.current?.turn(...by);
  };
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    drag.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: PointerEvent) => {
    if (!drag.current) return;
    stage.current?.turn((e.clientX - drag.current.x) * DRAG.yaw, (e.clientY - drag.current.y) * DRAG.pitch);
    drag.current = { x: e.clientX, y: e.clientY };
  };
  const endDrag = () => {
    drag.current = null;
  };

  const words = describePlace(view);
  if (!hasScene(id)) return null;
  const picture = (
    <div
      ref={host}
      className="place-picture"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
    />
  );
  if (!onSpot)
    return (
      <div
        className="place"
        data-testid="place"
        data-place={id}
        data-ready={ready}
        role="img"
        aria-label={`${view.name}. ${words}`}
      >
        {picture}
      </div>
    );
  return (
    <div className="place" data-testid="place" data-place={id} data-ready={ready}>
      {/* The region itself takes focus, so the arrow keys can turn you. */}
      <div
        ref={region}
        className="place-region"
        role="group"
        tabIndex={0}
        aria-label={`${view.name}. ${words} Arrow keys look around.`}
        data-subject={id}
        onKeyDown={onKeyDown}
      >
        {picture}
        {spotsOf(view).map(([spot, label]) => (
          <button
            key={spot}
            type="button"
            ref={(el) => {
              buttons.current[spot] = el;
            }}
            className="place-spot"
            data-spot={spot}
            data-seen="false"
            onClick={() => {
              onSpot(spot);
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="place-caption" aria-hidden="true">
        <p className="place-name">{view.name}</p>
        <p className="place-words">{words}</p>
      </div>
    </div>
  );
}
