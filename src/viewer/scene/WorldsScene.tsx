// The 3D Worlds scene (ticket 2.7). Loaded as a lazy chunk by WorldsStage, so three.js stays out of the main bundle.
// It is a function of the season under the cursor, the camera stop, the selection and the lenses; the only thing it
// keeps to itself is where the camera is.
//
// The root element carries data attributes for the end-to-end tests: data-ready, data-camera (position), data-stop,
// data-at (the stop the camera has arrived at; WorldsNav waits for it too), data-arcs, data-ships and data-halos.

import { Canvas } from '@react-three/fiber';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FacId, LocId } from '../../sim';
import { useViewer } from '../StoreContext';
import { currentState } from '../worldStore';
import { FAR, FOV_DEG, NEAR, layoutAtStop } from './camera';
import { peelTarget } from './cutaway';
import { buildLayout } from './layout';
import { LieCard } from './LieCard';
import { stopKey, up } from './navigation';
import type { BodyId, CameraStop, CameraView, Vec3 } from './types';
import { Arcs, HE3_NOTE_AT, He3Lane, he3Lane } from './three/Arcs';
import { CameraRig, ContextGuard } from './three/CameraRig';
import { useCellViewport, useFontsReady, useReducedMotion } from './three/hooks';
import { LabelPlacer, Labels } from './three/Labels';
import { Halos, Places, Standards } from './three/Marks';
import {
  conflictArcs,
  highlightsOf,
  isHighlighted,
  labelSpecs,
  relationArcs,
  revoltPlaces,
  tipFor,
  torchshipCount,
  type LabelSpec,
  type OnHover,
} from './three/model';
import { PerfProbe, perfEnabled } from './three/PerfOverlay';
import { sceneTextures } from './three/textures';
import { readTokens } from './three/tokens';
import { Tooltip, type TipAnchor } from './three/Tooltip';
import { Worlds } from './three/Worlds';

export interface WorldsSceneProps {
  /** Called when the WebGL context is lost, so the stage can switch to the flat map. */
  onContextLost: () => void;
  onArrive: (stop: CameraStop) => void;
  /** A place's own scene is in front: nothing here moves or takes focus until it goes. */
  covered: boolean;
}

const NONE: ReadonlySet<string> = new Set();

export default function WorldsScene({ onContextLost, onArrive, covered }: WorldsSceneProps) {
  const state = useViewer(currentState);
  const seed = useViewer((s) => s.seed);
  const stop = useViewer((s) => s.view.stop);
  const lenses = useViewer((s) => s.view.lenses);
  const selection = useViewer((s) => s.selection);
  const event = useViewer((s) => s.event);
  const select = useViewer((s) => s.select);
  const setStop = useViewer((s) => s.setStop);

  const root = useRef<HTMLDivElement>(null);
  const labels = useRef<HTMLDivElement>(null);
  const perf = useRef<HTMLDivElement>(null);
  const view = useRef<CameraView | null>(null);
  const peel = useRef<number>(peelTarget(stop)); // arriving here from another tab is a cut, so it starts where it ends
  const viewport = useCellViewport(root);
  const reduced = useReducedMotion();
  const fontsReady = useFontsReady();
  const [showPerf] = useState(perfEnabled);
  const [dropped, setDropped] = useState(NONE);
  const onDropped = useCallback((ids: readonly string[]) => {
    setDropped((old) => (old.size === ids.length && ids.every((id) => old.has(id)) ? old : new Set(ids)));
  }, []);

  const [tokens] = useState(readTokens);
  const [textures] = useState(() => sceneTextures(tokens));
  const layout = useMemo(() => buildLayout(state), [state]);
  const drawn = useMemo(() => viewport && layoutAtStop(stop, layout, viewport), [stop, layout, viewport]);
  const highlights = useMemo(() => highlightsOf(state, { selection, event }), [state, selection, event]);
  const lykos = layout.places.loc_lykos;
  // The lane follows Lykos, which never moves, so it's the same curve every season.
  const lane = useMemo(() => he3Lane({ places: lykos ? { loc_lykos: lykos } : {} }), [lykos?.pos.join(',')]);
  const note = useMemo((): Vec3 | null => lane && lane.getPointAt(HE3_NOTE_AT).toArray(), [lane]);

  const specs = useMemo(
    () => (drawn ? labelSpecs(state, drawn, { stop, lenses, highlights }) : []),
    [state, drawn, stop, lenses, highlights],
  );
  const wars = useMemo(
    () => (drawn && lenses.includes('wars') ? conflictArcs(state, drawn, stop) : []),
    [state, drawn, stop, lenses],
  );
  const relations = useMemo(
    () => (drawn && lenses.includes('relations') ? relationArcs(state, drawn, highlights.selected) : []),
    [state, drawn, lenses, highlights],
  );
  const ships = lane && lenses.includes('he3') ? torchshipCount(state.world.ledger.shipped) : 0;
  const pulsingRings = lenses.includes('places') && revoltPlaces(state).size > 0;
  const atLykos = peelTarget(stop) === 1;
  const moving = !reduced && !covered && (ships > 0 || wars.length > 0 || pulsingRings || atLykos);

  // A tooltip belongs to the stop it opened at: the thing under the pointer may have gone with the old one.
  const [tip, setTip] = useState<(TipAnchor & { stop: CameraStop }) | null>(null);
  const press = useRef<{ x: number; y: number } | null>(null);
  const closeTip = useCallback(() => {
    setTip(null);
  }, []);
  const onHover = useCallback<OnHover>(
    (id, at) => {
      const cell = root.current?.getBoundingClientRect();
      if (root.current) root.current.style.cursor = id ? 'pointer' : '';
      setTip(id && at && cell ? { id, x: at.clientX - cell.left, y: at.clientY - cell.top + 8, stop } : null);
    },
    [stop],
  );
  const onLabelTip = useCallback(
    (id: string | null, label?: HTMLElement, pointer?: { clientX: number; clientY: number }) => {
      // A label that flew in under a pointer that hasn't moved since the click wasn't hovered on purpose.
      const still = pointer && press.current?.x === pointer.clientX && press.current.y === pointer.clientY;
      if (still) return;
      const cell = root.current?.getBoundingClientRect();
      const r = label?.getBoundingClientRect();
      setTip(id && cell && r ? { id, x: r.left + r.width / 2 - cell.left, y: r.bottom - cell.top, stop } : null);
    },
    [stop],
  );
  useEffect(() => {
    if (root.current) root.current.style.cursor = '';
  }, [stop]);
  const tipText = tip?.stop === stop ? tipFor(state, tip.id) : null;

  const pickPlace = useCallback(
    (id: LocId) => {
      select({ kind: 'node', id }, { fly: false });
      // From the System, its world first: the place itself would be a leap with nothing to place it by.
      setStop(stop.kind === 'system' ? up({ kind: 'place', id }) : { kind: 'place', id });
    },
    [select, setStop, stop],
  );
  const pickHouse = useCallback(
    (id: FacId) => {
      select({ kind: 'node', id }, { fly: false });
    },
    [select],
  );
  const pickBody = useCallback(
    (body: BodyId) => {
      if (body === 'phobos') pickPlace('loc_phobos');
      else setStop({ kind: 'world', body });
    },
    [pickPlace, setStop],
  );
  const pickLabel = (spec: LabelSpec) => {
    if (spec.kind === 'body') pickBody(spec.id as BodyId);
    else if (spec.kind === 'place') pickPlace(spec.id as LocId);
    else if (spec.kind === 'standard') pickHouse(spec.id as FacId);
  };

  const marks = drawn && { peel, state, layout: drawn, stop, highlights, tokens, textures, reduced, onHover };
  const halos = specs.filter((s) => isHighlighted(highlights, s.id));
  return (
    <div
      ref={root}
      className={`absolute inset-0 ${covered ? 'worlds-covered' : ''}`}
      inert={covered}
      data-testid="worlds-scene"
      onPointerDownCapture={(e) => {
        press.current = { x: e.clientX, y: e.clientY };
      }}
      data-stop={stopKey(stop)}
      data-arcs={wars.map((a) => a.key).join(' ')}
      data-ships={ships}
      data-halos={halos.map((s) => `${s.selected ? 'selected' : 'event'}:${s.id}`).join(' ')}
    >
      {viewport && marks && (
        <Canvas
          flat
          dpr={[1, 2]}
          frameloop={moving || showPerf ? 'always' : 'demand'}
          camera={{ manual: true, fov: FOV_DEG, near: NEAR, far: FAR }}
          aria-hidden="true"
        >
          <color attach="background" args={[tokens.space]} />
          <ContextGuard onContextLost={onContextLost} />
          <CameraRig
            stop={stop}
            layout={layout}
            viewport={viewport}
            seed={seed}
            reduced={reduced}
            view={view}
            root={root}
            onDrag={closeTip}
            onArrive={onArrive}
          />
          <Worlds
            stop={stop}
            peel={peel}
            root={root}
            reduced={reduced}
            tokens={tokens}
            textures={textures}
            onPick={pickBody}
            onHover={onHover}
          />
          {lenses.includes('places') && <Places {...marks} onPick={pickPlace} />}
          {/* Banners carry a Cinzel initial, so they wait for the font. */}
          {lenses.includes('standards') && fontsReady && <Standards {...marks} dropped={dropped} onPick={pickHouse} />}
          <Halos
            {...marks}
            dropped={dropped}
            places={lenses.includes('places')}
            standards={lenses.includes('standards')}
          />
          <Arcs arcs={wars} tokens={tokens} reduced={reduced} />
          <Arcs arcs={relations} tokens={tokens} reduced={reduced} />
          {lane && lenses.includes('he3') && (
            <He3Lane
              lane={lane}
              ships={ships}
              viewport={viewport}
              tokens={tokens}
              textures={textures}
              reduced={reduced}
            />
          )}
          <LabelPlacer
            root={root}
            container={labels}
            view={view}
            peel={peel}
            onDropped={onDropped}
            specs={specs}
            layout={marks.layout}
            stop={stop}
            viewport={viewport}
            banners={lenses.includes('standards')}
            note={note}
            fontsReady={fontsReady}
          />
          {showPerf && <PerfProbe target={perf} />}
        </Canvas>
      )}
      <Labels specs={specs} container={labels} onPick={pickLabel} onTip={onLabelTip} />
      <LieCard shown={atLykos} />
      {tip && tipText && <Tooltip at={tip} text={tipText} onClose={closeTip} />}
      {showPerf && (
        <div
          ref={perf}
          data-testid="perf"
          className="pointer-events-none absolute bottom-2 left-2 bg-label-plate px-2 py-0.5 font-mono text-[11px] text-text"
        />
      )}
    </div>
  );
}
