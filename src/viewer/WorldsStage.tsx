// The centre cell. The Worlds tab shows the 3D scene (a lazy chunk) or, without WebGL, the flat map; the other tabs
// fill it with their panels. Loading and failure cards cover only this cell, so the panels around it keep working.
// Cinematic mode hides the panels, so the inspector floats in the view while something is selected.

import { Component, lazy, Suspense, useCallback, useRef, useState, type ReactNode } from 'react';
import { seasonLabel, type LocId } from '../sim';
import { Books } from './panels/Books';
import { Compare } from './panels/Compare';
import { HandOfFate } from './panels/HandOfFate';
import { Inspector } from './panels/Inspector';
import { Ledgers } from './panels/Ledgers';
import { Society } from './panels/Society';
import { WorldsMap2D } from './scene/WorldsMap2D';
import { SYSTEM_STOP, type CameraStop } from './scene/types';
import { canUseWebGL } from './scene/webgl';
import { StandHere } from './StandHere';
import { useViewer } from './StoreContext';
import { Breadcrumb, StopStatus, TOUCH, useViewNavigation } from './WorldsNav';
import { currentState, followsBooks } from './worldStore';

const loadScene = () => import('./scene/WorldsScene');

function Card({ role, children }: { role: 'status' | 'alert'; children: ReactNode }) {
  return (
    <div className="absolute inset-0 grid place-items-center" role={role}>
      <div className="panel max-w-[380px] px-6 py-5 text-center">{children}</div>
    </div>
  );
}

function LoadingCard() {
  const season = useViewer((s) => seasonLabel(s.cursor, currentState(s).startYear));
  return (
    <Card role="status">
      <h2 className="panel-title">Charting the Society…</h2>
      <p className="empty">Building the worlds for {season}.</p>
    </Card>
  );
}

interface BoundaryProps {
  onRetry: () => void;
  onFlatMap: () => void;
  children: ReactNode;
}

/** Catches a failed chunk download or a crash inside the scene, and offers the flat map instead. */
class SceneBoundary extends Component<BoundaryProps, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <Card role="alert">
        <h2 className="panel-title">The worlds didn&apos;t load</h2>
        <p className="empty">The 3D view failed to download. The rest of the viewer works as usual.</p>
        <p className="mt-4 mb-0 flex justify-center gap-2">
          <button className="btn btn-primary" onClick={this.props.onRetry}>
            Try again
          </button>
          <button className="btn" onClick={this.props.onFlatMap}>
            Use the flat map
          </button>
        </p>
      </Card>
    );
  }
}

function WorldsView() {
  const stop = useViewer((s) => s.view.stop);
  const [arrived, setArrived] = useState<CameraStop | null>(null);
  const [standing, setStanding] = useState<LocId | null>(null);
  const [flat, setFlat] = useState(() => !canUseWebGL());
  const [attempt, setAttempt] = useState(0);
  // A fresh lazy component per attempt, because React keeps a failed one failed.
  const [Scene, setScene] = useState(() => lazy(loadScene));
  const toFlat = useCallback(() => {
    setFlat(true);
  }, []);

  if (flat) {
    return (
      <>
        <WorldsMap2D />
        <p className="absolute top-9 left-1/2 max-lg:top-14 m-0 w-max max-w-full -translate-x-1/2 bg-label-plate px-2 py-0.5 text-[11px] text-text-muted">
          Flat map: this browser can&apos;t draw the 3D view. Selection, the chronicle and the inspector work as usual.
        </p>
      </>
    );
  }
  const here = stop.kind === 'place' && arrived === stop ? stop.id : null;
  return (
    <SceneBoundary
      key={attempt}
      onRetry={() => {
        setScene(() => lazy(loadScene));
        setAttempt((n) => n + 1);
      }}
      onFlatMap={toFlat}
    >
      <Suspense fallback={<LoadingCard />}>
        <Scene onContextLost={toFlat} onArrive={setArrived} covered={here !== null && standing === here} />
        {here && <StandHere key={here} id={here} onStanding={setStanding} />}
      </Suspense>
    </SceneBoundary>
  );
}

export function WorldsStage() {
  const tab = useViewer((s) => s.view.tab);
  const seed = useViewer((s) => s.seed);
  const canon = useViewer(followsBooks);
  const cinematic = useViewer((s) => s.view.cinematic);
  const toggleCinematic = useViewer((s) => s.toggleCinematic);
  const setStop = useViewer((s) => s.setStop);
  const picked = useViewer((s) => s.selection !== null || s.event !== null);
  const view = useRef<HTMLElement>(null);
  const { onClickCapture } = useViewNavigation(view);
  const worlds = tab === 'worlds';
  return (
    <main
      className="relative min-h-0 overflow-hidden outline-none [grid-area:view]"
      aria-label="The Worlds"
      aria-describedby={worlds ? 'view-keys' : undefined}
      id="view"
      ref={view}
      tabIndex={-1}
      onClickCapture={onClickCapture}
    >
      {/* First in the view, so Tab meets the way back before the labels. */}
      {worlds && <Breadcrumb />}
      {worlds && <WorldsView />}
      {worlds && <StopStatus />}
      {worlds && (
        <p id="view-keys" hidden>
          Arrow keys move between labels, Enter goes to one, Escape goes up, H returns to the system, F is cinematic
          mode. Space plays or pauses, Shift with the left or right arrow jumps ten seasons, and Home and End go to the
          first and last computed seasons.
        </p>
      )}
      {worlds && cinematic && picked && <Inspector floating />}
      {tab === 'ledgers' && <Ledgers />}
      {tab === 'society' && <Society />}
      {/* Keyed by world: its forms and messages name people of one world. */}
      {tab === 'fate' && <HandOfFate key={`${String(seed)}${canon ? ' canon' : ''}`} />}
      {tab === 'books' && <Books />}
      {tab === 'compare' && <Compare />}
      <div className="absolute right-2 bottom-2 flex gap-1">
        {worlds && (
          <button
            className={`btn ${TOUCH}`}
            aria-label="The system"
            title="The system (H)"
            onClick={() => {
              setStop(SYSTEM_STOP);
            }}
          >
            ⌂
          </button>
        )}
        <button
          className={`btn ${TOUCH}`}
          title={worlds ? 'Cinematic mode (F)' : 'Cinematic mode'}
          aria-label="Cinematic mode"
          aria-pressed={cinematic}
          onClick={toggleCinematic}
        >
          ⛶
        </button>
      </div>
    </main>
  );
}
