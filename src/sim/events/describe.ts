// Plain-words descriptions of conditions, for the reason a choice is disabled ("Needs might at least 6").

import type { GameState, LocId, NpcId } from '../types';
import { midSentence } from '../world/helpers';
import { facRefName } from './command';
import type { Condition, Op } from './dsl';

const OP_WORDS: Record<Op, string> = {
  '>=': 'at least',
  '>': 'more than',
  '<=': 'at most',
  '<': 'less than',
  '==': 'exactly',
  '!=': 'other than',
};

const STORY_SO_FAR = 'something from earlier in your story';

const WORLD_FACTS = {
  atWar: ['a war in the Society', 'peace in the Society'],
  revoltActive: ['a revolt where you are', 'no revolt where you are'],
  quotaShortfall: ['a missed quota', 'the quota met'],
  lieRevealed: ['the Lie revealed', 'the Lie still kept'],
} as const;

const OUTCOMES = {
  freed: 'Mars in the hands of the Sons',
  truce: 'the Sons holding ground, but not Mars',
  crushed: 'the rising crushed',
} as const;

/** What a boolean comparison asks for: `alive != false` asks for alive. */
function truth(op: Op, v: unknown): boolean {
  return op === '!=' ? v !== true : v === true;
}

function value(v: unknown): string {
  return typeof v === 'string' ? `'${v}'` : String(v);
}

function placeName(state: GameState, loc: string, place: LocId | undefined): string {
  if (loc === 'place') return midSentence((place && state.world.locations[place]?.name) ?? 'a place not yet chosen');
  const id = loc === 'here' ? state.player?.location : loc;
  return (id === undefined ? undefined : state.world.locations[id as keyof typeof state.world.locations])?.name ?? loc;
}

function roleName(state: GameState, cast: Readonly<Record<string, NpcId>>, role: string): string {
  const id = cast[role];
  return (id === undefined ? undefined : state.npcs[id])?.name ?? role;
}

/** The condition as a phrase to follow "Needs": "might at least 6", "Mara alive". `place` is the card's, if it has one. */
export function describeCondition(
  state: GameState,
  c: Condition,
  cast: Readonly<Record<string, NpcId>>,
  place?: LocId,
): string {
  switch (c.k) {
    case 'stat':
      return `${c.stat} ${OP_WORDS[c.op]} ${String(c.v)}`;
    case 'player':
      return `${c.field} ${OP_WORDS[c.op]} ${String(c.v)}`;
    // Flags are the story's memory, and their names would give the story away.
    case 'flag':
      return STORY_SO_FAR;
    case 'loc':
      return `${c.field} at ${placeName(state, c.loc, place)} ${OP_WORDS[c.op]} ${String(c.v)}`;
    case 'faction': {
      const name = state.world.factions[c.fac]?.name ?? c.fac;
      if (c.field === 'alive') return `${name} ${truth(c.op, c.v) ? 'to stand' : 'to have fallen'}`;
      return `${name}'s ${c.field} ${OP_WORDS[c.op]} ${value(c.v)}`;
    }
    case 'rep':
      return `reputation with ${state.world.factions[c.fac]?.name ?? c.fac} ${OP_WORDS[c.op]} ${String(c.v)}`;
    case 'world':
      return WORLD_FACTS[c.field][c.v ? 0 : 1];
    case 'turn':
      return `season ${OP_WORDS[c.op]} ${String(c.v)}`;
    case 'actTurn':
      return `${OP_WORDS[c.op]} ${String(c.v)} seasons into this act`;
    case 'playing':
      return c.npc === null ? 'an original Red' : `to be ${state.npcs[c.npc]?.name ?? c.npc}`;
    case 'born':
      return `to be born ${c.color === 'red' ? 'Red' : 'Gold'}`;
    case 'happened':
      return `a recent ${c.type.replace(/_/g, ' ')}${c.at === undefined ? '' : ` at ${placeName(state, c.at, place)}`}`;
    case 'cast': {
      const name = roleName(state, cast, c.role);
      if (c.field === 'opinion') return `${name}'s opinion of you ${OP_WORDS[c.op]} ${value(c.v)}`;
      if (c.field === 'alive') return truth(c.op, c.v) ? `${name} alive` : `${name} dead`;
      return truth(c.op, c.v) ? `${name} to know your secret` : `${name} not to know your secret`;
    }
    case 'remembers':
      return `${roleName(state, cast, c.role)} to remember what you did`;
    case 'atWar':
      return `${facRefName(state, c.fac)} at war`;
    case 'holds': {
      const places = c.among
        ? `of ${c.among.map((id) => placeName(state, id, place)).join(', ')}`
        : c.v === 1
          ? 'place'
          : 'places';
      return `${midSentence(facRefName(state, c.fac))} to hold ${OP_WORDS[c.op]} ${String(c.v)} ${places}`;
    }
    case 'outcome':
      return OUTCOMES[c.is];
    case 'all':
      return c.of.map((sub) => describeCondition(state, sub, cast, place)).join(' and ');
    case 'any':
      return `one of: ${c.of.map((sub) => describeCondition(state, sub, cast, place)).join('; ')}`;
    case 'not':
      if (c.c.k === 'flag') return 'a different path earlier in your story';
      return `not ${describeCondition(state, c.c, cast, place)}`;
  }
}
