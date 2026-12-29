// Problems found by reading whole games as the Gold (docs/GOLD_STORY.md), each kept from coming back.

import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { canonContent, heir } from '../../src/content';
import { events } from '../../src/content/events';
import { BOOKS_LOST } from '../../src/content/events/heir/act3Spine';
import { heirMourning } from '../../src/content/events/heir/mourning';
import { newGame } from '../../src/sim';
import { emit } from '../../src/sim/chronicle';
import { evaluateAll } from '../../src/sim/events/conditions';
import type { GameState, NpcId } from '../../src/sim/types';

const world = (seed = 42): GameState => newGame({ seed, content: canonContent, player: heir });
const cardOf = (id: string) => {
  const d = events.find((e) => e.id === id);
  if (!d) throw new Error(`no card ${id}`);
  return d;
};
const holds = (s: GameState, id: string): boolean =>
  evaluateAll(s, cardOf(id).conditions ?? [], { event: id, cast: {} });
const died = (who: NpcId, tag: string, act: 2 | 3 | 4 = 4): GameState =>
  produce(world(), (d) => {
    d.act = act;
    const npc = d.npcs[who];
    if (npc) npc.alive = false;
    emit(d, { type: 'npc_death', text: 'x', refs: [who], causes: [], tags: [tag] });
  });

describe('names', () => {
  it('nobody in the house shares a first name with anyone else in the world', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const npcs = Object.values(world(seed).npcs);
      const first = (n: string): string => n.split(' ')[0] ?? '';
      const house = npcs.filter((n) => n.id.startsWith('npc_heir'));
      expect(house).toHaveLength(4);
      for (const one of house)
        expect(npcs.filter((n) => first(n.name) === first(one.name)).map((n) => n.id)).toEqual([one.id]);
      const blood = house.filter((n) => n.color === 'gold').map((n) => n.name.split(' au ')[1]);
      expect(blood[0]).toBeTruthy();
      expect(new Set(blood).size).toBe(1);
    }
  });
});

describe('a death in the family', () => {
  const people = { parent: 'npc_heir_parent', sibling: 'npc_heir_sibling', nurse: 'npc_heir_nurse' } as const;
  for (const [who, id] of Object.entries(people))
    for (const act of [2, 3, 4] as const)
      it(`a ${who} killed in the fighting is told in act ${String(act)}, once`, () => {
        const card = `h${String(act)}.mourning.${who}`;
        const s = died(id, 'battle', act);
        expect(holds(s, card)).toBe(true);
        expect(holds(died(id, 'family:killed', act), card)).toBe(false);
        expect(
          holds(
            produce(s, (d) => void (d.flags[`heir.mourned.${who}`] = true)),
            card,
          ),
        ).toBe(false);
      });
  it('every choice marks it as told', () => {
    for (const d of heirMourning)
      for (const c of d.choices) expect(JSON.stringify(c.effects)).toContain('heir.mourned.');
  });
});

describe('what has changed is not said as if it had not', () => {
  it('the general knows when the books have been taken away', () => {
    const cards = events.filter((e) => e.id.startsWith('h4.spine.01_morning_g'));
    expect(cards).toHaveLength(3);
    for (const d of cards) {
      const lost = d.variants?.find((v) => v.when?.some((c) => c.k === 'flag' && c.flag === BOOKS_LOST));
      expect(lost?.text).toContain('Yours was the house with the books');
    }
  });
  it('the broadcast has words for after the Lie is out', () => {
    const v = cardOf('a3.world.lie_broadcast').variants?.find((x) => x.when);
    expect(v?.when).toEqual([{ k: 'world', field: 'lieRevealed', v: true }]);
    expect(v?.text).toContain('have been told');
  });
  it('a shortfall is only news while it is new', () => {
    const c = cardOf('h3.world.shortfall').conditions?.find((x) => x.k === 'happened');
    expect(c).toMatchObject({ type: 'quota_shortfall', within: 2 });
  });
});
