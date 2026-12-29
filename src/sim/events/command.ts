// Act 3's orders into the live world (ticket 6.1, docs/ACT3_STORY.md decision 3A). A card names a faction by id or as
// 'patron' / 'patronEnemy'; these resolve against the live state, and to nobody when the faction is missing or fallen.
// Each effect is written to the chronicle with the card's causes, so the viewer can trace a war back to the player's
// order. A war started here is an ordinary conflict: the world tick fights it, and ends it, like any other.

import { emit } from '../chronicle';
import { PATRON_FLAG, PEACE_RELATION_GAIN } from '../constants';
import type { Conflict, Delta, EntityId, FacId, Faction, GameState, LocId } from '../types';
import { adjustRelation, clampMeter, controlledLocations, isAtWar, midSentence, relation } from '../world/helpers';
import type { EventContext, FacRef } from './dsl';

/** Tags every chronicle entry an event writes with the card it came from. */
export const cardTag = (ctx: EventContext): string => `event:${ctx.event}`;

const possessive = (name: string): string => `${name}${name.endsWith('s') ? "'" : "'s"}`;

function living(state: GameState, id: string | undefined): Faction | null {
  if (id === undefined) return null;
  const f = state.world.factions[id as FacId];
  return f?.alive === true ? f : null;
}

const byId = (a: Conflict, b: Conflict): number => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/** The wars (not revolts) a faction is fighting, as attacker or defender, oldest (lowest id) first. */
function warsOf(state: GameState, fac: FacId): Conflict[] {
  return state.world.conflicts.filter((c) => c.kind === 'war' && (c.attacker === fac || c.defender === fac)).sort(byId);
}

/** The living faction a FacRef names now, or null for nobody. */
export function resolveFac(state: GameState, ref: FacRef): FacId | null {
  if (ref === 'patron') {
    const flag = state.flags[PATRON_FLAG];
    return typeof flag === 'string' ? (living(state, flag)?.id ?? null) : null;
  }
  if (ref === 'patronEnemy') {
    const patron = resolveFac(state, 'patron');
    if (patron === null) return null;
    const oldest = warsOf(state, patron)[0];
    if (!oldest) return null;
    return living(state, oldest.attacker === patron ? oldest.defender : oldest.attacker)?.id ?? null;
  }
  return living(state, ref)?.id ?? null;
}

/** Whether the faction a FacRef names is fighting any war now. False for nobody. */
export function atWar(state: GameState, ref: FacRef): boolean {
  const fac = resolveFac(state, ref);
  return fac !== null && warsOf(state, fac).length > 0;
}

/** How many places the faction a FacRef names holds, counting only `among` if given. 0 for nobody. */
export function placesHeld(state: GameState, ref: FacRef, among?: readonly LocId[]): number {
  const fac = resolveFac(state, ref);
  if (fac === null) return 0;
  return controlledLocations(state.world, fac).filter((l) => among === undefined || among.includes(l.id)).length;
}

/** The FacRef as a name for a phrase: the faction's name, or 'your patron' / "your patron's enemy" for nobody. */
export function facRefName(state: GameState, ref: FacRef): string {
  const fac = resolveFac(state, ref);
  if (fac !== null) return state.world.factions[fac]?.name ?? fac;
  if (ref === 'patron') return 'your patron';
  if (ref === 'patronEnemy') return "your patron's enemy";
  return state.world.factions[ref]?.name ?? ref;
}

/** Card refs: the entities named, then the card's cast, without repeats. */
function refsWith(ids: EntityId[], ctx: EventContext): EntityId[] {
  return [...new Set([...ids, ...Object.values(ctx.cast).sort()])];
}

const FORCE_WORDS = { reserve: 'reserve', power: 'power', wealth: 'wealth' } as const;

/** A faction's reserve, power or wealth: reserve and wealth floor at 0, power is 0..100 like every faction meter. */
export function forceFaction(
  draft: GameState,
  ref: FacRef,
  field: 'reserve' | 'power' | 'wealth',
  d: number,
  ctx: EventContext,
): void {
  const fac = resolveFac(draft, ref);
  const f = fac === null ? undefined : draft.world.factions[fac];
  if (!f) return;
  const from = f[field];
  const to = field === 'power' ? clampMeter(from + d) : Math.max(0, from + d);
  if (to === from) return;
  f[field] = to;
  emit(draft, {
    type: 'story',
    scope: 'player',
    text: `${possessive(f.name)} ${FORCE_WORDS[field]} ${to > from ? 'grew' : 'fell'} by your order.`,
    refs: refsWith([f.id], ctx),
    deltas: [{ entity: f.id, field, from, to }],
    causes: [...(ctx.causes ?? [])],
    tags: [cardTag(ctx)],
  });
}

/** A place's garrison, floored at 0. */
export function changeGarrison(draft: GameState, id: LocId, d: number, ctx: EventContext): void {
  const loc = draft.world.locations[id];
  if (!loc) throw new Error(`event ${ctx.event}: unknown location ${id}`);
  const from = loc.garrison;
  const to = Math.max(0, from + d);
  if (to === from) return;
  loc.garrison = to;
  emit(draft, {
    type: 'story',
    scope: 'player',
    text: `The garrison at ${loc.name} ${to > from ? 'grew' : 'shrank'} by your order.`,
    refs: refsWith([loc.controller, loc.id], ctx),
    deltas: [{ entity: loc.id, field: 'garrison', from, to }],
    causes: [...(ctx.causes ?? [])],
    tags: [cardTag(ctx)],
  });
}

/**
 * Opens a war the way faction AI does (a war_declared event, then the conflict with it as origin). 'contested' is the
 * defender's held place with the lowest garrison, ties by id. Nothing happens if a side is nobody, both are the same,
 * they are already at war, or the defender does not hold the target.
 */
export function startWar(
  draft: GameState,
  attackerRef: FacRef,
  defenderRef: FacRef,
  targetRef: LocId | 'contested',
  ctx: EventContext,
): void {
  const world = draft.world;
  const attacker = resolveFac(draft, attackerRef);
  const defender = resolveFac(draft, defenderRef);
  if (attacker === null || defender === null || attacker === defender) return;
  if (isAtWar(world, attacker, defender)) return;
  const held = controlledLocations(world, defender);
  const target =
    targetRef === 'contested'
      ? held.reduce<(typeof held)[number] | undefined>(
          (low, l) => (!low || l.garrison < low.garrison ? l : low),
          undefined,
        )
      : held.find((l) => l.id === targetRef);
  const a = world.factions[attacker];
  const b = world.factions[defender];
  if (!target || !a || !b) return;
  const origin = emit(draft, {
    type: 'war_declared',
    scope: 'player',
    text: `${a.name} declared war on ${midSentence(b.name)} and marched on ${target.name}.`,
    refs: refsWith([a.id, b.id, target.id], ctx),
    causes: [...(ctx.causes ?? [])],
    tags: [cardTag(ctx)],
  });
  world.conflicts.push({
    id: `cfl_${String(draft.turn)}_${a.id}_${b.id}_card`,
    kind: 'war',
    attacker: a.id,
    defender: b.id,
    target: target.id,
    startedTurn: draft.turn,
    defenderLossStreak: 0,
    origin,
  });
}

/** Ends every war between the two as the war system makes peace: a 'peace' event per war, and warmer relations. */
export function endWars(draft: GameState, between: readonly [FacRef, FacRef], ctx: EventContext): void {
  const world = draft.world;
  const x = resolveFac(draft, between[0]);
  const y = resolveFac(draft, between[1]);
  if (x === null || y === null || x === y) return;
  const ending = warsOf(draft, x).filter((c) => c.attacker === y || c.defender === y);
  if (ending.length === 0) return;
  for (const c of ending) {
    const a = world.factions[c.attacker];
    const b = world.factions[c.defender];
    const target = world.locations[c.target];
    if (!a || !b || !target) continue;
    const from = relation(world, a.id, b.id);
    adjustRelation(world, a.id, b.id, PEACE_RELATION_GAIN);
    const deltas: Delta[] = [{ entity: a.id, field: `relation:${b.id}`, from, to: relation(world, a.id, b.id) }];
    emit(draft, {
      type: 'peace',
      scope: 'player',
      text: `By your word, ${midSentence(a.name)} made peace with ${midSentence(b.name)} over ${target.name}.`,
      refs: refsWith([a.id, b.id, target.id], ctx),
      causes: [...(ctx.causes ?? []), c.origin],
      deltas,
      tags: [cardTag(ctx)],
    });
  }
  const ended = new Set(ending.map((c) => c.id));
  world.conflicts = world.conflicts.filter((c) => !ended.has(c.id));
}
