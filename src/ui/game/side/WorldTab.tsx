// The World tab (Orbis; game.md § Side tabs): fog of war. Where you are comes in exact numbers; places you've left are
// frozen as of when you left; everywhere else is a rumour word, never a number or a bar. In Act 4 the war comes first.

import { useMemo, type ReactNode } from 'react';
import {
  behindResult,
  playerView,
  REVOLT_UNREST,
  RIOT_UNREST,
  seasonLabel,
  visibleWorld,
  warView,
  type Color,
  type ControllerRef,
  type HereView,
  type LocId,
  type VisibleWorld,
  type WarSide,
  type WarView,
} from '../../../sim';
import { useGame } from '../GameStoreContext';
import { Eyebrow, oneDecimal, ROW, ROW_LINE, RumourTag, SectionTitle, StandardGlyph, standardOf, Tag } from './parts';
import { WarSection } from './WarSection';

/** The heat bar's ticks follow the engine's thresholds, so the bar never disagrees with what happens. */
const RIOT_TICK = RIOT_UNREST;
const REVOLT_TICK = REVOLT_UNREST;

export interface WorldTabViewProps {
  world: VisibleWorld;
  act: number;
  startYear: number;
  /** Act 4: the player's side, the war, and the places that changed hands in the result on screen. */
  side?: WarSide | null;
  war?: WarView | null;
  changed?: ReadonlySet<LocId>;
  /** The Color the player was born: a Gold never hears it in the mines. */
  born?: Color;
  /** After the war: they are nowhere on the map, or dead. */
  gone?: boolean;
}

const NONE: ReadonlySet<LocId> = new Set();

/** A standard and a name: the controller's own name, or a place's name with its holder read out to screen readers. */
function Held({ controller, place }: { controller: ControllerRef; place?: string }) {
  return (
    <span>
      <StandardGlyph mark={standardOf(controller.mark)} />
      {place ?? controller.name}
      {place !== undefined && <span className="sr-only">, held by {controller.name}</span>}
    </span>
  );
}

function HeatBar({ unrest, band }: { unrest: number; band: string }) {
  const at = Math.max(0, Math.min(100, unrest));
  return (
    <div
      role="img"
      aria-label={`Unrest ${String(Math.round(unrest))}: ${band}. Riots start above ${String(RIOT_TICK)}, revolt above ${String(REVOLT_TICK)}.`}
      className="relative mt-1.5 mb-[18px] h-2 rounded-[1px] bg-[linear-gradient(90deg,var(--color-heat-0),var(--color-heat-25)_25%,var(--color-heat-50)_50%,var(--color-heat-75)_75%,var(--color-heat-100))]"
    >
      <span className="absolute -top-[3px] h-3.5 w-0.5 bg-text" style={{ left: `${String(at)}%` }} />
      {(
        [
          [RIOT_TICK, 'riot'],
          [REVOLT_TICK, 'revolt'],
        ] as const
      ).map(([x, label]) => (
        <span key={label} aria-hidden="true" className="absolute top-0" style={{ left: `${String(x)}%` }}>
          <span className="block h-3 w-px bg-text-faint" />
          {/* The two thresholds sit close together: riot's label hangs left of its tick, revolt's right. */}
          <span
            className={`absolute top-3 font-mono text-[9px] leading-[10px] font-medium whitespace-nowrap text-text-faint ${label === 'riot' ? 'right-0.5' : 'left-0.5'}`}
          >
            {label}
          </span>
        </span>
      ))}
    </div>
  );
}

function Stat({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={ROW}>
      <span className="text-xs text-text-muted">{label}</span>
      <span className="num font-mono tabular-nums">{children}</span>
    </div>
  );
}

function Here({ here, first, gone }: { here: HereView; first: boolean; gone: boolean }) {
  const what = gone ? 'where you were last' : 'you are here';
  return (
    <section aria-label={`${here.location.name}, ${gone ? what : 'where you are'}`}>
      <SectionTitle first={first}>
        {here.location.name} · {what}
      </SectionTitle>
      <div className="text-xs text-text-muted">
        held by <Held controller={here.controller} />
      </div>
      <div className={`${ROW_LINE} mt-2 grid-cols-[1fr_auto] gap-2 border-b-0`}>
        <span className="text-xs text-text-muted">Unrest</span>
        <span className="font-mono tabular-nums">{Math.round(here.unrest)}</span>
      </div>
      <HeatBar unrest={here.unrest} band={here.band} />
      <Stat label="Oppression">{Math.round(here.oppression)}</Stat>
      <Stat label="Garrison">{Math.round(here.garrison)}</Stat>
      {here.he3 && (
        <Stat label="He-3 this season">
          {here.he3.shipped === null
            ? `none yet / ${oneDecimal(here.he3.quota)}`
            : `${oneDecimal(here.he3.shipped)} / ${oneDecimal(here.he3.quota)}`}{' '}
          {here.he3.short && <Tag tone="he3">short</Tag>}{' '}
          {here.he3.route && <Tag tone="he3">{here.he3.route === 'cut' ? 'road cut' : 'long way'}</Tag>}
        </Stat>
      )}
    </section>
  );
}

export function WorldTabView({
  world,
  act,
  startYear,
  side = null,
  war = null,
  changed = NONE,
  born = 'red',
  gone = false,
}: WorldTabViewProps) {
  const ears =
    war?.phase === 'peace'
      ? 'What reaches you'
      : side === 'rising'
        ? 'What reaches the rising'
        : act >= 2 || born === 'gold'
          ? "What reaches a Gold's ears"
          : 'What reaches the mines';
  return (
    <div>
      <Eyebrow>Orbis</Eyebrow>
      {war && <WarSection war={war} changed={changed} />}
      <Here here={world.here} first={war === null} gone={gone} />
      {world.been.length > 0 && (
        <section aria-label="Where you've been">
          <SectionTitle>Where you've been</SectionTitle>
          <p className="m-0 mb-1 text-xs text-text-faint">
            Exact, but only as of when you left.{war && ' Who holds them now is above.'}
          </p>
          <ul className="m-0 list-none p-0">
            {world.been.map((b) => (
              <li key={b.location.id} className={ROW}>
                {/* Its frozen holder could contradict the map above. */}
                {war ? <span>{b.location.name}</span> : <Held controller={b.controller} place={b.location.name} />}
                <span className="font-mono tabular-nums">
                  unrest {Math.round(b.unrest)}{' '}
                  <span className="font-sans text-xs text-text-faint">as of {seasonLabel(b.asOfTurn, startYear)}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section aria-label="Elsewhere">
        <SectionTitle>Elsewhere</SectionTitle>
        <p className="m-0 mb-1 text-xs text-text-faint">{ears}: rumour, not numbers.</p>
        <ul className="m-0 list-none p-0">
          {world.rumours.map((r) => (
            <li key={r.location.id} className={ROW}>
              <Held controller={r.controller} place={r.location.name} />
              <span className="text-text-muted italic">
                {r.band}
                <RumourTag />
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

export function WorldTab() {
  const state = useGame((s) => s.game);
  const result = useGame((s) => s.result);
  // The result of the war's last card is still Act 4's.
  const view = useMemo(() => {
    if (!state) return null;
    const game = result ? behindResult(state, result.settlesWar === true) : state;
    const { act, side, trueColor, away, dead } = playerView(game);
    return { gone: away || dead, world: visibleWorld(game), act, side, born: trueColor, war: warView(game) };
  }, [state, result]);
  const changed = useMemo(
    () => new Set((result?.changes ?? []).flatMap((c) => (c.k === 'place' ? [c.location.id] : []))),
    [result],
  );
  if (!state || !view) return null;
  return <WorldTabView {...view} startYear={state.startYear} changed={changed} />;
}
