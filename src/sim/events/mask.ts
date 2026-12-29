// Somebody who passes for what they aren't, and a player who doesn't know it (docs/GOLD_STORY.md, "Darrow in your
// class"). The record keeps the truth, for the engine and the viewer; `npc.mask` says what the world is shown instead.
// - publicFace() is what casting goes by, always: he passes whoever has found him out.
// - asSeen() is what the player's screens go by, until the player knows. Every selector that reads people or the
//   chronicle starts from it (selectors.ts), so there is one place to get right.
// What stays hidden, besides the mask: the events of the beats that made him (InOneGame.secret in src/content/canon.ts).

import { CARVED_TAG, DARROW_NPC, DARROW_TOLD_FLAG, FOUND_DARROW, HEIR_FOUND_FLAG, HEIR_NPC, LYKOS } from '../constants';
import type { CanonBeat, EventId, GameState, Npc, WorldEvent } from '../types';
import { CANON_TAG, tagOf } from '../world/canon';

/** Someone as the world sees them: themselves, or the mask they wear. */
export function publicFace(npc: Npc): Npc {
  if (!npc.mask) return npc;
  const { mask, ...rest } = npc;
  return {
    ...rest,
    color: mask.color,
    faction: npc.faction === mask.hiddenFaction ? null : npc.faction,
    tags: npc.tags.filter((t) => !mask.hiddenTags.includes(t)),
  };
}

/**
 * Somebody no card of the heir's Act 1 may cast unless it names them. The books may yet send Darrow to the Institute, and
 * a player who had met him as a digger would see that name again among their classmates.
 */
export const isSpokenFor = (state: Pick<GameState, 'player' | 'canon' | 'act'>, npc: Npc): boolean =>
  npc.id === DARROW_NPC && state.act === 1 && state.canon !== undefined && state.player?.npc === HEIR_NPC;

/** The secret of a beat in this player's game, or undefined: it has none, or it isn't in their game. */
const secretOf = (state: Pick<GameState, 'player'>, beat: CanonBeat) =>
  typeof beat.inGame === 'object' && beat.inGame.playing === state.player?.npc ? beat.inGame.secret : undefined;

/** There is nothing about this game that its player hasn't found out. */
export function knowsAll(state: Pick<GameState, 'player' | 'canon' | 'flags'>): boolean {
  if (state.flags[HEIR_FOUND_FLAG] === FOUND_DARROW || state.flags[DARROW_TOLD_FLAG] === true) return true;
  return !state.canon?.beats.some((b) => secretOf(state, b) !== undefined);
}

/** The game as its player knows it: the state itself, or a copy with the masks on and without what nobody told them. */
export function asSeen(state: GameState): GameState {
  if (knowsAll(state) || !state.canon) return state;
  const secret = state.canon.beats.filter((b) => secretOf(state, b) !== undefined);
  const unheard = new Set(secret.filter((b) => secretOf(state, b) === 'unheard').map(tagOf));
  const tags = new Set([CANON_TAG, ...secret.map(tagOf)]);
  const dropped = new Set<EventId>();
  const chronicle = state.chronicle.flatMap((e): WorldEvent[] => {
    if (e.tags.some((t) => unheard.has(t))) {
      dropped.add(e.id);
      return [];
    }
    const refs = e.refs.filter((r) => !e.refs.some((id) => isHiddenFaction(state, id, r)));
    const causes = e.causes.filter((c) => !dropped.has(c));
    const told = secret.some((b) => e.tags.includes(tagOf(b)));
    if (!told && refs.length === e.refs.length && causes.length === e.causes.length) return [e];
    return [{ ...e, refs, causes, tags: told ? e.tags.filter((t) => !tags.has(t)) : e.tags }];
  });
  return {
    ...state,
    chronicle,
    npcs: Object.fromEntries(Object.entries(state.npcs).map(([id, n]) => [id, n.mask ? publicFace(n) : notYet(n)])),
    // To the player these beats are part of their own story, as for the Reds.
    canon: { ...state.canon, beats: state.canon.beats.map((b) => (secret.includes(b) ? untold(b) : b)) },
  };
}

/** The faction somebody in this event secretly belongs to, so that naming both would tell. */
const isHiddenFaction = (state: GameState, id: string, faction: string): boolean =>
  state.npcs[id as Npc['id']]?.mask?.hiddenFaction === faction;

const untold = (beat: CanonBeat): CanonBeat => {
  const copy = { ...beat };
  delete copy.inGame;
  return copy;
};

/** Between the Carver and the Institute he is nobody's classmate yet: as far as anyone knows, still a digger at Lykos. */
function notYet(npc: Npc): Npc {
  if (npc.id !== DARROW_NPC || !npc.tags.includes(CARVED_TAG)) return npc;
  const tags = npc.tags.filter((t) => t !== CARVED_TAG && t !== 'secret-member');
  return { ...npc, faction: null, location: LYKOS, tags };
}

/** What was written between two states of a game, as far as the player hears of it. */
export function newsHeard(before: GameState, after: GameState): WorldEvent[] {
  return asSeen({ ...after, chronicle: after.chronicle.slice(before.chronicle.length) }).chronicle;
}
