// The flat map's worlds (viewer.md § "The Worlds, flat fallback"): the Sun, the Core, Mars with its cutaway, the Belt
// break and the Rim. Decoration, except that a click on a world visits it; its caption is the real button.

import type { WorldId } from '../types';
import {
  BELT_X,
  ECLIPTIC_Y,
  FLAT_BODIES,
  FLAT_RING,
  STARS,
  VIEW,
  WEDGE_HALF_ANGLE,
  flatPlace,
  num,
  wedgePath,
} from './geometry';
import { placeLayouts } from '../layout';

const { sun, earth, luna, mars, phobos, saturn } = FLAT_BODIES;
const LUNA_ORBIT = Math.hypot(luna.x - earth.x, luna.y - earth.y);
const MINE = placeLayouts(['loc_lykos']).loc_lykos;
const MINE_AT = MINE ? flatPlace(MINE) : mars;

const Stop = ({ at, color, opacity }: { at: number; color: string; opacity?: number }) => (
  <stop offset={at} style={{ stopColor: `var(--${color})`, stopOpacity: opacity }} />
);

function Gradients() {
  return (
    <defs>
      <radialGradient id="flat-sun" r="50%">
        <Stop at={0} color="color-scene-sun" opacity={0.55} />
        <Stop at={1} color="color-scene-sun" opacity={0} />
      </radialGradient>
      <radialGradient id="flat-earth" cx="38%" cy="32%" r="75%">
        <Stop at={0} color="world-earth-lit" />
        <Stop at={0.6} color="world-earth" />
        <Stop at={1} color="world-earth-dark" />
      </radialGradient>
      <radialGradient id="flat-luna" cx="38%" cy="32%" r="75%">
        <Stop at={0} color="color-ring" />
        <Stop at={1} color="world-luna-dark" />
      </radialGradient>
      <radialGradient id="flat-mars" cx="42%" cy="34%" r="75%">
        <Stop at={0} color="world-mars-lit" />
        <Stop at={0.45} color="world-mars" />
        <Stop at={1} color="world-mars-dark" />
      </radialGradient>
      <radialGradient id="flat-terra" cx="40%" cy="30%" r="60%">
        <Stop at={0} color="world-mars-green" opacity={0.55} />
        <Stop at={1} color="world-mars-green" opacity={0} />
      </radialGradient>
      <radialGradient id="flat-atmosphere" r="50%">
        <Stop at={0.86} color="color-mars-rust" opacity={0} />
        <Stop at={0.93} color="color-mars-rust" opacity={0.4} />
        <Stop at={1} color="color-mars-rust" opacity={0} />
      </radialGradient>
      <radialGradient id="flat-saturn" cx="38%" cy="32%" r="75%">
        <Stop at={0} color="world-saturn-lit" />
        <Stop at={1} color="world-saturn-dark" />
      </radialGradient>
      <radialGradient id="flat-glow" r="50%">
        <Stop at={0} color="color-heat-100" opacity={0.7} />
        <Stop at={1} color="color-heat-100" opacity={0} />
      </radialGradient>
      <clipPath id="flat-wedge">
        <path d={wedgePath()} />
      </clipPath>
    </defs>
  );
}

const CRUST = [
  { r: 0.97, w: 10, color: '--world-crust-1' },
  { r: 0.85, w: 11, color: '--world-crust-2' },
  { r: 0.72, w: 14, color: '--world-crust-3' },
];

function Cutaway() {
  const a = (WEDGE_HALF_ANGLE * Math.PI) / 180;
  return (
    <>
      <g clipPath="url(#flat-wedge)">
        <rect
          x={mars.x - mars.r}
          y={mars.y}
          width={mars.r * 2}
          height={mars.r}
          style={{ fill: 'var(--world-crust-core)' }}
        />
        {CRUST.map((band) => (
          <circle
            key={band.r}
            cx={mars.x}
            cy={mars.y}
            r={mars.r * band.r}
            fill="none"
            strokeWidth={band.w}
            style={{ stroke: `var(${band.color})` }}
          />
        ))}
        <circle cx={MINE_AT.x} cy={MINE_AT.y} r={34} fill="url(#flat-glow)" />
      </g>
      <path d={wedgePath()} fill="none" stroke="var(--color-mars-rust)" strokeOpacity={0.55} />
      {/* The terraformed surface is only a skin over the crust. */}
      <path
        d={`M${num(mars.x - mars.r * Math.sin(a))} ${num(mars.y + mars.r * Math.cos(a))} A${String(mars.r)} ${String(mars.r)} 0 0 0 ${num(mars.x + mars.r * Math.sin(a))} ${num(mars.y + mars.r * Math.cos(a))}`}
        fill="none"
        strokeWidth={2.5}
        style={{ stroke: 'var(--world-mars-green)' }}
      />
    </>
  );
}

export function Backdrop({ onWorld }: { onWorld: (body: WorldId) => void }) {
  const world = (body: WorldId) => ({
    'data-body': body,
    className: 'cursor-pointer',
    onClick: () => {
      onWorld(body);
    },
  });
  return (
    <>
      <Gradients />
      <g fill="var(--color-text)">
        {STARS.map((s, i) => (
          <circle key={i} cx={num(s.x)} cy={num(s.y)} r={num(s.r)} opacity={num(s.o)} />
        ))}
      </g>
      <g fill="none" stroke="var(--color-text-faint)">
        <path
          d={`M0 ${String(ECLIPTIC_Y)} H${String(BELT_X - 14)} M${String(BELT_X + 14)} ${String(ECLIPTIC_Y)} H${String(VIEW.w)}`}
          strokeOpacity={0.2}
          strokeDasharray="2 8"
        />
        <path
          d={`M${String(BELT_X - 9)} ${String(ECLIPTIC_Y + 9)} l10 -18 M${String(BELT_X - 1)} ${String(ECLIPTIC_Y + 9)} l10 -18`}
          strokeOpacity={0.8}
        />
        <circle cx={earth.x} cy={earth.y} r={num(LUNA_ORBIT)} strokeOpacity={0.35} strokeDasharray="3 5" />
        <ellipse
          cx={mars.x}
          cy={mars.y}
          rx={236}
          ry={78}
          transform={`rotate(-21 ${String(mars.x)} ${String(mars.y)})`}
          strokeOpacity={0.35}
          strokeDasharray="3 5"
        />
      </g>
      <text
        x={BELT_X}
        y={ECLIPTIC_Y + 28}
        textAnchor="middle"
        className="font-sans text-[13px] italic"
        fill="var(--color-text-faint)"
      >
        the Belt
      </text>

      <circle cx={sun.x} cy={sun.y} r={sun.r * 2.1} fill="url(#flat-sun)" />
      <circle cx={sun.x} cy={sun.y} r={sun.r} fill="var(--color-scene-sun)" />
      <circle {...world('earth')} cx={earth.x} cy={earth.y} r={earth.r} fill="url(#flat-earth)" />
      <circle {...world('luna')} cx={luna.x} cy={luna.y} r={luna.r} fill="url(#flat-luna)" />

      <g {...world('mars')}>
        <circle cx={mars.x} cy={mars.y} r={num(mars.r * 1.09)} fill="url(#flat-atmosphere)" />
        <circle cx={mars.x} cy={mars.y} r={mars.r} fill="url(#flat-mars)" />
        <circle cx={mars.x} cy={mars.y} r={mars.r} fill="url(#flat-terra)" />
        <Cutaway />
      </g>
      <circle cx={phobos.x} cy={phobos.y} r={phobos.r} fill="url(#flat-luna)" />

      <g {...world('saturn')}>
        <ellipse
          cx={saturn.x}
          cy={saturn.y}
          rx={FLAT_RING.rx}
          ry={FLAT_RING.ry}
          transform={`rotate(${String(FLAT_RING.tilt)} ${String(saturn.x)} ${String(saturn.y)})`}
          fill="none"
          strokeWidth={3.5}
          style={{ stroke: 'var(--world-saturn-ring)' }}
        />
        <circle cx={saturn.x} cy={saturn.y} r={saturn.r} fill="url(#flat-saturn)" />
        {/* The near half of the ring passes in front of the disc. */}
        <path
          d={`M${String(saturn.x - FLAT_RING.rx)} ${String(saturn.y)} A${String(FLAT_RING.rx)} ${String(FLAT_RING.ry)} 0 0 0 ${String(saturn.x + FLAT_RING.rx)} ${String(saturn.y)}`}
          transform={`rotate(${String(FLAT_RING.tilt)} ${String(saturn.x)} ${String(saturn.y)})`}
          fill="none"
          strokeWidth={3.5}
          style={{ stroke: 'var(--world-saturn-ring)' }}
        />
        <g fill="var(--color-ring)">
          <circle cx={saturn.x - 58} cy={saturn.y - 34} r={3} />
          <circle cx={saturn.x + 60} cy={saturn.y + 34} r={2.6} />
          <circle cx={saturn.x + 48} cy={saturn.y - 46} r={2} />
        </g>
      </g>
    </>
  );
}
