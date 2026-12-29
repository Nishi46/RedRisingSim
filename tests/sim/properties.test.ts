// Property tests (ARCHITECTURE.md §12, ticket 1.11): for arbitrary seeds and run lengths, the world never produces
// NaN, keeps every bounded value in range, never lets the dead act, keeps the causality contract, and stays
// deterministic. A failure here is an engine bug unless the property itself misreads the engine.

import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { canonContent } from '../../src/content';
import { advanceWorld, newGame, runWorld } from '../../src/sim';
import { SHIPPING_HUB, SUCCESSION_MIN_AGE } from '../../src/sim/constants';
import type { EventId, FacId, GameState, NpcId, World, WorldEvent, WorldEventType } from '../../src/sim';
import { startRising } from '../../src/sim/world/rising';
import { runSystem } from '../fixtures/world';

const seedArb = fc.integer({ min: 0, max: 2 ** 31 - 1 });
const turnsArb = fc.integer({ min: 0, max: 60 });
// Deaths, falls and leaderless factions mostly happen after a few decades, so the "the dead never act" properties
// run longer, with fewer seeds.
const longTurnsArb = fc.integer({ min: 40, max: 120 });
// Seeds per property. `npm test` stays fast at 20; CI's property step sets PROPERTY_RUNS=100 (ticket 1.11's bar).
// The sim tsconfig has no Node types, so read the variable through globalThis.
const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
const NUM_RUNS = Math.max(1, Number(env.PROPERTY_RUNS ?? '20') || 20);
// The long properties (40–120 seasons) get the same count in CI, and 12 runs locally.
const LONG_RUNS = env.PROPERTY_RUNS ? NUM_RUNS : 12;
const TIMEOUT = 30_000 * Math.ceil(NUM_RUNS / 20);

/** A free world, and one that follows the books (docs/CANON_MODE.md), which gets half the seeds to save time. */
const MODES = [
  { name: 'free', canon: false, runs: (n: number) => n },
  { name: 'canon', canon: true, runs: (n: number) => Math.ceil(n / 2) },
];

const start = (seed: number, canon = false): GameState => newGame({ seed, content: canonContent, canon });

/** Every state from turn 0 through `turns`, so step-wise properties can compare each season with the one before. */
function trajectory(seed: number, turns: number, canon = false): GameState[] {
  const states = [start(seed, canon)];
  for (let i = 0; i < turns; i++) states.push(advanceWorld(states[states.length - 1] as GameState));
  return states;
}

/** Each season as (before, after, the events it added). */
function* seasons(states: GameState[]): Generator<{ prev: GameState; next: GameState; added: WorldEvent[] }> {
  for (let i = 1; i < states.length; i++) {
    const prev = states[i - 1] as GameState;
    const next = states[i] as GameState;
    yield { prev, next, added: next.chronicle.slice(prev.chronicle.length) };
  }
}

const seqOf = (id: EventId): number => Number(id.slice('we_'.length));

const entries = <K extends string, V>(r: Partial<Record<K, V>>): [K, V][] => Object.entries(r) as [K, V][];

/** Paths of every non-finite number in a JSON-like tree. */
function nonFinite(value: unknown, path = '$'): string[] {
  if (typeof value === 'number') return Number.isFinite(value) ? [] : [`${path} = ${String(value)}`];
  if (Array.isArray(value)) return value.flatMap((v, i) => nonFinite(v, `${path}[${String(i)}]`));
  if (value !== null && typeof value === 'object') {
    return Object.entries(value).flatMap(([k, v]) => nonFinite(v, `${path}.${k}`));
  }
  return [];
}

/** Events a faction emits by acting in factionAITick: executeOption always puts the acting faction first in refs.
 * quota_raised is left out because economy also emits it (automatic yearly growth) with the Sovereign first. */
const AI_ACTION_EVENTS: ReadonlySet<WorldEventType> = new Set<WorldEventType>([
  'invest',
  'alliance',
  'scheme',
  'scheme_exposed',
  'war_declared',
  'petition',
  'crackdown',
  'arbitration',
  'house_punished',
  'knights_sent',
  'recruit',
  'sabotage',
  'riot',
  'lie_revealed',
]);

const actor = (e: WorldEvent): string | undefined => (AI_ACTION_EVENTS.has(e.type) ? e.refs[0] : undefined);

/** Every bounded value in range, relations symmetric, routes well formed. */
function expectInRange(world: World): void {
  expect(world.quota).toBeGreaterThanOrEqual(0);

  for (const [id, l] of entries(world.locations)) {
    for (const field of ['unrest', 'oppression', 'resentment'] as const) {
      expect(l[field], `${id}.${field}`).toBeGreaterThanOrEqual(0);
      expect(l[field], `${id}.${field}`).toBeLessThanOrEqual(100);
    }
    expect(l.garrison, `${id}.garrison`).toBeGreaterThanOrEqual(0);
    for (const [color, n] of entries(l.population)) {
      expect(n, `${id}.population.${color}`).toBeGreaterThanOrEqual(0);
    }
  }

  for (const [id, f] of entries(world.factions)) {
    expect(f.power, `${id}.power`).toBeGreaterThanOrEqual(0);
    expect(f.power, `${id}.power`).toBeLessThanOrEqual(100);
    expect(f.wealth, `${id}.wealth`).toBeGreaterThanOrEqual(0);
    expect(f.reserve, `${id}.reserve`).toBeGreaterThanOrEqual(0);
  }

  for (const [a, row] of entries(world.relations)) {
    expect(row[a], `self relation ${a}`).toBeUndefined();
    for (const [b, v] of entries(row)) {
      expect(v, `relation ${a}/${b}`).toBeGreaterThanOrEqual(-100);
      expect(v, `relation ${a}/${b}`).toBeLessThanOrEqual(100);
      expect(world.relations[b]?.[a], `relation ${b}/${a} mirrors ${a}/${b}`).toBe(v);
    }
  }

  for (const [id, cells] of entries(world.sonsCells)) {
    expect(cells, `sonsCells.${id}`).toBeGreaterThanOrEqual(0);
  }
  for (const [id, d] of entries(world.disruption)) {
    expect(d, `disruption.${id}`).toBeGreaterThanOrEqual(0);
    expect(d, `disruption.${id}`).toBeLessThanOrEqual(1);
  }
  // Trade routes: each runs from its mine to the hub, and only a cut route is short of its usual way.
  expect(world.ledger.shipped).toBeLessThanOrEqual(world.ledger.produced + 1e-9);
  for (const [id, r] of entries(world.routes ?? {})) {
    expect(r.path[0], `routes.${id}`).toBe(id);
    expect(r.path.at(-1), `routes.${id}`).toBe(SHIPPING_HUB);
    expect(r.blocked.length === 0, `routes.${id}.blocked`).toBe(r.status === 'open');
  }
}

describe('world properties (fast-check)', () => {
  it.each(MODES)(
    '$name: never produces NaN or Infinity anywhere in the state',
    ({ canon, runs }) => {
      fc.assert(
        fc.property(seedArb, turnsArb, (seed, turns) => {
          expect(nonFinite(runWorld(start(seed, canon), turns))).toEqual([]);
        }),
        { numRuns: runs(NUM_RUNS) },
      );
    },
    TIMEOUT,
  );

  it.each(MODES)(
    '$name: keeps every bounded value in range and relations symmetric',
    ({ canon, runs }) => {
      fc.assert(
        fc.property(seedArb, turnsArb, (seed, turns) => {
          expectInRange(runWorld(start(seed, canon), turns).world);
        }),
        { numRuns: runs(NUM_RUNS) },
      );
    },
    TIMEOUT,
  );

  it.each(MODES)(
    '$name: dead NPCs never act: they stay dead, stop aging, are never named heir, and only leaderless thrones/rebellions keep a dead leader',
    ({ canon, runs }) => {
      fc.assert(
        fc.property(seedArb, longTurnsArb, (seed, turns) => {
          const states = trajectory(seed, turns, canon);
          const died = new Set<NpcId>();

          for (const { prev, next, added } of seasons(states)) {
            for (const e of added) {
              if (e.type === 'npc_death') died.add(e.refs[0] as NpcId);
              if (e.type === 'succession') {
                // refs: [faction, old leader?, heir]; the heir is always last.
                const heir = e.refs[e.refs.length - 1] as NpcId;
                expect(died.has(heir), `${e.id}: dead ${heir} named heir`).toBe(false);
                expect(next.npcs[heir]?.alive, `${e.id}: heir ${heir} alive`).toBe(true);
              }
            }

            for (const [id, npc] of entries(next.npcs)) {
              const before = prev.npcs[id];
              if (before && !before.alive) {
                expect(npc.alive, `${id} came back to life on turn ${String(next.turn)}`).toBe(false);
                expect(npc.age, `${id} aged after death`).toBe(before.age);
              }
              if (before?.alive && !npc.alive) expect(died.has(id), `${id} died without an npc_death event`).toBe(true);
            }

            // A faction whose leader is dead at the start of a season has no one to act for it.
            for (const [fid, f] of entries(prev.world.factions)) {
              if (!f.alive || prev.npcs[f.leader]?.alive) continue;
              expect(next.world.decisions[fid], `${fid} decided with a dead leader`).toEqual(prev.world.decisions[fid]);
              expect(added.filter((e) => actor(e) === fid).map((e) => e.id)).toEqual([]);
            }

            // At the end of every season a living faction is led by the living, unless it may endure leaderless
            // (npcs.ts: only houses fall for want of an heir) and nobody of age is left to succeed.
            for (const [fid, f] of entries(next.world.factions)) {
              if (!f.alive || next.npcs[f.leader]?.alive) continue;
              expect(f.kind, `${fid} is a house led by the dead ${f.leader}`).not.toBe('house');
              const heirs = Object.values(next.npcs).filter(
                (n) => n.alive && n.faction === fid && n.age >= SUCCESSION_MIN_AGE,
              );
              expect(
                heirs.map((n) => n.id),
                `${fid} kept dead leader despite heirs`,
              ).toEqual([]);
            }
          }
        }),
        { numRuns: runs(LONG_RUNS) },
      );
    },
    TIMEOUT,
  );

  it.each(MODES)(
    '$name: dead factions never act: no decision or action event after their fall, and they never revive',
    ({ canon, runs }) => {
      fc.assert(
        fc.property(seedArb, longTurnsArb, (seed, turns) => {
          const states = trajectory(seed, turns, canon);
          const final = states[states.length - 1] as GameState;

          for (const { prev, next } of seasons(states)) {
            for (const [fid, f] of entries(prev.world.factions)) {
              if (f.alive) continue;
              expect(next.world.factions[fid]?.alive, `${fid} revived`).toBe(false);
              expect(next.world.decisions[fid], `${fid} decided after its fall`).toEqual(prev.world.decisions[fid]);
            }
          }

          const fell = new Map<FacId, WorldEvent>();
          for (const e of final.chronicle) {
            if (e.type === 'house_fall') {
              const fid = e.refs[0] as FacId;
              expect(fell.has(fid), `${fid} fell twice`).toBe(false);
              fell.set(fid, e);
              continue;
            }
            const who = actor(e) as FacId | undefined;
            const fall = who && fell.get(who);
            if (fall) expect.fail(`${e.id} (${e.type}) by ${who} after its fall in ${fall.id}`);
          }

          for (const [fid, f] of entries(final.world.factions)) {
            const fall = fell.get(fid);
            expect(f.alive, `${fid} alive flag vs house_fall event`).toBe(fall === undefined);
            const decision = final.world.decisions[fid];
            if (fall && decision) expect(decision.turn).toBeLessThanOrEqual(fall.turn);
          }
        }),
        { numRuns: runs(LONG_RUNS) },
      );
    },
    TIMEOUT,
  );

  it.each(MODES)(
    '$name: keeps the causality contract: unique increasing ids, causes are earlier events that exist',
    ({ canon, runs }) => {
      fc.assert(
        fc.property(seedArb, turnsArb, (seed, turns) => {
          const s = runWorld(start(seed, canon), turns);
          const byId = new Map<EventId, WorldEvent>();
          let lastSeq = -1;
          let lastTurn = -1;
          for (const e of s.chronicle) {
            expect(e.id).toMatch(/^we_\d+$/);
            const seq = seqOf(e.id);
            expect(seq, `${e.id} not after the previous event`).toBeGreaterThan(lastSeq);
            expect(e.turn, `${e.id} turn went backwards`).toBeGreaterThanOrEqual(lastTurn);
            expect(e.turn).toBeLessThan(s.turn);
            for (const c of e.causes) {
              const cause = byId.get(c);
              expect(cause, `${e.id} cites unknown or later cause ${c}`).toBeDefined();
              expect(seqOf(c)).toBeLessThan(seq);
              expect(cause?.turn ?? Infinity).toBeLessThanOrEqual(e.turn);
            }
            byId.set(e.id, e);
            lastSeq = seq;
            lastTurn = e.turn;
          }
          expect(s.nextEventSeq).toBeGreaterThan(lastSeq);
        }),
        { numRuns: runs(NUM_RUNS) },
      );
    },
    TIMEOUT,
  );

  it(
    'is deterministic and pure: same seed, same world; input untouched; JSON round-trips',
    () => {
      fc.assert(
        fc.property(seedArb, fc.integer({ min: 0, max: 40 }), (seed, turns) => {
          const a = runWorld(start(seed), turns);
          const b = runWorld(start(seed), turns);
          expect(a).toEqual(b);

          const before = JSON.stringify(a);
          const next = advanceWorld(a);
          expect(JSON.stringify(a)).toBe(before);
          expect(advanceWorld(JSON.parse(before) as GameState)).toEqual(next);

          expect(JSON.parse(JSON.stringify(next))).toEqual(next);
        }),
        { numRuns: NUM_RUNS },
      );
    },
    TIMEOUT,
  );

  it(
    'only refers to factions and locations that exist',
    () => {
      fc.assert(
        fc.property(seedArb, turnsArb, (seed, turns) => {
          for (const s of trajectory(seed, turns)) {
            const { factions, locations, conflicts } = s.world;
            for (const [id, l] of entries(locations)) {
              expect(factions[l.controller], `${id} controlled by unknown ${l.controller}`).toBeDefined();
              // A fallen house's land escheats to the throne (world/fall.ts); only a dead throne can leave land
              // under a dead controller, since nobody is left to take it.
              const throneAlive = Object.values(factions).some((f) => f.kind === 'throne' && f.alive);
              if (throneAlive) expect(factions[l.controller]?.alive, `${id} held by fallen ${l.controller}`).toBe(true);
            }
            for (const c of conflicts) {
              expect(factions[c.attacker], `${c.id} attacker`).toBeDefined();
              expect(factions[c.defender], `${c.id} defender`).toBeDefined();
              expect(locations[c.target], `${c.id} target`).toBeDefined();
            }
          }
        }),
        { numRuns: NUM_RUNS },
      );
    },
    TIMEOUT,
  );

  it(
    'a rising (Act 4) keeps the invariants: finite, in range, and the Sons’ wars always have causes',
    () => {
      fc.assert(
        fc.property(seedArb, fc.integer({ min: 0, max: 40 }), (seed, turns) => {
          let s = runWorld(start(seed), turns);
          s = runSystem(s, (d) => void startRising(d, []));
          expect(s.world.rising).toBeDefined();
          const before = s.chronicle.length;
          for (let i = 0; i < 16; i++) {
            s = advanceWorld(s);
            expect(nonFinite(s)).toEqual([]);
            expectInRange(s.world);
          }
          expect(advanceWorld(JSON.parse(JSON.stringify(s)) as GameState)).toEqual(advanceWorld(s));
          const earlier = new Set(s.chronicle.slice(0, before).map((e) => e.id));
          for (const e of s.chronicle.slice(before)) {
            for (const c of e.causes) expect(earlier.has(c), `${e.id} cites ${c}`).toBe(true);
            earlier.add(e.id);
            // The rising's own events are never roots: every war with the Sons, and every place they win or lose.
            if (['war_declared', 'control_change', 'campaign_advance', 'battle', 'peace'].includes(e.type)) {
              if (e.refs.includes('fac_sons')) expect(e.causes.length, `${e.id} ${e.text}`).toBeGreaterThan(0);
            }
          }
        }),
        { numRuns: NUM_RUNS },
      );
    },
    TIMEOUT,
  );
});
