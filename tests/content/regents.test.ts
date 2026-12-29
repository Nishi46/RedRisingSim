// The regent cards of Acts 2 and 3: the throne, or the player's patron, held for a child.

import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { canonContent, lykosRed } from '../../src/content';
import { events } from '../../src/content/events';
import { act2Regents } from '../../src/content/events/act2/regents';
import { act3Regents } from '../../src/content/events/act3/regents';
import { PATRON_FLAG } from '../../src/content/events/act3/spine';
import { advance, buildRegistry, getPending, newGame } from '../../src/sim';
import { emit } from '../../src/sim/chronicle';
import type { Effect, EventDef } from '../../src/sim/events/dsl';
import { applyEffects, newResolution } from '../../src/sim/events/effects';
import { drawCard, eligibleCast } from '../../src/sim/events/select';
import type { FacId, GameState, MemoryKind, NpcId } from '../../src/sim/types';

const all: readonly EventDef[] = [...act2Regents, ...act3Regents];
const registry = buildRegistry(events);

const exposureOf = (effects: readonly Effect[]): number[] =>
  effects.flatMap((e) => {
    if (e.k === 'roll') return [...exposureOf(e.pass), ...exposureOf(e.fail)];
    return e.k === 'player' && e.field === 'exposure' ? [e.d] : [];
  });

const apply = (s: GameState, effects: Effect[]): GameState =>
  produce(s, (d) => {
    applyEffects(d, effects, { event: 'test.setup', cast: {} }, newResolution());
  });

const inAct2 = apply(newGame({ seed: 42, content: canonContent, player: lykosRed }), [
  { k: 'carve', presentAs: 'gold' },
  { k: 'setAct', act: 2 },
  { k: 'enrol' },
  { k: 'flag', flag: 'a2.beat1', v: true },
]);
const inAct3 = (patron: string): GameState =>
  apply(inAct2, [
    { k: 'setAct', act: 3 },
    { k: 'flag', flag: PATRON_FLAG, v: patron },
    { k: 'flag', flag: 'a3.beat1', v: true },
    { k: 'flag', flag: 'a3.beat2', v: true },
  ]);

/** The sitting head of `fac` turns regent for `heir`, a child of `age`. */
const regency = (s: GameState, age: number, fac: FacId = 'fac_sovereign', heir: NpcId = 'npc_lysander'): GameState =>
  produce(s, (d) => {
    const f = d.world.factions[fac];
    const child = d.npcs[heir];
    if (!f || !child) throw new Error('unknown seat');
    child.age = age;
    const event = emit(d, { type: 'regency', text: 'A regent.', refs: [fac, f.leader, heir], causes: [] });
    f.regency = { heir, since: d.turn, event };
  });

/** Lysander has come of age and taken the throne. */
const crowned = (s: GameState, opinion = 0, memory?: MemoryKind): GameState =>
  produce(s, (d) => {
    const f = d.world.factions.fac_sovereign;
    const heir = d.npcs.npc_lysander;
    if (!f || !heir) throw new Error('fixture changed');
    heir.age = 16;
    heir.opinionOfPlayer = opinion;
    if (memory) heir.memories = [{ kind: memory, turn: 0, event: 'test.setup', note: 'you wrote back to them' }];
    f.leader = heir.id;
    emit(d, { type: 'succession', text: 'Of age.', refs: [f.id, heir.id], causes: [], tags: ['of-age'] });
  });

const open = (s: GameState): string[] => all.filter((def) => eligibleCast(s, def) !== null).map((d) => d.id);

const drawn = (s: GameState, id: string): GameState => {
  const def = all.find((d) => d.id === id);
  if (!def) throw new Error(id);
  const pending = drawCard(s, buildRegistry([def]), 1);
  if (!pending) throw new Error(`${id} not drawn`);
  return { ...s, pending };
};

describe('the regent cards', () => {
  it('are unique ambient cards, with a way down in exposure and Red instinct at 5 to 10', () => {
    for (const def of all) {
      expect([def.kind, def.unique], def.id).toEqual(['ambient', true]);
      expect(events.map((e) => e.id)).toContain(def.id);
      expect(
        def.choices.some((c) => exposureOf(c.effects).some((d) => d < 0)),
        def.id,
      ).toBe(true);
      const free = def.choices.filter((c) => c.requires === undefined);
      expect(free.length, def.id).toBeGreaterThanOrEqual(2);
      for (const c of def.choices) {
        for (const d of exposureOf(c.effects)) expect(d >= -12 && d <= 10, def.id).toBe(true);
        if (c.tags?.includes('redInstinct'))
          expect(Math.min(...exposureOf(c.effects)), def.id).toBeGreaterThanOrEqual(5);
      }
    }
  });

  it('stay away while every seat is held by right', () => {
    expect(open(inAct2)).toEqual([]);
    expect(open(inAct3('fac_sovereign'))).toEqual([]);
  });

  it('Act 2: the child speaks only when old enough to', () => {
    expect(open(regency(inAct2, 9))).toEqual(['a2.regents.child_on_screen', 'a2.regents.borrowed_swords']);
    expect(open(regency(inAct2, 2))).toEqual(['a2.regents.borrowed_swords']);
  });

  it('Act 3: the regent counts birthdays only once the heir is nearly grown, and never asks the Sons', () => {
    expect(open(regency(inAct3('fac_julii'), 10))).toEqual(['a3.regents.secret_letter']);
    expect(open(regency(inAct3('fac_julii'), 14))).toEqual([
      'a3.regents.secret_letter',
      'a3.regents.counting_birthdays',
    ]);
    expect(open(regency(inAct3('sons'), 14))).toEqual(['a3.regents.secret_letter']);
  });

  it('Act 3: a patron ruled by a regent, a house or the throne', () => {
    expect(open(regency(inAct3('fac_augustus'), 9, 'fac_augustus', 'npc_adrius'))).toEqual([
      'a3.regents.smaller_chair',
    ]);
    expect(open(regency(inAct3('fac_sovereign'), 9))).toEqual(['a3.regents.secret_letter', 'a3.regents.smaller_chair']);
  });

  it('a card and what it writes cite the regency', () => {
    const s = drawn(regency(inAct3('fac_julii'), 15), 'a3.regents.counting_birthdays');
    const began = s.world.factions.fac_sovereign?.regency?.event;
    expect(s.pending?.causes).toEqual([began]);
    const lend = getPending(s, registry)?.choices.findIndex((c) => /Lend/.test(c.label)) ?? -1;
    const after = advance(s, { choice: lend }, registry);
    expect(after.chronicle.find((e) => e.tags.includes('event:a3.regents.counting_birthdays'))?.causes).toContain(
      began,
    );
  });

  it('the grown child remembers who was kind, and not who sold their letter', () => {
    const remembered = (opinion: number, memory?: MemoryKind) => {
      const s = crowned(inAct3('fac_julii'), opinion, memory);
      expect(open(s)).toEqual(['a3.regents.of_age']);
      return getPending(drawn(s, 'a3.regents.of_age'), registry)?.choices[0]?.enabled;
    };
    expect(remembered(0)).toBe(false);
    expect(remembered(0, 'owed')).toBe(true);
    expect(remembered(-10, 'betrayed')).toBe(false);
    expect(remembered(30)).toBe(true);
  });

  it('a child you wronged is not the grown enemy of another card', () => {
    const grudge = events.find((e) => e.title === 'An old grudge at court');
    if (!grudge) throw new Error('card renamed');
    const at = (age: number) =>
      produce(regency(inAct3('fac_julii'), age), (d) => {
        const heir = d.npcs.npc_lysander;
        if (heir) heir.memories = [{ kind: 'betrayed', turn: 0, event: 'test.setup', note: 'you gave them away' }];
      });
    expect(eligibleCast(at(12), grudge)).toBeNull();
    expect(eligibleCast(at(16), grudge)).toEqual({ enemy: 'npc_lysander' });
  });
});
