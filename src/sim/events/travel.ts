// The player going somewhere (the 'move' effect, and 'enrol' taking the class to the Institute). The place they leave
// is remembered as it was that season, so the World tab can show "Where you've been" in exact numbers frozen at the
// season they left (game.md § World). Going back to a remembered place forgets it until they leave again.

import { emit, findCause } from '../chronicle';
import { INSTITUTE_LOCATION, SIDE_FLAG } from '../constants';
import type { GameState, Location, LocId, Player, World } from '../types';
import { midSentence } from '../world/helpers';
import { neighbours } from '../world/lanes';

const SONS = 'fac_sons';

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

/**
 * Act 4: a player whose town has gone over to the other side leaves it for the nearest place their own side holds, so
 * nobody sits on the terrace of a city their enemies have taken. With nowhere to go they stay, in hiding.
 */
export function fallBack(draft: GameState): void {
  const p = draft.player;
  const side = draft.flags[SIDE_FLAG];
  if (p === null || !draft.world.rising || (side !== 'rising' && side !== 'gold')) return;
  const own = (loc: LocId): boolean => (draft.world.locations[loc]?.controller === SONS) === (side === 'rising');
  const from = draft.world.locations[p.location];
  if (!from || own(from.id)) return;
  const to = nearest(draft.world, from.id, own);
  if (to === null) return;
  const cause = findCause(draft, from.id, 'control_change');
  travel(draft, p, to);
  const hands = side === 'gold' ? 'in the Sons’ hands' : 'in Gold hands';
  emit(draft, {
    type: 'story',
    scope: 'player',
    text: `${p.name} left ${midSentence(from.name)}, now ${hands}, for ${midSentence(draft.world.locations[to]?.name ?? to)}.`,
    refs: [from.id, to],
    causes: [cause],
  });
}

/** The fewest lanes away, ties by id; the Institute, which is a school in a valley, only if there is nothing else. */
function nearest(world: World, from: LocId, fits: (loc: LocId) => boolean): LocId | null {
  const seen = new Set([from]);
  let school: LocId | null = null;
  for (let ring = [from]; ring.length > 0;) {
    const next = [...new Set(ring.flatMap((l) => neighbours(world, l)))].filter((l) => !seen.has(l)).sort();
    for (const l of next) {
      seen.add(l);
      if (!fits(l)) continue;
      if (l !== INSTITUTE_LOCATION) return l;
      school ??= l;
    }
    ring = next;
  }
  return school;
}
