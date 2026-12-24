import { CLANS, PLAYER_FAMILY_TAG } from '../constants';
import type { GameState } from '../types';

/** The tag of the player's clan: the first clan (in CLANS order) one of their family belongs to; null when none. */
export function playerClanTag(state: Pick<GameState, 'npcs'>): string | null {
  const family = Object.values(state.npcs).filter((n) => n.tags.includes(PLAYER_FAMILY_TAG));
  return Object.keys(CLANS).find((tag) => family.some((n) => n.tags.includes(tag))) ?? null;
}
