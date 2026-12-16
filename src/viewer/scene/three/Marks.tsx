// What stands on the worlds: place markers, house standards with their tethers, and the halos.

import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { BufferGeometry, OctahedronGeometry, Vector3, type Sprite } from 'three';
import type { FacId, GameState, LocId } from '../../../sim';
import { standardScaleAt } from '../camera';
import { shortHouse } from '../names';
import { BODIES, placeList, standardList } from '../layout';
import { BANNER_ASPECT, add, scale, standardBaseScale } from '../projection';
import type { CameraStop, PlaceLayout, SceneLayout, StandardLayout, Vec3 } from '../types';
import { Sinking } from './Cutaway';
import {
  heatRgb,
  isHighlighted,
  markerShown,
  placeSeen,
  revoltPlaces,
  tethers,
  type Highlights,
  type OnHover,
} from './model';
import { bannerTexture, type SceneTextures } from './textures';
import { cssRgb, heatStops, type Tokens } from './tokens';

export interface MarksProps {
  state: GameState;
  /** The layout as drawn at this stop. */
  layout: SceneLayout;
  stop: CameraStop;
  highlights: Highlights;
  tokens: Tokens;
  textures: SceneTextures;
  reduced: boolean;
  /** How open the Lykos cutaway is, 0..1. */
  peel: RefObject<number>;
  /** What's under the pointer, or null. */
  onHover: OnHover;
}

/** Markers float just clear of the surface. */
const lifted = (p: PlaceLayout): Vec3 => (p.normal ? add(p.pos, scale(p.normal, BODIES[p.body].r * 0.003)) : p.pos);

const hover = (onHover: OnHover, id: string) => ({
  onPointerOver: (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation(); // not the world behind it as well
    onHover(id, e.nativeEvent);
  },
  onPointerOut: () => {
    onHover(null);
  },
});

const click = (act: () => void) => (e: ThreeEvent<MouseEvent>) => {
  e.stopPropagation();
  if (e.delta <= 5) act();
};

// ---- Places ----

const MARKER = new OctahedronGeometry(1);

interface PlaceRingProps extends Pick<MarksProps, 'textures' | 'reduced'> {
  place: PlaceLayout;
  revolt: boolean;
}

/** Faces the camera over the curved surface, so it skips the depth test and hides itself behind a world instead. */
function PlaceRing({ place, revolt, textures, reduced }: PlaceRingProps) {
  const sprite = useRef<Sprite>(null);
  useFrame(({ camera, clock }) => {
    if (!sprite.current) return;
    sprite.current.visible = placeSeen(place, camera.position.toArray());
    sprite.current.material.opacity = revolt && !reduced ? 0.6 + 0.4 * Math.sin(clock.elapsedTime * PULSE) : 1;
  });
  return (
    <sprite ref={sprite} position={lifted(place)} scale={revolt ? 0.05 : 0.03}>
      <spriteMaterial
        map={revolt ? textures.revoltRing : textures.calmRing}
        transparent
        depthTest={false}
        depthWrite={false}
        sizeAttenuation={false}
      />
    </sprite>
  );
}

/** Wars and revolts pulse every 1.6 s (tokens.md § Motion). */
export const PULSE = (2 * Math.PI) / 1.6;

export function Places(props: MarksProps & { onPick: (id: LocId) => void }) {
  const { state, layout, stop, highlights, tokens, textures, reduced, peel, onPick, onHover } = props;
  const stops = useMemo(() => heatStops(tokens), [tokens]);
  const revolts = useMemo(() => revoltPlaces(state), [state]);
  return placeList(layout)
    .filter((p) => markerShown(p, stop, highlights))
    .map((p) => {
      return (
        <Sinking key={p.id} id={p.id} peel={peel}>
          <mesh
            geometry={MARKER}
            position={lifted(p)}
            scale={BODIES[p.body].r < 1 ? 0.12 : 0.2}
            dispose={null}
            onClick={click(() => {
              onPick(p.id);
            })}
            {...hover(onHover, p.id)}
          >
            <meshBasicMaterial color={cssRgb(heatRgb(state.world.locations[p.id]?.unrest ?? 0, stops))} />
          </mesh>
          <PlaceRing place={p} revolt={revolts.has(p.id)} textures={textures} reduced={reduced} />
        </Sinking>
      );
    });
}

// ---- Standards ----

/** A fallen house's banner leans over by 20° and fades to 35%. */
const FALLEN = { opacity: 0.35, tilt: (-20 * Math.PI) / 180 } as const;

function Standard({
  s,
  state,
  stop,
  tokens,
  onPick,
  onHover,
}: { s: StandardLayout; onPick: (id: FacId) => void } & Pick<MarksProps, 'state' | 'stop' | 'tokens' | 'onHover'>) {
  const faction = state.world.factions[s.id];
  if (!faction) return null;
  const torn = faction.kind === 'rebellion';
  const letter = shortHouse(s.id, faction.name).charAt(0);
  const h = standardBaseScale(s.power) * standardScaleAt(stop);
  return (
    <sprite
      position={s.pos}
      scale={[h * BANNER_ASPECT, h, 1]}
      center-x={0.5}
      center-y={0}
      onClick={click(() => {
        onPick(s.id);
      })}
      {...hover(onHover, s.id)}
    >
      <spriteMaterial
        map={bannerTexture({ letter, temperament: torn ? null : faction.temperament }, tokens)}
        transparent
        depthWrite={false}
        sizeAttenuation={false}
        opacity={s.alive ? 1 : FALLEN.opacity}
        rotation={s.alive ? 0 : FALLEN.tilt}
      />
    </sprite>
  );
}

function Tethers({ state, layout, tokens }: Pick<MarksProps, 'state' | 'layout' | 'tokens'>) {
  const geometry = useMemo(
    () =>
      new BufferGeometry().setFromPoints(
        tethers(state, layout).flatMap(([a, b]) => [new Vector3(...a), new Vector3(...b)]),
      ),
    [state, layout],
  );
  useEffect(
    () => () => {
      geometry.dispose();
    },
    [geometry],
  );
  return (
    <lineSegments geometry={geometry}>
      <lineBasicMaterial color={tokens.textMuted} transparent opacity={0.28} />
    </lineSegments>
  );
}

export function Standards(props: MarksProps & { dropped: ReadonlySet<string>; onPick: (id: FacId) => void }) {
  const { state, layout, stop, tokens, dropped, onPick, onHover } = props;
  return (
    <>
      <Tethers state={state} layout={layout} tokens={tokens} />
      {standardList(layout)
        .filter((s) => !dropped.has(s.id))
        .map((s) => (
          <Standard key={s.id} s={s} state={state} stop={stop} tokens={tokens} onPick={onPick} onHover={onHover} />
        ))}
    </>
  );
}

// ---- Halos ----

/** Wide enough to clear the ring of a place in revolt. */
const PLACE_HALO = 0.064;

/** Two gold rings on the selection, one dashed ring on what a picked event refs. Drawn over everything. */
export function Halos(
  props: Pick<MarksProps, 'layout' | 'stop' | 'highlights' | 'textures' | 'peel'> & {
    dropped: ReadonlySet<string>;
    places: boolean;
    standards: boolean;
  },
) {
  const { layout, stop, highlights, textures, peel, dropped, places, standards } = props;
  const marks = [
    ...(places ? placeList(layout) : [])
      .filter((p) => markerShown(p, stop, highlights))
      .map((p) => ({ id: p.id, pos: lifted(p), size: PLACE_HALO, centerY: 0.5 })),
    ...(standards ? standardList(layout) : [])
      .filter((s) => !dropped.has(s.id))
      .map((s) => ({
        id: s.id,
        pos: s.pos,
        size: standardBaseScale(s.power) * standardScaleAt(stop) * 1.15,
        centerY: -0.12,
      })),
  ].filter((m) => isHighlighted(highlights, m.id));
  return marks.map((m) => (
    <Sinking key={m.id} id={m.id} peel={peel}>
      <sprite position={m.pos} scale={m.size} center-x={0.5} center-y={m.centerY} renderOrder={2}>
        <spriteMaterial
          map={highlights.selected === m.id ? textures.selectedRing : textures.eventRing}
          transparent
          depthTest={false}
          depthWrite={false}
          sizeAttenuation={false}
        />
      </sprite>
    </Sinking>
  ));
}
