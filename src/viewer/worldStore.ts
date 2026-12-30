// The Living World Viewer store (ARCHITECTURE.md §10.2, §10.3): the computed history, the playback cursor, the
// selection, the graph filters and the sandbox interventions. A zustand vanilla store, so it is testable without React;
// the UI wraps it with `useStore`.
//
// `history[i]` is the state at the start of season i (history[0] = newGame). Advancing FROM history[t] applies the
// interventions scheduled for turn t. Playing forward from a past cursor keeps the already-computed future: with the
// same seed and the same input log the engine regenerates it identically, so keeping it is equivalent to discarding
// and recomputing. Only a change to the input log (an intervention added or removed) makes it stale, and then exactly
// the states after the intervention's turn are dropped and recomputed.
//
// If the engine throws, every season computed so far stays, playback stops, and `crash` says what happened. The cursor
// is never left outside the history.

import { createStore, type StoreApi } from 'zustand/vanilla';
import { advanceWorld, asSeen, newGame, type GameState, type Intervention, type ScheduledIntervention } from '../sim';
import type { CanonBook, WorldContent } from '../sim';
import { DEFAULT_FILTERS as DEFAULT_GRAPH_FILTERS, type GraphFilters } from './graph/types';
import { buildLayout } from './scene/layout';
import { stopFor, stopForEvent } from './scene/navigation';
import { LENSES, SYSTEM_STOP, type CameraStop, type Lens } from './scene/types';
import type { OpenedRun } from './runs';
import { eventEntities, eventTypeLabel } from './selectors';

export { EDGE_TYPES, NODE_TYPES, type EdgeType, type NodeType } from './graph/types';

export type Speed = 1 | 4 | 16;

/** What `select` takes: something in the world, or a chronicle event. */
export interface Selection {
  kind: 'node' | 'event';
  id: string;
}

/** The store keeps the two apart, so picking an event leaves the selected house or place selected. */
export interface Picked {
  selection: { kind: 'node'; id: string } | null;
  /** The picked chronicle event's id. */
  event: string | null;
}

/** The graph filters (node and edge types, defined in graph/types.ts) plus the chronicle's tag filter. */
export interface ViewerFilters extends GraphFilters {
  tags: readonly string[];
}

/** NPCs are hidden by default (§10 sketch); every edge type is shown; no tag filter. */
export const DEFAULT_FILTERS: ViewerFilters = { ...DEFAULT_GRAPH_FILTERS, tags: [] };

export const DEFAULT_MAX_SEASONS = 500;

export type ViewerTab = 'worlds' | 'ledgers' | 'society' | 'fate' | 'books' | 'compare';

/** View state (§10.3): which tab, where the camera is, whether the panels are hidden, which lenses are on. */
export interface ViewState {
  tab: ViewerTab;
  stop: CameraStop;
  cinematic: boolean;
  /** Always in LENSES order. */
  lenses: readonly Lens[];
}

export const DEFAULT_VIEW: ViewState = { tab: 'worlds', stop: SYSTEM_STOP, cinematic: false, lenses: [...LENSES] };

/** The engine threw while playing out season `turn`, the last one in the history. */
export interface Crash {
  turn: number;
  message: string;
}

/**
 * What the world on screen is held against, always the same seed on the same season (viewer.md § Two worlds): the other
 * kind of world, the same one as if the player had never lived, or the same one with no interventions.
 */
export type Comparison = 'books' | 'unplayed' | 'untouched';

/** The other world on the season on screen, or why it never got there. */
export type OtherWorld = { state: GameState; crash: null } | { state: null; crash: Crash };

/** Seasons the timeline runs on after a played game's last one: ten years. */
export const AFTER_RUN_SEASONS = 40;

/** The played game on the timeline. Its seasons are fixed: only what comes after its last one is the viewer's. */
export interface Run {
  /** The save it came from, for the address bar; null for a file. */
  slot: string | null;
  name: string;
  lastTurn: number;
}

export interface WorldViewerState extends Picked {
  seed: number;
  /** Index = turn. Never longer than maxSeasons + 1. */
  history: readonly GameState[];
  cursor: number;
  playing: boolean;
  speed: Speed;
  filters: ViewerFilters;
  /** The input log, in the order the user added them. */
  interventions: readonly ScheduledIntervention[];
  /** The played game being shown, or null for a world without a player. */
  run: Run | null;
  /** What happens in the books, to hold any world against; null when the content has none. */
  book: CanonBook | null;
  /** The last turn the store will compute. */
  maxSeasons: number;
  view: ViewState;
  /** Set while the cursor rests on a season the engine couldn't play out; any way on from it clears this. */
  crash: Crash | null;
  /** The comparison the viewer picked; null, or one that no longer applies, means the first of comparisons(). */
  comparing: Comparison | null;

  /** The world to compare with, worked out when asked for; null when there is nothing to compare with. */
  otherWorld: () => OtherWorld | null;
  compareWith: (comparison: Comparison) => void;
  /** Another seed's world, of the same kind: it follows the books if this one does. */
  newSeed: (seed: number) => void;
  /** The other world of the same seed, on the same season (docs/CANON_MODE.md). A played game stays as it was lived. */
  setFollowBooks: (on: boolean) => void;
  /** Shows a played game, at its last season; the world goes on from there without the player. */
  openRun: (run: OpenedRun) => void;
  /** The same season of the same seed, as if the player had never lived. */
  closeRun: () => void;
  stepForward: () => void;
  stepBack: () => void;
  scrubTo: (turn: number) => void;
  play: () => void;
  pause: () => void;
  togglePlay: () => void;
  setSpeed: (speed: Speed) => void;
  /** Called by the playback loop each interval: when playing, advances `speed` seasons. */
  tick: () => void;
  /**
   * Selects a node, or picks an event beside the selected node; null clears both. Unless `fly` is false (a click inside the 3D view), the camera moves to it in the
   * same action: a place → its Place stop, a house → its world, an event → its place, world or a Frame of every world.
   */
  select: (selection: Selection | null, options?: { fly?: boolean }) => void;
  /** Drops the picked event and its highlights; the selection and the camera stay. */
  clearEvent: () => void;
  setFilters: (filters: Partial<ViewerFilters>) => void;
  addIntervention: (turn: number, action: Intervention) => void;
  removeIntervention: (index: number) => void;
  setTab: (tab: ViewerTab) => void;
  setStop: (stop: CameraStop) => void;
  toggleCinematic: () => void;
  toggleLens: (lens: Lens) => void;
}

export type WorldStore = StoreApi<WorldViewerState>;

/** The engine's step. Tests swap it for one that throws. */
export type Advance = typeof advanceWorld;

export interface WorldStoreOptions {
  content: WorldContent;
  seed: number;
  maxSeasons?: number;
  /** Start in canon mode. */
  canon?: boolean;
  advance?: Advance;
}

/** The state the viewer is showing. */
export function currentState(s: Pick<WorldViewerState, 'history' | 'cursor'>): GameState {
  const state = s.history[s.cursor];
  if (state === undefined) throw new Error(`cursor ${String(s.cursor)} outside history`);
  return state;
}

/** Whether the world on screen is in canon mode. It is read from the world itself, so the two can't disagree. */
export const followsBooks = (s: Pick<WorldViewerState, 'history'>): boolean => s.history[0]?.canon !== undefined;

/** The comparisons that say something about the world on screen, the most telling first. */
export function comparisons(s: Pick<WorldViewerState, 'run' | 'interventions' | 'book'>): Comparison[] {
  const all: Comparison[] = [];
  if (s.run) all.push('unplayed');
  if (s.interventions.length > 0) all.push('untouched');
  if (!s.run && s.book) all.push('books');
  return all;
}

/** The comparison being shown. */
export function comparisonOf(s: Pick<WorldViewerState, 'run' | 'interventions' | 'book' | 'comparing'>) {
  const all = comparisons(s);
  return all.find((c) => c === s.comparing) ?? all[0] ?? null;
}

export function canStepBack(s: Pick<WorldViewerState, 'cursor'>): boolean {
  return s.cursor > 0;
}

/** True when the cursor sits on the last season the store will compute (maxSeasons). */
export function atEnd(s: Pick<WorldViewerState, 'cursor' | 'maxSeasons'>): boolean {
  return s.cursor >= s.maxSeasons;
}

function interventionsFor(log: readonly ScheduledIntervention[], turn: number): Intervention[] {
  return log.filter((i) => i.turn === turn).map((i) => i.action);
}

/** Everything needed to see the crash again, as JSON; null when there isn't one. */
export function crashRepro(s: Pick<WorldViewerState, 'crash' | 'seed' | 'history' | 'interventions'>): string | null {
  if (!s.crash) return null;
  const { turn: season, message: error } = s.crash;
  const canon = followsBooks(s) ? { canon: true } : {};
  return JSON.stringify({ seed: s.seed, ...canon, season, interventions: s.interventions, error }, null, 2);
}

// Typed minimally so this compiles without DOM or Node types.
const host = globalThis as unknown as { console: { error: (...args: unknown[]) => void } };

interface Extended {
  history: readonly GameState[];
  crash: { turn: number; error: unknown } | null;
}

/**
 * Returns `history` extended (never shortened) so that index `target` exists, or as far as the engine gets before it
 * throws. Earlier entries keep their identity.
 */
function extendTo(
  history: readonly GameState[],
  log: readonly ScheduledIntervention[],
  target: number,
  advance: Advance,
): Extended {
  if (target < history.length) return { history, crash: null };
  const out = history.slice();
  for (let last = out[out.length - 1]; out.length <= target && last !== undefined;) {
    try {
      last = advance(last, interventionsFor(log, last.turn));
    } catch (error) {
      return { history: out, crash: { turn: last.turn, error } };
    }
    out.push(last);
  }
  return { history: out, crash: null };
}

/** Where the camera goes for a selection, or null to stay (Colors, unknown ids, events not yet reached). */
function stopForSelection(state: GameState, selection: Selection): CameraStop | null {
  const layout = buildLayout(state);
  if (selection.kind === 'node') return stopFor(selection.id, layout, state.npcs);
  const event = state.chronicle.find((e) => e.id === selection.id);
  if (!event) return null;
  return stopForEvent(eventEntities(state, event.id), layout, eventTypeLabel(event.type));
}

const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.trunc(n)));

export function createWorldStore({
  content,
  seed,
  maxSeasons: seedSeasons = DEFAULT_MAX_SEASONS,
  canon: startCanon = false,
  advance = advanceWorld,
}: WorldStoreOptions): WorldStore {
  const book = content.canon ?? null;
  const fresh = (s: number, canon: boolean) => ({
    seed: s,
    history: [newGame({ seed: s, content, canon: canon && book !== null })] as readonly GameState[],
    cursor: 0,
    playing: false,
    interventions: [] as readonly ScheduledIntervention[],
    selection: null,
    event: null,
    crash: null,
    run: null as Run | null,
    maxSeasons: seedSeasons,
  });

  return createStore<WorldViewerState>()((set, get) => {
    /**
     * Puts the cursor on `target`, computing forward from `history`, or on the season that crashed on the way. Stops
     * playing at maxSeasons or at a crash.
     */
    const computeTo = (history: readonly GameState[], log: readonly ScheduledIntervention[], target: number) => {
      const { seed: current, playing, maxSeasons } = get();
      const to = extendTo(history, log, target, advance);
      if (!to.crash) {
        set({
          interventions: log,
          history: to.history,
          cursor: target,
          playing: playing && target < maxSeasons,
          crash: null,
        });
        return;
      }
      const { turn, error } = to.crash;
      host.console.error(`The world crashed at season ${String(turn)} (seed ${String(current)})`, error);
      set({
        interventions: log,
        history: to.history,
        cursor: to.history.length - 1,
        playing: false,
        crash: { turn, message: messageOf(error) },
      });
    };

    /** Moves the cursor to `turn` (clamped), computing forward as needed; stops playing at maxSeasons. */
    const goTo = (turn: number) => {
      const { history, interventions, maxSeasons } = get();
      computeTo(history, interventions, clamp(turn, 0, maxSeasons));
    };

    /** Replaces the input log: drops states after `fromTurn` and recomputes back up to the current cursor. */
    const changeLog = (log: readonly ScheduledIntervention[], fromTurn: number) => {
      const { history, cursor, crash } = get();
      if (crash && fromTurn > crash.turn) {
        set({ interventions: log }); // the world still breaks before it gets that far
        return;
      }
      computeTo(history.slice(0, fromTurn + 1), log, cursor);
    };

    // The other world is a function of the world on screen, so it is kept here and never set: it can't fall out of step.
    let other: { key: readonly unknown[]; history: readonly GameState[] } | null = null;
    let shown: { of: readonly unknown[]; world: OtherWorld } | null = null;
    const same = (a: readonly unknown[] | undefined, b: readonly unknown[]) =>
      a?.length === b.length && a.every((x, i) => x === b[i]);

    const otherWorld = (): OtherWorld | null => {
      const s = get();
      const kind = comparisonOf(s);
      const start = s.history[0];
      if (!kind || !start) return null;
      const log = kind === 'untouched' ? [] : s.interventions;
      const key = [kind, start, log.length > 0 ? log : null];
      if (!same(other?.key, key)) {
        const lived = kind === 'untouched' && s.run ? s.history.slice(0, s.run.lastTurn + 1) : null;
        const canon = kind === 'books' ? !followsBooks(s) : followsBooks(s);
        const from = kind === 'untouched' ? [start] : [newGame({ seed: s.seed, content, canon })];
        other = { key, history: lived ?? from };
        shown = null;
      }
      const of = [currentState(s)];
      if (!other || (shown && same(shown.of, of))) return shown?.world ?? null;
      const to = extendTo(other.history, log, s.cursor, advance);
      other.history = to.history;
      const state = to.history[s.cursor];
      const last = s.run ? s.history[s.run.lastTurn] : undefined;
      // A game still going keeps its secret on both sides (sim/events/mask.ts).
      const veiled = state && last?.status === 'playing' && { ...state, player: last.player, flags: last.flags };
      const seen = veiled && asSeen(veiled) !== veiled ? { ...asSeen(veiled), player: state.player } : state;
      const crash = { turn: to.crash?.turn ?? s.cursor, message: messageOf(to.crash?.error) };
      shown = { of, world: seen ? { state: seen, crash: null } : { state: null, crash } };
      return shown.world;
    };

    return {
      ...fresh(seed, startCanon),
      book,
      comparing: null,
      otherWorld,
      compareWith: (comparing) => {
        set({ comparing });
      },
      speed: 1,
      filters: DEFAULT_FILTERS,

      view: DEFAULT_VIEW,

      newSeed: (s) => {
        // A new world: the camera goes home; the tab, lenses and cinematic mode are the viewer's, so they stay.
        set({ ...fresh(s, followsBooks(get())), view: { ...get().view, stop: SYSTEM_STOP } });
      },
      setFollowBooks: (on) => {
        const { seed: current, cursor, run, view } = get();
        if (run || !book || on === followsBooks(get())) return;
        set({ ...fresh(current, on), view: { ...view, stop: SYSTEM_STOP } });
        goTo(cursor);
      },
      openRun: ({ slot, seasons }) => {
        const last = seasons[seasons.length - 1];
        if (!last) return;
        const lastTurn = seasons.length - 1;
        set({
          ...fresh(last.seed, false),
          history: seasons,
          cursor: lastTurn,
          run: { slot, name: last.player?.name ?? '', lastTurn },
          maxSeasons: Math.max(lastTurn, Math.min(seedSeasons, lastTurn + AFTER_RUN_SEASONS)),
          view: { ...get().view, stop: SYSTEM_STOP },
        });
      },
      closeRun: () => {
        const { seed: current, cursor, run, view } = get();
        if (!run) return;
        set({ ...fresh(current, followsBooks(get())), view: { ...view, stop: SYSTEM_STOP } });
        goTo(cursor);
      },
      stepForward: () => {
        goTo(get().cursor + 1);
      },
      stepBack: () => {
        goTo(get().cursor - 1);
      },
      scrubTo: goTo,
      play: () => {
        set({ playing: get().cursor < get().maxSeasons, crash: null });
      },
      pause: () => {
        set({ playing: false });
      },
      togglePlay: () => {
        if (get().playing) get().pause();
        else get().play();
      },
      setSpeed: (speed) => {
        set({ speed });
      },
      tick: () => {
        const { playing, cursor, speed } = get();
        if (playing) goTo(cursor + speed);
      },
      select: (selection, { fly = true } = {}) => {
        const stop = fly && selection ? stopForSelection(currentState(get()), selection) : null;
        const picked: Partial<Picked> = !selection
          ? { selection: null, event: null }
          : selection.kind === 'event'
            ? { event: selection.id }
            : { selection: { kind: 'node', id: selection.id } };
        set(stop ? { ...picked, view: { ...get().view, stop } } : picked);
      },
      clearEvent: () => {
        set({ event: null });
      },
      setFilters: (filters) => {
        set({ filters: { ...get().filters, ...filters } });
      },
      addIntervention: (turn, action) => {
        if (!Number.isInteger(turn) || turn < (get().run?.lastTurn ?? 0)) return;
        changeLog([...get().interventions, { turn, action }], turn);
      },
      removeIntervention: (index) => {
        const log = get().interventions;
        const removed = log[index];
        if (removed === undefined) return;
        changeLog(
          log.filter((_, i) => i !== index),
          removed.turn,
        );
      },
      setTab: (tab) => {
        set({ view: { ...get().view, tab } });
      },
      setStop: (stop) => {
        set({ view: { ...get().view, stop } });
      },
      toggleCinematic: () => {
        const { view } = get();
        set({ view: { ...view, cinematic: !view.cinematic } });
      },
      toggleLens: (lens) => {
        const { view } = get();
        const on = view.lenses.includes(lens);
        set({ view: { ...view, lenses: LENSES.filter((l) => (l === lens ? !on : view.lenses.includes(l))) } });
      },
    };
  });
}
