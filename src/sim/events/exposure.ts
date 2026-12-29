// Exposure (ticket 5.1, ARCHITECTURE.md §9). While the player passes (Act 2+, Carved), everyone who knows the secret
// and doesn't like the player enough talks a little every season; exposure crossing SUSPICION_EXPOSURE writes a
// 'suspicion' event that suspicion cards answer; at CONFRONT_EXPOSURE the confrontation card comes once as a last
// chance before the game ends as 'exposed'. The drift runs in the game turn only (gameTick), never in the world-only
// tick, so world runs (and the golden snapshot) don't change.

import { produce } from 'immer';
import { emit, findCause } from '../chronicle';
import {
  CONFRONT_EXPOSURE,
  INSTITUTE_HEAL_PER_SEASON,
  EPILOGUE_ACT,
  EXPOSURE_PER_LOOSE_KEEPER,
  EXPOSURE_PER_LOOSE_KEEPER_ACT3,
  EXPOSURE_PER_LOOSE_KEEPER_ACT4,
  KEEPER_SAFE_OPINION,
  PASSING_STRAIN_ACT3,
  PASSING_STRAIN_ACT4,
  PASSING_STRAIN_PER_SEASON,
  PLAYER_METER_MAX,
  PLAYER_METER_MIN,
  SUSPICION_EXPOSURE,
  TREASON_FLAG,
  UNMASKED_FLAG,
  WHISPERS_PER_SEASON,
} from '../constants';
import type { Act, EntityId, EventId, GameState, NpcId, PendingEvent } from '../types';
import { clamp, sortedIds } from '../world/helpers';
import { worldTick } from '../world/tick';
import type { EventDef } from './dsl';
import type { EventRegistry } from './registry';
import { eligibleCast, pendingFor } from './select';
import { fallBack } from './travel';

/** Set while the confrontation has been shown and exposure hasn't dropped below CONFRONT_EXPOSURE since. */
export const CONFRONTED_FLAG = 'exposure.confronted';

/** The player's secret is public (the 'unmask' effect), so exposure means nothing any more. */
export function isUnmasked(state: Pick<GameState, 'flags'>): boolean {
  return state.flags[UNMASKED_FLAG] === true;
}

/** There is something to find out about the player: what a Red is, or what a Gold has done (TREASON_FLAG). */
export function hasSecret(state: Pick<GameState, 'player' | 'flags'>): boolean {
  return state.player?.trueColor !== 'gold' || state.flags[TREASON_FLAG] === true;
}

/**
 * The player has a secret to keep, it isn't out, and somebody is still looking for it (not after the war). A Red is passing: Act 2 or later, presenting as a Color other than
 * their own. A Gold hides what they have done, in any act, once they have done it.
 */
export function isPassing(state: GameState): boolean {
  const p = state.player;
  if (p === null || state.act === EPILOGUE_ACT || isUnmasked(state)) return false;
  if (p.trueColor === 'gold') return hasSecret(state);
  return state.act >= 2 && p.presentedColor !== p.trueColor;
}

/** Living NPCs who know the secret and think less of the player than KEEPER_SAFE_OPINION, in id order. */
export function looseKeepers(state: GameState): NpcId[] {
  return sortedIds(state.npcs).filter((id) => {
    const npc = state.npcs[id];
    return npc?.alive === true && npc.knowsSecret && npc.opinionOfPlayer < KEEPER_SAFE_OPINION;
  });
}

/** What a season of passing costs by itself, and what each loose keeper adds, in this act. */
function seasonCosts(act: Act): { strain: number; talk: number } {
  if (act >= 4) return { strain: PASSING_STRAIN_ACT4, talk: EXPOSURE_PER_LOOSE_KEEPER_ACT4 };
  if (act === 3) return { strain: PASSING_STRAIN_ACT3, talk: EXPOSURE_PER_LOOSE_KEEPER_ACT3 };
  // Only a Gold can have a secret in Act 1, and at home nobody is watching yet.
  return { strain: act === 1 ? 0 : PASSING_STRAIN_PER_SEASON, talk: EXPOSURE_PER_LOOSE_KEEPER };
}

/** One season's strain and talk, while the player passes. */
export function driftExposure(draft: GameState): void {
  const p = draft.player;
  if (p === null || !isPassing(draft)) return;
  const keepers = looseKeepers(draft);
  const before = p.exposure;
  // Once suspicion has started, the whispers spread on their own until the player brings exposure back under the line.
  // The whispers are the Institute's rumour mill (Act 2); at court a named Peerless is questioned less (ticket 6.6).
  const whispers = before >= SUSPICION_EXPOSURE && draft.act < 3 ? WHISPERS_PER_SEASON : 0;
  // Every season of lying costs a little: a habit slips, a word comes out wrong. Cards have to win it back. A Gold of
  // rank (Act 3) is questioned less, so the strain drops; in Act 4 the war raises it again.
  const { strain, talk } = seasonCosts(draft.act);
  p.exposure = clamp(before + keepers.length * talk + whispers + strain, PLAYER_METER_MIN, PLAYER_METER_MAX);
  const causes = keepers.map((id) => findCause(draft, id, 'story'));
  noteSuspicion(draft, before, { refs: keepers, causes });
}

/** Gold medicine from Act 2 on: the Proctors patch students up, and in Act 3 rank brings its own doctors. */
export function healAtInstitute(draft: GameState): void {
  const p = draft.player;
  if (p === null || draft.act < 2) return;
  p.health = clamp(p.health + INSTITUTE_HEAL_PER_SEASON, PLAYER_METER_MIN, PLAYER_METER_MAX);
}

/**
 * The world tick of the game turn: the world's season, then Act 4's falling back from a lost town, the secret-keepers'
 * drift and Act 2's healing.
 */
export function gameTick(state: GameState): GameState {
  return produce(worldTick(state), (d) => {
    fallBack(d);
    driftExposure(d);
    healAtInstitute(d);
  });
}

/**
 * Writes the 'suspicion' event when exposure has just crossed SUSPICION_EXPOSURE upward from `before` while the
 * player passes. Its refs are the player's location and `by.refs` (who pushed it); returns its id, or null.
 */
export function noteSuspicion(
  draft: GameState,
  before: number,
  by: { refs: EntityId[]; causes: (EventId | null)[]; tags?: string[] },
): EventId | null {
  const p = draft.player;
  if (p === null || !isPassing(draft)) return null;
  if (!(before < SUSPICION_EXPOSURE && p.exposure >= SUSPICION_EXPOSURE)) return null;
  const place = draft.world.locations[p.location]?.name ?? p.location;
  return emit(draft, {
    type: 'suspicion',
    scope: 'player',
    text: `Whispers follow ${p.name} through ${place.replace(/^The /, 'the ')}.`,
    refs: [p.location, ...by.refs],
    causes: by.causes,
    tags: by.tags ?? [],
  });
}

/** Exposure has reached CONFRONT_EXPOSURE, and there is still a secret to lose. */
export function atConfrontation(state: GameState): boolean {
  return !isUnmasked(state) && (state.player?.exposure ?? 0) >= CONFRONT_EXPOSURE;
}

/** Forgets that the confrontation was shown once exposure is below CONFRONT_EXPOSURE again. */
export function clearConfronted(state: GameState): GameState {
  if (atConfrontation(state) || !(CONFRONTED_FLAG in state.flags)) return state;
  const flags = Object.fromEntries(Object.entries(state.flags).filter(([name]) => name !== CONFRONTED_FLAG));
  return { ...state, flags };
}

/**
 * The confrontation card to show now (the first eligible card with trigger 'confrontation', in id order), or null
 * when exposure is below CONFRONT_EXPOSURE, none is eligible, or it was already shown at this height.
 */
export function confrontationCard(state: GameState, events: EventRegistry): PendingEvent | null {
  if (!atConfrontation(state) || state.flags[CONFRONTED_FLAG] === true) return null;
  for (const id of Object.keys(events).sort()) {
    const def: EventDef | undefined = events[id];
    if (def?.trigger !== 'confrontation') continue;
    const cast = eligibleCast(state, def);
    if (cast !== null) return pendingFor(state, def, cast);
  }
  return null;
}
