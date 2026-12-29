// What a traitor's family pays (ticket G.1, docs/GOLD_STORY.md). A Gold's secret is what they have done, and when it is
// out (the game ends as 'exposed', or the 'unmask' effect) the houses that hold the towns their people live in make them
// answer for it: each living relative gets one fate, rolled by the seed. It happens once a game, and only to a Gold:
// a Red's family is a clan of the mines, and nobody there is ever told whose child it was.

import { emit, findCause } from '../chronicle';
import {
  FAMILY_ANSWERED_FLAG,
  FAMILY_BLAME,
  FAMILY_FATES,
  FAMILY_PAID_TAG,
  FAMILY_RENOUNCED_TAG,
  FAMILY_STANDS_BY_OPINION,
  FAMILY_TAG_PREFIX,
  HELD_TAG,
  LYKOS,
  OPINION_MIN,
  PLAYER_FAMILY_TAG,
  SHIPPING_HUB,
  type FamilyFate,
} from '../constants';
import { rngFor } from '../rng';
import type { EventId, Faction, GameState, Location, LocId, Npc, Player } from '../types';
import { getNpc, isPlayed, midSentence, sortedIds } from '../world/helpers';
import { cardTag } from './command';
import type { EventContext } from './dsl';

type Role = keyof typeof FAMILY_FATES;

const roleOf = (n: Npc): Role => (n.color !== 'gold' ? 'servant' : n.tags.includes('parent') ? 'parent' : 'kin');

/** Where a relative in this role is sent. */
const sentTo = (role: Role): LocId => (role === 'servant' ? LYKOS : SHIPPING_HUB);

/** The house or throne that holds the place, or null if the Sons do (or nobody): then nobody there answers to it. */
function holderOf(draft: GameState, place: Location | undefined): Faction | null {
  const f = place && draft.world.factions[place.controller];
  return f?.alive && f.kind !== 'rebellion' ? f : null;
}

/** The player's treason is out, by this card: their house answers for it, if it hasn't yet. Nothing for a Red. */
export function familyAnswers(draft: GameState, ctx: EventContext): void {
  const player = draft.player;
  if (player?.trueColor !== 'gold' || draft.flags[FAMILY_ANSWERED_FLAG] === true) return;
  draft.flags[FAMILY_ANSWERED_FLAG] = true;
  const answering = sortedIds(draft.npcs)
    .map((id) => getNpc(draft, id))
    .filter((n) => n.alive && n.tags.includes(PLAYER_FAMILY_TAG) && !isPlayed(draft, n.id))
    .flatMap((n) => {
      const place = draft.world.locations[n.location];
      const by = holderOf(draft, place);
      return place && by ? [{ n, place, by }] : [];
    });
  if (answering.length === 0) return;

  const answer = emit(draft, {
    type: 'story',
    scope: 'player',
    text: `The treason of ${player.name} was known, and their house was sent for.`,
    refs: [...(player.npc === undefined ? [] : [player.npc]), player.location],
    causes: [...(ctx.causes ?? []), ownLine(draft, ctx), findCause(draft, player.location, 'suspicion')],
    tags: [cardTag(ctx), `${FAMILY_TAG_PREFIX}answer`],
  });
  for (const { n, place, by } of answering) payFor(draft, player, n, place, by, answer);
}

/** The last thing this card wrote to the chronicle this season, if anything. */
function ownLine(draft: GameState, ctx: EventContext): EventId | null {
  const own = draft.chronicle.filter((e) => e.turn === draft.turn && e.tags.includes(cardTag(ctx)));
  return own.at(-1)?.id ?? null;
}

/** The fates open to them now, with their weights. */
function openFates(draft: GameState, n: Npc): [FamilyFate, number][] {
  const role = roleOf(n);
  const to = sentTo(role);
  const open: Record<FamilyFate, boolean> = {
    killed: true,
    // Whoever the Board is holding has no place left to lose.
    stripped: !n.tags.includes(HELD_TAG),
    sent: n.location !== to && holderOf(draft, draft.world.locations[to]) !== null,
    renounced: n.opinionOfPlayer < FAMILY_STANDS_BY_OPINION,
  };
  return (Object.entries(FAMILY_FATES[role]) as [FamilyFate, number][]).filter(([fate]) => open[fate]);
}

function payFor(draft: GameState, player: Player, n: Npc, place: Location, by: Faction, answer: EventId): void {
  const role = roleOf(n);
  const [fate] = rngFor(draft, 'events', `family:${n.id}`).weighted(openFates(draft, n), ([, weight]) => weight);
  const to = draft.world.locations[sentTo(role)];
  const event = {
    scope: 'player' as const,
    text: textOf(fate, role, n, player, place, by, to),
    refs: [n.id, place.id, by.id, ...(fate === 'sent' && to ? [to.id] : [])],
    causes: [answer],
    tags: [`${FAMILY_TAG_PREFIX}${fate}`],
  };
  if (fate === 'killed') {
    n.alive = false;
    emit(draft, { ...event, type: 'npc_death', deltas: [{ entity: n.id, field: 'alive', from: 1, to: 0 }] });
    return;
  }
  emit(draft, { ...event, type: 'story' });
  if (fate === 'sent' && to) {
    n.location = to.id;
    n.tags = n.tags.filter((t) => t !== HELD_TAG);
  }
  n.tags.push(fate === 'renounced' ? FAMILY_RENOUNCED_TAG : FAMILY_PAID_TAG);
  n.opinionOfPlayer = Math.max(OPINION_MIN, n.opinionOfPlayer - FAMILY_BLAME);
}

function textOf(
  fate: FamilyFate,
  role: Role,
  n: Npc,
  player: Player,
  place: Location,
  by: Faction,
  to: Location | undefined,
): string {
  const at = midSentence(place.name);
  const house = midSentence(by.name);
  const there = midSentence(to?.name ?? '');
  switch (fate) {
    case 'killed':
      return role === 'servant'
        ? `${n.name} was hanged at ${at} for having served a traitor’s house.`
        : `${n.name} was put to death at ${at} by order of ${house}, for the treason of ${player.name}.`;
    case 'sent':
      return role === 'servant'
        ? `${n.name} was sent down to ${there} for having served a traitor’s house.`
        : `${by.name} sent ${n.name} to ${there}, as a hostage for what was left of the house.`;
    case 'stripped':
      return role === 'servant'
        ? `${n.name} was turned out into the street, and nobody in ${at} would take in a traitor’s servant.`
        : role === 'parent'
          ? `${by.name} took the quota books from ${n.name}, and struck the house’s name from its rolls.`
          : `${by.name} barred ${n.name} from every office that a Gold can hold.`;
    case 'renounced':
      return `${n.name} swore before ${house} that ${player.name} was no kin of theirs.`;
  }
}
