// The player going somewhere (the 'move' effect, and 'enrol' taking the class to the Institute). The place they leave
// is remembered as it was that season, so the World tab can show "Where you've been" in exact numbers frozen at the
// season they left (game.md § World). Going back to a remembered place forgets it until they leave again.

import type { GameState, Location, LocId, Player } from '../types';

export function travel(draft: GameState, player: Player, to: LocId): void {
  const from = player.location;
  if (from === to) return;
  const kept = (player.left ?? []).filter((l) => l.place.id !== from && l.place.id !== to);
  const place = draft.world.locations[from];
  player.left = place
    ? // A JSON copy: the location is an Immer draft here, which structuredClone can't copy.
      [
        ...kept,
        { turn: draft.turn, place: JSON.parse(JSON.stringify(place)) as Location, ledger: { ...draft.world.ledger } },
      ]
    : kept;
  player.location = to;
  const self = player.npc === undefined ? undefined : draft.npcs[player.npc];
  if (self) self.location = to;
}
