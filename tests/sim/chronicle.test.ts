import { describe, expect, it } from 'vitest';
import { causeTree, emit, findCause, findCauses, pruneCauseIndex } from '../../src/sim/chronicle';
import { CAUSE_WINDOW } from '../../src/sim/constants';
import { fixtureState } from '../fixtures/world';

describe('emit', () => {
  it('records the event with a sequential id and the current turn', () => {
    const state = fixtureState((d) => {
      d.turn = 5;
      emit(d, { type: 'crackdown', text: 'Crackdown in Lykos', refs: ['loc_lykos', 'fac_augustus'] });
      emit(d, { type: 'riot', text: 'Riot', refs: ['loc_lykos'] });
    });
    expect(state.chronicle.map((e) => [e.id, e.turn, e.type])).toEqual([
      ['we_00001', 5, 'crackdown'],
      ['we_00002', 5, 'riot'],
    ]);
    expect(state.nextEventSeq).toBe(3);
    expect(state.chronicle[0]).toMatchObject({ scope: 'world', causes: [], deltas: [], tags: [] });
  });

  it('drops null causes, deduplicates causes and refs', () => {
    const state = fixtureState((d) => {
      emit(d, { type: 'riot', text: 'x', refs: ['loc_lykos', 'loc_lykos'], causes: ['we_00009', null, 'we_00009'] });
    });
    expect(state.chronicle[0]?.causes).toEqual(['we_00009']);
    expect(state.chronicle[0]?.refs).toEqual(['loc_lykos']);
  });

  it('indexes the event under every ref, replacing older events of the same type', () => {
    const state = fixtureState((d) => {
      emit(d, { type: 'crackdown', text: 'first', refs: ['loc_lykos'] });
      d.turn = 2;
      emit(d, { type: 'crackdown', text: 'second', refs: ['loc_lykos', 'fac_augustus'] });
    });
    expect(state.causeIndex.loc_lykos?.crackdown).toEqual({ id: 'we_00002', turn: 2 });
    expect(state.causeIndex.fac_augustus?.crackdown).toEqual({ id: 'we_00002', turn: 2 });
  });
});

describe('findCause', () => {
  const withEvent = fixtureState((d) => {
    d.turn = 10;
    emit(d, { type: 'quota_shortfall', text: 'short', refs: ['loc_lykos'] });
  });

  it('finds the latest event of a type for an entity, including this season', () => {
    expect(findCause(withEvent, 'loc_lykos', 'quota_shortfall')).toBe('we_00001');
    expect(findCauses(withEvent, 'loc_lykos', ['quota_shortfall', 'crackdown'])).toEqual(['we_00001']);
  });

  it('misses other entities and other types', () => {
    expect(findCause(withEvent, 'loc_phobos', 'quota_shortfall')).toBeNull();
    expect(findCause(withEvent, 'loc_lykos', 'crackdown')).toBeNull();
  });

  it('respects the window', () => {
    expect(findCause({ ...withEvent, turn: 10 + CAUSE_WINDOW }, 'loc_lykos', 'quota_shortfall')).toBe('we_00001');
    expect(findCause({ ...withEvent, turn: 11 + CAUSE_WINDOW }, 'loc_lykos', 'quota_shortfall')).toBeNull();
  });
});

describe('pruneCauseIndex', () => {
  it('removes entries older than the window and empty entities', () => {
    const state = fixtureState((d) => {
      emit(d, { type: 'riot', text: 'old', refs: ['loc_lykos'] });
      d.turn = CAUSE_WINDOW + 1;
      emit(d, { type: 'crackdown', text: 'new', refs: ['loc_phobos'] });
      pruneCauseIndex(d);
    });
    expect(state.causeIndex.loc_lykos).toBeUndefined();
    expect(state.causeIndex.loc_phobos?.crackdown).toBeDefined();
  });
});

describe('causeTree', () => {
  it('walks causes recursively', () => {
    const state = fixtureState((d) => {
      const a = emit(d, { type: 'quota_shortfall', text: 'shortfall', refs: ['loc_lykos'] });
      const b = emit(d, { type: 'crackdown', text: 'crackdown', refs: ['loc_lykos'], causes: [a] });
      emit(d, { type: 'revolt', text: 'revolt', refs: ['loc_lykos'], causes: [b, a] });
    });
    const tree = causeTree(state, 'we_00003');
    expect(tree?.event.text).toBe('revolt');
    expect(tree?.causes.map((c) => c.event.text)).toEqual(['crackdown', 'shortfall']);
    expect(tree?.causes[0]?.causes[0]?.event.text).toBe('shortfall');
    expect(causeTree(state, 'we_99999')).toBeNull();
  });
});
