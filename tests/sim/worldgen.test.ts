import { describe, expect, it } from 'vitest';
import { canonContent } from '../../src/content';
import { militaryOf } from '../../src/sim/world/helpers';
import { newGame } from '../../src/sim/worldgen';
import type { WorldContent } from '../../src/sim/types';

const fillerTotal = canonContent.fillers.reduce((sum, f) => sum + f.count, 0);

describe('newGame', () => {
  it('is deterministic: the same seed builds the same world', () => {
    expect(newGame({ seed: 42, content: canonContent })).toEqual(newGame({ seed: 42, content: canonContent }));
  });

  it('varies only the generated fillers between seeds', () => {
    const a = newGame({ seed: 1, content: canonContent });
    const b = newGame({ seed: 2, content: canonContent });
    expect(a.world).toEqual({ ...b.world });
    const canonIds = canonContent.npcs.map((n) => n.id);
    for (const id of canonIds) expect(a.npcs[id]).toEqual(b.npcs[id]);
    expect(Object.values(a.npcs).map((n) => n.name)).not.toEqual(Object.values(b.npcs).map((n) => n.name));
  });

  it('starts at turn 0 in the content start year with an empty history', () => {
    const s = newGame({ seed: 42, content: canonContent });
    expect(s).toMatchObject({ seed: 42, turn: 0, startYear: 737, chronicle: [], causeIndex: {}, nextEventSeq: 1 });
    expect(s.world).toMatchObject({ quota: canonContent.quota, conflicts: [], lieRevealed: false, decisions: {} });
    expect(s.world.ledger).toEqual({ quota: canonContent.quota, produced: 0, shipped: 0, shortfall: 0 });
    expect(s.world.sonsCells).toEqual(canonContent.sonsCells);
  });

  it('starts in world-only mode: Act 1, playing, no player, no card, no story memory', () => {
    const s = newGame({ seed: 42, content: canonContent });
    expect(s).toMatchObject({ act: 1, status: 'playing', player: null, pending: null, eventHistory: {}, flags: {} });
  });

  it('keys factions and locations by id, all factions alive', () => {
    const { world } = newGame({ seed: 42, content: canonContent });
    expect(Object.keys(world.factions)).toHaveLength(7);
    expect(Object.keys(world.locations)).toHaveLength(12);
    expect(Object.values(world.factions).every((f) => f.alive)).toBe(true);
  });

  it('derives military as reserve plus controlled garrisons', () => {
    const { world } = newGame({ seed: 42, content: canonContent });
    expect(militaryOf(world, 'fac_augustus')).toBe(40 + 15 + 15 + 35);
    expect(militaryOf(world, 'fac_telemanus')).toBe(30 + 20);
  });

  it('builds a complete symmetric relation matrix from the pairs', () => {
    const { world } = newGame({ seed: 42, content: canonContent });
    const ids = Object.keys(world.factions) as (keyof typeof world.relations)[];
    for (const a of ids) {
      expect(world.relations[a]?.[a]).toBeUndefined();
      for (const b of ids) {
        if (a !== b) expect(world.relations[a]?.[b]).toBe(world.relations[b]?.[a]);
      }
    }
    expect(world.relations.fac_augustus?.fac_bellona).toBe(-80);
  });

  it('makes canon NPCs alive, with runtime fields filled in', () => {
    const s = newGame({ seed: 42, content: canonContent });
    expect(s.npcs.npc_darrow).toMatchObject({ alive: true, opinionOfPlayer: 0, knowsSecret: false, age: 16 });
  });

  it('generates every filler NPC with a valid name, age and placement', () => {
    const s = newGame({ seed: 42, content: canonContent });
    const fillers = Object.values(s.npcs).filter((n) => n.tags.includes('filler'));
    expect(fillers).toHaveLength(fillerTotal);
    for (const spec of canonContent.fillers) {
      const group = fillers.filter((n) => n.tags.includes(`filler:${spec.id}`));
      expect(group, spec.id).toHaveLength(spec.count);
      for (const n of group) {
        expect(n).toMatchObject({ color: spec.color, location: spec.location, faction: spec.faction, alive: true });
        expect(n.age).toBeGreaterThanOrEqual(spec.ageRange[0]);
        expect(n.age).toBeLessThanOrEqual(spec.ageRange[1]);
        expect(n.traits.length).toBeGreaterThan(0);
        for (const tag of spec.tags) expect(n.tags).toContain(tag);
      }
    }
  });

  it('names fillers with the Color particle when there is one', () => {
    const s = newGame({ seed: 42, content: canonContent });
    const byColor = (c: string) => Object.values(s.npcs).filter((n) => n.tags.includes('filler') && n.color === c);
    expect(byColor('gold').every((n) => / au /.test(n.name))).toBe(true);
    expect(byColor('gray').every((n) => / ti /.test(n.name))).toBe(true);
    expect(byColor('copper').every((n) => / cu /.test(n.name))).toBe(true);
    expect(byColor('red').every((n) => !n.name.includes(' '))).toBe(true);
  });

  it('gives every NPC a unique name', () => {
    const names = Object.values(newGame({ seed: 42, content: canonContent }).npcs).map((n) => n.name);
    expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual([]);
  });

  it("names a house's generated kin after the house", () => {
    const s = newGame({ seed: 42, content: canonContent });
    for (const spec of canonContent.fillers.filter((f) => f.family !== undefined)) {
      const kin = Object.values(s.npcs).filter((n) => n.tags.includes(`filler:${spec.id}`));
      expect(kin).toHaveLength(spec.count);
      for (const n of kin) expect(n.name).toMatch(new RegExp(` au ${spec.family ?? ''}$`));
    }
  });

  it('gives every house at least two Gold heirs of age besides its leader', () => {
    const s = newGame({ seed: 42, content: canonContent });
    for (const f of Object.values(s.world.factions).filter((x) => x.kind === 'house')) {
      const heirs = Object.values(s.npcs).filter(
        (n) => n.faction === f.id && n.color === 'gold' && n.id !== f.leader && n.age >= 16,
      );
      expect(heirs.length, f.id).toBeGreaterThanOrEqual(2);
    }
  });

  it('never collides a filler id with a canon id', () => {
    const s = newGame({ seed: 42, content: canonContent });
    expect(Object.keys(s.npcs)).toHaveLength(canonContent.npcs.length + fillerTotal);
  });

  it('is plain JSON', () => {
    const s = newGame({ seed: 42, content: canonContent });
    expect(JSON.parse(JSON.stringify(s))).toEqual(s);
  });

  it('does not mutate or alias the content', () => {
    const content = JSON.parse(JSON.stringify(canonContent)) as WorldContent;
    const s = newGame({ seed: 42, content });
    expect(content).toEqual(canonContent);
    expect(s.world.locations.loc_lykos).not.toBe(content.locations[0]);
  });

  // The whole generated world for seed 42: factions, locations, relations and every NPC. A change to worldgen or
  // content shows up here as a diff; update deliberately with `npx vitest run tests/sim/worldgen.test.ts -u`.
  it('matches the seed 42 world snapshot', async () => {
    const s = newGame({ seed: 42, content: canonContent });
    await expect(`${JSON.stringify(s, null, 2)}\n`).toMatchFileSnapshot('__snapshots__/world-seed42.json');
  });
});
