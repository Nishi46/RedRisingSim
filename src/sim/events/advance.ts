// The game turn (ARCHITECTURE.md §6, full game mode). advance() resolves the waiting card's choice, follows a chain
// within the scene, checks end states, then either shows the season's second card (an eligible world reaction not yet
// shown this season) or lets the world tick and draws the next season's first card. Pure: same state and choice,
// same next state. The rendered result of the choice is kept in state.lastResult (see CardResult).

import { produce } from 'immer';
import { CARDS_PER_SEASON_MAX, MAX_IDLE_SEASONS } from '../constants';
import type { GameState, GameStatus, PendingEvent } from '../types';
import { worldTick } from '../world/tick';
import { evaluateAll, requirePlayer } from './conditions';
import { describeCondition } from './describe';
import type { ChoiceDef, EventContext, EventDef } from './dsl';
import { applyEffects, newResolution, oddsWord } from './effects';
import { lookupEvent, type EventRegistry } from './registry';
import { castAndCheck, drawCard, eligibleOfKind, pendingFor, pickWeighted } from './select';
import { render } from './template';

export type OddsWord = ReturnType<typeof oddsWord>;

/** A choice as the UI shows it. */
export interface ChoiceView {
  label: string;
  enabled: boolean;
  /** Why it's disabled, in plain words; only when it is. */
  reason?: string;
  /** The odds of each top-level roll in its effects, in order. */
  odds: OddsWord[];
}

/** The waiting card as the UI shows it: rendered with its cast. */
export interface PendingView {
  event: string;
  title: string;
  text: string;
  choices: ChoiceView[];
}

/** Starts play on a state with a player and no card: draws the first card, letting the world run until one is eligible. */
export function startGame(state: GameState, events: EventRegistry): GameState {
  requirePlayer(state, 'startGame');
  if (state.status !== 'playing') throw new Error(`startGame: the game has ended (${state.status})`);
  if (state.pending !== null) throw new Error(`startGame: a card is already waiting (${state.pending.event})`);
  return drawSeasonOpener({ ...state, lastResult: null }, events);
}

/** Resolves the waiting card with the chosen option and moves the game to the next card or an ending. */
export function advance(state: GameState, input: { choice: number }, events: EventRegistry): GameState {
  if (state.status !== 'playing') throw new Error(`advance: the game has ended (${state.status})`);
  const pending = state.pending;
  if (pending === null) throw new Error('advance: there is no pending card to choose on');
  const def = lookupEvent(events, pending.event, 'advance: the pending card');
  const ctx = contextOf(pending);
  const choice = def.choices[input.choice];
  if (!Number.isInteger(input.choice) || choice === undefined) {
    throw new Error(
      `advance: ${def.id} has no choice ${String(input.choice)} (choices are 0..${String(def.choices.length - 1)})`,
    );
  }
  const failing = firstFailing(state, choice, ctx);
  if (failing !== null) {
    throw new Error(`advance: choice ${String(input.choice)} of ${def.id} is disabled: Needs ${failing}`);
  }

  const out = newResolution();
  const resolved = produce(state, (draft) => {
    applyEffects(draft, choice.effects, ctx, out);
    draft.pending = null;
    draft.lastResult = {
      event: def.id,
      choice: input.choice,
      turn: state.turn,
      texts: [
        ...(choice.resultText === undefined ? [] : [render(choice.resultText, draft, ctx.cast)]),
        ...out.texts.map((t) => render(t, draft, ctx.cast)),
      ],
      endText: out.end ? render(out.end.text, draft, ctx.cast) : null,
    };
  });

  // An `end` effect ends the game at once. Otherwise a chain keeps the scene going: the meters are only checked
  // when the scene's last card resolves, so a scene can give the player a last chance (§9).
  if (out.end) return resolved;
  if (out.chain !== null) return drawChain(resolved, events, out.chain, def.id);
  const ended = endStatus(resolved);
  if (ended !== null) return { ...resolved, status: ended };

  if (resolved.seasonCards < CARDS_PER_SEASON_MAX) {
    const second = drawWorldReaction(resolved, events, resolved.seasonCards + 1);
    if (second !== null) return show(resolved, second, true);
  }
  return drawSeasonOpener(worldTick(resolved), events);
}

/** The waiting card as the UI shows it, or null when there is none. */
export function getPending(state: GameState, events: EventRegistry): PendingView | null {
  const pending = state.pending;
  if (pending === null || state.status !== 'playing') return null;
  const def = lookupEvent(events, pending.event, 'getPending: the pending card');
  const ctx = contextOf(pending);
  const player = requirePlayer(state, 'getPending');
  return {
    event: def.id,
    title: render(def.title, state, ctx.cast),
    text: render(def.text, state, ctx.cast),
    choices: def.choices.map((c) => {
      const failing = firstFailing(state, c, ctx);
      const odds = c.effects.flatMap((e) => (e.k === 'roll' ? [oddsWord(player.stats[e.stat], e.dc)] : []));
      const label = render(c.label, state, ctx.cast);
      return failing === null
        ? { label, enabled: true, odds }
        : { label, enabled: false, reason: `Needs ${failing}`, odds };
    }),
  };
}

function contextOf(pending: PendingEvent): EventContext {
  return { event: pending.event, cast: pending.cast, causes: pending.causes };
}

/** The first unmet requirement of a choice, described, or null when it can be taken. */
function firstFailing(state: GameState, choice: ChoiceDef, ctx: EventContext): string | null {
  const failed = (choice.requires ?? []).find((c) => !evaluateAll(state, [c], ctx));
  return failed === undefined ? null : describeCondition(state, failed, ctx.cast);
}

/** health 0 → dead, exposure 100 → exposed, morale 0 → broken; null while the player holds. */
function endStatus(state: GameState): GameStatus | null {
  const p = requirePlayer(state, 'end-state check');
  if (p.health <= 0) return 'dead';
  if (p.exposure >= 100) return 'exposed';
  if (p.morale <= 0) return 'broken';
  return null;
}

/** Puts the card up and records it as fired. A chained card doesn't take a new slot of the season. */
function show(state: GameState, card: PendingEvent, newSlot: boolean): GameState {
  return produce(state, (draft) => {
    draft.pending = card;
    if (newSlot) draft.seasonCards += 1;
    const record = draft.eventHistory[card.event];
    draft.eventHistory[card.event] = { lastFired: draft.turn, count: (record?.count ?? 0) + 1 };
  });
}

/** The chained card. It's only checked against its own conditions and cast; failing them is a content error. */
function drawChain(state: GameState, events: EventRegistry, id: string, from: string): GameState {
  const def: EventDef = lookupEvent(events, id, `advance: ${from} chains`);
  const cast = castAndCheck(state, def);
  if (cast === null) {
    throw new Error(`Content error: ${from} chains to ${def.id}, but its conditions or cast fail in this state`);
  }
  return show(state, pendingFor(state, def, cast), false);
}

/** An eligible world card not shown this season, weighted, or null. */
function drawWorldReaction(state: GameState, events: EventRegistry, slot: number): PendingEvent | null {
  const shown = (d: EventDef) => state.eventHistory[d.id]?.lastFired === state.turn;
  const pick = pickWeighted(state, eligibleOfKind(state, events, 'world', shown), `world:${String(slot)}`);
  return pick ? pendingFor(state, pick.def, pick.cast) : null;
}

/** The first card of the season; while none is eligible the world runs on, up to MAX_IDLE_SEASONS seasons. */
function drawSeasonOpener(state: GameState, events: EventRegistry): GameState {
  let s: GameState = state.seasonCards === 0 ? state : { ...state, seasonCards: 0 };
  for (let idle = 0; ; idle++) {
    const card = drawCard(s, events, 1);
    if (card !== null) return show(s, card, true);
    if (idle >= MAX_IDLE_SEASONS) {
      throw new Error(
        `No eligible event card for ${String(MAX_IDLE_SEASONS)} seasons (turn ${String(s.turn)}, act ${String(s.act)}): ` +
          'the content needs an ambient card that is always eligible',
      );
    }
    s = worldTick(s);
  }
}
