// Plain-words descriptions of conditions, for the reason a choice is disabled ("Needs might at least 6").

import type { GameState, NpcId } from '../types';
import type { Condition, Op } from './dsl';

const OP_WORDS: Record<Op, string> = {
  '>=': 'at least',
  '>': 'more than',
  '<=': 'at most',
  '<': 'less than',
  '==': 'exactly',
  '!=': 'other than',
};

const WORLD_FACTS = {
  atWar: ['a war in the Society', 'peace in the Society'],
  revoltActive: ['a revolt where you are', 'no revolt where you are'],
  quotaShortfall: ['a missed quota', 'the quota met'],
  lieRevealed: ['the Lie revealed', 'the Lie still kept'],
} as const;

/** What a boolean comparison asks for: `alive != false` asks for alive. */
function truth(op: Op, v: unknown): boolean {
  return op === '!=' ? v !== true : v === true;
}

function value(v: unknown): string {
  return typeof v === 'string' ? `'${v}'` : String(v);
}

function placeName(state: GameState, loc: string): string {
  const id = loc === 'here' ? state.player?.location : loc;
  return (id === undefined ? undefined : state.world.locations[id as keyof typeof state.world.locations])?.name ?? loc;
}

function roleName(state: GameState, cast: Readonly<Record<string, NpcId>>, role: string): string {
  const id = cast[role];
  return (id === undefined ? undefined : state.npcs[id])?.name ?? role;
}

/** The condition as a phrase to follow "Needs": "might at least 6", "Mara alive". */
export function describeCondition(state: GameState, c: Condition, cast: Readonly<Record<string, NpcId>>): string {
  switch (c.k) {
    case 'stat':
      return `${c.stat} ${OP_WORDS[c.op]} ${String(c.v)}`;
    case 'player':
      return `${c.field} ${OP_WORDS[c.op]} ${String(c.v)}`;
    case 'flag':
      if (c.op === undefined) return `story flag '${c.flag}' to be set`;
      return `story flag '${c.flag}' ${OP_WORDS[c.op]} ${value(c.v)}`;
    case 'loc':
      return `${c.field} at ${placeName(state, c.loc)} ${OP_WORDS[c.op]} ${String(c.v)}`;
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
    case 'happened':
      return `a recent ${c.type.replace(/_/g, ' ')}${c.at === undefined ? '' : ` at ${placeName(state, c.at)}`}`;
    case 'cast': {
      const name = roleName(state, cast, c.role);
      if (c.field === 'opinion') return `${name}'s opinion of you ${OP_WORDS[c.op]} ${value(c.v)}`;
      if (c.field === 'alive') return truth(c.op, c.v) ? `${name} alive` : `${name} dead`;
      return truth(c.op, c.v) ? `${name} to know your secret` : `${name} not to know your secret`;
    }
    case 'all':
      return c.of.map((sub) => describeCondition(state, sub, cast)).join(' and ');
    case 'any':
      return `one of: ${c.of.map((sub) => describeCondition(state, sub, cast)).join('; ')}`;
    case 'not':
      return `not ${describeCondition(state, c.c, cast)}`;
  }
}
