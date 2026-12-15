// Sandbox interventions (ticket 2.7, ARCHITECTURE.md §10.2): each kind's effect and its root `intervention` event,
// rejections that never throw, determinism, and the milestone "kill Nero at season 10" traced through the cause tree.

import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { canonContent } from '../../src/content';
import { advanceWorld, causeTree, newGame, runWorld, type CauseTree } from '../../src/sim';
import { applyInterventions } from '../../src/sim/interventions';
import type { EventId, GameState, Intervention, WorldEvent } from '../../src/sim/types';
import { fixtureState } from '../fixtures/world';

const apply = (s: GameState, ivs: readonly Intervention[]): GameState =>
  produce(s, (d) => {
    applyInterventions(d, ivs);
  });

const newEvents = (before: GameState, after: GameState): WorldEvent[] => after.chronicle.slice(before.chronicle.length);
const byId = (s: GameState, id: EventId): WorldEvent | undefined => s.chronicle.find((e) => e.id === id);
const only = (events: WorldEvent[], type: WorldEvent['type']): WorldEvent => {
  const hits = events.filter((e) => e.type === type);
  expect(hits).toHaveLength(1);
  const [hit] = hits;
  if (!hit) throw new Error(`no ${type}`);
  return hit;
};
const treeHas = (t: CauseTree | null, pred: (e: WorldEvent) => boolean): boolean =>
  t !== null && (pred(t.event) || t.causes.some((c) => treeHas(c, pred)));

/** The `intervention` events are roots; everything else about the state, minus the chronicle, must match `expected`. */
function expectOnlyChronicleChanged(before: GameState, after: GameState): void {
  const strip = (s: GameState) => ({ ...s, chronicle: [], causeIndex: {}, nextEventSeq: 0 });
  expect(strip(after)).toEqual(strip(before));
}

describe('applyInterventions', () => {
  it('does nothing with no interventions', () => {
    const s = fixtureState();
    expect(apply(s, [])).toEqual(s);
  });

  describe('setQuota', () => {
    it('sets the quota and records a root intervention event with a delta', () => {
      const s = fixtureState();
      const after = apply(s, [{ kind: 'setQuota', quota: 150 }]);
      expect(after.world.quota).toBe(150);
      const ev = only(newEvents(s, after), 'intervention');
      expect(ev.causes).toEqual([]);
      expect(ev.tags).toEqual(['intervention:setQuota']);
      expect(ev.refs).toEqual(['fac_sovereign']);
      expect(ev.deltas).toEqual([{ entity: 'fac_sovereign', field: 'quota', from: 100, to: 150 }]);
      expect(ev.text).toContain('150');
      expect(ev.text).toMatch(/^A hand from outside the story/);
    });

    it('never goes below zero', () => {
      expect(apply(fixtureState(), [{ kind: 'setQuota', quota: -20 }]).world.quota).toBe(0);
    });

    it('rejects a non-finite quota', () => {
      const s = fixtureState();
      const after = apply(s, [{ kind: 'setQuota', quota: Number.NaN }]);
      expect(after.world.quota).toBe(100);
      expect(only(newEvents(s, after), 'intervention').tags).toEqual(['intervention:setQuota', 'rejected']);
    });
  });

  describe('killNpc', () => {
    it('kills the NPC and emits an npc_death caused by the intervention', () => {
      const s = fixtureState();
      const after = apply(s, [{ kind: 'killNpc', npc: 'npc_nero' }]);
      expect(after.npcs.npc_nero?.alive).toBe(false);
      const events = newEvents(s, after);
      const iv = only(events, 'intervention');
      const death = only(events, 'npc_death');
      expect(iv.causes).toEqual([]);
      expect(iv.refs).toEqual(['npc_nero', 'fac_augustus']);
      expect(iv.tags).toEqual(['intervention:killNpc']);
      expect(iv.deltas).toEqual([{ entity: 'npc_nero', field: 'alive', from: 1, to: 0 }]);
      expect(iv.text).toBe('A hand from outside the story: Nero au Augustus is struck dead.');
      expect(death.causes).toEqual([iv.id]);
      expect(death.refs).toEqual(['npc_nero', 'fac_augustus']);
      expect(death.tags).toContain('intervention');
      expect(after.causeIndex.npc_nero?.npc_death?.id).toBe(death.id);
    });

    it('lets succession follow in the same tick, traceable back to the intervention', () => {
      const s = fixtureState((d) => {
        const adrius = d.npcs.npc_adrius;
        if (adrius) adrius.age = 20;
      });
      const after = advanceWorld(s, [{ kind: 'killNpc', npc: 'npc_nero' }]);
      expect(after.world.factions.fac_augustus?.leader).toBe('npc_adrius');
      const succession = only(newEvents(s, after), 'succession');
      expect(treeHas(causeTree(after, succession.id), (e) => e.type === 'intervention')).toBe(true);
    });

    it('rejects an NPC that is already dead or does not exist, changing nothing else', () => {
      const dead = fixtureState((d) => {
        const n = d.npcs.npc_darrow;
        if (n) n.alive = false;
      });
      for (const [s, npc] of [
        [dead, 'npc_darrow'],
        [fixtureState(), 'npc_nobody'],
      ] as const) {
        const after = apply(s, [{ kind: 'killNpc', npc }]);
        expectOnlyChronicleChanged(s, after);
        const events = newEvents(s, after);
        expect(events).toHaveLength(1);
        expect(only(events, 'intervention').tags).toEqual(['intervention:killNpc', 'rejected']);
      }
    });
  });

  describe('forceWar', () => {
    const war: Intervention = {
      kind: 'forceWar',
      attacker: 'fac_bellona',
      defender: 'fac_augustus',
      target: 'loc_lykos',
    };

    it('declares the war and opens a conflict whose origin is the war_declared event', () => {
      const s = fixtureState();
      const after = apply(s, [war]);
      const events = newEvents(s, after);
      const iv = only(events, 'intervention');
      const declared = only(events, 'war_declared');
      expect(iv.refs).toEqual(['fac_bellona', 'fac_augustus', 'loc_lykos']);
      expect(iv.tags).toEqual(['intervention:forceWar']);
      expect(iv.causes).toEqual([]);
      expect(declared.causes).toEqual([iv.id]);
      expect(declared.refs).toEqual(['fac_bellona', 'fac_augustus', 'loc_lykos']);
      expect(after.world.conflicts).toEqual([
        {
          id: 'cfl_0_fac_bellona_iv',
          kind: 'war',
          attacker: 'fac_bellona',
          defender: 'fac_augustus',
          target: 'loc_lykos',
          startedTurn: 0,
          defenderLossStreak: 0,
          origin: declared.id,
        },
      ]);
    });

    it('is fought by the war system: a battle follows, caused by the forced declaration', () => {
      let s = advanceWorld(fixtureState(), [war]);
      const declared = s.chronicle.find((e) => e.type === 'war_declared' && e.causes.length === 1);
      expect(declared).toBeDefined();
      for (let i = 0; i < 3; i++) s = advanceWorld(s);
      const battle = s.chronicle.find((e) => e.type === 'battle' && declared && e.causes.includes(declared.id));
      expect(battle).toBeDefined();
    });

    const invalid: [string, Intervention, (d: GameState) => void][] = [
      ['attacker = defender', { ...war, defender: 'fac_bellona', target: 'loc_olympia' }, () => undefined],
      ['unknown attacker', { ...war, attacker: 'fac_nobody' }, () => undefined],
      ['unknown defender', { ...war, defender: 'fac_nobody' }, () => undefined],
      ['unknown target', { ...war, target: 'loc_nowhere' }, () => undefined],
      ['defender does not hold the target', { ...war, target: 'loc_phobos' }, () => undefined],
      [
        'dead attacker',
        war,
        (d) => {
          const f = d.world.factions.fac_bellona;
          if (f) f.alive = false;
        },
      ],
      [
        'already in conflict (either direction)',
        war,
        (d) => {
          d.world.conflicts.push({
            id: 'cfl_x',
            kind: 'war',
            attacker: 'fac_augustus',
            defender: 'fac_bellona',
            target: 'loc_olympia',
            startedTurn: 0,
            defenderLossStreak: 0,
            origin: 'we_00000',
          });
        },
      ],
    ];
    it.each(invalid)('is rejected when %s', (_name, iv, setup) => {
      const s = fixtureState(setup);
      const after = apply(s, [iv]);
      expectOnlyChronicleChanged(s, after);
      const events = newEvents(s, after);
      expect(events).toHaveLength(1);
      expect(only(events, 'intervention').tags).toEqual(['intervention:forceWar', 'rejected']);
    });
  });

  describe('setTemperament', () => {
    it('changes a living faction’s temperament', () => {
      const s = fixtureState();
      const after = apply(s, [{ kind: 'setTemperament', faction: 'fac_augustus', temperament: 'pious' }]);
      expect(after.world.factions.fac_augustus?.temperament).toBe('pious');
      const ev = only(newEvents(s, after), 'intervention');
      expect(ev.refs).toEqual(['fac_augustus']);
      expect(ev.tags).toEqual(['intervention:setTemperament']);
      expect(ev.deltas).toEqual([]);
      expect(ev.text).toContain('House Augustus');
      expect(ev.text).toContain('pious');
    });

    it('rejects dead or unknown factions and unknown temperaments', () => {
      const dead = fixtureState((d) => {
        const f = d.world.factions.fac_bellona;
        if (f) f.alive = false;
      });
      const cases: [GameState, Intervention][] = [
        [dead, { kind: 'setTemperament', faction: 'fac_bellona', temperament: 'pious' }],
        [fixtureState(), { kind: 'setTemperament', faction: 'fac_nobody', temperament: 'pious' }],
        [
          fixtureState(),
          { kind: 'setTemperament', faction: 'fac_augustus', temperament: 'sleepy' as unknown as 'pious' },
        ],
      ];
      for (const [s, iv] of cases) {
        const after = apply(s, [iv]);
        expectOnlyChronicleChanged(s, after);
        expect(only(newEvents(s, after), 'intervention').tags).toEqual(['intervention:setTemperament', 'rejected']);
      }
    });
  });

  describe('setOppression', () => {
    it('sets oppression, clamped to 0..100, with a delta', () => {
      const s = fixtureState();
      const after = apply(s, [{ kind: 'setOppression', location: 'loc_lykos', oppression: 140 }]);
      expect(after.world.locations.loc_lykos?.oppression).toBe(100);
      const ev = only(newEvents(s, after), 'intervention');
      expect(ev.refs).toEqual(['loc_lykos', 'fac_augustus']);
      expect(ev.deltas).toEqual([{ entity: 'loc_lykos', field: 'oppression', from: 60, to: 100 }]);
      expect(ev.tags).toEqual(['intervention:setOppression']);
      expect(
        apply(s, [{ kind: 'setOppression', location: 'loc_lykos', oppression: -5 }]).world.locations.loc_lykos
          ?.oppression,
      ).toBe(0);
    });

    it('rejects unknown locations and non-finite values', () => {
      for (const iv of [
        { kind: 'setOppression', location: 'loc_nowhere', oppression: 10 },
        { kind: 'setOppression', location: 'loc_lykos', oppression: Number.NaN },
      ] as const) {
        const s = fixtureState();
        const after = apply(s, [iv]);
        expectOnlyChronicleChanged(s, after);
        expect(only(newEvents(s, after), 'intervention').tags).toEqual(['intervention:setOppression', 'rejected']);
      }
    });
  });

  it('applies interventions in the order given', () => {
    const s = fixtureState();
    const after = apply(s, [
      { kind: 'setQuota', quota: 150 },
      { kind: 'killNpc', npc: 'npc_nobody' },
      { kind: 'setQuota', quota: 70 },
    ]);
    expect(after.world.quota).toBe(70);
    const ivs = newEvents(s, after).filter((e) => e.type === 'intervention');
    expect(ivs.map((e) => e.tags)).toEqual([
      ['intervention:setQuota'],
      ['intervention:killNpc', 'rejected'],
      ['intervention:setQuota'],
    ]);
    expect(ivs[2]?.deltas).toEqual([{ entity: 'fac_sovereign', field: 'quota', from: 150, to: 70 }]);
  });
});

describe('interventions in the running canon world', () => {
  const start = newGame({ seed: 42, content: canonContent });
  const atTen = runWorld(start, 10);
  const kill: Intervention[] = [{ kind: 'killNpc', npc: 'npc_nero' }];

  it('no interventions is exactly the old behaviour', () => {
    expect(advanceWorld(atTen, [])).toEqual(advanceWorld(atTen));
  });

  it('the same seed and the same interventions give the same history', () => {
    expect(runWorld(advanceWorld(atTen, kill), 10)).toEqual(runWorld(advanceWorld(atTen, kill), 10));
  });

  it('killing Nero au Augustus at season 10 changes history, and the succession traces back to it', () => {
    expect(atTen.npcs.npc_nero?.alive).toBe(true);
    const plain = runWorld(atTen, 20);
    const altered = runWorld(advanceWorld(atTen, kill), 19);
    const after = (s: GameState) => s.chronicle.filter((e) => e.turn >= 10).map((e) => e.text);
    expect(after(altered)).not.toEqual(after(plain));

    const succession = altered.chronicle.find(
      (e) => e.type === 'succession' && e.turn === 10 && e.refs.includes('fac_augustus'),
    );
    expect(succession).toBeDefined();
    if (!succession) return;
    const deaths = succession.causes.map((id) => byId(altered, id)).filter((e) => e?.type === 'npc_death');
    expect(deaths).toHaveLength(1);
    const [death] = deaths;
    expect(death?.refs).toContain('npc_nero');
    expect(death?.causes.map((id) => byId(altered, id)?.type)).toEqual(['intervention']);
    expect(treeHas(causeTree(altered, succession.id), (e) => e.type === 'intervention')).toBe(true);
  });
});
