// The four canonical cause chains of ARCHITECTURE.md §7.6, produced by the real world tick (all systems together), not
// by one system in isolation. Each test sets up a world where the chain should happen, runs seasons, and checks that
// the events link to each other through `causes`.

import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { advanceWorld } from '../../src/sim';
import { emit } from '../../src/sim/chronicle';
import type { EventId, GameState, WorldEvent, WorldEventType } from '../../src/sim/types';
import { getFaction, getLocation, getNpc, setRelation } from '../../src/sim/world/helpers';
import { fixtureState } from '../fixtures/world';

const byId = (s: GameState, id: EventId): WorldEvent | undefined => s.chronicle.find((e) => e.id === id);
const directCauses = (s: GameState, e: WorldEvent, type: WorldEventType): WorldEvent[] =>
  e.causes.map((id) => byId(s, id)).filter((c): c is WorldEvent => c?.type === type);

/** Runs seasons until `found` returns an event or `max` seasons pass. */
function runUntil(s0: GameState, max: number, found: (s: GameState) => WorldEvent | undefined) {
  let s = s0;
  for (let i = 0; i < max; i++) {
    s = advanceWorld(s);
    const hit = found(s);
    if (hit) return { state: s, event: hit };
  }
  throw new Error(`chain did not appear within ${String(max)} seasons`);
}

describe('canonical cause chains (§7.6)', () => {
  it('crackdown at Lykos ← quota_shortfall (same turn)', () => {
    const s = advanceWorld(fixtureState());
    const crackdown = s.chronicle.find((e) => e.type === 'crackdown' && e.refs.includes('loc_lykos'));
    expect(crackdown).toBeDefined();
    if (!crackdown) return;
    const [shortfall] = directCauses(s, crackdown, 'quota_shortfall');
    expect(shortfall?.turn).toBe(crackdown.turn);
  });

  it('quota_shortfall ← battle at Phobos ← war_declared (Bellona) ← scheme_exposed', () => {
    const s0 = fixtureState((d) => {
      // Bellona caught scheming against the throne, now furious and far stronger than Phobos' garrison.
      emit(d, {
        type: 'scheme_exposed',
        text: 'The throne caught House Bellona scheming.',
        refs: ['fac_bellona', 'fac_sovereign'],
      });
      setRelation(d.world, 'fac_bellona', 'fac_sovereign', -100);
      const bellona = getFaction(d.world, 'fac_bellona');
      bellona.reserve = 300;
      bellona.wealth = 0;
      bellona.temperament = 'martial';
      d.turn = 1;
    });
    const { state, event: shortfall } = runUntil(s0, 12, (s) =>
      s.chronicle.find(
        (e) =>
          e.type === 'quota_shortfall' &&
          directCauses(s, e, 'battle').some((b) => b.refs.includes('loc_phobos') && b.refs.includes('fac_bellona')),
      ),
    );
    const battle = directCauses(state, shortfall, 'battle').find((b) => b.refs.includes('loc_phobos'));
    expect(battle).toBeDefined();
    if (!battle) return;
    const [war] = directCauses(state, battle, 'war_declared');
    expect(war?.refs).toEqual(expect.arrayContaining(['fac_bellona', 'fac_sovereign']));
    if (!war) return;
    expect(directCauses(state, war, 'scheme_exposed')).toHaveLength(1);
  });

  it('revolt at Lykos ← crackdown ×3 + quota_shortfall', () => {
    const s0 = fixtureState((d) => {
      const lykos = getLocation(d.world, 'loc_lykos');
      lykos.unrest = 20;
      lykos.resentment = 80;
      d.world.sonsCells.loc_lykos = 40;
      // A harsh demand: Lykos falls far short every season, so crackdowns pile up before it breaks.
      d.world.quota = 200;
    });
    const { state, event: revolt } = runUntil(s0, 24, (s) =>
      s.chronicle.find((e) => e.type === 'revolt' && e.refs.includes('loc_lykos')),
    );
    expect(directCauses(state, revolt, 'crackdown').length).toBeGreaterThanOrEqual(3);
    expect(directCauses(state, revolt, 'quota_shortfall').length).toBeGreaterThanOrEqual(1);
  });

  it('succession ← npc_death (leader) → temperament shift → war_declared cites the succession', () => {
    const s0 = fixtureState((d) => {
      // Nero dies this year with a vengeful heir in waiting.
      d.turn = 4;
      const nero = getNpc(d, 'npc_nero');
      nero.age = 200;
      const adrius = getNpc(d, 'npc_adrius');
      adrius.traits = ['vengeful'];
      adrius.ambition = 100;
      const augustus = getFaction(d.world, 'fac_augustus');
      augustus.temperament = 'mercantile';
      augustus.reserve = 300;
      augustus.wealth = 0;
      // The fixture's old feud would start a war under Nero; keep the peace until the new lord takes over.
      setRelation(d.world, 'fac_augustus', 'fac_bellona', 0);
    });
    // The shift itself is a 30% roll; scan seeds for one where it happens, then follow the chain.
    let seed = 0;
    let after = advanceWorld({ ...s0, seed });
    const shifted = (s: GameState) =>
      s.chronicle.find((e) => e.type === 'succession' && e.tags.some((t) => t === 'temperament:martial'));
    while (!shifted(after) && seed < 50) after = advanceWorld({ ...s0, seed: ++seed });
    const succession = shifted(after);
    expect(succession, 'no seed below 50 shifted the temperament').toBeDefined();
    if (!succession) return;
    expect(directCauses(after, succession, 'npc_death')[0]?.refs).toContain('npc_nero');

    // The new, martial lord inherits an old feud with Bellona and goes to war over it.
    after = produce(after, (d) => {
      setRelation(d.world, 'fac_augustus', 'fac_bellona', -100);
    });

    const { state, event: war } = runUntil(after, 8, (s) =>
      s.chronicle.find((e) => e.type === 'war_declared' && e.refs[0] === 'fac_augustus' && e.turn > succession.turn),
    );
    expect(war.causes).toContain(succession.id);
    expect(directCauses(state, war, 'succession')).toHaveLength(1);
  });

  it('campaign (Phase 6): battle at Yorkton ← campaign_advance ← control_change of Lykos ← battle ← war_declared', () => {
    const s0 = fixtureState((d) => {
      // Augustus holds Lykos and Yorkton beyond it; Bellona, next door at Olympia, hates it and is far stronger.
      const lykos = getLocation(d.world, 'loc_lykos');
      d.world.locations.loc_yorkton = {
        ...lykos,
        id: 'loc_yorkton',
        name: 'Yorkton',
        garrison: 5,
        homeOf: 'fac_augustus',
      };
      d.world.lanes = [
        { a: 'loc_lykos', b: 'loc_olympia', kind: 'surface' },
        { a: 'loc_lykos', b: 'loc_yorkton', kind: 'surface' },
      ];
      setRelation(d.world, 'fac_bellona', 'fac_augustus', -100);
      const bellona = getFaction(d.world, 'fac_bellona');
      bellona.reserve = 600;
      bellona.wealth = 0;
      bellona.temperament = 'martial';
    });
    const { state, event: battle } = runUntil(s0, 30, (s) =>
      s.chronicle.find((e) => e.type === 'battle' && e.refs.includes('loc_yorkton') && e.refs.includes('fac_bellona')),
    );
    const [advance] = directCauses(state, battle, 'campaign_advance');
    expect(advance?.refs).toEqual(expect.arrayContaining(['fac_bellona', 'fac_augustus', 'loc_lykos', 'loc_yorkton']));
    if (!advance) return;
    const [change] = directCauses(state, advance, 'control_change');
    expect(change?.refs).toContain('loc_lykos');
    if (!change) return;
    const [won] = directCauses(state, change, 'battle');
    expect(won?.refs).toContain('loc_lykos');
    expect(directCauses(state, change, 'war_declared')).toHaveLength(1);
  });
});
