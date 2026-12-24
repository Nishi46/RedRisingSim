import { describe, expect, it } from 'vitest';
import { canonContent } from '../../src/content';
import { newGame } from '../../src/sim';
import { buildLayout } from '../../src/viewer/scene/layout';
import {
  announce,
  crumbsFor,
  focusAfterMove,
  parentOf,
  sameStop,
  stopFor,
  stopForEvent,
  up,
  worldOfEntity,
} from '../../src/viewer/scene/navigation';
import { SYSTEM_STOP, type CameraStop } from '../../src/viewer/scene/types';
import { crisisState } from '../fixtures/crisis';

// Season 0 of the canon world is enough for navigation: who stands over which world only depends on seats.
const state = newGame({ seed: 42, content: canonContent });
const layout = buildLayout(state);

const lykos: CameraStop = { kind: 'place', id: 'loc_lykos' };
const mars: CameraStop = { kind: 'world', body: 'mars' };
const frame: CameraStop = { kind: 'frame', ids: ['fac_sons', 'loc_rim'], label: 'Battle · 2 worlds' };

describe('up and parentOf', () => {
  it('walks Place → World → System', () => {
    expect(up(lykos)).toEqual(mars);
    expect(up(up(lykos))).toEqual(SYSTEM_STOP);
    expect(up(SYSTEM_STOP)).toEqual(SYSTEM_STOP);
  });

  it('walks Frame → System', () => {
    expect(up(frame)).toEqual(SYSTEM_STOP);
  });

  it('has no parent above the System', () => {
    expect(parentOf(SYSTEM_STOP)).toBeNull();
    expect(parentOf(mars)).toEqual(SYSTEM_STOP);
  });

  it('backs out of Phobos to Mars, and out of Hyperion to Luna', () => {
    expect(up({ kind: 'place', id: 'loc_phobos' })).toEqual(mars);
    expect(up({ kind: 'place', id: 'loc_luna' })).toEqual({ kind: 'world', body: 'luna' });
    expect(up({ kind: 'place', id: 'loc_rim' })).toEqual({ kind: 'world', body: 'saturn' });
  });

  it('backs out of a place with no coordinates to Mars (the fallback ring hangs below it)', () => {
    expect(up({ kind: 'place', id: 'loc_unknown' })).toEqual(mars);
  });
});

describe('stopFor', () => {
  it('dives to a place, flies to the world a house stands over, and to a world', () => {
    expect(stopFor('loc_institute', layout)).toEqual({ kind: 'place', id: 'loc_institute' });
    expect(stopFor('fac_rim', layout)).toEqual({ kind: 'world', body: 'saturn' });
    expect(stopFor('fac_sovereign', layout)).toEqual({ kind: 'world', body: 'luna' });
    expect(stopFor('fac_sons', layout)).toEqual(mars);
    expect(stopFor('mars', layout)).toEqual(mars);
    expect(stopFor('phobos', layout)).toEqual({ kind: 'place', id: 'loc_phobos' });
  });

  it('takes a person to the place they are, and gives nothing for an unknown id', () => {
    expect(stopFor('npc_darrow', layout, state.npcs)).toEqual({
      kind: 'place',
      id: state.npcs.npc_darrow?.location,
    });
    expect(stopFor('npc_darrow', layout)).toBeNull();
    expect(stopFor('fac_nobody', layout)).toBeNull();
  });
});

describe('stopForEvent', () => {
  it('frames a cross-world event, keeping every id for the halos', () => {
    const ids = ['fac_sons', 'fac_augustus', 'loc_lykos', 'fac_rim', 'loc_rim'];
    expect(worldOfEntity('fac_rim', layout)).toBe('saturn');
    expect(stopForEvent(ids, layout, 'Battle')).toEqual({ kind: 'frame', ids, label: 'Battle · 2 worlds' });
  });

  it('dives to the one place of a single-world event, else flies to its world', () => {
    expect(stopForEvent(['fac_augustus', 'loc_lykos', 'npc_darrow'], layout)).toEqual(lykos);
    expect(stopForEvent(['fac_augustus', 'fac_sons'], layout)).toEqual(mars);
    expect(stopForEvent(['loc_lykos', 'loc_phobos'], layout)).toEqual(mars);
  });

  it('gives nothing when no ref has a place in the scene', () => {
    expect(stopForEvent(['npc_darrow'], layout)).toBeNull();
    expect(stopForEvent([], layout)).toBeNull();
  });
});

describe('sameStop', () => {
  it('compares stops by value', () => {
    expect(sameStop(mars, { kind: 'world', body: 'mars' })).toBe(true);
    expect(sameStop(mars, lykos)).toBe(false);
    expect(sameStop(frame, { ...frame, ids: [...frame.ids] })).toBe(true);
  });
});

describe('the breadcrumb, the announcement and focus after a move', () => {
  const crisis = crisisState();
  const earth: CameraStop = { kind: 'world', body: 'earth' };

  it('names every stop above this one', () => {
    const path = (stop: CameraStop) => crumbsFor(stop, crisis).map((c) => c.label);
    expect(path(SYSTEM_STOP)).toEqual(['Sol']);
    expect(path(lykos)).toEqual(['Sol', 'Mars', 'Lykos']);
    expect(path(frame)).toEqual(['Sol', 'Battle · 2 worlds']);
    expect(crumbsFor(lykos, crisis)[1]?.stop).toEqual(mars);
  });

  it('announces each kind of stop', () => {
    expect(announce(SYSTEM_STOP, crisis)).toBe('The system. 4 worlds, 7 standards.');
    expect(announce(mars, crisis)).toBe('Mars. 9 places, 5 standards.');
    expect(announce(lykos, crisis)).toMatch(/^Lykos\. Unrest \d+, in revolt\.$/);
    expect(announce(frame, crisis)).toBe('Battle · 2 worlds.');
  });

  it('focus follows the subject: the place dived to, or the thing left behind on the way up', () => {
    expect(focusAfterMove(mars, lykos)).toBe('loc_lykos');
    expect(focusAfterMove(lykos, mars)).toBe('loc_lykos');
    expect(focusAfterMove(mars, SYSTEM_STOP)).toBe('mars');
    expect(focusAfterMove(lykos, SYSTEM_STOP)).toBe('mars');
    for (const [a, b] of [
      [SYSTEM_STOP, mars],
      [lykos, earth],
      [frame, SYSTEM_STOP],
    ] as const)
      expect(focusAfterMove(a, b)).toBeNull();
  });
});
