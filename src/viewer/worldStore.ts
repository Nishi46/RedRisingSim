// The Living World Viewer store (ARCHITECTURE.md §10.2, §10.3): the computed history, the playback cursor, the
// selection, the graph filters and the sandbox interventions. A zustand vanilla store, so it is testable without React;
// the UI wraps it with `useStore`.
//
// `history[i]` is the state at the start of season i (history[0] = newGame). Advancing FROM history[t] applies the
// interventions scheduled for turn t. Playing forward from a past cursor keeps the already-computed future: with the
// same seed and the same input log the engine regenerates it identically, so keeping it is equivalent to discarding
// and recomputing. Only a change to the input log (an intervention added or removed) makes it stale, and then exactly
// the states after the intervention's turn are dropped and recomputed.

import { createStore, type StoreApi } from 'zustand/vanilla';
import { advanceWorld, newGame, type GameState, type Intervention, type ScheduledIntervention } from '../sim';
import type { WorldContent } from '../sim';
import { DEFAULT_FILTERS as DEFAULT_GRAPH_FILTERS, type GraphFilters } from './graph/types';
import { buildLayout } from './scene/layout';
import { stopFor, stopForEvent } from './scene/navigation';
import { LENSES, SYSTEM_STOP, type CameraStop, type Lens } from './scene/types';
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

export type ViewerTab = 'worlds' | 'ledgers' | 'society' | 'fate';

/** View state (§10.3): which tab, where the camera is, whether the panels are hidden, which lenses are on. */
export interface ViewState {
  tab: ViewerTab;
  stop: CameraStop;
  cinematic: boolean;
  /** Always in LENSES order. */
  lenses: readonly Lens[];
}

export const DEFAULT_VIEW: ViewState = { tab: 'worlds', stop: SYSTEM_STOP, cinematic: false, lenses: [...LENSES] };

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
  /** The last turn the store will compute. */
  maxSeasons: number;
  view: ViewState;

  newSeed: (seed: number) => void;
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

export interface WorldStoreOptions {
  content: WorldContent;
  seed: number;
  maxSeasons?: number;
}

/** The state the viewer is showing. */
export function currentState(s: Pick<WorldViewerState, 'history' | 'cursor'>): GameState {
  const state = s.history[s.cursor];
  if (state === undefined) throw new Error(`cursor ${String(s.cursor)} outside history`);
  return state;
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

/** Returns `history` extended (never shortened) so that index `target` exists. Earlier entries keep their identity. */
function extendTo(
  history: readonly GameState[],
  log: readonly ScheduledIntervention[],
  target: number,
): readonly GameState[] {
  if (target < history.length) return history;
  const out = history.slice();
  for (let last = out[out.length - 1]; out.length <= target && last !== undefined;) {
    last = advanceWorld(last, interventionsFor(log, last.turn));
    out.push(last);
  }
  return out;
}

/** Where the camera goes for a selection, or null to stay (Colors, unknown ids, events not yet reached). */
function stopForSelection(state: GameState, selection: Selection): CameraStop | null {
  const layout = buildLayout(state);
  if (selection.kind === 'node') return stopFor(selection.id, layout, state.npcs);
  const event = state.chronicle.find((e) => e.id === selection.id);
  if (!event) return null;
  return stopForEvent(eventEntities(state, event.id), layout, eventTypeLabel(event.type));
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.trunc(n)));

export function createWorldStore({ content, seed, maxSeasons = DEFAULT_MAX_SEASONS }: WorldStoreOptions): WorldStore {
  const fresh = (s: number) => ({
    seed: s,
    history: [newGame({ seed: s, content })] as readonly GameState[],
    cursor: 0,
    playing: false,
    interventions: [] as readonly ScheduledIntervention[],
    selection: null,
    event: null,
  });

  return createStore<WorldViewerState>()((set, get) => {
    /** Moves the cursor to `turn` (clamped), computing forward as needed; stops playing at maxSeasons. */
    const goTo = (turn: number) => {
      const { history, interventions, playing } = get();
      const cursor = clamp(turn, 0, maxSeasons);
      set({
        history: extendTo(history, interventions, cursor),
        cursor,
        playing: playing && cursor < maxSeasons,
      });
    };

    /** Replaces the input log: drops states after `fromTurn` and recomputes back up to the current cursor. */
    const changeLog = (log: readonly ScheduledIntervention[], fromTurn: number) => {
      const { history, cursor } = get();
      const kept = history.slice(0, Math.min(history.length, fromTurn + 1));
      set({ interventions: log, history: extendTo(kept, log, cursor) });
    };

    return {
      ...fresh(seed),
      speed: 1,
      filters: DEFAULT_FILTERS,
      maxSeasons,

      view: DEFAULT_VIEW,

      newSeed: (s) => {
        // A new world: the camera goes home; the tab, lenses and cinematic mode are the viewer's, so they stay.
        set({ ...fresh(s), view: { ...get().view, stop: SYSTEM_STOP } });
      },
      stepForward: () => {
        goTo(get().cursor + 1);
      },
      stepBack: () => {
        goTo(get().cursor - 1);
      },
      scrubTo: goTo,
      play: () => {
        set({ playing: get().cursor < maxSeasons });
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
        if (!Number.isInteger(turn) || turn < 0) return;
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
