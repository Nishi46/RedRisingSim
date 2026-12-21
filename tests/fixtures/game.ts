// The fixture world with a player in it, for game-layer tests (src/sim/events). gameState(draft => { ... }) tweaks it.
// The player is a Red at Lykos; two more Reds there give casting something to choose between.

import { produce } from 'immer';
import type { GameState, Npc, Player } from '../../src/sim/types';
import { baseState } from './world';

export const fixturePlayer = (): Player => ({
  name: 'Ash of Lykos',
  trueColor: 'red',
  presentedColor: 'red',
  stats: { might: 5, cunning: 4, bearing: 3, lore: 2 },
  health: 80,
  morale: 60,
  exposure: 0,
  location: 'loc_lykos',
  reputation: { fac_sons: 10 },
});

const red = (n: Pick<Npc, 'id' | 'name'> & Partial<Npc>): Npc => ({
  color: 'red',
  age: 30,
  alive: true,
  faction: null,
  location: 'loc_lykos',
  traits: [],
  loyalty: 60,
  ambition: 30,
  opinionOfPlayer: 20,
  knowsSecret: false,
  tags: [],
  ...n,
});

export function baseGameState(): GameState {
  const s = baseState();
  s.player = fixturePlayer();
  s.npcs.npc_mara = red({ id: 'npc_mara', name: 'Mara', tags: ['family'], opinionOfPlayer: 60 });
  s.npcs.npc_tobin = red({ id: 'npc_tobin', name: 'Tobin', tags: ['family', 'sons-cell'], opinionOfPlayer: -10 });
  return s;
}

export function gameState(mutate?: (draft: GameState) => void): GameState {
  return mutate ? produce(baseGameState(), mutate) : baseGameState();
}
