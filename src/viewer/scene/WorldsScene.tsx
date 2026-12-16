// The 3D Worlds scene (ticket 2.7). Loaded as a lazy chunk by WorldsStage, so three.js stays out of the main bundle.
// It is a function of the season under the cursor, the camera stop, the selection and the lenses; the only thing it
// keeps to itself is where the camera is.
//
// The root element carries data attributes for the end-to-end tests: data-ready, data-camera (position), data-stop,
// data-arcs, data-ships and data-halos.

import { Canvas } from '@react-three/fiber';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FacId, LocId } from '../../sim';
import { useViewer } from '../StoreContext';
import { currentState } from '../worldStore';
import { FAR, FOV_DEG, NEAR, layoutAtStop } from './camera';
import { buildLayout } from './layout';
import type { BodyId, CameraView, Vec3 } from './types';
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
  torchshipCount,
  type LabelSpec,
} from './three/model';
import { PerfProbe, perfEnabled } from './three/PerfOverlay';
import { sceneTextures } from './three/textures';
import { readTokens } from './three/tokens';
import { Worlds } from './three/Worlds';

export interface WorldsSceneProps {
  /** Called when the WebGL context is lost, so the stage can switch to the flat map. */
  onContextLost: () => void;
}

const NONE: ReadonlySet<string> = new Set();

export default function WorldsScene({ onContextLost }: WorldsSceneProps) {
  const state = useViewer(currentState);
  const seed = useViewer((s) => s.seed);
  const stop = useViewer((s) => s.view.stop);
  const lenses = useViewer((s) => s.view.lenses);
  const selection = useViewer((s) => s.selection);
  const select = useViewer((s) => s.select);
  const setStop = useViewer((s) => s.setStop);

  const root = useRef<HTMLDivElement>(null);
  const labels = useRef<HTMLDivElement>(null);
  const perf = useRef<HTMLDivElement>(null);
  const view = useRef<CameraView | null>(null);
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
  const highlights = useMemo(() => highlightsOf(state, selection), [state, selection]);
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
  const moving = !reduced && (ships > 0 || wars.length > 0 || pulsingRings);

  const onHover = useCallback((over: boolean) => {
    if (root.current) root.current.style.cursor = over ? 'pointer' : '';
  }, []);
  useEffect(() => {
    onHover(false); // the thing under the pointer may have gone with the old stop
  }, [stop, onHover]);

  const pickPlace = useCallback(
    (id: LocId) => {
      select({ kind: 'node', id }, { fly: false });
      setStop({ kind: 'place', id });
    },
    [select, setStop],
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

  const marks = drawn && { state, layout: drawn, stop, highlights, tokens, textures, reduced, onHover };
  const halos = specs.filter((s) => isHighlighted(highlights, s.id));
  return (
    <div
      ref={root}
      className="absolute inset-0"
      data-testid="worlds-scene"
      data-stop={stop.kind === 'world' ? stop.body : stop.kind === 'place' ? stop.id : stop.kind}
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
          <CameraRig stop={stop} layout={layout} viewport={viewport} seed={seed} view={view} />
          <Worlds tokens={tokens} textures={textures} onPick={pickBody} onHover={onHover} />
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
      <Labels specs={specs} container={labels} onPick={pickLabel} />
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
