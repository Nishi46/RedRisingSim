// Event effects (ARCHITECTURE.md §8): what a chosen option does, applied in order to an Immer draft. Changes to the
// world (a location's meters, a death) are written to the chronicle, so world causality includes the player. Rolls draw
// from the 'events' stream keyed by the card and the roll's position in it, so they are deterministic and independent.

import { emit } from '../chronicle';
import {
  ACT_STARTED_FLAG,
  actStartedFlag,
  LOC_METER_MAX,
  LOC_METER_MIN,
  EPILOGUE_ACT,
  ODDS_LIKELY_MIN,
  ODDS_RISKY_MIN,
  OPINION_MAX,
  OPINION_MIN,
  PLAYER_METER_MAX,
  PLAYER_METER_MIN,
  REPUTATION_MAX,
  REPUTATION_MIN,
  RISING_GARRISON,
  ROLL_DIE_SIDES,
  STAT_MAX,
  STAT_MIN,
  UNMASKED_FLAG,
} from '../constants';
import { rngFor } from '../rng';
import type { Act, EndStatus, EntityId, GameState, Location, LocId, Npc } from '../types';
import { clamp } from '../world/helpers';
import { makePeace, openMarch, startRising, takePlace } from '../world/rising';
import { cardTag, changeGarrison, endWars, forceFaction, resolveFac, startWar } from './command';
import { requirePlayer, resolveLoc } from './conditions';
import type { Effect, EventContext, LocRef } from './dsl';
import { hasSecret, isUnmasked } from './exposure';
import { familyAnswers } from './family';
import { enrol, sortClass } from './institute';
import { remember } from './memory';
import { render } from './template';
import { travel } from './travel';

/** What applying a choice's effects produced, beyond the state itself. */
export interface Resolution {
  /** Roll pass/fail texts, in the order they happened. */
  texts: string[];
  /** The next card in the same scene; the last `chain` wins. */
  chain: string | null;
  end: { status: EndStatus; text: string } | null;
  /** The war is over ('settle'): the next card comes at once, with no season between. */
  settled: boolean;
}

export function newResolution(): Resolution {
  return { texts: [], chain: null, end: null, settled: false };
}

/** The chance that d(ROLL_DIE_SIDES) + stat ≥ dc. */
export function rollChance(stat: number, dc: number): number {
  const faces = ROLL_DIE_SIDES - Math.max(1, dc - stat) + 1;
  return clamp(faces, 0, ROLL_DIE_SIDES) / ROLL_DIE_SIDES;
}

/** The odds as the UI shows them: a word, not a number. */
export function oddsWord(stat: number, dc: number): 'likely' | 'risky' | 'desperate' {
  const p = rollChance(stat, dc);
  if (p >= ODDS_LIKELY_MIN) return 'likely';
  if (p >= ODDS_RISKY_MIN) return 'risky';
  return 'desperate';
}

export function applyEffects(draft: GameState, effects: readonly Effect[], ctx: EventContext, out: Resolution): void {
  applyList(draft, effects, ctx, out, '');
}

function applyList(draft: GameState, effects: readonly Effect[], ctx: EventContext, out: Resolution, prefix: string) {
  effects.forEach((effect, i) => {
    applyOne(draft, effect, ctx, out, prefix === '' ? String(i) : `${prefix}.${String(i)}`);
  });
}

function applyOne(draft: GameState, e: Effect, ctx: EventContext, out: Resolution, path: string): void {
  switch (e.k) {
    case 'stat': {
      const p = requirePlayer(draft, "effect 'stat'");
      p.stats[e.stat] = clamp(p.stats[e.stat] + e.d, STAT_MIN, STAT_MAX);
      return;
    }
    case 'player': {
      const p = requirePlayer(draft, "effect 'player'");
      // Everyone knows already: there is nothing left to give away, or to hide.
      if (e.field === 'exposure' && isUnmasked(draft)) return;
      p[e.field] = clamp((p[e.field] ?? 0) + e.d, PLAYER_METER_MIN, PLAYER_METER_MAX);
      return;
    }
    case 'flag':
      draft.flags[e.flag] = e.v;
      return;
    case 'bump': {
      const now = draft.flags[e.flag] ?? 0;
      if (typeof now !== 'number')
        throw new Error(`event ${ctx.event}: effect 'bump' needs flag '${e.flag}' to be a number, not ${String(now)}`);
      draft.flags[e.flag] = clamp(now + e.d, e.min, e.max);
      return;
    }
    case 'loc':
      changeLocation(draft, e, ctx);
      return;
    case 'rep': {
      const p = requirePlayer(draft, "effect 'rep'");
      if (!draft.world.factions[e.fac])
        throw new Error(`event ${ctx.event}: effect 'rep' names unknown faction ${e.fac}`);
      p.reputation[e.fac] = clamp((p.reputation[e.fac] ?? 0) + e.d, REPUTATION_MIN, REPUTATION_MAX);
      return;
    }
    case 'opinion': {
      const npc = castNpc(draft, ctx, e.role);
      if (npc) npc.opinionOfPlayer = clamp(npc.opinionOfPlayer + e.d, OPINION_MIN, OPINION_MAX);
      return;
    }
    case 'npcTag': {
      const npc = castNpc(draft, ctx, e.role);
      if (npc && !npc.tags.includes(e.tag)) npc.tags.push(e.tag);
      return;
    }
    case 'remember': {
      const npc = castNpc(draft, ctx, e.role);
      if (npc) remember(npc, e.kind, draft.turn, ctx.event, e.note);
      return;
    }
    case 'reveal': {
      const npc = castNpc(draft, ctx, e.role);
      if (npc && hasSecret(draft)) npc.knowsSecret = true;
      return;
    }
    case 'kill':
      kill(draft, e, ctx);
      return;
    case 'move': {
      const p = requirePlayer(draft, "effect 'move'");
      travel(draft, p, locationOf(draft, e.to, ctx).id);
      return;
    }
    case 'roll': {
      const p = requirePlayer(draft, "effect 'roll'");
      const die = rngFor(draft, 'events', `${ctx.event}#${path}`).int(1, ROLL_DIE_SIDES);
      const passed = die + p.stats[e.stat] >= e.dc;
      const text = passed ? e.passText : e.failText;
      if (text !== undefined) out.texts.push(text);
      applyList(draft, passed ? e.pass : e.fail, ctx, out, path);
      return;
    }
    case 'chain':
      out.chain = e.event;
      return;
    case 'chronicle':
      emit(draft, {
        type: 'story',
        scope: e.scope ?? 'player',
        text: render(e.text, draft, ctx.cast, ctx.place),
        refs: [...Object.values(ctx.cast).sort(), ...(ctx.place === undefined ? [] : [ctx.place])],
        causes: [...(ctx.causes ?? [])],
        tags: [cardTag(ctx)],
      });
      return;
    case 'setAct':
      beginAct(draft, e.act);
      return;
    case 'carve':
      requirePlayer(draft, "effect 'carve'").presentedColor = e.presentAs;
      return;
    case 'end':
      draft.status = e.status;
      out.end = { status: e.status, text: e.text };
      return;
    case 'settle':
      draft.ending = { status: e.status, text: render(e.text, draft, ctx.cast, ctx.place) };
      out.texts.push(e.text);
      out.settled = true;
      makePeace(draft, ctx.causes ?? [], [cardTag(ctx)]);
      beginAct(draft, EPILOGUE_ACT);
      return;
    case 'close': {
      const { ending } = draft;
      if (!ending) throw new Error(`event ${ctx.event}: 'close' needs an ending that 'settle' kept`);
      draft.status = ending.status;
      out.end = { status: ending.status, text: e.text ?? ending.text };
      return;
    }
    case 'enrol':
      enrol(draft, ctx);
      return;
    case 'sort':
      sortClass(draft, e.house, ctx);
      return;
    case 'force':
      forceFaction(draft, e.fac, e.field, e.d, ctx);
      return;
    case 'garrison':
      changeGarrison(draft, locationOf(draft, e.loc, ctx).id, e.d, ctx);
      return;
    case 'war':
      if (e.op === 'start') {
        const target = e.target === 'contested' ? e.target : resolveRef(draft, e.target, ctx);
        startWar(draft, e.attacker, e.defender, target, ctx);
      } else endWars(draft, e.between, ctx);
      return;
    case 'rising':
      startRising(draft, ctx.causes ?? [], [cardTag(ctx)]);
      return;
    case 'take': {
      const by = resolveFac(draft, e.by);
      const loc = locationOf(draft, e.loc, ctx).id;
      if (by !== null) takePlace(draft, loc, by, e.garrison ?? RISING_GARRISON, ctx.causes ?? [], [cardTag(ctx)]);
      return;
    }
    case 'march':
      openMarch(draft, locationOf(draft, e.on, ctx).id, ctx.causes ?? [], [cardTag(ctx)]);
      return;
    case 'unmask':
      requirePlayer(draft, "effect 'unmask'").exposure = PLAYER_METER_MIN;
      draft.flags[UNMASKED_FLAG] = true;
      familyAnswers(draft, ctx);
      return;
  }
}

function beginAct(draft: GameState, act: Act): void {
  if (draft.act !== act) {
    draft.flags[ACT_STARTED_FLAG] = draft.turn;
    draft.flags[actStartedFlag(act)] = draft.turn;
  }
  draft.act = act;
}

/** The id a LocRef names; 'place' on a card that has none is a content error. */
function resolveRef(draft: GameState, ref: LocRef, ctx: EventContext): LocId {
  const id = resolveLoc(draft, ref, ctx.place, `event ${ctx.event}: 'here'`);
  if (id === null) throw new Error(`event ${ctx.event}: an effect names 'place', but the card has no place`);
  return id;
}

function locationOf(draft: GameState, ref: LocRef, ctx: EventContext): Location {
  const id = resolveRef(draft, ref, ctx);
  const loc = draft.world.locations[id];
  if (!loc) throw new Error(`event ${ctx.event}: unknown location ${id}`);
  return loc;
}

/** The NPC playing `role`, or null if the role is unbound (optional and unmatched). */
function castNpc(draft: GameState, ctx: EventContext, role: string): Npc | null {
  const id = ctx.cast[role];
  if (id === undefined) return null;
  const npc = draft.npcs[id];
  if (!npc) throw new Error(`event ${ctx.event}: role ${role} is bound to unknown NPC ${id}`);
  return npc;
}

const FIELD_NAMES = { unrest: 'Unrest', oppression: 'Oppression', resentment: 'Resentment' } as const;

function changeLocation(draft: GameState, e: Effect & { k: 'loc' }, ctx: EventContext): void {
  const loc = locationOf(draft, e.loc, ctx);
  const from = loc[e.field];
  const to = clamp(from + e.d, LOC_METER_MIN, LOC_METER_MAX);
  if (to === from) return;
  loc[e.field] = to;
  emit(draft, {
    type: 'story',
    scope: 'player',
    text: `${FIELD_NAMES[e.field]} ${to > from ? 'rose' : 'fell'} at ${loc.name}.`,
    refs: [loc.id],
    deltas: [{ entity: loc.id, field: e.field, from, to }],
    causes: [...(ctx.causes ?? [])],
    tags: [cardTag(ctx)],
  });
}

/**
 * The NPC dies. `cause` reads as the rest of the sentence after the name ("was crushed in the cave-in"). A dead
 * leader is replaced by the npcs system at the next world tick, which finds this event as the succession's cause.
 */
function kill(draft: GameState, e: Effect & { k: 'kill' }, ctx: EventContext): void {
  const npc = castNpc(draft, ctx, e.role);
  if (!npc?.alive) return;
  npc.alive = false;
  const faction = npc.faction ? draft.world.factions[npc.faction] : undefined;
  const role = faction?.alive && faction.leader === npc.id ? `, head of ${faction.name},` : '';
  const cause = e.cause.trim();
  const refs: EntityId[] = [npc.id, npc.location];
  if (npc.faction) refs.push(npc.faction);
  emit(draft, {
    type: 'npc_death',
    scope: 'player',
    text: `${npc.name}${role} ${cause}${/[.!?]$/.test(cause) ? '' : '.'}`,
    refs,
    deltas: [{ entity: npc.id, field: 'alive', from: 1, to: 0 }],
    causes: [...(ctx.causes ?? [])],
    tags: [cardTag(ctx)],
  });
}
