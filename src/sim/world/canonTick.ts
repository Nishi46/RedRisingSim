// The pull of canon mode (docs/CANON_MODE.md): each season every beat that is due and possible has its chance, and one
// that comes is carried out through the engine's own machinery: a war is an ordinary conflict, a new head an ordinary
// succession, the rising Act 4's. How a beat is read afterwards, the shield and the steer are in canon.ts.

import { emit, findCause } from '../chronicle';
import { RISING_HOME } from '../constants';
import { rngFor } from '../rng';
import type {
  CanonAct,
  CanonBeat,
  CanonBook,
  CanonDeed,
  CanonNeed,
  CanonShift,
  Delta,
  EventId,
  FacId,
  GameState,
  LocId,
} from '../types';
import { asPlayed, CANON_TAG, hasCome, progressOf, runsHere, tagOf, windowOf } from './canon';
import { openWar } from './declare';
import { nearestWeakest } from './factionAI';
import {
  adjustRelation,
  clampMeter,
  controlledLocations,
  getFaction,
  getLocation,
  isAtWar,
  isPlayed,
  midSentence,
  relation,
} from './helpers';
import { seat } from './npcs';
import { startRising } from './rising';

/** Each beat that is due and possible has its chance, in the book's order, so one can follow another in a season. */
export function canonTick(draft: GameState): void {
  const book = draft.canon;
  if (!book) return;
  for (const written of book.beats) {
    const beat = asPlayed(draft, written);
    const due = windowOf(draft, beat);
    if (draft.turn < due.from || draft.turn > due.until || !runsHere(draft, beat)) continue;
    if (hasCome(progressOf(draft, beat)) || !isPossible(draft, book, beat)) continue;
    if (rngFor(draft, 'canon', beat.id).chance(seasonChance({ ...due, chance: beat.chance }, draft.turn)))
      bringAbout(draft, book, beat);
  }
}

/**
 * The chance this season, given that the beat hasn't come: every season of the window is as likely as any other to be
 * the one, and by its end the beat has come with probability `beat.chance`.
 */
export function seasonChance(beat: Pick<CanonBeat, 'from' | 'until' | 'chance'>, turn: number): number {
  const share = beat.chance / (beat.until - beat.from + 1);
  return share / (1 - share * (turn - beat.from));
}

function isPossible(state: GameState, book: CanonBook, beat: CanonBeat): boolean {
  // Nothing is ever done to the character somebody is playing.
  if (beat.does.some((d) => 'npc' in d && isPlayed(state, d.npc))) return false;
  if (!beat.does.every((d) => canDo(state, d))) return false;
  if (!beat.needs.every((n) => isMet(state, n))) return false;
  return (beat.after ?? []).every((id) => {
    const earlier = book.beats.find((b) => b.id === id);
    return !earlier || !runsHere(state, earlier) || hasCome(progressOf(state, earlier));
  });
}

/** Whether the acts that can fail would work now; a death or a shift that has nothing to change is passed over. */
function canDo(state: GameState, d: CanonDeed): boolean {
  const world = state.world;
  switch (d.k) {
    case 'war':
      return isAtWar(world, d.a, d.b) || warPlan(state, d.a, d.b) !== null;
    case 'seat': {
      const f = world.factions[d.fac];
      return f?.alive === true && state.npcs[d.npc]?.alive === true && f.leader !== d.npc && !isPlayed(state, f.leader);
    }
    case 'rising':
      return (
        !world.rising &&
        !world.peace &&
        world.factions.fac_sons?.alive === true &&
        world.locations[RISING_HOME] !== undefined
      );
    default:
      return true;
  }
}

/** Who would attack whom, and where: `a` attacks if `b` has land to take, else the other way round. */
function warPlan(state: GameState, a: FacId, b: FacId): { attacker: FacId; defender: FacId; target: LocId } | null {
  const world = state.world;
  if (!world.factions[a]?.alive || !world.factions[b]?.alive) return null;
  for (const [attacker, defender] of [
    [a, b],
    [b, a],
  ] as const) {
    const target = nearestWeakest(world, attacker, controlledLocations(world, defender));
    if (target) return { attacker, defender, target: target.id };
  }
  return null;
}

function isMet(state: GameState, need: CanonNeed): boolean {
  switch (need.k) {
    case 'alive':
      return state.npcs[need.npc]?.alive === true;
    case 'anyAlive':
      return need.npcs.some((id) => state.npcs[id]?.alive === true);
    case 'dead':
      return state.npcs[need.npc]?.alive === false;
    case 'standing': {
      const f = state.world.factions[need.fac];
      return f?.alive === true && state.npcs[f.leader]?.alive === true;
    }
    case 'leads': {
      const f = state.world.factions[need.fac];
      return f?.alive === true && f.leader === need.npc && state.npcs[need.npc]?.alive === true;
    }
    case 'holds':
      return need.loc
        ? state.world.locations[need.loc]?.controller === need.fac
        : controlledLocations(state.world, need.fac).length > 0;
    case 'member': {
      const n = state.npcs[need.npc];
      return n?.alive === true && n.faction === need.fac;
    }
    case 'atWar':
      return isAtWar(state.world, need.a, need.b);
    case 'tagged':
      return state.npcs[need.npc]?.tags.includes(need.tag) === true;
    case 'act':
      return state.act === need.is;
  }
}

function bringAbout(draft: GameState, book: CanonBook, beat: CanonBeat): void {
  const tags = [CANON_TAG, tagOf(beat)];
  const causes: (EventId | null)[] = [
    ...(beat.after ?? []).flatMap((id) => {
      const earlier = book.beats.find((b) => b.id === id);
      return earlier ? progressOf(draft, earlier).events.slice(-1) : [];
    }),
    ...(beat.causes ?? []).map((c) => findCause(draft, c.entity, c.type)),
  ];
  const deltas = beat.does.flatMap((d) => (isAct(d) ? [] : shift(draft, d)));
  let first: EventId | null = null;
  if (beat.line) first = emit(draft, { ...beat.line, refs: [...beat.line.refs], causes, deltas, tags });
  for (const d of beat.does) {
    if (!isAct(d)) continue;
    const id = act(draft, d, first ? [first] : causes.filter((c) => c !== null), tags);
    // With no line, the first thing done carries what else moved.
    if (!first && id) draft.chronicle.find((e) => e.id === id)?.deltas.push(...deltas);
    first ??= id;
  }
}

const isAct = (d: CanonDeed): d is CanonAct => d.k === 'kill' || d.k === 'war' || d.k === 'seat' || d.k === 'rising';

/** Does one act and returns the event it wrote, or null if there was nothing left to do. */
function act(draft: GameState, d: CanonAct, causes: EventId[], tags: string[]): EventId | null {
  const world = draft.world;
  switch (d.k) {
    case 'kill': {
      const npc = draft.npcs[d.npc];
      if (!npc?.alive) return null;
      npc.alive = false;
      return emit(draft, {
        type: 'npc_death',
        text: d.text,
        refs: [npc.id, ...(npc.faction ? [npc.faction] : []), ...(d.at ? [d.at] : [])],
        causes,
        deltas: [{ entity: npc.id, field: 'alive', from: 1, to: 0 }],
        tags,
      });
    }
    case 'war': {
      const plan = isAtWar(world, d.a, d.b) ? null : warPlan(draft, d.a, d.b);
      if (!plan) return null;
      const { attacker, defender, target } = plan;
      const names = [getFaction(world, attacker).name, midSentence(getFaction(world, defender).name)] as const;
      return openWar(draft, {
        id: `cfl_${String(draft.turn)}_${attacker}_${defender}_canon`,
        attacker,
        defender,
        target,
        text: d.text ?? `${names[0]} declared war on ${names[1]} and marched on ${getLocation(world, target).name}.`,
        causes,
        tags,
      });
    }
    case 'seat':
      return seat(draft, d.fac, d.npc, causes, tags, d.text);
    case 'rising':
      return startRising(draft, causes, tags);
  }
}

/** Makes one change and returns what it moved. Anything that isn't in this world is passed over. */
function shift(draft: GameState, d: CanonShift): Delta[] {
  const world = draft.world;
  switch (d.k) {
    case 'loc': {
      const l = world.locations[d.loc];
      if (!l) return [];
      const from = l[d.field];
      l[d.field] = clampMeter(from + d.d);
      return [{ entity: l.id, field: d.field, from, to: l[d.field] }];
    }
    case 'cells': {
      const from = world.sonsCells[d.loc] ?? 0;
      const to = Math.max(0, from + d.d);
      world.sonsCells[d.loc] = to;
      return [{ entity: d.loc, field: 'sonsCells', from, to }];
    }
    case 'relation': {
      const from = relation(world, d.a, d.b);
      adjustRelation(world, d.a, d.b, d.d);
      return [{ entity: d.a, field: `relation:${d.b}`, from, to: relation(world, d.a, d.b) }];
    }
    case 'reserve': {
      const f = world.factions[d.fac];
      if (!f?.alive) return [];
      const from = f.reserve;
      f.reserve = Math.max(0, from + d.d);
      return [{ entity: f.id, field: 'reserve', from, to: f.reserve }];
    }
    case 'npc': {
      const n = draft.npcs[d.npc];
      if (!n?.alive) return [];
      if (d.faction !== undefined) n.faction = d.faction;
      if (d.location !== undefined) n.location = d.location;
      if (d.tags) n.tags = [...new Set([...n.tags, ...d.tags])];
      return [];
    }
  }
}
