// The Act 3 ambient pool (ticket 6.4, docs/ACT3_STORY.md): its groups, its gates (nothing before the oath, command
// cards only once the player has men), its casting and fallbacks in a real seed-42 world moved into Act 3 by hand, its
// exposure rules (Red-instinct choices raise it, most choices offer a way down, suspicion cards only at high exposure)
// and the Sons' trust ladder.

import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { canonContent, lykosRed } from '../../src/content';
import { events } from '../../src/content/events';
import { KEEPER_TAG } from '../../src/content/events/act2/ambient';
import { act3Ambient, TRUST_DOWN, TRUST_UP } from '../../src/content/events/act3/ambient';
import { PATRON_FLAG, TRUST_FLAG, TRUST_MAX } from '../../src/content/events/act3/spine';
import { advance, buildRegistry, getPending, lintEvents, lintWorldOf, newGame, startGame } from '../../src/sim';
import { SUSPICION_EXPOSURE } from '../../src/sim/constants';
import type { Effect, EventDef } from '../../src/sim/events/dsl';
import { applyEffects, newResolution } from '../../src/sim/events/effects';
import { RED_INSTINCT_TAG } from '../../src/sim/events/lint';
import { eligibleCast } from '../../src/sim/events/select';
import type { GameState, Npc, NpcId } from '../../src/sim/types';

const SEEDS = [1, 7, 42];
const byId = (id: string): EventDef => {
  const d = act3Ambient.find((e) => e.id === id);
  if (!d) throw new Error(`no card ${id}`);
  return d;
};
const group = (prefix: string): EventDef[] => act3Ambient.filter((d) => d.id.startsWith(prefix));
/** Distinct cards in a group: a card's _a / _b fallback versions count once. */
const distinct = (prefix: string): number => new Set(group(prefix).map((d) => d.id.replace(/_[ab]$/, ''))).size;
const suspicion = group('a3.suspicion.');
/** The two fallback versions, gated on their first version's person being gone. */
const FALLBACKS = ['a3.command.family_b', 'a3.secret.keeper_b'];

const fresh = (seed = 42): GameState => newGame({ seed, content: canonContent, player: lykosRed });

const apply = (s: GameState, effects: Effect[]): GameState =>
  produce(s, (d) => {
    applyEffects(d, effects, { event: 'test.setup', cast: {} }, newResolution());
  });

const withExposure = (s: GameState, exposure: number): GameState =>
  produce(s, (d) => {
    if (d.player) d.player.exposure = exposure;
  });

/** The first living NPC (in id order) that passes `pick`. */
function first(s: GameState, pick: (n: Npc) => boolean): NpcId {
  const n = Object.values(s.npcs)
    .filter((x) => x.alive && pick(x))
    .sort((a, b) => a.id.localeCompare(b.id))[0];
  if (!n) throw new Error('nobody fits');
  return n.id;
}

const tagNpc = (s: GameState, id: NpcId, tag: string, extra: Partial<Npc> = {}): GameState =>
  produce(s, (d) => {
    const n = d.npcs[id];
    if (n) Object.assign(n, { ...extra, tags: [...n.tags, tag] });
  });

/** Carved, in Act 3, sworn to `patron` at Agea, with men to command; nobody tagged yet. */
const bare = (seed = 42, patron = 'fac_augustus'): GameState =>
  produce(
    apply(fresh(seed), [
      { k: 'carve', presentAs: 'gold' },
      { k: 'setAct', act: 3 },
      { k: 'flag', flag: PATRON_FLAG, v: patron },
      { k: 'flag', flag: TRUST_FLAG, v: 2 },
      { k: 'flag', flag: 'a3.beat1', v: true },
      { k: 'flag', flag: 'a3.beat2', v: true },
      { k: 'move', to: 'loc_agea' },
    ]),
    (d) => {
      // Ares has always known (Act 2's 'enrol' tells him).
      const ares = Object.values(d.npcs).find((n) => n.tags.includes('ares'));
      if (ares) Object.assign(ares, { knowsSecret: true, opinionOfPlayer: 60 });
    },
  );

/** Also the spine's people (lieutenant, rival, friend) and an Act 2 keeper. */
function full(seed = 42): GameState {
  let s = bare(seed);
  s = tagNpc(
    s,
    first(s, (n) => n.color === 'gray' && n.tags.includes('garrison')),
    'a3-lieutenant',
  );
  const peer = (n: Npc): boolean => n.color === 'gold' && n.tags.includes('542nd-class') && !n.tags.includes('carved');
  s = tagNpc(s, first(s, peer), 'a3-rival');
  s = tagNpc(
    s,
    first(s, (n) => peer(n) && !n.tags.includes('a3-rival')),
    'a3-friend',
    { opinionOfPlayer: 40 },
  );
  s = tagNpc(
    s,
    first(s, (n) => n.color === 'red' && n.tags.includes('clan')),
    KEEPER_TAG,
    { knowsSecret: true, opinionOfPlayer: 20 },
  );
  return s;
}

/** The world in a state every world card answers: the patron at war, Lykos boiling, a house fallen this season. */
const stirred = (s: GameState): GameState =>
  produce(
    apply(s, [{ k: 'war', op: 'start', attacker: 'patron', defender: 'fac_bellona', target: 'contested' }]),
    (d) => {
      const lykos = d.world.locations.loc_lykos;
      if (lykos) lykos.unrest = 75;
      d.chronicle.push({
        id: 'we_test_fall',
        turn: d.turn,
        type: 'house_fall',
        scope: 'world',
        text: 'A house fell.',
        refs: [],
        causes: [],
        deltas: [],
        tags: [],
      });
    },
  );

/** Every exposure delta in a list of effects, roll branches included. */
function exposureDeltas(effects: readonly Effect[]): number[] {
  return effects.flatMap((e) => {
    if (e.k === 'roll') return [...exposureDeltas(e.pass), ...exposureDeltas(e.fail)];
    return e.k === 'player' && e.field === 'exposure' ? [e.d] : [];
  });
}

function bumps(effects: readonly Effect[]): Extract<Effect, { k: 'bump' }>[] {
  return effects.flatMap((e) => {
    if (e.k === 'roll') return [...bumps(e.pass), ...bumps(e.fail)];
    return e.k === 'bump' ? [e] : [];
  });
}

const choices = act3Ambient.flatMap((d) => d.choices.map((c) => ({ id: d.id, c })));

describe('the Act 3 ambient pool', () => {
  it('has about twenty-five cards in the four groups, plus four or five suspicion cards', () => {
    expect(distinct('a3.command.')).toBe(7);
    expect(distinct('a3.court.')).toBe(7);
    expect(distinct('a3.world.')).toBe(6);
    expect(distinct('a3.secret.')).toBe(5);
    expect(suspicion.length).toBeGreaterThanOrEqual(4);
    expect(suspicion.length).toBeLessThanOrEqual(5);
    expect(act3Ambient).toHaveLength(7 + 7 + 6 + 5 + FALLBACKS.length + suspicion.length);
  });

  it('is all Act 3 ambient, each card unique or with a 4–8 season cooldown, 2–4 choices', () => {
    for (const d of act3Ambient) {
      expect(d.kind, d.id).toBe('ambient');
      expect(d.act, d.id).toBe(3);
      expect(d.choices.length, d.id).toBeGreaterThanOrEqual(2);
      expect(d.choices.length, d.id).toBeLessThanOrEqual(4);
      if (d.unique !== true) {
        expect(d.cooldown ?? 0, d.id).toBeGreaterThanOrEqual(4);
        expect(d.cooldown ?? 0, d.id).toBeLessThanOrEqual(8);
      }
    }
  });

  it('passes the content lint with every other card, with no warnings of its own', () => {
    const { errors, warnings } = lintEvents(
      events,
      lintWorldOf(newGame({ seed: 42, content: canonContent, player: lykosRed, canon: true })),
    );
    expect(errors).toEqual([]);
    const own = new Set(act3Ambient.map((d) => d.id));
    expect(warnings.filter((w) => own.has(w.split(/[\s:]/)[0] ?? ''))).toEqual([]);
  });

  it('gives every card a choice with no requirement', () => {
    for (const d of act3Ambient)
      expect(
        d.choices.some((c) => (c.requires ?? []).length === 0),
        d.id,
      ).toBe(true);
  });

  it('has enough cards that need nobody to keep Act 3 from stalling', () => {
    const always = act3Ambient.filter((d) => d.cast === undefined || Object.values(d.cast).every((r) => r.optional));
    expect(always.length).toBeGreaterThanOrEqual(10);
    for (const d of always) expect(d.cooldown ?? 0, d.id).toBeLessThan(always.length);
  });
});

describe('gates', () => {
  it('no card is eligible in Act 2, even with every flag and high exposure', () => {
    const s = withExposure(
      produce(stirred(full()), (d) => {
        d.act = 2;
      }),
      80,
    );
    for (const d of act3Ambient) expect(eligibleCast(s, d), d.id).toBeNull();
  });

  it('no card is eligible in Act 3 before the oath', () => {
    const s = withExposure(
      produce(stirred(full()), (d) => {
        Reflect.deleteProperty(d.flags, 'a3.beat1');
      }),
      80,
    );
    for (const d of act3Ambient) expect(eligibleCast(s, d), d.id).toBeNull();
  });

  it('command cards wait for the first command', () => {
    const s = withExposure(
      produce(stirred(full()), (d) => {
        Reflect.deleteProperty(d.flags, 'a3.beat2');
      }),
      80,
    );
    for (const d of group('a3.command.')) expect(eligibleCast(s, d), d.id).toBeNull();
    expect(eligibleCast(s, byId('a3.court.inspection'))).not.toBeNull();
  });

  it('world cards answer the world: war, Lykos, a fallen house', () => {
    const calm = full();
    const loud = stirred(calm);
    for (const id of ['a3.world.house_wars', 'a3.world.revolt_home', 'a3.world.famine', 'a3.world.fallen_heirs']) {
      expect(eligibleCast(calm, byId(id)), `${id} calm`).toBeNull();
      expect(eligibleCast(loud, byId(id)), `${id} stirred`).not.toBeNull();
    }
  });

  it('court cards about serving a Gold house wait for a Gold patron', () => {
    const sons = full();
    const s = produce(sons, (d) => {
      d.flags[PATRON_FLAG] = 'sons';
    });
    expect(eligibleCast(s, byId('a3.court.marriage'))).toBeNull();
    expect(eligibleCast(s, byId('a3.court.senator_bribe'))).toBeNull();
    expect(eligibleCast(s, byId('a3.secret.sons_message'))).not.toBeNull();
  });
});

describe('casting in a real world moved into Act 3', () => {
  it.each(SEEDS)('seed %i: every card can fire, with the spine’s people tagged and the world stirred', (seed) => {
    const s = withExposure(stirred(full(seed)), SUSPICION_EXPOSURE);
    const closed = act3Ambient.filter((d) => eligibleCast(s, d) === null).map((d) => d.id);
    // The fallback versions are the only ones shut while their first version's person lives.
    expect(closed.sort()).toEqual([...FALLBACKS].sort());
  });

  it('cast roles are filled by living NPCs that match every filter', () => {
    const s = withExposure(stirred(full()), SUSPICION_EXPOSURE);
    for (const d of act3Ambient) {
      const roles = eligibleCast(s, d);
      if (roles === null) continue;
      for (const [role, id] of Object.entries(roles)) {
        const n = s.npcs[id];
        const filter = d.cast?.[role] ?? {};
        expect(n?.alive, `${d.id} ${role}`).toBe(true);
        for (const t of filter.tags ?? []) expect(n?.tags, `${d.id} ${role}`).toContain(t);
        for (const t of filter.notTags ?? []) expect(n?.tags, `${d.id} ${role}`).not.toContain(t);
        if (filter.color) expect(filter.color, `${d.id} ${role}`).toContain(n?.color);
      }
    }
  });

  it('without the spine’s people, cards that need them stay shut and the fallbacks come', () => {
    const s = withExposure(stirred(bare()), SUSPICION_EXPOSURE);
    for (const id of [
      'a3.command.family_a',
      'a3.secret.keeper_a',
      'a3.suspicion.rival_dossier',
      'a3.suspicion.friend_covers',
      'a3.suspicion.lieutenant_alibi',
    ])
      expect(eligibleCast(s, byId(id)), id).toBeNull();
    const soldier = eligibleCast(s, byId('a3.command.family_b'));
    expect(soldier?.soldier && s.npcs[soldier.soldier]?.color).toBe('gray');
    const ares = eligibleCast(s, byId('a3.secret.keeper_b'));
    expect(ares?.keeper && s.npcs[ares.keeper]?.tags).toContain('ares');
    // The pink's rival is optional: the card comes without one.
    expect(eligibleCast(s, byId('a3.court.pink_gossip'))).toEqual({});
  });

  it('never casts the dead', () => {
    const s = full();
    const lieutenant = first(s, (n) => n.tags.includes('a3-lieutenant'));
    const carver = first(s, (n) => n.tags.includes('carver'));
    const dead = produce(s, (d) => {
      for (const id of [lieutenant, carver]) {
        const n = d.npcs[id];
        if (n) n.alive = false;
      }
    });
    expect(eligibleCast(s, byId('a3.command.family_a'))).toEqual({ lieutenant });
    expect(eligibleCast(dead, byId('a3.command.family_a'))).toBeNull();
    expect(eligibleCast(dead, byId('a3.command.family_b'))).not.toBeNull();
    expect(eligibleCast(s, byId('a3.secret.carver_debt'))).toEqual({ carver });
    expect(eligibleCast(dead, byId('a3.secret.carver_debt'))).toBeNull();
  });

  it('the same state casts the same people', () => {
    for (const d of act3Ambient) expect(eligibleCast(full(), d), d.id).toEqual(eligibleCast(full(), d));
  });
});

describe('exposure', () => {
  it('every Red-instinct choice raises exposure by 5..10, and pays for it', () => {
    const red = choices.filter(({ c }) => c.tags?.includes(RED_INSTINCT_TAG));
    expect(red.length).toBeGreaterThanOrEqual(15);
    for (const { id, c } of red) {
      const top = c.effects.filter((e) => e.k === 'player' && e.field === 'exposure');
      expect(top.length, `${id} ${c.label}`).toBe(1);
      const d = exposureDeltas(top)[0] ?? 0;
      expect(d, `${id} ${c.label}`).toBeGreaterThanOrEqual(5);
      expect(d, `${id} ${c.label}`).toBeLessThanOrEqual(10);
      // Tempting: something good comes with it (morale, command, the Sons, or someone's regard).
      const tempting = c.effects.some(
        (e) =>
          (e.k === 'player' && e.field !== 'exposure' && e.d > 0) ||
          (e.k === 'bump' && e.d > 0) ||
          (e.k === 'opinion' && e.d > 0) ||
          (e.k === 'rep' && e.d > 0),
      );
      expect(tempting, `${id} ${c.label}`).toBe(true);
    }
  });

  it('lets at least half of all choices lower exposure, by up to 12', () => {
    const lowers = choices.filter(({ c }) => exposureDeltas(c.effects).some((d) => d < 0));
    expect(lowers.length / choices.length).toBeGreaterThanOrEqual(0.5);
    for (const { c } of choices) for (const d of exposureDeltas(c.effects)) expect(Math.abs(d)).toBeLessThanOrEqual(12);
    // Every card has at least one way down.
    const cardsWithWayDown = act3Ambient.filter((d) =>
      d.choices.some((c) => exposureDeltas(c.effects).some((x) => x < 0)),
    );
    expect(cardsWithWayDown.length).toBe(act3Ambient.length);
  });

  it('only lets suspicion cards come at SUSPICION_EXPOSURE or more, each with two ways down', () => {
    for (const seed of SEEDS) {
      const s = full(seed);
      for (const d of suspicion) {
        expect(eligibleCast(withExposure(s, SUSPICION_EXPOSURE - 1), d), `${d.id} seed ${String(seed)}`).toBeNull();
        expect(eligibleCast(withExposure(s, SUSPICION_EXPOSURE), d), `${d.id} seed ${String(seed)}`).not.toBeNull();
      }
    }
    for (const d of suspicion) {
      const down = d.choices.filter((c) => exposureDeltas(c.effects).some((x) => x < 0));
      expect(down.length, d.id).toBeGreaterThanOrEqual(1);
      expect(
        d.choices.filter((c) => exposureDeltas(c.effects).some((x) => x <= -8)).length,
        d.id,
      ).toBeGreaterThanOrEqual(1);
    }
  });

  it('lets a friend learn the secret and become a keeper the keeper card can find', () => {
    const covers = byId('a3.suspicion.friend_covers');
    const s = withExposure(full(), SUSPICION_EXPOSURE);
    const roles = eligibleCast(s, covers);
    if (!roles?.friend) throw new Error('no friend');
    const truth = covers.choices.find((c) => c.label.startsWith('Tell'));
    if (!truth) throw new Error('no truth choice');
    const told = produce(s, (d) => {
      applyEffects(d, truth.effects, { event: covers.id, cast: roles }, newResolution());
    });
    expect(told.npcs[roles.friend]?.knowsSecret).toBe(true);
    expect(told.npcs[roles.friend]?.tags).toContain(KEEPER_TAG);
  });
});

describe('the Sons’ trust ladder', () => {
  it('every bump moves a3.sons_trust one rung, kept in 0..TRUST_MAX', () => {
    const all = choices.flatMap(({ c }) => bumps(c.effects));
    expect(all.length).toBeGreaterThanOrEqual(10);
    for (const b of all) {
      expect(b.flag).toBe(TRUST_FLAG);
      expect(b.min).toBe(0);
      expect(b.max).toBe(TRUST_MAX);
      expect(Math.abs(b.d)).toBe(1);
    }
    expect(all.some((b) => b.d > 0)).toBe(true);
    expect(all.some((b) => b.d < 0)).toBe(true);
  });

  it('stays on the ladder at both ends', () => {
    const at = (v: number): GameState => apply(bare(), [{ k: 'flag', flag: TRUST_FLAG, v }]);
    expect(apply(at(0), [TRUST_DOWN]).flags[TRUST_FLAG]).toBe(0);
    expect(apply(at(TRUST_MAX), [TRUST_UP]).flags[TRUST_FLAG]).toBe(TRUST_MAX);
    expect(apply(at(1), [TRUST_UP]).flags[TRUST_FLAG]).toBe(2);
  });
});

describe('Act 3 plays on the ambient pool alone', () => {
  const reg = buildRegistry(act3Ambient);

  it.each(SEEDS)('seed %i: 20 seasons, a card every season, deterministic', (seed) => {
    const run = (): { state: GameState; seen: Set<string> } => {
      let s = startGame(full(seed), reg);
      const seen = new Set<string>();
      let prevTurn = s.turn;
      for (let k = 0; s.status === 'playing' && s.turn < 20; k++) {
        const view = getPending(s, reg);
        if (!view) throw new Error('a playing game with no card');
        seen.add(view.event);
        const enabled = view.choices.flatMap((c, i) => (c.enabled ? [i] : []));
        s = advance(s, { choice: enabled[(seed * 31 + k * 17) % enabled.length] ?? 0 }, reg);
        // Keep the meters off the ends, to test the content alone.
        s = produce(s, (d) => void Object.assign(d.player ?? {}, { health: 80, morale: 60, exposure: 60 }));
        expect(s.turn - prevTurn).toBeLessThanOrEqual(1);
        prevTurn = s.turn;
      }
      return { state: s, seen };
    };
    const a = run();
    expect(a.state.status).toBe('playing');
    expect(a.seen.size).toBeGreaterThanOrEqual(12);
    expect(run().state).toEqual(a.state);
  });
});

describe('for a player who serves only the Sons', () => {
  it('no card speaks of the house they serve', () => {
    const servesGold = JSON.stringify({ k: 'not', c: { k: 'flag', flag: PATRON_FLAG, op: '==', v: 'sons' } });
    const open = act3Ambient.filter((d) => !JSON.stringify(d.conditions).includes(servesGold));
    expect(open.length).toBeLessThan(act3Ambient.length);
    for (const def of open) expect(JSON.stringify(def), def.id).not.toMatch(/house you serve|bleeds for the house/);
  });
});
