import { describe, expect, it } from 'vitest';
import { canonContent, lykosRed } from '../../src/content/index';
import { newGame } from '../../src/sim';
import { COLORS, type FacId, type LocId, type NpcId } from '../../src/sim/types';
import { neighbours } from '../../src/sim/world/lanes';
import { passThrough, planRoute } from '../../src/sim/world/routes';

const { factions, locations, relations, npcs, names, fillers } = canonContent;
const factionIds = new Set(factions.map((f) => f.id));
const locationIds = new Set(locations.map((l) => l.id));
const npcById = new Map(npcs.map((n) => [n.id, n]));

const inRange = (v: number, min: number, max: number) => Number.isFinite(v) && v >= min && v <= max;
const pairKey = (a: FacId, b: FacId) => [a, b].sort().join('|');

function duplicates(ids: string[]): string[] {
  return ids.filter((id, i) => ids.indexOf(id) !== i);
}

describe('canon starting world', () => {
  it('starts in 737 PCE with a positive quota', () => {
    expect(canonContent.startYear).toBe(737);
    expect(canonContent.quota).toBeGreaterThan(0);
  });

  describe('factions', () => {
    it('are the seven decided in WORLD_BIBLE §11', () => {
      expect([...factionIds].sort()).toEqual([
        'fac_augustus',
        'fac_bellona',
        'fac_julii',
        'fac_rim',
        'fac_sons',
        'fac_sovereign',
        'fac_telemanus',
      ]);
    });

    it('have unique ids', () => {
      expect(duplicates(factions.map((f) => f.id))).toEqual([]);
    });

    it('are each led by an existing NPC of that faction', () => {
      for (const f of factions) {
        const leader = npcById.get(f.leader);
        expect(leader, `${f.id} leader ${f.leader}`).toBeDefined();
        expect(leader?.faction, `${f.id} leader's faction`).toBe(f.id);
        expect(leader?.age ?? 0, `${f.id} leader is an adult`).toBeGreaterThanOrEqual(18);
      }
    });

    it('keep stats in range', () => {
      for (const f of factions) {
        expect(inRange(f.power, 0, 100), `${f.id} power`).toBe(true);
        expect(f.wealth, `${f.id} wealth`).toBeGreaterThanOrEqual(0);
        expect(f.reserve, `${f.id} reserve`).toBeGreaterThanOrEqual(0);
      }
    });
  });

  describe('locations', () => {
    it('are the twelve of WORLD_BIBLE §5: the nine canon places and three sim places', () => {
      expect(locations).toHaveLength(12);
      expect(duplicates(locations.map((l) => l.id))).toEqual([]);
    });

    it('are controlled by existing factions', () => {
      for (const l of locations) {
        expect(factionIds.has(l.controller), `${l.id} controller ${l.controller}`).toBe(true);
      }
    });

    it('keep meters in range and quantities non-negative', () => {
      for (const l of locations) {
        for (const field of ['unrest', 'oppression', 'resentment'] as const) {
          expect(inRange(l[field], 0, 100), `${l.id} ${field}`).toBe(true);
        }
        expect(l.he3Output, `${l.id} he3Output`).toBeGreaterThanOrEqual(0);
        expect(l.garrison, `${l.id} garrison`).toBeGreaterThanOrEqual(0);
        expect(Object.keys(l.population).length, `${l.id} has people`).toBeGreaterThan(0);
        for (const [color, pop] of Object.entries(l.population)) {
          expect(COLORS).toContain(color);
          expect(pop, `${l.id} ${color}`).toBeGreaterThan(0);
        }
      }
    });

    it('produce He-3 somewhere, so the economy has a source', () => {
      expect(locations.some((l) => l.he3Output > 0)).toBe(true);
    });

    // The map has to give the war and trade systems something to work with (Phase 6, the grown map).
    describe('the map', () => {
      const world = newGame({ seed: 42, content: canonContent }).world;
      const houses = factions.filter((f) => f.kind === 'house').map((f) => f.id);
      const holder = (id: LocId) => locations.find((l) => l.id === id)?.controller;

      it('gives every great house land of its own', () => {
        for (const h of houses) {
          expect(
            locations.some((l) => l.controller === h),
            h,
          ).toBe(true);
        }
      });

      it('has He-3 mines held by more than one house', () => {
        const mineHolders = new Set(locations.filter((l) => l.he3Output > 0).map((l) => l.controller));
        expect(mineHolders.size).toBeGreaterThanOrEqual(2);
      });

      it("puts one house's chokepoint on another house's He-3 route, so a blockade can bite", () => {
        const chokes = locations
          .filter((l) => l.he3Output > 0)
          .flatMap((mine) => {
            const plan = planRoute(world, mine.id);
            if (!plan) return [];
            return passThrough(plan.path).filter(
              (p) =>
                holder(p) !== mine.controller &&
                houses.includes(holder(p) as FacId) &&
                planRoute(world, mine.id, p)?.status === 'cut',
            );
          });
        expect(chokes.length).toBeGreaterThan(0);
      });

      // The Rim is far off by design (WORLD_BIBLE §6: it stays quiet unless provoked), so only the Martian houses.
      it('gives every Martian house a rival house one lane away, so a campaign can march', () => {
        for (const h of houses.filter((id) => id !== 'fac_rim')) {
          const borders = locations
            .filter((l) => l.controller === h)
            .flatMap((l) => neighbours(world, l.id))
            .map(holder)
            .filter((c) => c && c !== h && houses.includes(c));
          expect(borders.length, h).toBeGreaterThan(0);
        }
      });
    });
  });

  describe('relations', () => {
    it('cover every faction pair exactly once, with no self-relations', () => {
      const keys = relations.map((r) => pairKey(r.a, r.b));
      expect(duplicates(keys)).toEqual([]);
      for (const r of relations) {
        expect(r.a, 'self-relation').not.toBe(r.b);
        expect(factionIds.has(r.a) && factionIds.has(r.b), `${r.a}–${r.b}`).toBe(true);
      }
      const n = factionIds.size;
      expect(relations).toHaveLength((n * (n - 1)) / 2);
    });

    it('stay within -100..100', () => {
      for (const r of relations) {
        expect(inRange(r.value, -100, 100), `${r.a}–${r.b}`).toBe(true);
      }
    });
  });

  describe('npcs', () => {
    it('have unique ids', () => {
      expect(duplicates(npcs.map((n) => n.id))).toEqual([]);
    });

    it('live in existing locations and belong to existing factions', () => {
      for (const n of npcs) {
        expect(locationIds.has(n.location), `${n.id} location ${n.location}`).toBe(true);
        if (n.faction !== null) {
          expect(factionIds.has(n.faction), `${n.id} faction ${n.faction}`).toBe(true);
        }
      }
    });

    it('keep ages and meters in range', () => {
      for (const n of npcs) {
        expect(inRange(n.age, 0, 150), `${n.id} age`).toBe(true);
        expect(inRange(n.loyalty, 0, 100), `${n.id} loyalty`).toBe(true);
        expect(inRange(n.ambition, 0, 100), `${n.id} ambition`).toBe(true);
      }
    });

    it('give every NPC-held secret from WORLD_BIBLE §8 to the characters who know it', () => {
      const holders = (tag: string) =>
        npcs
          .filter((n) => n.tags.includes(tag))
          .map((n) => n.id)
          .sort();
      expect(holders('ares')).toEqual(['npc_fitchner']);
      expect(holders('half-red')).toEqual(['npc_sevro']);
      expect(holders('sons-financier')).toEqual(['npc_regulus']);
      expect(holders('hidden-ambition')).toEqual(['npc_adrius']);
      expect(holders('claudius-plot')).toEqual(['npc_adrius', 'npc_karnus']);
      expect(holders('carve-plan')).toEqual(['npc_dancer', 'npc_fitchner', 'npc_mickey']);
      expect(holders('laurel-rigged')).toEqual(['npc_podginus']);
    });

    it('include the book-one protagonists at their canon starting points', () => {
      expect(npcById.get('npc_darrow')).toMatchObject({ color: 'red', age: 16, location: 'loc_lykos' });
      expect(npcById.get('npc_eo')).toMatchObject({ color: 'red', location: 'loc_lykos' });
    });

    it("give the player their own family at Lykos, never tagged as Darrow's", () => {
      const kin = Object.entries(lykosRed.kin ?? {});
      const own = kin.filter(([, tags]) => tags?.includes('player-family')).map(([id]) => id as NpcId);
      expect(own.sort()).toEqual(['npc_brigid', 'npc_sorcha', 'npc_tadhg']);
      for (const id of [...own, 'npc_faolan' as const]) {
        const n = npcById.get(id);
        expect(n).toMatchObject({ color: 'red', faction: null, location: 'loc_lykos' });
        expect(n?.tags).toContain('omicron');
        expect(n?.tags).not.toContain('family');
        expect(n?.tags).not.toContain('lambda');
      }
      expect(lykosRed.kin?.npc_faolan).toContain('elder');
    });

    it("keep the player's family names out of the filler name table", () => {
      const red = names.red?.given ?? [];
      for (const name of ['Sorcha', 'Tadhg', 'Brigid', 'Faolan']) expect(red).not.toContain(name);
    });
  });

  it('places starting Sons cells only in existing locations', () => {
    for (const [loc, cells] of Object.entries(canonContent.sonsCells)) {
      expect(locationIds.has(loc as LocId), loc).toBe(true);
      expect(cells, loc).toBeGreaterThan(0);
    }
  });

  describe('names and fillers', () => {
    it('provide a name table for every Color a filler spec uses', () => {
      for (const spec of fillers) {
        expect(names[spec.color]?.given.length ?? 0, `${spec.id} ${spec.color}`).toBeGreaterThan(0);
      }
    });

    it('place fillers in existing locations and factions with valid age ranges', () => {
      expect(duplicates(fillers.map((s) => s.id))).toEqual([]);
      for (const spec of fillers) {
        expect(locationIds.has(spec.location), `${spec.id} location`).toBe(true);
        if (spec.faction !== null) {
          expect(factionIds.has(spec.faction), `${spec.id} faction`).toBe(true);
        }
        expect(spec.count, `${spec.id} count`).toBeGreaterThan(0);
        expect(spec.ageRange[0], `${spec.id} min age`).toBeGreaterThanOrEqual(0);
        expect(spec.ageRange[0], `${spec.id} ages`).toBeLessThanOrEqual(spec.ageRange[1]);
      }
    });

    it('provide family names and a particle for Colors that carry one', () => {
      const withFamily = new Set(['gold', 'silver', 'copper', 'blue', 'gray']);
      for (const spec of fillers.filter((s) => withFamily.has(s.color))) {
        expect(names[spec.color]?.family?.length ?? 0, `${spec.id} ${spec.color} family names`).toBeGreaterThan(0);
        expect(names[spec.color]?.particle, `${spec.id} ${spec.color} particle`).toBeTruthy();
      }
    });

    it('have no duplicate names within a table', () => {
      for (const [color, table] of Object.entries(names)) {
        expect(duplicates(table.given), `${color} given`).toEqual([]);
        expect(duplicates(table.family ?? []), `${color} family`).toEqual([]);
      }
    });
  });
});
