// The Act 2 ambient pool (ticket 5.4, docs/ACT2_STORY.md): its groups, its exposure rules (every Red-instinct choice
// raises exposure, within the outline's range; suspicion cards only at high exposure), its gates (nothing in Act 1,
// housemate cards only after sorting), and casting in a real seed-42 world moved into Act 2 by hand.

import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { canonContent, lykosRed } from '../../src/content';
import { act1Events } from '../../src/content/events/act1';
import { act2Ambient, KEEPER_TAG } from '../../src/content/events/act2/ambient';
import { advance, buildRegistry, getPending, lintEvents, lintWorldOf, newGame, startGame } from '../../src/sim';
import { SUSPICION_EXPOSURE } from '../../src/sim/constants';
import type { Effect, EventDef } from '../../src/sim/events/dsl';
import { applyEffects, newResolution } from '../../src/sim/events/effects';
import { RED_INSTINCT_TAG } from '../../src/sim/events/lint';
import { eligibleCast } from '../../src/sim/events/select';
import type { GameState } from '../../src/sim/types';

const SEEDS = [1, 7, 42];
const group = (prefix: string): EventDef[] => act2Ambient.filter((d) => d.id.startsWith(prefix));
const suspicion = group('a2.suspicion.');

const fresh = (seed = 42): GameState => newGame({ seed, content: canonContent, player: lykosRed });

/** Applies effects through the engine, as a card would. */
const apply = (s: GameState, effects: Effect[]): GameState =>
  produce(s, (d) => {
    applyEffects(d, effects, { event: 'test.setup', cast: {} }, newResolution());
  });

/** Carved and in Act 2, at the Institute (the spine's Arrival: 'enrol' and a2.beat1), not yet sorted. */
const arrived = (seed = 42): GameState =>
  apply(fresh(seed), [
    { k: 'carve', presentAs: 'gold' },
    { k: 'setAct', act: 2 },
    { k: 'enrol' },
    { k: 'flag', flag: 'a2.beat1', v: true },
  ]);

/** Also sorted by the first trial into `house`. */
const sorted = (seed = 42, house: 'mars' | 'minerva' | 'drawn' = 'mars'): GameState =>
  apply(arrived(seed), [
    { k: 'sort', house },
    { k: 'flag', flag: 'a2.beat2', v: true },
  ]);

const withExposure = (s: GameState, exposure: number): GameState =>
  produce(s, (d) => {
    if (d.player) d.player.exposure = exposure;
  });

/** Every exposure delta in a list of effects, roll branches included. */
function exposureDeltas(effects: readonly Effect[]): number[] {
  return effects.flatMap((e) => {
    if (e.k === 'roll') return [...exposureDeltas(e.pass), ...exposureDeltas(e.fail)];
    return e.k === 'player' && e.field === 'exposure' ? [e.d] : [];
  });
}

const castsHousehold = (d: EventDef): boolean =>
  Object.values(d.cast ?? {}).some(
    (r) =>
      r.optional !== true && (r.tags ?? []).some((t) => ['housemate', 'house-leader', 'house-proctor'].includes(t)),
  );

describe('the Act 2 ambient pool', () => {
  it('has about twenty-five cards in the four groups, plus suspicion cards and the keeper', () => {
    expect(group('a2.train.')).toHaveLength(6);
    expect(group('a2.custom.')).toHaveLength(6);
    expect(group('a2.rivals.')).toHaveLength(7);
    expect(group('a2.world.')).toHaveLength(6);
    expect(suspicion.length).toBeGreaterThanOrEqual(4);
    expect(suspicion.length).toBeLessThanOrEqual(5);
    expect(group('a2.keeper.')).toHaveLength(1);
    expect(act2Ambient).toHaveLength(6 + 6 + 7 + 6 + suspicion.length + 1);
  });

  it('is all Act 2 ambient, each card unique or with a 4–8 season cooldown, 2–4 choices', () => {
    for (const d of act2Ambient) {
      expect(d.kind, d.id).toBe('ambient');
      expect(d.act, d.id).toBe(2);
      expect(d.choices.length, d.id).toBeGreaterThanOrEqual(2);
      expect(d.choices.length, d.id).toBeLessThanOrEqual(4);
      if (d.unique !== true) {
        expect(d.cooldown ?? 0, d.id).toBeGreaterThanOrEqual(4);
        expect(d.cooldown ?? 0, d.id).toBeLessThanOrEqual(8);
      }
    }
  });

  it('passes the content lint, with no warnings once a spine enrols and sorts the class', () => {
    // A stand-in for the spine (ticket 5.3): the flags and effects these cards wait on.
    const spine: EventDef = {
      id: 'a2.test.spine',
      act: 2,
      kind: 'spine',
      title: 'Arrival',
      text: 'The class gathers.',
      choices: [
        { label: 'Arrive', effects: [{ k: 'enrol' }, { k: 'flag', flag: 'a2.beat1', v: true }] },
        { label: 'Be sorted', effects: [{ k: 'sort', house: 'drawn' }] },
        // Read by the text variants: the siege, and Darrow's Act 1 (Eo hanged for her song, or lost before it).
        {
          label: 'Look back',
          effects: ['a2.beat5', 'd1.eo_dead', 'd1.eo_lost'].map((f) => ({ k: 'flag', flag: f, v: true })),
        },
      ],
    };
    const { errors, warnings } = lintEvents([...act1Events, spine, ...act2Ambient], lintWorldOf(fresh()));
    expect(errors).toEqual([]);
    expect(warnings.filter((w) => w.startsWith('a2.') && !w.startsWith('a2.test.'))).toEqual([]);
  });

  it('gives every card a choice with no requirement', () => {
    for (const d of act2Ambient)
      expect(
        d.choices.some((c) => (c.requires ?? []).length === 0),
        d.id,
      ).toBe(true);
  });

  it('has enough cards that need nobody to keep Act 2 from stalling', () => {
    const always = act2Ambient.filter((d) => d.cast === undefined || Object.values(d.cast).every((r) => r.optional));
    expect(always.length).toBeGreaterThanOrEqual(6);
    for (const d of always) expect(d.cooldown ?? 0, d.id).toBeLessThan(always.length);
  });
});

describe('exposure', () => {
  const choices = act2Ambient.flatMap((d) => d.choices.map((c) => ({ id: d.id, c })));

  it('every Red-instinct choice raises exposure by 5..15 on every path', () => {
    const red = choices.filter(({ c }) => c.tags?.includes(RED_INSTINCT_TAG));
    expect(red.length).toBeGreaterThanOrEqual(15);
    for (const { id, c } of red) {
      const top = c.effects.filter((e) => e.k === 'player' && e.field === 'exposure');
      expect(top.length, `${id} ${c.label}`).toBe(1);
      const d = exposureDeltas(top)[0] ?? 0;
      expect(d, `${id} ${c.label}`).toBeGreaterThanOrEqual(5);
      expect(d, `${id} ${c.label}`).toBeLessThanOrEqual(15);
    }
  });

  it('keeps every exposure change inside the outline: gains up to 15, and some choices lower it', () => {
    const all = choices.flatMap(({ c }) => exposureDeltas(c.effects));
    for (const d of all) expect(Math.abs(d)).toBeLessThanOrEqual(15);
    expect(all.filter((d) => d < 0).length).toBeGreaterThanOrEqual(15);
  });

  it('only lets suspicion cards come at SUSPICION_EXPOSURE or more', () => {
    for (const seed of SEEDS) {
      const s = sorted(seed);
      for (const d of suspicion) {
        expect(eligibleCast(withExposure(s, SUSPICION_EXPOSURE - 1), d), `${d.id} seed ${String(seed)}`).toBeNull();
      }
      // Sevro is only a housemate in Mars; the other suspicion cards come in every seed.
      const open = suspicion.filter((d) => eligibleCast(withExposure(s, SUSPICION_EXPOSURE), d) !== null);
      expect(open.length, `seed ${String(seed)}`).toBeGreaterThanOrEqual(suspicion.length - 1);
    }
  });

  it('lets some choices tell an NPC the secret, and the keeper card find them to win them over', () => {
    const keeper = act2Ambient.find((d) => d.id === 'a2.keeper.price');
    if (!keeper) throw new Error('no keeper card');
    const s = sorted();
    expect(eligibleCast(s, keeper)).toBeNull();
    const mate = Object.values(s.npcs).find((n) => n.alive && n.tags.includes('housemate'));
    if (!mate) throw new Error('no housemate');
    const told = produce(s, (d) => {
      const npc = d.npcs[mate.id];
      if (npc) {
        npc.knowsSecret = true;
        npc.opinionOfPlayer = 10;
        npc.tags.push(KEEPER_TAG);
      }
    });
    expect(eligibleCast(told, keeper)).toEqual({ keeper: mate.id });
    // Won over (opinion ≥ KEEPER_SAFE_OPINION), the keeper no longer asks a price.
    const won = produce(told, (d) => {
      const npc = d.npcs[mate.id];
      if (npc) npc.opinionOfPlayer = 60;
    });
    expect(eligibleCast(won, keeper)).toBeNull();
  });
});

describe('gates', () => {
  it('no card is eligible in Act 1, even with every flag and high exposure', () => {
    for (const seed of SEEDS) {
      const s = withExposure(
        produce(sorted(seed), (d) => {
          d.act = 1;
        }),
        80,
      );
      for (const d of act2Ambient) expect(eligibleCast(s, d), d.id).toBeNull();
    }
  });

  it('no card is eligible in Act 2 before the class reaches the Institute', () => {
    const s = withExposure(
      apply(fresh(), [
        { k: 'carve', presentAs: 'gold' },
        { k: 'setAct', act: 2 },
      ]),
      80,
    );
    for (const d of act2Ambient) expect(eligibleCast(s, d), d.id).toBeNull();
  });

  it('cards that cast housemates, house leaders or the house Proctor wait for the sorting', () => {
    const household = act2Ambient.filter(castsHousehold);
    expect(household.length).toBeGreaterThanOrEqual(8);
    for (const seed of SEEDS) {
      const s = withExposure(arrived(seed), 80);
      for (const d of household) expect(eligibleCast(s, d), `${d.id} seed ${String(seed)}`).toBeNull();
    }
  });
});

describe('casting in a real seed-42 world in Act 2', () => {
  it('before sorting, the training and customs cards that need nobody come', () => {
    const s = arrived();
    const open = act2Ambient.filter((d) => eligibleCast(s, d) !== null).map((d) => d.id);
    expect(open).toEqual(
      expect.arrayContaining(['a2.train.starvation_march', 'a2.custom.feast', 'a2.train.duel_lesson']),
    );
    expect(open.length).toBeGreaterThanOrEqual(9);
  });

  it.each(['mars', 'minerva', 'drawn'] as const)('sorted into %s, cards cast the right people', (house) => {
    const s = withExposure(sorted(42, house), SUSPICION_EXPOSURE);
    const npc = (id: string | undefined) => {
      const n = id === undefined ? undefined : s.npcs[id as keyof typeof s.npcs];
      if (!n) throw new Error(`no NPC ${String(id)}`);
      return n;
    };
    let cast = 0;
    for (const d of act2Ambient) {
      const roles = eligibleCast(s, d);
      if (roles === null) continue;
      cast++;
      for (const [role, id] of Object.entries(roles)) {
        const n = npc(id);
        const filter = d.cast?.[role] ?? {};
        expect(n.alive, `${d.id} ${role}`).toBe(true);
        for (const t of filter.tags ?? []) expect(n.tags, `${d.id} ${role}`).toContain(t);
        for (const t of filter.notTags ?? []) expect(n.tags, `${d.id} ${role}`).not.toContain(t);
        if (filter.sameLocationAsPlayer) expect(n.location).toBe(s.player?.location);
      }
      // The proctor of the player's house is of that house.
      if (roles.proctor !== undefined && d.cast?.proctor?.tags?.includes('house-proctor')) {
        expect(npc(roles.proctor).tags).toContain(`inst-${String(s.flags['a2.house'])}`);
      }
    }
    expect(cast).toBeGreaterThanOrEqual(act2Ambient.length - 5);
  });

  it('the same state casts the same people', () => {
    const s = sorted();
    for (const d of act2Ambient) expect(eligibleCast(s, d), d.id).toEqual(eligibleCast(sorted(), d));
  });
});

describe('Act 2 plays on the ambient pool alone', () => {
  const reg = buildRegistry(act2Ambient);

  it.each(SEEDS)('seed %i: 30 seasons sorted into the drawn house, a card every season, deterministic', (seed) => {
    const run = (): { state: GameState; seen: Set<string> } => {
      let s = startGame(sorted(seed, 'drawn'), reg);
      const seen = new Set<string>();
      let prevTurn = s.turn;
      for (let k = 0; s.status === 'playing' && s.turn < 30; k++) {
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
    expect(a.seen.size).toBeGreaterThanOrEqual(15);
    expect(run().state).toEqual(a.state);
  });
});
