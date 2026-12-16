// The flat map's data layer: tethers, arcs, the He-3 lane, place diamonds and house standards, encoded as tokens.md
// says. Clicking a mark does what its caption does; the captions are the keyboard path.

import { heatColor } from '../../panels/ledgers/frame';
import { houseStyle } from '../../panels/ledgers/houseStyle';
import { DIAMOND, HALO_STEP, PLACE_RING, num, type Halo, type Point } from './geometry';
import type { FlatModel, MapArc, PlaceMark, StandardMark } from './model';

/** Two gold rings on the selection, one dashed --event ring on what a picked event refs. */
function Rings({ at, r, halo }: { at: Point; r: number; halo: Halo }) {
  if (halo === null) return null;
  const ring = { cx: num(at.x), cy: num(at.y), fill: 'none' };
  if (halo === 'event')
    return (
      <circle
        {...ring}
        data-ring="event"
        r={num(r)}
        stroke="var(--color-event)"
        strokeWidth={2}
        strokeDasharray="5 4"
      />
    );
  return (
    <>
      <circle {...ring} data-ring="selected" r={num(r)} stroke="var(--color-accent)" strokeWidth={2} />
      <circle
        {...ring}
        data-ring="selected"
        r={num(r + HALO_STEP)}
        stroke="var(--color-accent)"
        strokeOpacity={0.5}
        strokeWidth={1.2}
      />
    </>
  );
}

function PlaceShape({ place, onPick }: { place: PlaceMark; onPick: () => void }) {
  const { x, y } = place.at;
  const d = DIAMOND;
  return (
    <g data-mark={place.id} data-halo={place.halo ?? undefined} className="cursor-pointer" onClick={onPick}>
      <title>{place.tip}</title>
      <circle cx={num(x)} cy={num(y)} r={PLACE_RING} fill="transparent" />
      {place.inRevolt && (
        <>
          <circle cx={num(x)} cy={num(y)} r={PLACE_RING * 1.6} fill="url(#flat-glow)" />
          {/* With a halo on, the revolt ring sits inside it. */}
          <circle
            data-ring="revolt"
            className="map2d-pulse"
            cx={num(x)}
            cy={num(y)}
            r={place.halo ? PLACE_RING - 3 : PLACE_RING}
            fill="none"
            stroke="var(--color-sons)"
            strokeWidth={2}
          />
        </>
      )}
      <path
        d={`M${num(x)} ${num(y - d)} L${num(x + d)} ${num(y)} L${num(x)} ${num(y + d)} L${num(x - d)} ${num(y)} Z`}
        style={{ fill: heatColor(place.unrest) }}
        stroke="var(--color-ring)"
        strokeWidth={1.5}
      />
      <Rings at={place.at} r={PLACE_RING} halo={place.halo} />
    </g>
  );
}

/** A swallowtail banner of w × h with its top edge centred on (0, 0), inset by `i` on every side. */
const swallowtail = (w: number, h: number, i = 0): string => {
  const x = w / 2 - i;
  return `M${num(-x)} ${num(i)} H${num(x)} V${num(h - i * 1.8)} L0 ${num(h * 0.76 - i)} L${num(-x)} ${num(h - i * 1.8)} Z`;
};
/** The Sons' banner: the same cloth with a ragged fly edge. */
const torn = (w: number, h: number): string => {
  const x = w / 2;
  return `M${num(-x)} 0 H${num(x)} L${num(x * 0.8)} ${num(h * 0.25)} L${num(x)} ${num(h * 0.43)} L${num(x * 0.72)} ${num(h * 0.65)} L${num(x * 0.9)} ${num(h * 0.9)} L0 ${num(h * 0.74)} L${num(-x)} ${num(h)} Z`;
};

function StandardShape({ mark, onPick }: { mark: StandardMark; onPick: () => void }) {
  const { banner, rebellion } = mark;
  const style = houseStyle({ kind: rebellion ? 'rebellion' : 'house', temperament: mark.temperament });
  const { w, h, top, foot } = banner;
  return (
    <g
      data-mark={mark.id}
      data-halo={mark.halo ?? undefined}
      data-fallen={mark.alive ? undefined : true}
      className="cursor-pointer"
      onClick={onPick}
    >
      <title>{mark.tip}</title>
      <rect x={num(foot.x - w / 2)} y={num(top.y)} width={num(w)} height={num(foot.y - top.y)} fill="transparent" />
      <g opacity={mark.alive ? undefined : 0.35}>
        <line
          x1={num(foot.x)}
          y1={num(top.y)}
          x2={num(foot.x)}
          y2={num(foot.y)}
          stroke={rebellion ? 'var(--color-sons)' : 'var(--color-text-muted)'}
          strokeWidth={1.2}
        />
        <g transform={`translate(${num(top.x)} ${num(top.y)})${mark.alive ? '' : ' rotate(20)'}`}>
          <path
            d={rebellion ? torn(w, h) : swallowtail(w, h)}
            style={{ fill: rebellion ? 'var(--world-crust-core)' : 'var(--color-glass-raised)' }}
            stroke={style.stroke}
            strokeWidth={style.double ? 1.4 : 2.5}
            strokeDasharray={rebellion ? undefined : style.dash}
          />
          {style.double && <path d={swallowtail(w, h, 4)} fill="none" stroke={style.stroke} strokeWidth={1.2} />}
          <text
            y={num(h * 0.54)}
            textAnchor="middle"
            className="font-display text-[15px] font-semibold select-none"
            fill={rebellion ? 'var(--color-sons)' : 'var(--color-text)'}
          >
            {mark.initial}
          </text>
        </g>
      </g>
      <Rings at={banner.centre} r={banner.halo} halo={mark.halo} />
    </g>
  );
}

const ARC_COLOR: Record<MapArc['kind'], string> = {
  war: 'var(--color-war)',
  revolt: 'var(--color-sons)',
  ally: 'var(--color-ally)',
  hostile: 'var(--color-war)',
};

export interface MarksProps {
  model: FlatModel;
  onPlace: (id: PlaceMark['id']) => void;
  onStandard: (id: StandardMark['id']) => void;
}

export function Marks({ model, onPlace, onStandard }: MarksProps) {
  return (
    <>
      <g stroke="var(--color-text-muted)" strokeOpacity={0.35} className="pointer-events-none">
        {model.standards.flatMap((s) =>
          s.tethers.map((t) => (
            <line
              key={`${s.id}:${t.id}`}
              x1={num(s.banner.foot.x)}
              y1={num(s.banner.foot.y)}
              x2={num(t.to.x)}
              y2={num(t.to.y)}
            />
          )),
        )}
      </g>
      {model.he3 && (
        <g
          data-layer="he3"
          className="pointer-events-none"
          fill="none"
          stroke="var(--color-he3)"
          strokeWidth={num(model.he3.width)}
          strokeDasharray="0.1 9.9"
          strokeLinecap="round"
        >
          {model.he3.paths.map((d) => (
            <path key={d} d={d} className="map2d-flow" />
          ))}
        </g>
      )}
      <g className="pointer-events-none" fill="none">
        {model.arcs.map((a) => (
          <path
            key={a.id}
            data-arc={a.kind}
            d={a.d}
            className={a.kind === 'war' || a.kind === 'revolt' ? 'map2d-pulse' : undefined}
            stroke={ARC_COLOR[a.kind]}
            strokeWidth={a.width}
            strokeDasharray={a.kind === 'hostile' ? '6 5' : undefined}
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </g>
      {model.places.map((p) => (
        <PlaceShape
          key={p.id}
          place={p}
          onPick={() => {
            onPlace(p.id);
          }}
        />
      ))}
      {model.standards.map((s) => (
        <StandardShape
          key={s.id}
          mark={s}
          onPick={() => {
            onStandard(s.id);
          }}
        />
      ))}
    </>
  );
}
