// The centre cell. The Worlds tab shows the 3D scene (a lazy chunk) or, without WebGL, the flat map; the other tabs
// fill it with their panels. Loading and failure cards cover only this cell, so the panels around it keep working.
// The breadcrumb, keyboard and cinematic inspector arrive with ticket 2.8.

import { Component, lazy, Suspense, useCallback, useState, type ReactNode } from 'react';
import { seasonLabel } from '../sim';
import { HandOfFate } from './panels/HandOfFate';
import { Ledgers } from './panels/Ledgers';
import { Society } from './panels/Society';
import { WorldsMap2D } from './scene/WorldsMap2D';
import { canUseWebGL } from './scene/webgl';
import { useViewer } from './StoreContext';
import { currentState } from './worldStore';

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
        <p className="absolute top-9 left-1/2 m-0 w-max max-w-full -translate-x-1/2 bg-label-plate px-2 py-0.5 text-[11px] text-text-muted">
          Flat map: this browser can&apos;t draw the 3D view. Selection, the chronicle and the inspector work as usual.
        </p>
      </>
    );
  }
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
        <Scene onContextLost={toFlat} />
      </Suspense>
    </SceneBoundary>
  );
}

export function WorldsStage() {
  const tab = useViewer((s) => s.view.tab);
  const cinematic = useViewer((s) => s.view.cinematic);
  const toggleCinematic = useViewer((s) => s.toggleCinematic);
  return (
    <main
      className={`relative min-h-0 overflow-hidden ${cinematic ? 'col-span-full row-start-2' : 'col-start-2 row-start-2'}`}
      aria-label="The Worlds"
      id="view"
    >
      {tab === 'worlds' && <WorldsView />}
      {tab === 'worlds' && (
        <nav
          className="absolute top-2 left-2 border border-hairline bg-glass px-3 py-1.5 font-display text-xs font-semibold tracking-[0.14em] uppercase"
          aria-label="Where you are"
        >
          <span aria-current="location">Sol</span>
        </nav>
      )}
      {tab === 'ledgers' && <Ledgers />}
      {tab === 'society' && <Society />}
      {tab === 'fate' && <HandOfFate />}
      <div className="absolute right-2 bottom-2 flex gap-1">
        <button className="btn" aria-label="Cinematic mode" aria-pressed={cinematic} onClick={toggleCinematic}>
          ⛶
        </button>
      </div>
    </main>
  );
}
