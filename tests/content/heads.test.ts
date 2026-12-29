// The new-head cards of Acts 2 and 3: a house or the throne changes hands in the world, and the player's story answers.
// Static checks, then each card drawn in a real seeded world whose succession is written the way the world writes it.

import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { canonContent, lykosRed } from '../../src/content';
import { events } from '../../src/content/events';
import { act2Heads } from '../../src/content/events/act2/heads';
import { act3Heads } from '../../src/content/events/act3/heads';
import { PATRON_FLAG, TRUST_FLAG } from '../../src/content/events/act3/spine';
import { BLOOD_GRUDGE_TAG } from '../../src/content/events/darrow/tags';
import { advance, buildRegistry, getPending, newGame } from '../../src/sim';
import { emit } from '../../src/sim/chronicle';
import type { Effect, EventDef } from '../../src/sim/events/dsl';
import { applyEffects, newResolution } from '../../src/sim/events/effects';
import { drawCard, eligibleCast } from '../../src/sim/events/select';
import type { FacId, GameState, NpcId } from '../../src/sim/types';

const all: readonly EventDef[] = [...act2Heads, ...act3Heads];
const registry = buildRegistry(events);

const exposureOf = (effects: readonly Effect[]): number[] =>
  effects.flatMap((e) => {
    if (e.k === 'roll') return [...exposureOf(e.pass), ...exposureOf(e.fail)];
    return e.k === 'player' && e.field === 'exposure' ? [e.d] : [];
  });

describe('the new-head cards', () => {
  it('are unique ambient cards in the game, each casting a new head', () => {
    for (const [act, list] of [
      [2, act2Heads],
      [3, act3Heads],
    ] as const) {
      expect(list.length).toBeGreaterThanOrEqual(4);
      for (const def of list) {
        expect(def.id.startsWith(`a${String(act)}.heads.`), def.id).toBe(true);
        expect([def.act, def.kind, def.unique], def.id).toEqual([act, 'ambient', true]);
        expect(events.map((e) => e.id)).toContain(def.id);
        expect(Object.values(def.cast ?? {}).filter((r) => r.newHead).length, def.id).toBe(1);
      }
    }
  });

  it('each offer a way down in exposure, a choice with no requirement, and Red instinct at 5 to 10', () => {
    for (const def of all) {
      expect(
        def.choices.some((c) => exposureOf(c.effects).some((d) => d < 0)),
        def.id,
      ).toBe(true);
      expect(
        def.choices.some((c) => c.requires === undefined),
        def.id,
      ).toBe(true);
      for (const c of def.choices) {
        for (const d of exposureOf(c.effects)) {
          expect(d, def.id).toBeGreaterThanOrEqual(-12);
          expect(d, def.id).toBeLessThanOrEqual(10);
        }
        if (c.tags?.includes('redInstinct'))
          expect(Math.min(...exposureOf(c.effects)), def.id).toBeGreaterThanOrEqual(5);
      }
    }
  });
});

// ---------------------------------------------------------------------------------------------------------------

const apply = (s: GameState, effects: Effect[]): GameState =>
  produce(s, (d) => {
    applyEffects(d, effects, { event: 'test.setup', cast: {} }, newResolution());
  });

const fresh = newGame({ seed: 42, content: canonContent, player: lykosRed });
const inAct2 = apply(fresh, [
  { k: 'carve', presentAs: 'gold' },
  { k: 'setAct', act: 2 },
  { k: 'enrol' },
  { k: 'flag', flag: 'a2.beat1', v: true },
]);
const inAct3 = (patron: string): GameState =>
  apply(inAct2, [
    { k: 'setAct', act: 3 },
    { k: 'flag', flag: PATRON_FLAG, v: patron },
    { k: 'flag', flag: TRUST_FLAG, v: 2 },
    { k: 'flag', flag: 'a3.beat1', v: true },
    { k: 'move', to: 'loc_agea' },
  ]);

/** `head` takes `fac` now, by inheritance or by driving out the old head, thinking `opinion` of the player. */
const seat = (s: GameState, fac: FacId, head: NpcId, opinion = 0, how: 'inherited' | 'usurped' = 'inherited') =>
  produce(s, (d) => {
    const f = d.world.factions[fac];
    const n = d.npcs[head];
    const old = f && d.npcs[f.leader];
    if (!f || !n || !old) throw new Error('unknown seat');
    n.opinionOfPlayer = opinion;
    f.leader = head;
    if (how === 'inherited') old.alive = false;
    else old.faction = null;
    emit(d, {
      type: how === 'inherited' ? 'succession' : 'dispute_ended',
      text: `${n.name} took the seat.`,
      refs: [fac, old.id, head],
      causes: [],
      tags: how === 'usurped' ? ['usurped'] : [],
    });
  });

const open = (s: GameState): string[] => all.filter((def) => eligibleCast(s, def) !== null).map((d) => d.id);

describe('which card answers', () => {
  it('none, while every old head still sits', () => {
    expect(open(inAct2)).toEqual([]);
    expect(open(inAct3('fac_augustus'))).toEqual([]);
  });

  it('Act 2: the throne, a classmate who likes or dislikes you, or a stranger', () => {
    expect(open(seat(inAct2, 'fac_sovereign', 'npc_aja'))).toEqual(['a2.heads.new_sovereign']);
    expect(open(seat(inAct2, 'fac_augustus', 'npc_virginia', 10))).toEqual(['a2.heads.classmate_crowned']);
    expect(open(seat(inAct2, 'fac_augustus', 'npc_adrius', -10))).toEqual(['a2.heads.classmate_enemy']);
    expect(open(seat(inAct2, 'fac_bellona', 'npc_karnus'))).toEqual(['a2.heads.new_lord']);
  });

  it('a card set on the day itself is gone a year later, while slower news still comes', () => {
    const later = (s: GameState): GameState => ({ ...s, turn: s.turn + 3 });
    expect(open(later(seat(inAct2, 'fac_sovereign', 'npc_aja')))).toEqual([]);
    expect(open(later(seat(inAct2, 'fac_bellona', 'npc_karnus')))).toEqual(['a2.heads.new_lord']);
  });

  it('a classmate with a blood grudge has scenes of their own instead', () => {
    const grudge = produce(seat(inAct2, 'fac_bellona', 'npc_cassius', -30), (d) => {
      d.npcs.npc_cassius?.tags.push(BLOOD_GRUDGE_TAG);
    });
    expect(open(grudge)).toEqual([]);
  });

  it('Act 3: another house, by whether you were at the Institute together', () => {
    const s = inAct3('fac_julii');
    expect(open(seat(s, 'fac_augustus', 'npc_virginia'))).toEqual(['a3.heads.classmate']);
    expect(open(seat(s, 'fac_bellona', 'npc_karnus'))).toEqual(['a3.heads.rival_lord']);
  });

  it('Act 3: your own patron, by what the new head thinks of you and how they got there', () => {
    const s = inAct3('fac_augustus');
    expect(open(seat(s, 'fac_augustus', 'npc_virginia', 5))).toEqual(['a3.heads.patron_heir']);
    expect(open(seat(s, 'fac_augustus', 'npc_adrius', -5))).toEqual(['a3.heads.patron_heir_cold']);
    expect(open(seat(s, 'fac_augustus', 'npc_adrius', -5, 'usurped'))).toEqual(['a3.heads.patron_usurper']);
  });

  it('Act 3: a new Sovereign is news at court, but your own new master in the fleet', () => {
    expect(open(seat(inAct3('fac_julii'), 'fac_sovereign', 'npc_aja'))).toEqual(['a3.heads.new_sovereign']);
    expect(open(seat(inAct3('fac_sovereign'), 'fac_sovereign', 'npc_aja'))).toEqual(['a3.heads.patron_heir']);
    expect(open(seat(inAct3('sons'), 'fac_sovereign', 'npc_aja'))).toEqual(['a3.heads.new_sovereign']);
  });
});

describe('played', () => {
  /** Draws the card alone, as the engine would, and leaves it pending. */
  const drawn = (s: GameState, id: string): GameState => {
    const def = all.find((d) => d.id === id);
    if (!def) throw new Error(id);
    const pending = drawCard(s, buildRegistry([def]), 1);
    if (!pending) throw new Error(`${id} not drawn`);
    return { ...s, pending };
  };

  it('the card and what it writes cite the succession', () => {
    const s = drawn(seat(inAct3('fac_augustus'), 'fac_augustus', 'npc_virginia', 5), 'a3.heads.patron_heir');
    const succession = s.chronicle.at(-1)?.id;
    expect(s.pending?.causes).toEqual([succession]);
    const guard = getPending(s, registry)?.choices.findIndex((c) => /guard/.test(c.label)) ?? -1;
    const after = advance(s, { choice: guard }, registry);
    const order = after.chronicle.find((e) => e.tags.includes('event:a3.heads.patron_heir'));
    expect(order?.causes).toContain(succession);
  });

  it('an old debt can only be called in from someone who owes you or likes you', () => {
    const at = (opinion: number, owes: boolean): boolean | undefined => {
      let s = seat(inAct3('fac_julii'), 'fac_augustus', 'npc_virginia', opinion);
      if (owes) {
        s = produce(s, (d) => {
          const n = d.npcs.npc_virginia;
          if (n) n.memories = [{ kind: 'saved', turn: 0, event: 'test.setup', note: 'you pulled them from the river' }];
        });
      }
      return getPending(drawn(s, 'a3.heads.classmate'), registry)?.choices.find((c) => /debt/.test(c.label))?.enabled;
    };
    expect(at(0, false)).toBe(false);
    expect(at(0, true)).toBe(true);
    expect(at(40, false)).toBe(true);
  });
});
