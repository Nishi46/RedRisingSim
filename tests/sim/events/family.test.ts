// What a traitor's family pays (docs/GOLD_STORY.md, ticket G.1): when a Gold's treason is out, the world makes their
// house answer for it, once, and the chronicle says why.

import { describe, expect, it } from 'vitest';
import { canonContent, darrow, heir, lykosRed } from '../../../src/content';
import {
  FAMILY_ANSWERED_FLAG,
  FAMILY_FATES,
  FAMILY_PAID_TAG,
  FAMILY_RENOUNCED_TAG,
  FAMILY_STANDS_BY_OPINION,
  FAMILY_TAG_PREFIX,
  HELD_TAG,
  LYKOS,
  PLAYER_FAMILY_TAG,
  SHIPPING_HUB,
  TREASON_FLAG,
} from '../../../src/sim/constants';
import { advance, startGame } from '../../../src/sim/events/advance';
import { castCandidates } from '../../../src/sim/events/cast';
import { evaluateAll } from '../../../src/sim/events/conditions';
import type { Effect, EventDef } from '../../../src/sim/events/dsl';
import { lintEvents } from '../../../src/sim/events/lint';
import { buildRegistry } from '../../../src/sim/events/registry';
import { newGame } from '../../../src/sim';
import type { GameState, Npc, PlayerDef, WorldEvent } from '../../../src/sim/types';
import { produce } from 'immer';
import { card } from '../../fixtures/events';

const FAMILY = ['npc_heir_nurse', 'npc_heir_parent', 'npc_heir_sibling'] as const;
const filler = card('t.filler');

/** A game showing a card whose first choice has these effects. */
function showing(effects: Effect[], seed = 1, player: PlayerDef = heir, mutate?: (d: GameState) => void) {
  const def: EventDef = card('t.deed', {
    unique: true,
    kind: 'spine',
    choices: [
      { label: 'Do it', effects },
      { label: 'Do not', effects: [] },
    ],
  });
  const reg = buildRegistry([def, filler]);
  const s = produce(newGame({ seed, content: canonContent, player }), (d) => {
    mutate?.(d);
  });
  return { reg, s: startGame(s, reg) };
}
const played = (effects: Effect[], seed = 1, player: PlayerDef = heir, mutate?: (d: GameState) => void): GameState => {
  const { reg, s } = showing(effects, seed, player, mutate);
  return advance(s, { choice: 0 }, reg);
};
const fates = (s: GameState): WorldEvent[] =>
  s.chronicle.filter((e) => e.tags.some((t) => t.startsWith(FAMILY_TAG_PREFIX) && t !== `${FAMILY_TAG_PREFIX}answer`));
const answers = (s: GameState): WorldEvent[] =>
  s.chronicle.filter((e) => e.tags.includes(`${FAMILY_TAG_PREFIX}answer`));
const npc = (s: GameState, id: Npc['id']): Npc => {
  const n = s.npcs[id];
  if (!n) throw new Error(`no ${id}`);
  return n;
};

const EXPOSED: Effect[] = [{ k: 'player', field: 'exposure', d: 100 }];
const ENDED: Effect[] = [{ k: 'end', status: 'exposed', text: 'They know.' }];
const UNMASKED: Effect[] = [{ k: 'unmask' }];
const WAYS = [
  ['exposure reaching the top', EXPOSED],
  ['a card ending the game as exposed', ENDED],
  ['being unmasked', UNMASKED],
] as const;

describe('a traitor’s family', () => {
  it.each(WAYS)('pays after %s, each of them once', (_way, effects) => {
    for (let seed = 1; seed <= 20; seed++) {
      const s = played([...effects], seed);
      expect(answers(s)).toHaveLength(1);
      const events = fates(s);
      expect(events.map((e) => e.refs[0]).sort()).toEqual([...FAMILY]);
      expect(s.flags[FAMILY_ANSWERED_FLAG]).toBe(true);
      for (const id of FAMILY) {
        const n = npc(s, id);
        expect(!n.alive || n.tags.includes(FAMILY_PAID_TAG) || n.tags.includes(FAMILY_RENOUNCED_TAG)).toBe(true);
      }
    }
  });

  it('is explained: each fate cites the answer, and the answer cites what gave the player away', () => {
    const s = played([{ k: 'chronicle', text: 'A letter was read aloud.' }, ...UNMASKED]);
    const letter = s.chronicle.find((e) => e.text === 'A letter was read aloud.');
    const [answer] = answers(s);
    expect(answer?.causes).toContain(letter?.id);
    for (const e of fates(s)) expect(e.causes).toEqual([answer?.id]);
    // With no line of the card's own, the whispers that came before are the cause.
    const whispered = played(EXPOSED, 1, heir, (d) => {
      d.flags[TREASON_FLAG] = true;
    });
    const suspicion = whispered.chronicle.find((e) => e.type === 'suspicion');
    expect(suspicion).toBeDefined();
    expect(answers(whispered)[0]?.causes).toContain(suspicion?.id);
  });

  it('never pays twice', () => {
    const twice = played([...UNMASKED, ...UNMASKED, ...ENDED]);
    expect(answers(twice)).toHaveLength(1);
    expect(fates(twice)).toHaveLength(FAMILY.length);
  });

  it('is one roll of the seed for each person', () => {
    expect(played(ENDED, 5)).toEqual(played(ENDED, 5));
    const seen = new Map<string, Set<string>>();
    for (let seed = 1; seed <= 150; seed++) {
      const s = played(ENDED, seed, heir, (d) => {
        for (const id of FAMILY) npc(d, id).opinionOfPlayer = 0;
      });
      for (const e of fates(s)) {
        const who = e.refs[0] ?? '';
        const fate = e.tags.find((t) => t.startsWith(FAMILY_TAG_PREFIX))?.slice(FAMILY_TAG_PREFIX.length) ?? '';
        seen.set(who, (seen.get(who) ?? new Set()).add(fate));
      }
    }
    const possible = (role: keyof typeof FAMILY_FATES): string[] => Object.keys(FAMILY_FATES[role]).sort();
    expect([...(seen.get('npc_heir_parent') ?? [])].sort()).toEqual(possible('parent'));
    expect([...(seen.get('npc_heir_sibling') ?? [])].sort()).toEqual(possible('kin'));
    expect([...(seen.get('npc_heir_nurse') ?? [])].sort()).toEqual(possible('servant'));
  });

  it('does what it says: the dead are dead, and those sent away are gone', () => {
    let sent = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const s = played(ENDED, seed);
      for (const e of fates(s)) {
        const n = npc(s, e.refs[0] as Npc['id']);
        expect(e.text).toContain(n.name);
        expect(n.alive).toBe(!e.tags.includes(`${FAMILY_TAG_PREFIX}killed`));
        if (!n.alive) expect(e).toMatchObject({ type: 'npc_death', deltas: [{ field: 'alive', from: 1, to: 0 }] });
        if (!e.tags.includes(`${FAMILY_TAG_PREFIX}sent`)) continue;
        sent += 1;
        expect(n.location).toBe(n.color === 'gold' ? SHIPPING_HUB : LYKOS);
        expect(e.refs).toContain(n.location);
      }
    }
    expect(sent).toBeGreaterThan(0);
  });

  it('is never disowned by someone who still thinks well of the player', () => {
    const renounced = (opinion: number): number => {
      let n = 0;
      for (let seed = 1; seed <= 60; seed++) {
        const s = played(ENDED, seed, heir, (d) => {
          for (const id of FAMILY) npc(d, id).opinionOfPlayer = opinion;
        });
        n += fates(s).filter((e) => e.tags.includes(`${FAMILY_TAG_PREFIX}renounced`)).length;
      }
      return n;
    };
    expect(renounced(FAMILY_STANDS_BY_OPINION)).toBe(0);
    expect(renounced(FAMILY_STANDS_BY_OPINION - 1)).toBeGreaterThan(0);
  });

  it('is out of reach where the Sons hold the town, and the dead pay nothing', () => {
    const free = played(ENDED, 3, heir, (d) => {
      const agea = d.world.locations.loc_agea;
      if (agea) agea.controller = 'fac_sons';
    });
    expect(fates(free)).toEqual([]);
    expect(FAMILY.every((id) => npc(free, id).alive)).toBe(true);
    const bereaved = played(ENDED, 3, heir, (d) => {
      npc(d, 'npc_heir_parent').alive = false;
    });
    expect(fates(bereaved).map((e) => e.refs[0])).not.toContain('npc_heir_parent');
  });

  it('is nobody else’s: a Red who is found out, or a Gold who dies another way, costs their family nothing', () => {
    for (const player of [lykosRed, darrow]) {
      for (const [, effects] of WAYS) {
        const s = played([...effects], 1, player);
        expect(answers(s)).toEqual([]);
        expect(FAMILY_ANSWERED_FLAG in s.flags).toBe(false);
        const family = Object.values(s.npcs).filter((n) => n.tags.includes(PLAYER_FAMILY_TAG));
        expect(family.length).toBeGreaterThan(0);
        expect(family.every((n) => n.alive)).toBe(true);
      }
    }
    expect(answers(played([{ k: 'end', status: 'dead', text: 'It is over.' }]))).toEqual([]);
  });

  it('can be read by a later card: the flag, a tag to cast, and the event itself', () => {
    const s = played(UNMASKED, 1);
    const ctx = { event: 't.later', cast: {} };
    expect(evaluateAll(s, [{ k: 'flag', flag: FAMILY_ANSWERED_FLAG }], ctx)).toBe(true);
    const fate = fates(s)[0];
    const tag = fate?.tags.find((t) => t.startsWith(FAMILY_TAG_PREFIX)) ?? '';
    const type = fate?.type ?? 'story';
    expect(evaluateAll(s, [{ k: 'happened', type, tag, within: 4 }], ctx)).toBe(true);
    const living = FAMILY.filter((id) => npc(s, id).tags.includes(FAMILY_PAID_TAG) && npc(s, id).alive);
    expect(castCandidates(s, { tags: [FAMILY_PAID_TAG] })).toEqual(living);
    // The lint knows that the engine sets them.
    const later = card('t.later', {
      conditions: [{ k: 'flag', flag: FAMILY_ANSWERED_FLAG }],
      cast: { kin: { tags: [FAMILY_PAID_TAG], notTags: [FAMILY_RENOUNCED_TAG] } },
    });
    const world = { locations: [], factions: [], npcTags: [] };
    expect(lintEvents([later], world)).toEqual({ errors: [], warnings: [] });
  });
});

describe('someone the Board is already holding', () => {
  it('is never turned out into the street, and is not held once they are sent away', () => {
    let sent = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const s = played(ENDED, seed, heir, (d) => {
        d.npcs.npc_heir_nurse?.tags.push(HELD_TAG);
      });
      const nurse = npc(s, 'npc_heir_nurse');
      const fate = fates(s).find((e) => e.refs.includes(nurse.id));
      expect(fate?.tags).not.toContain(`${FAMILY_TAG_PREFIX}stripped`);
      if (nurse.alive) {
        sent++;
        expect(nurse.location).toBe(LYKOS);
        expect(nurse.tags).not.toContain(HELD_TAG);
      }
    }
    expect(sent).toBeGreaterThan(0);
  });
});

describe('a choice tagged treason', () => {
  const tagged = (player: PlayerDef): GameState => {
    const def = card('t.deed', {
      kind: 'spine',
      unique: true,
      choices: [
        { label: 'Warn them', effects: [{ k: 'player', field: 'exposure', d: 60 }], tags: ['treason'] },
        { label: 'Do not', effects: [] },
      ],
    });
    const reg = buildRegistry([def, filler]);
    return advance(startGame(newGame({ seed: 1, content: canonContent, player }), reg), { choice: 0 }, reg);
  };

  it('gives a Gold something to hide from then on, the whispers it starts included', () => {
    const s = tagged(heir);
    expect(s.flags[TREASON_FLAG]).toBe(true);
    expect(s.chronicle.some((e) => e.type === 'suspicion')).toBe(true);
  });

  it('means nothing for a Red', () => {
    expect(TREASON_FLAG in tagged(lykosRed).flags).toBe(false);
  });

  it('counts for the lint as setting the flag, which the engine reads', () => {
    const def = card('t.deed', {
      conditions: [{ k: 'flag', flag: TREASON_FLAG }],
      choices: [
        { label: 'Warn them', effects: [], tags: ['treason'] },
        { label: 'Do not', effects: [{ k: 'flag', flag: TREASON_FLAG, v: true }] },
      ],
    });
    expect(lintEvents([def])).toEqual({ errors: [], warnings: [] });
    const only = card('t.deed', {
      choices: [
        { label: 'Hide it', effects: [{ k: 'flag', flag: TREASON_FLAG, v: true }] },
        { label: 'Do not', effects: [] },
      ],
    });
    expect(lintEvents([only]).warnings).toEqual([]);
  });
});

describe('a Gold with nothing to hide', () => {
  const learn: Effect[] = [{ k: 'enrol' }];
  it('has no secret for Ares, or anyone, to learn', () => {
    const knows = (s: GameState): string[] =>
      Object.values(s.npcs)
        .filter((n) => n.knowsSecret)
        .map((n) => n.id);
    expect(knows(played(learn))).toEqual([]);
    const guilty = played(learn, 1, heir, (d) => {
      d.flags[TREASON_FLAG] = true;
    });
    expect(knows(guilty)).toEqual(['npc_fitchner']);
    expect(knows(played(learn, 1, lykosRed))).toEqual(['npc_fitchner']);
  });
});
