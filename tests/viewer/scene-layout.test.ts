import { describe, expect, it } from 'vitest';
import { canonContent } from '../../src/content';
import { type FacId, type GameState, type LocId } from '../../src/sim';
import {
  BODIES,
  FALLBACK_RING,
  PLACE_COORDS,
  SATURN_RING,
  SONS_OFFSET,
  buildLayout,
  latLonDir,
  placeLayouts,
  saturnRingPoints,
  seatOf,
  spreadStandards,
  standardList,
  standardBody,
  worldOf,
} from '../../src/viewer/scene/layout';
import { length, sub } from '../../src/viewer/scene/projection';
import { fixtureState } from '../fixtures/world';
import { ev } from './selectors-fixtures';
import { crisisState } from '../fixtures/crisis';

const crisis = crisisState();

describe('places', () => {
  it('gives every canon location fixed coordinates on a body', () => {
    const places = placeLayouts(canonContent.locations.map((l) => l.id));
    for (const loc of canonContent.locations) {
      const p = places[loc.id];
      expect(p, loc.id).toBeDefined();
      expect(p?.fallback, loc.id).toBe(false);
      expect(PLACE_COORDS[loc.id], loc.id).toBeDefined();
    }
  });

  it('puts each place on its body surface, with an outward unit normal', () => {
    const places = placeLayouts(Object.keys(PLACE_COORDS) as LocId[]);
    for (const p of Object.values(places).filter((p) => p !== undefined)) {
      const body = BODIES[p.body];
      expect(length(sub(p.pos, body.pos))).toBeCloseTo(body.r, 9);
      expect(p.normal).not.toBeNull();
      if (p.normal) expect(length(p.normal)).toBeCloseTo(1, 9);
    }
  });

  it('puts a place with no coordinates on the fallback ring below Mars, each at its own spot', () => {
    const places = placeLayouts(['loc_lykos', 'loc_zeta', 'loc_alpha'] as LocId[]);
    const a = places.loc_alpha;
    const z = places.loc_zeta;
    for (const p of [a, z]) {
      expect(p?.fallback).toBe(true);
      expect(p?.body).toBe('mars');
      expect(p?.normal).toBeNull();
      if (!p) continue;
      expect(length(sub(p.pos, FALLBACK_RING.center))).toBeCloseTo(FALLBACK_RING.radius, 9);
      expect(p.pos[1]).toBeLessThan(BODIES.mars.pos[1] - BODIES.mars.r);
    }
    expect(a?.pos).not.toEqual(z?.pos);
  });

  it('is stable: the same ids in any order give the same positions', () => {
    const one = placeLayouts(['loc_b', 'loc_a', 'loc_lykos'] as LocId[]);
    const two = placeLayouts(['loc_lykos', 'loc_a', 'loc_b'] as LocId[]);
    expect(one).toEqual(two);
  });

  it('latLonDir: the equator at longitude 0 faces +z, the north pole is +y', () => {
    const e = latLonDir(0, 0);
    expect(e[0]).toBeCloseTo(0);
    expect(e[1]).toBeCloseTo(0);
    expect(e[2]).toBeCloseTo(1);
    expect(latLonDir(90, 0)[1]).toBeCloseTo(1);
  });
});

describe('bodies', () => {
  it('maps every body to its World stop (Phobos is seen from Mars)', () => {
    expect(worldOf('phobos')).toBe('mars');
    expect(worldOf('luna')).toBe('luna');
    expect(worldOf('saturn')).toBe('saturn');
  });

  it("samples Saturn's ring on its outer edge", () => {
    const pts = saturnRingPoints(24);
    expect(pts).toHaveLength(24);
    for (const p of pts) expect(length(sub(p, BODIES.saturn.pos))).toBeCloseTo(SATURN_RING.outer, 9);
  });
});

describe('standards', () => {
  it('seats a house at its home seat when it holds it, else at its most populous holding', () => {
    expect(seatOf(crisis, 'fac_augustus')).toBe('loc_agea');
    expect(seatOf(crisis, 'fac_sovereign')).toBe('loc_luna');
    expect(seatOf(crisis, 'fac_julii')).toBe('loc_hellas');
    // Julii's home seat lost: its most populous holding, Bellona's old mine at Cydonia
    expect(
      seatOf(
        crisisState((d) => {
          const h = d.world.locations.loc_hellas;
          if (h) h.controller = 'fac_sovereign';
        }),
        'fac_julii',
      ),
    ).toBe('loc_cydonia');
    expect(seatOf(crisis, 'fac_bellona')).toBeNull();
    // the fixture Augustus holds only Lykos
    expect(seatOf(fixtureState(), 'fac_augustus')).toBe('loc_lykos');
  });

  it("hangs a standard over its seat's world; a landless house over Mars; a landless throne over Luna", () => {
    expect(standardBody(crisis, 'fac_rim')).toBe('saturn');
    expect(standardBody(crisis, 'fac_sovereign')).toBe('luna');
    expect(standardBody(crisis, 'fac_bellona')).toBe('mars');
    expect(standardBody(crisis, 'fac_sons')).toBe('mars');
    const noThroneLand = fixtureState((d) => {
      for (const l of Object.values(d.world.locations)) l.controller = 'fac_augustus';
    });
    expect(standardBody(noThroneLand, 'fac_sovereign')).toBe('luna');
  });

  it('keeps a fallen house over the seat it held when it fell (from the escheat events)', () => {
    const fallen = fixtureState((d) => {
      const f = d.world.factions.fac_bellona;
      if (f) f.alive = false;
      const olympia = d.world.locations.loc_olympia;
      if (olympia) olympia.controller = 'fac_sovereign';
      d.chronicle = [
        ev(1, 3, 'house_fall', ['fac_bellona']),
        ev(2, 3, 'control_change', ['fac_sovereign', 'fac_bellona', 'loc_olympia'], [1], { tags: ['escheat'] }),
      ];
    });
    expect(seatOf(fallen, 'fac_bellona')).toBe('loc_olympia');
    expect(standardBody(fallen, 'fac_bellona')).toBe('mars');
    const layout = buildLayout(fallen);
    expect(layout.standards.fac_bellona?.alive).toBe(false);
  });

  it('a house that falls landless keeps the place it lost last, so its lowered standard stays where it stood', () => {
    const conquered = fixtureState((d) => {
      const f = d.world.factions.fac_bellona;
      if (f) f.alive = false;
      const olympia = d.world.locations.loc_olympia;
      if (olympia) olympia.controller = 'fac_augustus';
      const phobos = d.world.locations.loc_phobos;
      if (phobos) phobos.controller = 'fac_augustus';
      d.chronicle = [
        // Bellona lost Olympia first, then Phobos, by conquest; then it fell with nothing left to escheat.
        ev(1, 1, 'control_change', ['fac_augustus', 'fac_bellona', 'loc_olympia'], [], { tags: ['conquest'] }),
        ev(2, 3, 'control_change', ['fac_augustus', 'fac_bellona', 'loc_phobos'], [], { tags: ['conquest'] }),
        ev(3, 3, 'house_fall', ['fac_bellona'], [2]),
      ];
    });
    expect(seatOf(conquered, 'fac_bellona')).toBe('loc_phobos');
    // Over Phobos, where it last stood, not over Mars where landless houses go.
    expect(standardBody(conquered, 'fac_bellona')).toBe('phobos');
  });

  it('stands the Sons off Mars at the fixed western-limb offset, outside the arc', () => {
    const sons = buildLayout(crisis).standards.fac_sons;
    expect(sons?.pos).toEqual([
      BODIES.mars.pos[0] + SONS_OFFSET[0],
      BODIES.mars.pos[1] + SONS_OFFSET[1],
      BODIES.mars.pos[2] + SONS_OFFSET[2],
    ]);
    expect(sons?.arc).toBeNull();
    expect(sons?.pos[0]).toBeLessThan(BODIES.mars.pos[0] - BODIES.mars.r);
  });

  it("arcs a world's standards above it: seated in the middle, landless at the ends, left to right", () => {
    const layout = buildLayout(crisis);
    const mars = standardList(layout)
      .filter((s) => s.body === 'mars' && s.arc)
      .sort((a, b) => a.pos[0] - b.pos[0])
      .map((s) => s.id);
    // landless Bellona and Telemanus at the ends, seated Augustus and Julii in the middle (ids sorted)
    expect(mars).toEqual(['fac_bellona', 'fac_augustus', 'fac_julii', 'fac_telemanus']);
    for (const s of standardList(layout)) {
      if (!s.arc) continue;
      const b = BODIES[s.body];
      expect(s.pos[1], s.id).toBeGreaterThan(b.pos[1]);
      expect(length(sub(s.pos, b.pos)), s.id).toBeGreaterThan(b.r);
    }
  });

  it("spreadStandards widens one world's arc and leaves the others alone", () => {
    const layout = buildLayout(crisis);
    const wide = spreadStandards(layout, { mars: 2 });
    const x = (l: typeof layout, id: FacId): number => l.standards[id]?.pos[0] ?? NaN;
    const centre = BODIES.mars.pos[0];
    expect(x(wide, 'fac_bellona') - centre).toBeCloseTo(2 * (x(layout, 'fac_bellona') - centre), 9);
    expect(wide.standards.fac_bellona?.pos[1]).toBeCloseTo(layout.standards.fac_bellona?.pos[1] ?? NaN, 9);
    expect(wide.standards.fac_rim).toEqual(layout.standards.fac_rim);
    expect(wide.standards.fac_sovereign).toEqual(layout.standards.fac_sovereign);
  });

  it('spreading Mars leaves the Sons where they stand', () => {
    const layout = buildLayout(crisis);
    expect(spreadStandards(layout, { mars: 2 }).standards.fac_sons).toEqual(layout.standards.fac_sons);
  });

  it('is deterministic and plain data', () => {
    const a = buildLayout(crisis);
    const b = buildLayout(JSON.parse(JSON.stringify(crisis)) as GameState);
    expect(a).toEqual(b);
    expect(JSON.parse(JSON.stringify(a))).toEqual(a);
  });
});
